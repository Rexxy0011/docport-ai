import { getAuth, getDb, Timestamp } from "../config/firebaseAdmin.js";
import sweepExpiredOnlineBookings from "../utils/sweepExpiredBookings.js";
import {
  COLLECTIONS,
  createHttpError,
  releaseSlotAndCancelAppointment,
  serializeDoc,
  toDoctorProfile,
  toPublicDoctor,
} from "../utils/firestoreHelpers.js";
import {
  DEMO_SESSION_TTL_SECONDS,
  ensureDemoDoctorAccount,
  isDemoDoctorEnabled,
} from "../utils/demoAdmin.js";

const GENERIC_ERROR = "Something went wrong";

const demoDoctorLogin = async (req, res) => {
  try {
    if (!isDemoDoctorEnabled()) {
      return res.status(403).json({
        success: false,
        message: "Demo Clinician mode is currently disabled.",
      });
    }

    const demoDoctor = await ensureDemoDoctorAccount();
    const customToken = await getAuth().createCustomToken(demoDoctor.uid, {
      role: "doctor",
      isDemo: true,
      demoTargetDocId: demoDoctor.docId,
    });

    return res.json({
      success: true,
      customToken,
      expiresIn: DEMO_SESSION_TTL_SECONDS,
      isDemo: true,
      doctor: demoDoctor,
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

const doctorSession = async (req, res) => {
  return res.json({
    success: true,
    doctor: {
      uid: req.auth.uid,
      docId: req.docId || req.auth.uid,
      email: req.auth.email,
      name: req.auth.name,
      role: req.auth.role,
      isDemo: Boolean(req.auth.isDemo),
    },
  });
};

const doctorLogout = async (req, res) => {
  return res.json({ success: true, message: "Signed out" });
};

const changeAvailability = async (req, res) => {
  try {
    const { docId } = req.body || {};
    if (!docId) {
      return res
        .status(400)
        .json({ success: false, message: "Missing docId" });
    }

    const db = getDb();
    const docRef = db.collection(COLLECTIONS.DOCTORS).doc(docId);
    const docSnap = await docRef.get();

    if (!docSnap.exists) {
      return res
        .status(404)
        .json({ success: false, message: "Doctor not found" });
    }

    await docRef.update({
      available: !docSnap.data().available,
      updatedAt: Timestamp.now(),
    });

    return res.json({ success: true, message: "Availability Changed" });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const doctorList = async (req, res) => {
  try {
    await sweepExpiredOnlineBookings();
    const db = getDb();
    const snap = await db.collection(COLLECTIONS.DOCTORS).get();
    const doctors = snap.docs.map(toPublicDoctor);

    return res.json({ success: true, doctors });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const appointmentsDoctor = async (req, res) => {
  try {
    const docId = req.docId || req.auth?.uid || req.body?.docId;
    const db = getDb();

    const snap = await db
      .collection(COLLECTIONS.APPOINTMENTS)
      .where("docId", "==", docId)
      .orderBy("date", "desc")
      .get();

    const appointments = snap.docs.map(serializeDoc);
    return res.json({ success: true, appointments });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const appointmentComplete = async (req, res) => {
  try {
    const docId = req.docId || req.auth?.uid || req.body?.docId;
    const { appointmentId } = req.body || {};
    if (!appointmentId) {
      return res
        .status(400)
        .json({ success: false, message: "Missing appointmentId" });
    }

    const db = getDb();
    const apptRef = db.collection(COLLECTIONS.APPOINTMENTS).doc(appointmentId);
    const apptSnap = await apptRef.get();

    if (!apptSnap.exists || String(apptSnap.data().docId) !== String(docId)) {
      return res
        .status(403)
        .json({ success: false, message: "Mark failed" });
    }

    await apptRef.update({
      isCompleted: true,
      updatedAt: Timestamp.now(),
    });

    return res.json({ success: true, message: "Appointment completed" });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const appointmentCancel = async (req, res) => {
  try {
    const docId = req.docId || req.auth?.uid || req.body?.docId;
    const { appointmentId } = req.body || {};
    const db = getDb();

    await releaseSlotAndCancelAppointment(db, appointmentId, (apptData) => {
      if (String(apptData.docId) !== String(docId)) {
        throw createHttpError(403, "Cancellation Failed");
      }
    });

    return res.json({ success: true, message: "Appointment cancelled" });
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

const doctorDashboard = async (req, res) => {
  try {
    const docId = req.docId || req.auth?.uid || req.body?.docId;
    const db = getDb();

    const snap = await db
      .collection(COLLECTIONS.APPOINTMENTS)
      .where("docId", "==", docId)
      .orderBy("date", "desc")
      .get();

    const appointments = snap.docs.map(serializeDoc);

    let earnings = 0;
    const patients = new Set();

    appointments.forEach((item) => {
      if (!item.cancelled && (item.isCompleted || item.payment)) {
        earnings += Number(item.amount) || 0;
      }
      if (item.userId) {
        patients.add(item.userId);
      }
    });

    const dashData = {
      earnings,
      appointments: appointments.length,
      patients: patients.size,
      latestAppointments: appointments.slice(0, 5),
    };

    return res.json({ success: true, dashData });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const doctorProfile = async (req, res) => {
  try {
    const docId = req.docId || req.auth?.uid || req.body?.docId;
    const db = getDb();

    const docSnap = await db.collection(COLLECTIONS.DOCTORS).doc(docId).get();
    if (!docSnap.exists) {
      return res
        .status(404)
        .json({ success: false, message: "Doctor not found" });
    }

    return res.json({ success: true, profileData: toDoctorProfile(docSnap) });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const updateDoctorProfile = async (req, res) => {
  try {
    const docId = req.docId || req.auth?.uid || req.body?.docId;
    const { fees, address, available } = req.body || {};

    const db = getDb();
    await db
      .collection(COLLECTIONS.DOCTORS)
      .doc(docId)
      .update({
        fees: Number(fees),
        address,
        available: Boolean(available),
        updatedAt: Timestamp.now(),
      });

    return res.json({ success: true, message: "Profile Updated Successfully" });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

export {
  demoDoctorLogin,
  doctorSession,
  doctorLogout,
  changeAvailability,
  doctorList,
  appointmentsDoctor,
  appointmentComplete,
  appointmentCancel,
  doctorDashboard,
  doctorProfile,
  updateDoctorProfile,
};
