import crypto from "crypto";
import validator from "validator";
import { getAuth, getDb, Timestamp } from "../config/firebaseAdmin.js";
import sweepExpiredOnlineBookings from "../utils/sweepExpiredBookings.js";
import {
  COLLECTIONS,
  DEFAULT_USER_IMAGE,
  buildSlotLockId,
  createHttpError,
  releaseSlotAndCancelAppointment,
  serializeDoc,
  toUserProfile,
} from "../utils/firestoreHelpers.js";
import {
  createSquareCheckoutLink,
  isSquareConfigured,
} from "../utils/squareClient.js";

const GENERIC_ERROR = "Something went wrong";
const ONLINE_PAYMENT_TTL_MS = 15 * 60 * 1000;
const VALID_URGENCIES = new Set(["low", "medium", "high", ""]);

const normalizeSlotDate = (raw) => {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  const match = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!match) return trimmed;
  return `${Number(match[1])}-${Number(match[2])}-${Number(match[3])}`;
};

const formatDateKey = (date) =>
  `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;

const parseSlotDateTimeMs = (slotDate, slotTime) => {
  const dateMatch = String(slotDate || "").match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const timeMatch = String(slotTime || "").match(/^(\d{1,2}):(\d{2})$/);
  if (!dateMatch || !timeMatch) return null;
  const d = new Date(
    Number(dateMatch[1]),
    Number(dateMatch[2]) - 1,
    Number(dateMatch[3]),
    Number(timeMatch[1]),
    Number(timeMatch[2]),
    0,
    0
  );
  return Number.isNaN(d.getTime()) ? null : d.getTime();
};

const buildOpenSlotsForDate = (targetDate, slotsBooked, now) => {
  const currentDate = new Date(targetDate);
  const endTime = new Date(targetDate);
  endTime.setHours(21, 0, 0, 0);

  const isSameDay =
    now.getFullYear() === currentDate.getFullYear() &&
    now.getMonth() === currentDate.getMonth() &&
    now.getDate() === currentDate.getDate();

  if (isSameDay) {
    let startHour = now.getHours();
    let startMinute = now.getMinutes();
    if (startMinute >= 30) {
      startHour += 1;
      startMinute = 0;
    } else {
      startMinute = 30;
    }
    currentDate.setHours(startHour, startMinute, 0, 0);
    if (currentDate.getHours() < 10) {
      currentDate.setHours(10, 0, 0, 0);
    }
  } else {
    currentDate.setHours(10, 0, 0, 0);
  }

  const slotDateKey = formatDateKey(currentDate);
  const booked = Array.isArray(slotsBooked?.[slotDateKey])
    ? slotsBooked[slotDateKey]
    : [];

  const open = [];
  while (currentDate < endTime) {
    const hour = String(currentDate.getHours()).padStart(2, "0");
    const minute = String(currentDate.getMinutes()).padStart(2, "0");
    const formatted = `${hour}:${minute}`;
    if (!booked.includes(formatted)) {
      open.push(formatted);
    }
    currentDate.setMinutes(currentDate.getMinutes() + 30);
  }

  return { slotDateKey, open };
};

const normalizeIntakeSummary = (raw) => {
  if (!raw || typeof raw !== "object") {
    return {
      chiefComplaint: "",
      symptoms: [],
      duration: "",
      urgency: "",
      notes: "",
    };
  }

  const urgency =
    typeof raw.urgency === "string" ? raw.urgency.trim().toLowerCase() : "";
  const symptoms = Array.isArray(raw.symptoms)
    ? raw.symptoms.map((s) => String(s).trim()).filter(Boolean)
    : [];

  return {
    chiefComplaint:
      typeof raw.chiefComplaint === "string" ? raw.chiefComplaint.trim() : "",
    symptoms,
    duration: typeof raw.duration === "string" ? raw.duration.trim() : "",
    urgency: VALID_URGENCIES.has(urgency) ? urgency : "",
    notes: typeof raw.notes === "string" ? raw.notes.trim() : "",
  };
};

const findOrCreateVoicePatient = async ({ name, email, phone }) => {
  const auth = getAuth();
  const db = getDb();
  const normalizedEmail = email.trim().toLowerCase();
  const resolvedName =
    (typeof name === "string" && name.trim()) ||
    normalizedEmail.split("@")[0] ||
    "Patient";
  const resolvedPhone =
    typeof phone === "string" && phone.trim() ? phone.trim() : "000000000";

  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(normalizedEmail);
  } catch (err) {
    if (err?.code !== "auth/user-not-found") {
      throw err;
    }
    userRecord = await auth.createUser({
      email: normalizedEmail,
      displayName: resolvedName,
      password: crypto.randomBytes(16).toString("hex"),
    });
    await auth.setCustomUserClaims(userRecord.uid, { role: "patient" });
  }

  const uid = userRecord.uid;
  const userRef = db.collection(COLLECTIONS.USERS).doc(uid);
  const existingSnap = await userRef.get();
  const now = Timestamp.now();

  if (!existingSnap.exists) {
    await userRef.set({
      name: resolvedName,
      email: normalizedEmail,
      image: userRecord.photoURL || DEFAULT_USER_IMAGE,
      address: { line1: "", line2: "" },
      gender: "Not Selected",
      dob: "Not Selected",
      phone: resolvedPhone,
      role: "patient",
      createdAt: now,
      updatedAt: now,
    });
  } else {
    const existing = existingSnap.data() || {};
    const patch = {};
    if (resolvedPhone !== "000000000" && (!existing.phone || existing.phone === "000000000")) {
      patch.phone = resolvedPhone;
    }
    if (name && (!existing.name || existing.name === "Patient")) {
      patch.name = resolvedName;
    }
    if (Object.keys(patch).length > 0) {
      patch.updatedAt = now;
      await userRef.set(patch, { merge: true });
    }
  }

  const freshSnap = await userRef.get();
  return toUserProfile(freshSnap);
};

const getAvailability = async (req, res) => {
  try {
    const { speciality, docId, date, days } = req.query || {};
    const db = getDb();

    await sweepExpiredOnlineBookings(docId ? { docId: String(docId) } : {});

    let doctorDocs = [];
    if (docId) {
      const snap = await db
        .collection(COLLECTIONS.DOCTORS)
        .doc(String(docId))
        .get();
      if (snap.exists && snap.data()?.available) {
        doctorDocs = [snap];
      }
    } else {
      const snap = await db
        .collection(COLLECTIONS.DOCTORS)
        .where("available", "==", true)
        .get();
      doctorDocs = snap.docs;
    }

    if (speciality) {
      const targetSpec = String(speciality).trim().toLowerCase();
      doctorDocs = doctorDocs.filter((d) =>
        String(d.data()?.speciality || "")
          .toLowerCase()
          .includes(targetSpec)
      );
    }

    const now = new Date();
    const targetDates = [];

    if (date) {
      const normalized = normalizeSlotDate(String(date));
      const parts = normalized.split("-").map(Number);
      if (parts.length !== 3 || parts.some(Number.isNaN)) {
        return res
          .status(400)
          .json({ success: false, message: "Invalid date format (YYYY-M-D)" });
      }
      targetDates.push(new Date(parts[0], parts[1] - 1, parts[2]));
    } else {
      const parsedDays = Math.min(Math.max(Number(days) || 7, 1), 14);
      for (let i = 0; i < parsedDays; i++) {
        const d = new Date(now);
        d.setDate(now.getDate() + i);
        targetDates.push(d);
      }
    }

    const doctors = doctorDocs.map((snap) => {
      const data = snap.data() || {};
      const openSlots = {};
      for (const targetDate of targetDates) {
        const { slotDateKey, open } = buildOpenSlotsForDate(
          targetDate,
          data.slots_booked,
          now
        );
        if (open.length > 0) {
          openSlots[slotDateKey] = open;
        }
      }

      return {
        _id: snap.id,
        id: snap.id,
        name: data.name,
        speciality: data.speciality,
        degree: data.degree,
        experience: data.experience,
        fees: data.fees,
        address: data.address,
        available: data.available,
        openSlots,
      };
    });

    return res.json({ success: true, doctors });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const voiceBookAppointment = async (req, res) => {
  try {
    const {
      patientName,
      patientEmail,
      patientPhone,
      docId,
      doctorName,
      slotDate: rawSlotDate,
      slotTime,
      paymentMethod = "cash",
      conversationId = "",
      intakeSummary,
    } = req.body || {};

    if (!patientEmail || !validator.isEmail(String(patientEmail).trim())) {
      return res
        .status(400)
        .json({ success: false, message: "Valid patientEmail is required" });
    }
    if (!rawSlotDate || !slotTime) {
      return res
        .status(400)
        .json({ success: false, message: "slotDate and slotTime are required" });
    }
    if (!["online", "cash"].includes(paymentMethod)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid payment method" });
    }

    const db = getDb();
    let resolvedDocId = docId ? String(docId).trim() : "";

    if (!resolvedDocId && doctorName) {
      const targetName = String(doctorName).trim().toLowerCase();
      const doctorsSnap = await db.collection(COLLECTIONS.DOCTORS).get();
      const matched = doctorsSnap.docs.find((d) =>
        String(d.data()?.name || "")
          .toLowerCase()
          .includes(targetName)
      );
      if (matched) {
        resolvedDocId = matched.id;
      }
    }

    if (!resolvedDocId) {
      return res
        .status(400)
        .json({ success: false, message: "Doctor not specified or not found" });
    }

    const slotDate = normalizeSlotDate(String(rawSlotDate));
    const cleanSlotTime = String(slotTime).trim();

    await sweepExpiredOnlineBookings({ docId: resolvedDocId });

    const patientProfile = await findOrCreateVoicePatient({
      name: patientName,
      email: String(patientEmail),
      phone: patientPhone,
    });

    const docRef = db.collection(COLLECTIONS.DOCTORS).doc(resolvedDocId);
    const lockRef = db
      .collection(COLLECTIONS.SLOT_LOCKS)
      .doc(buildSlotLockId(resolvedDocId, slotDate, cleanSlotTime));
    const apptRef = db.collection(COLLECTIONS.APPOINTMENTS).doc();

    const booked = await db.runTransaction(async (tx) => {
      const [docSnap, lockSnap] = await Promise.all([
        tx.get(docRef),
        tx.get(lockRef),
      ]);

      if (!docSnap.exists) {
        throw createHttpError(404, "Doctor not found");
      }

      const rawDoc = docSnap.data() || {};
      if (!rawDoc.available) {
        throw createHttpError(409, "Doctor is not available");
      }

      const slotsBooked = { ...(rawDoc.slots_booked || {}) };
      const bookedForDay = Array.isArray(slotsBooked[slotDate])
        ? [...slotsBooked[slotDate]]
        : [];

      if (lockSnap.exists || bookedForDay.includes(cleanSlotTime)) {
        throw createHttpError(409, "Slot not available");
      }

      const docSnapshot = { ...rawDoc, _id: docSnap.id, id: docSnap.id };
      delete docSnapshot.slots_booked;
      delete docSnapshot.password;

      const now = Timestamp.now();
      const paymentExpiresAt =
        paymentMethod === "online"
          ? Timestamp.fromMillis(Date.now() + ONLINE_PAYMENT_TTL_MS)
          : undefined;

      bookedForDay.push(cleanSlotTime);
      slotsBooked[slotDate] = bookedForDay;

      tx.create(lockRef, {
        docId: resolvedDocId,
        slotDate,
        slotTime: cleanSlotTime,
        appointmentId: apptRef.id,
        userId: patientProfile.id,
        createdAt: now,
      });

      tx.update(docRef, {
        slots_booked: slotsBooked,
        updatedAt: now,
      });

      const payload = {
        userId: patientProfile.id,
        docId: resolvedDocId,
        userData: patientProfile,
        docData: docSnapshot,
        amount: Number(rawDoc.fees),
        slotDate,
        slotTime: cleanSlotTime,
        date: Date.now(),
        cancelled: false,
        payment: false,
        isCompleted: false,
        paymentMethod,
        bookedVia: "voice",
        conversationId: String(conversationId || "").trim(),
        callRecordingUrl: "",
        callTranscript: "",
        intakeSummary: normalizeIntakeSummary(intakeSummary),
        createdAt: now,
        updatedAt: now,
      };

      if (paymentExpiresAt) {
        payload.paymentExpiresAt = paymentExpiresAt;
      }

      tx.set(apptRef, payload);
      return {
        appointmentId: apptRef.id,
        amount: payload.amount,
        doctorName: rawDoc.name,
        doctorEmail: rawDoc.email || "",
      };
    });

    let paymentUrl = null;
    if (paymentMethod === "online" && isSquareConfigured()) {
      const frontendOrigin = (process.env.FRONTEND_URL || "").trim().replace(/\/+$/, "");
      const callbackUrl =
        process.env.PAYMENT_CALLBACK_URL ||
        (frontendOrigin
          ? `${frontendOrigin}/payment-success`
          : "https://docport-eta.vercel.app/payment-success");

      const checkout = await createSquareCheckoutLink({
        appointmentId: booked.appointmentId,
        amountGbp: booked.amount,
        description: `Consultation with ${booked.doctorName || "DocPort Doctor"}`,
        patientEmail: patientProfile.email,
        callbackUrl,
      });

      paymentUrl = checkout.url;
      await apptRef.update({
        squareOrderId: checkout.orderId,
        squarePaymentLinkId: checkout.paymentLinkId,
        paymentProvider: "square",
        updatedAt: Timestamp.now(),
      });
    }

    const createdSnap = await apptRef.get();

    return res.json({
      success: true,
      appointmentId: booked.appointmentId,
      appointment: serializeDoc(createdSnap),
      paymentUrl,
      message:
        paymentMethod === "online"
          ? "Appointment reserved. Please complete payment within 15 minutes."
          : "Appointment Booked Successfully",
    });
  } catch (error) {
    if (error?.status) {
      return res
        .status(error.status)
        .json({ success: false, message: error.message });
    }
    if (error?.code === 6 || error?.code === "already-exists") {
      return res
        .status(409)
        .json({ success: false, message: "Slot not available" });
    }
    console.log(error?.response?.data || error);
    return res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const voiceCancelAppointment = async (req, res) => {
  try {
    const { appointmentId, conversationId, patientEmail } = req.body || {};
    const db = getDb();

    let resolvedId = appointmentId ? String(appointmentId).trim() : "";

    if (!resolvedId && conversationId) {
      const snap = await db
        .collection(COLLECTIONS.APPOINTMENTS)
        .where("conversationId", "==", String(conversationId).trim())
        .get();
      const active = snap.docs
        .map(serializeDoc)
        .filter((a) => !a.cancelled)
        .sort((a, b) => (b.date || 0) - (a.date || 0));
      if (active.length > 0) {
        resolvedId = active[0].id;
      }
    }

    if (!resolvedId && patientEmail) {
      const normalizedEmail = String(patientEmail).trim().toLowerCase();
      const snap = await db
        .collection(COLLECTIONS.APPOINTMENTS)
        .where("cancelled", "==", false)
        .get();
      const active = snap.docs
        .map(serializeDoc)
        .filter(
          (a) =>
            !a.isCompleted &&
            String(a.userData?.email || "").toLowerCase() === normalizedEmail
        )
        .sort((a, b) => (b.date || 0) - (a.date || 0));
      if (active.length > 0) {
        resolvedId = active[0].id;
      }
    }

    if (!resolvedId) {
      return res
        .status(404)
        .json({ success: false, message: "Appointment not found" });
    }

    const normalizedEmail = patientEmail
      ? String(patientEmail).trim().toLowerCase()
      : null;

    await releaseSlotAndCancelAppointment(db, resolvedId, (apptData) => {
      if (
        normalizedEmail &&
        String(apptData.userData?.email || "").toLowerCase() !== normalizedEmail
      ) {
        throw createHttpError(403, "Patient email does not match appointment");
      }
    });

    return res.json({
      success: true,
      appointmentId: resolvedId,
      message: "Appointment Cancelled",
    });
  } catch (error) {
    if (error?.status) {
      return res
        .status(error.status)
        .json({ success: false, message: error.message });
    }
    console.log(error);
    return res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const attachCallRecord = async (req, res) => {
  try {
    const {
      appointmentId,
      conversationId,
      callRecordingUrl,
      callTranscript,
      intakeSummary,
    } = req.body || {};

    if (!appointmentId && !conversationId) {
      return res.status(400).json({
        success: false,
        message: "appointmentId or conversationId is required",
      });
    }

    const db = getDb();
    let apptSnap = null;

    if (appointmentId) {
      const snap = await db
        .collection(COLLECTIONS.APPOINTMENTS)
        .doc(String(appointmentId).trim())
        .get();
      if (snap.exists) {
        apptSnap = snap;
      }
    }

    if (!apptSnap && conversationId) {
      const querySnap = await db
        .collection(COLLECTIONS.APPOINTMENTS)
        .where("conversationId", "==", String(conversationId).trim())
        .get();
      if (!querySnap.empty) {
        const sorted = [...querySnap.docs].sort(
          (a, b) => (b.data()?.date || 0) - (a.data()?.date || 0)
        );
        apptSnap = sorted[0];
      }
    }

    if (!apptSnap) {
      return res
        .status(404)
        .json({ success: false, message: "Appointment not found" });
    }

    const updatePayload = {
      updatedAt: Timestamp.now(),
    };

    if (conversationId) {
      updatePayload.conversationId = String(conversationId).trim();
    }
    if (typeof callRecordingUrl === "string") {
      updatePayload.callRecordingUrl = callRecordingUrl.trim();
    }
    if (typeof callTranscript === "string") {
      updatePayload.callTranscript = callTranscript;
    }
    if (intakeSummary && typeof intakeSummary === "object") {
      updatePayload.intakeSummary = normalizeIntakeSummary(intakeSummary);
    }

    const apptRef = db.collection(COLLECTIONS.APPOINTMENTS).doc(apptSnap.id);
    await apptRef.update(updatePayload);

    const updatedSnap = await apptRef.get();
    const appointment = serializeDoc(updatedSnap);

    const [docSnap, userSnap] = await Promise.all([
      appointment.docId
        ? db.collection(COLLECTIONS.DOCTORS).doc(appointment.docId).get()
        : Promise.resolve(null),
      appointment.userId
        ? db.collection(COLLECTIONS.USERS).doc(appointment.userId).get()
        : Promise.resolve(null),
    ]);

    const doctorEmail =
      docSnap?.exists ? docSnap.data()?.email || "" : appointment.docData?.email || "";
    const patientEmail =
      appointment.userData?.email ||
      (userSnap?.exists ? userSnap.data()?.email || "" : "");

    return res.json({
      success: true,
      appointmentId: appointment.id,
      patientEmail,
      patientName: appointment.userData?.name || "",
      doctorEmail,
      doctorName: appointment.docData?.name || "",
      appointment,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const getUpcomingAppointments = async (req, res) => {
  try {
    const { hoursAhead, windowMinutes, date, docId } = req.query || {};
    const db = getDb();

    const snap = await db
      .collection(COLLECTIONS.APPOINTMENTS)
      .where("cancelled", "==", false)
      .get();

    const nowMs = Date.now();
    const targetDateKey = date ? normalizeSlotDate(String(date)) : null;
    const hoursNum =
      hoursAhead !== undefined && hoursAhead !== "" ? Number(hoursAhead) : null;
    const toleranceMs =
      windowMinutes !== undefined && windowMinutes !== ""
        ? Number(windowMinutes) * 60 * 1000
        : 60 * 60 * 1000;

    let appointments = snap.docs
      .map(serializeDoc)
      .filter((item) => !item.isCompleted);

    if (docId) {
      appointments = appointments.filter((item) => item.docId === String(docId));
    }

    if (targetDateKey) {
      appointments = appointments.filter(
        (item) => normalizeSlotDate(item.slotDate) === targetDateKey
      );
    } else if (hoursNum !== null && !Number.isNaN(hoursNum)) {
      const targetCenterMs = nowMs + hoursNum * 60 * 60 * 1000;
      const minMs = targetCenterMs - toleranceMs;
      const maxMs = targetCenterMs + toleranceMs;
      appointments = appointments.filter((item) => {
        const slotMs = parseSlotDateTimeMs(item.slotDate, item.slotTime);
        return slotMs !== null && slotMs >= minMs && slotMs <= maxMs;
      });
    } else {
      appointments = appointments.filter((item) => {
        const slotMs = parseSlotDateTimeMs(item.slotDate, item.slotTime);
        return slotMs === null || slotMs >= nowMs;
      });
    }

    appointments.sort((a, b) => {
      const aMs = parseSlotDateTimeMs(a.slotDate, a.slotTime) ?? a.date ?? 0;
      const bMs = parseSlotDateTimeMs(b.slotDate, b.slotTime) ?? b.date ?? 0;
      return aMs - bMs;
    });

    const uniqueDocIds = [...new Set(appointments.map((a) => a.docId).filter(Boolean))];
    const doctorEmailMap = new Map();
    await Promise.all(
      uniqueDocIds.map(async (id) => {
        const docSnap = await db.collection(COLLECTIONS.DOCTORS).doc(id).get();
        if (docSnap.exists) {
          doctorEmailMap.set(id, docSnap.data()?.email || "");
        }
      })
    );

    const enriched = appointments.map((item) => ({
      ...item,
      patientEmail: item.userData?.email || "",
      doctorEmail: doctorEmailMap.get(item.docId) || item.docData?.email || "",
    }));

    const byDoctorMap = new Map();
    for (const item of enriched) {
      if (!byDoctorMap.has(item.docId)) {
        byDoctorMap.set(item.docId, {
          docId: item.docId,
          doctorName: item.docData?.name || "",
          doctorEmail: item.doctorEmail,
          appointments: [],
        });
      }
      byDoctorMap.get(item.docId).appointments.push(item);
    }

    return res.json({
      success: true,
      count: enriched.length,
      appointments: enriched,
      byDoctor: [...byDoctorMap.values()],
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

export {
  getAvailability,
  voiceBookAppointment,
  voiceCancelAppointment,
  attachCallRecord,
  getUpcomingAppointments,
};
