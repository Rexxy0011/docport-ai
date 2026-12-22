import validator from "validator";
import { v2 as cloudinary } from "cloudinary";
import { getDb, getAuth, Timestamp } from "../config/firebaseAdmin.js";
import {
  COLLECTIONS,
  releaseSlotAndCancelAppointment,
  serializeDoc,
  toDoctorProfile,
} from "../utils/firestoreHelpers.js";
import {
  DEMO_SESSION_TTL_SECONDS,
  ensureDemoAdminAccount,
  isDemoAdminEnabled,
} from "../utils/demoAdmin.js";

const GENERIC_ERROR = "Something went wrong";

const demoAdminLogin = async (req, res) => {
  try {
    if (!isDemoAdminEnabled()) {
      return res.status(403).json({
        success: false,
        message: "Demo Admin mode is currently disabled.",
      });
    }

    const demoAdmin = await ensureDemoAdminAccount();
    const customToken = await getAuth().createCustomToken(demoAdmin.uid, {
      role: "admin",
      isDemo: true,
    });

    return res.json({
      success: true,
      customToken,
      expiresIn: DEMO_SESSION_TTL_SECONDS,
      isDemo: true,
      admin: demoAdmin,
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

const adminSession = async (req, res) => {
  return res.json({
    success: true,
    admin: {
      uid: req.auth.uid,
      email: req.auth.email,
      name: req.auth.name,
      role: req.auth.role,
      isDemo: Boolean(req.auth.isDemo),
    },
  });
};

const adminLogout = async (req, res) => {
  return res.json({ success: true, message: "Signed out" });
};

const addDoctor = async (req, res) => {
  let createdUid = null;

  try {
    const {
      name,
      email,
      password,
      speciality,
      degree,
      experience,
      about,
      fees,
      address,
    } = req.body || {};
    const imageFile = req.file;

    if (
      !name ||
      !email ||
      !password ||
      !speciality ||
      !degree ||
      !experience ||
      !about ||
      !fees ||
      !address ||
      !imageFile
    ) {
      return res
        .status(400)
        .json({ success: false, message: "Missing details" });
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (!validator.isEmail(normalizedEmail)) {
      return res
        .status(400)
        .json({ success: false, message: "Please enter a valid email" });
    }
    if (password.length < 8) {
      return res
        .status(400)
        .json({ success: false, message: "Please enter a strong password" });
    }

    let parsedAddress;
    try {
      parsedAddress =
        typeof address === "string" ? JSON.parse(address) : address;
    } catch {
      return res
        .status(400)
        .json({ success: false, message: "Invalid address format" });
    }

    const auth = getAuth();
    const db = getDb();

    try {
      await auth.getUserByEmail(normalizedEmail);
      return res
        .status(409)
        .json({ success: false, message: "Doctor email already registered" });
    } catch (lookupErr) {
      if (lookupErr?.code !== "auth/user-not-found") {
        throw lookupErr;
      }
    }

    const imageUpload = await cloudinary.uploader.upload(imageFile.path, {
      resource_type: "image",
    });

    const userRecord = await auth.createUser({
      email: normalizedEmail,
      password,
      displayName: name.trim(),
    });
    createdUid = userRecord.uid;

    await auth.setCustomUserClaims(createdUid, { role: "doctor" });

    const now = Timestamp.now();
    await db
      .collection(COLLECTIONS.DOCTORS)
      .doc(createdUid)
      .set({
        name: name.trim(),
        email: normalizedEmail,
        image: imageUpload.secure_url,
        speciality,
        degree,
        experience,
        about,
        available: true,
        fees: Number(fees),
        address: parsedAddress,
        date: Date.now(),
        slots_booked: {},
        createdAt: now,
        updatedAt: now,
      });

    return res.json({
      success: true,
      message: "Doctor Added",
      doctorId: createdUid,
    });
  } catch (error) {
    if (createdUid) {
      try {
        await getAuth().deleteUser(createdUid);
      } catch (rollbackErr) {
        console.log("Failed to rollback Auth user:", rollbackErr);
      }
    }
    console.log(error);
    return res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const allDoctors = async (req, res) => {
  try {
    const db = getDb();
    const snap = await db.collection(COLLECTIONS.DOCTORS).get();
    const doctors = snap.docs.map(toDoctorProfile);
    return res.json({ success: true, doctors });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const AppointmentsAdmin = async (req, res) => {
  try {
    const db = getDb();
    const snap = await db
      .collection(COLLECTIONS.APPOINTMENTS)
      .orderBy("date", "desc")
      .get();
    const appointments = snap.docs.map(serializeDoc);
    return res.json({ success: true, appointments });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

const appointmentCancel = async (req, res) => {
  try {
    const { appointmentId } = req.body || {};
    const db = getDb();

    await releaseSlotAndCancelAppointment(db, appointmentId);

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

const adminDashboard = async (req, res) => {
  try {
    const db = getDb();

    const [doctorsCount, usersCount, totalApptsCount, latestSnap] =
      await Promise.all([
        db.collection(COLLECTIONS.DOCTORS).count().get(),
        db.collection(COLLECTIONS.USERS).count().get(),
        db.collection(COLLECTIONS.APPOINTMENTS).count().get(),
        db
          .collection(COLLECTIONS.APPOINTMENTS)
          .orderBy("date", "desc")
          .limit(5)
          .get(),
      ]);

    const dashData = {
      doctors: doctorsCount.data().count,
      appointment: totalApptsCount.data().count,
      patients: usersCount.data().count,
      latestAppointments: latestSnap.docs.map(serializeDoc),
    };

    return res.json({ success: true, dashData });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ success: false, message: GENERIC_ERROR });
  }
};

export {
  demoAdminLogin,
  adminSession,
  adminLogout,
  addDoctor,
  allDoctors,
  AppointmentsAdmin,
  appointmentCancel,
  adminDashboard,
};
