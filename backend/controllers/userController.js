import { v2 as cloudinary } from "cloudinary";
import axios from "axios";
import {
  getDb,
  getAuth,
  FieldValue,
  Timestamp,
} from "../config/firebaseAdmin.js";
import sweepExpiredOnlineBookings from "../utils/sweepExpiredBookings.js";
import {
  COLLECTIONS,
  DEFAULT_USER_IMAGE,
  buildSlotLockId,
  createHttpError,
  releaseSlotAndCancelAppointment,
  serializeDoc,
  toMillis,
  toUserProfile,
} from "../utils/firestoreHelpers.js";

const GENERIC_ERROR = "Something went wrong";
// Window for the user to complete online payment before the slot is released.
const ONLINE_PAYMENT_TTL_MS = 15 * 60 * 1000;

const parseAddressField = (address) => {
  if (!address) return undefined;
  if (typeof address === "object") return address;
  try {
    return JSON.parse(address);
  } catch {
    return null;
  }
};

// Creates/syncs a patient profile document in Firestore and ensures the
// Firebase Auth user carries the trusted custom claim `{ role: "patient" }`.
// Protected by `verifyFirebaseToken` (not `requireRole`) so newly registered
// Firebase Auth users can bootstrap their profile immediately after sign-up.
const syncUserProfile = async (req, res) => {
  try {
    const uid = req.auth?.uid;
    if (!uid) {
      return res
        .status(401)
        .json({ success: false, message: "Not authorized" });
    }

    const auth = getAuth();
    const db = getDb();
    const userRecord = await auth.getUser(uid);
    const existingClaims = userRecord.customClaims || {};

    // Never downgrade an admin or doctor account into a patient.
    if (existingClaims.role && existingClaims.role !== "patient") {
      return res.status(403).json({
        success: false,
        message: "Staff accounts must sign in through the Admin/Doctor portal",
      });
    }

    if (existingClaims.role !== "patient") {
      await auth.setCustomUserClaims(uid, {
        ...existingClaims,
        role: "patient",
      });
    }

    const userRef = db.collection(COLLECTIONS.USERS).doc(uid);
    const existingSnap = await userRef.get();
    const email = (userRecord.email || req.auth.email || "").trim().toLowerCase();
    const providedName =
      typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const fallbackName = email ? email.split("@")[0] : "Patient";
    const resolvedName =
      providedName ||
      userRecord.displayName ||
      req.auth.name ||
      fallbackName;

    const now = Timestamp.now();

    if (!existingSnap.exists) {
      await userRef.set({
        name: resolvedName,
        email,
        image: userRecord.photoURL || DEFAULT_USER_IMAGE,
        address: { line1: "", line2: "" },
        gender: "Not Selected",
        dob: "Not Selected",
        phone: "000000000",
        role: "patient",
        createdAt: now,
        updatedAt: now,
      });
    } else if (
      providedName &&
      (!existingSnap.data()?.name ||
        existingSnap.data().name === "Patient" ||
        existingSnap.data().name === fallbackName)
    ) {
      await userRef.set(
        { name: providedName, updatedAt: now },
        { merge: true }
      );
    }

    const freshSnap = await userRef.get();
    return res.json({
      success: true,
      userData: toUserProfile(freshSnap),
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const getProfile = async (req, res) => {
  try {
    const userId = req.userId || req.auth?.uid || req.body?.userId;
    const db = getDb();
    const userRef = db.collection(COLLECTIONS.USERS).doc(userId);
    let userSnap = await userRef.get();

    if (!userSnap.exists) {
      const now = Timestamp.now();
      const email = (req.auth?.email || "").trim().toLowerCase();
      await userRef.set({
        name: req.auth?.name || (email ? email.split("@")[0] : "Patient"),
        email,
        image: DEFAULT_USER_IMAGE,
        address: { line1: "", line2: "" },
        gender: "Not Selected",
        dob: "Not Selected",
        phone: "000000000",
        role: "patient",
        createdAt: now,
        updatedAt: now,
      });
      userSnap = await userRef.get();
    }

    return res.json({ success: true, userData: toUserProfile(userSnap) });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const updateProfile = async (req, res) => {
  try {
    const userId = req.userId || req.auth?.uid || req.body?.userId;
    const { name, phone, address, dob, gender } = req.body || {};
    const imageFile = req.file;

    if (!name || !phone || !dob || !gender) {
      return res
        .status(400)
        .json({ success: false, message: "Data missing" });
    }

    const updatePayload = {
      name,
      phone,
      dob,
      gender,
      updatedAt: Timestamp.now(),
    };

    if (address) {
      const parsed = parseAddressField(address);
      if (parsed === null) {
        return res
          .status(400)
          .json({ success: false, message: "Invalid address format" });
      }
      updatePayload.address = parsed;
    }

    if (imageFile) {
      const imageUpload = await cloudinary.uploader.upload(imageFile.path, {
        resource_type: "image",
      });
      updatePayload.image = imageUpload.secure_url;
    }

    const db = getDb();
    await db
      .collection(COLLECTIONS.USERS)
      .doc(userId)
      .set(updatePayload, { merge: true });

    return res.json({ success: true, message: "Profile Updated" });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const bookAppointment = async (req, res) => {
  try {
    const userId = req.userId || req.auth?.uid || req.body?.userId;
    const { docId, slotDate, slotTime, paymentMethod } = req.body || {};

    if (!docId || !slotDate || !slotTime) {
      return res
        .status(400)
        .json({ success: false, message: "Missing booking details" });
    }
    if (!["online", "cash"].includes(paymentMethod)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid payment method" });
    }

    // Reclaim slots from abandoned online checkouts before checking availability.
    await sweepExpiredOnlineBookings({ docId });

    const db = getDb();
    const docRef = db.collection(COLLECTIONS.DOCTORS).doc(docId);
    const userRef = db.collection(COLLECTIONS.USERS).doc(userId);
    const lockRef = db
      .collection(COLLECTIONS.SLOT_LOCKS)
      .doc(buildSlotLockId(docId, slotDate, slotTime));
    const apptRef = db.collection(COLLECTIONS.APPOINTMENTS).doc();

    const appointmentId = await db.runTransaction(async (tx) => {
      const [docSnap, lockSnap, userSnap] = await Promise.all([
        tx.get(docRef),
        tx.get(lockRef),
        tx.get(userRef),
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

      if (lockSnap.exists || bookedForDay.includes(slotTime)) {
        throw createHttpError(409, "Slot not available");
      }

      const userData = userSnap.exists
        ? toUserProfile(userSnap)
        : {
            _id: userId,
            id: userId,
            name: req.auth?.name || "Patient",
            email: req.auth?.email || "",
            image: DEFAULT_USER_IMAGE,
            address: { line1: "", line2: "" },
            gender: "Not Selected",
            dob: "Not Selected",
            phone: "000000000",
          };

      const docSnapshot = { ...rawDoc, _id: docSnap.id, id: docSnap.id };
      delete docSnapshot.slots_booked;
      delete docSnapshot.password;

      const now = Timestamp.now();
      const paymentExpiresAt =
        paymentMethod === "online"
          ? Timestamp.fromMillis(Date.now() + ONLINE_PAYMENT_TTL_MS)
          : undefined;

      bookedForDay.push(slotTime);
      slotsBooked[slotDate] = bookedForDay;

      // Deterministic atomic lock prevents concurrent double-booking.
      tx.create(lockRef, {
        docId,
        slotDate,
        slotTime,
        appointmentId: apptRef.id,
        userId,
        createdAt: now,
      });

      tx.update(docRef, {
        slots_booked: slotsBooked,
        updatedAt: now,
      });

      const appointmentPayload = {
        userId,
        docId,
        userData,
        docData: docSnapshot,
        amount: Number(rawDoc.fees),
        slotDate,
        slotTime,
        date: Date.now(),
        cancelled: false,
        payment: false,
        isCompleted: false,
        paymentMethod,
        bookedVia: "web",
        createdAt: now,
        updatedAt: now,
      };
      if (paymentExpiresAt) {
        appointmentPayload.paymentExpiresAt = paymentExpiresAt;
      }

      tx.set(apptRef, appointmentPayload);
      return apptRef.id;
    });

    return res.json({
      success: true,
      appointmentId,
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
    // Firestore ALREADY_EXISTS (gRPC code 6) from tx.create race
    if (error?.code === 6 || error?.code === "already-exists") {
      return res
        .status(409)
        .json({ success: false, message: "Slot not available" });
    }
    console.log(error);
    return res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const listAppointment = async (req, res) => {
  try {
    const userId = req.userId || req.auth?.uid || req.body?.userId;
    const db = getDb();

    const snap = await db
      .collection(COLLECTIONS.APPOINTMENTS)
      .where("userId", "==", userId)
      .orderBy("date", "desc")
      .get();

    const appointments = snap.docs.map(serializeDoc);
    return res.json({ success: true, appointments });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const cancelAppointment = async (req, res) => {
  try {
    const userId = req.userId || req.auth?.uid || req.body?.userId;
    const { appointmentId } = req.body || {};
    const db = getDb();

    await releaseSlotAndCancelAppointment(db, appointmentId, (apptData) => {
      if (String(apptData.userId) !== String(userId)) {
        throw createHttpError(403, "Unauthorized action");
      }
    });

    return res.json({ success: true, message: "Appointment Cancelled" });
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

// ======================== PAYSTACK PAYMENT ========================

const initiatePayment = async (req, res) => {
  try {
    const userId = req.userId || req.auth?.uid || req.body?.userId;
    const { appointmentId } = req.body || {};

    if (!appointmentId) {
      return res
        .status(400)
        .json({ success: false, message: "Missing appointmentId" });
    }

    const db = getDb();
    const apptSnap = await db
      .collection(COLLECTIONS.APPOINTMENTS)
      .doc(appointmentId)
      .get();

    if (!apptSnap.exists) {
      return res
        .status(404)
        .json({ success: false, message: "Appointment not found" });
    }

    const appointment = apptSnap.data();
    if (String(appointment.userId) !== String(userId)) {
      return res
        .status(403)
        .json({ success: false, message: "Unauthorized action" });
    }
    if (appointment.cancelled) {
      return res
        .status(409)
        .json({ success: false, message: "Appointment is cancelled" });
    }
    if (appointment.payment) {
      return res
        .status(409)
        .json({ success: false, message: "Appointment already paid" });
    }
    if (appointment.paymentMethod !== "online") {
      return res.status(409).json({
        success: false,
        message: "This appointment is set to pay at visit",
      });
    }

    const expiresMs = toMillis(appointment.paymentExpiresAt);
    if (expiresMs !== null && expiresMs < Date.now()) {
      return res
        .status(409)
        .json({ success: false, message: "Payment window expired" });
    }

    const userSnap = await db.collection(COLLECTIONS.USERS).doc(userId).get();
    const email = userSnap.exists
      ? userSnap.data()?.email || req.auth?.email
      : req.auth?.email;

    if (!email) {
      return res
        .status(400)
        .json({ success: false, message: "User email missing" });
    }

    const callbackUrl =
      process.env.PAYMENT_CALLBACK_URL ||
      (req.headers.origin
        ? `${req.headers.origin}/payment-success`
        : "https://docport-eta.vercel.app/payment-success");

    const response = await axios.post(
      "https://api.paystack.co/transaction/initialize",
      {
        email,
        amount: Math.round(Number(appointment.amount) * 100), // paystack uses kobo
        metadata: { appointmentId: apptSnap.id },
        callback_url: callbackUrl,
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
          "Content-Type": "application/json",
        },
      }
    );

    return res.json({
      success: true,
      authorization_url: response.data.data.authorization_url,
    });
  } catch (error) {
    console.log(error.response?.data || error);
    return res
      .status(500)
      .json({ success: false, message: "Payment initialization failed" });
  }
};

const verifyPayment = async (req, res) => {
  try {
    const userId = req.userId || req.auth?.uid || req.body?.userId;
    const { reference } = req.body || {};

    if (!reference) {
      return res
        .status(400)
        .json({ success: false, message: "Missing payment reference" });
    }

    const response = await axios.get(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        headers: {
          Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
        },
      }
    );

    const data = response.data.data;
    if (data.status !== "success") {
      return res
        .status(402)
        .json({ success: false, message: "Payment not successful" });
    }

    const appointmentId = data.metadata?.appointmentId;
    if (!appointmentId) {
      return res
        .status(400)
        .json({ success: false, message: "Transaction missing appointment" });
    }

    const db = getDb();
    const apptRef = db.collection(COLLECTIONS.APPOINTMENTS).doc(appointmentId);
    const apptSnap = await apptRef.get();

    if (!apptSnap.exists) {
      return res
        .status(404)
        .json({ success: false, message: "Appointment not found" });
    }

    const appointment = apptSnap.data();
    if (String(appointment.userId) !== String(userId)) {
      return res
        .status(403)
        .json({ success: false, message: "Unauthorized action" });
    }

    // Confirm Paystack charged the expected amount (kobo).
    const expectedAmount = Math.round(Number(appointment.amount) * 100);
    if (Number(data.amount) !== expectedAmount) {
      return res
        .status(409)
        .json({ success: false, message: "Payment amount mismatch" });
    }

    if (!appointment.payment) {
      await apptRef.update({
        payment: true,
        paymentExpiresAt: FieldValue.delete(),
        updatedAt: Timestamp.now(),
      });
    }

    return res.json({
      success: true,
      message: "Payment verified successfully",
    });
  } catch (error) {
    console.log(error?.response?.data || error);
    return res
      .status(500)
      .json({ success: false, message: "Payment verification failed" });
  }
};

export {
  syncUserProfile,
  getProfile,
  updateProfile,
  bookAppointment,
  listAppointment,
  cancelAppointment,
  initiatePayment,
  verifyPayment,
};
