import crypto from "crypto";
import { getAuth, getDb } from "../config/firebaseAdmin.js";
import { COLLECTIONS } from "./firestoreHelpers.js";

export const DEMO_SESSION_TTL_SECONDS = 2 * 60 * 60;

export const DEMO_READ_ONLY_RESPONSE = {
  success: false,
  code: "DEMO_READ_ONLY",
  message: "Demo Admin mode is read-only. Changes are disabled.",
};

export const buildDemoReadOnlyResponse = (role) => ({
  success: false,
  code: "DEMO_READ_ONLY",
  message:
    role === "doctor"
      ? "Demo Clinician mode is read-only. Changes are disabled."
      : "Demo Admin mode is read-only. Changes are disabled.",
});

export const getDemoAdminEmail = () =>
  (process.env.DEMO_ADMIN_EMAIL || "demo-admin@docport.co.uk")
    .trim()
    .toLowerCase();

export const getDemoDoctorEmail = () =>
  (process.env.DEMO_DOCTOR_EMAIL || "demo-doctor@docport.co.uk")
    .trim()
    .toLowerCase();

export const getDemoShowcaseDoctorEmail = () =>
  (
    process.env.DEMO_SHOWCASE_DOCTOR_EMAIL || "alistair.macleod@docport.co.uk"
  )
    .trim()
    .toLowerCase();

export const isDemoAdminEnabled = () =>
  String(process.env.ENABLE_DEMO_ADMIN || "")
    .trim()
    .toLowerCase() === "true";

export const isDemoDoctorEnabled = () => {
  const explicit = String(process.env.ENABLE_DEMO_DOCTOR || "")
    .trim()
    .toLowerCase();
  if (explicit === "true") return true;
  if (explicit === "false") return false;
  return isDemoAdminEnabled();
};

export const isDemoAdminIdentity = ({ isDemo, email } = {}) => {
  if (isDemo === true) return true;
  if (!email) return false;
  const normalized = String(email).trim().toLowerCase();
  return (
    normalized === getDemoAdminEmail() || normalized === getDemoDoctorEmail()
  );
};

export const ensureDemoAdminAccount = async () => {
  const demoEmail = getDemoAdminEmail();
  const realAdminEmail = String(process.env.ADMIN_EMAIL || "")
    .trim()
    .toLowerCase();

  if (realAdminEmail && demoEmail === realAdminEmail) {
    const err = new Error("Demo admin email must differ from super-admin email");
    err.status = 500;
    throw err;
  }

  const auth = getAuth();
  let userRecord;

  try {
    userRecord = await auth.getUserByEmail(demoEmail);
  } catch (err) {
    if (err?.code !== "auth/user-not-found") {
      throw err;
    }
    userRecord = await auth.createUser({
      email: demoEmail,
      password: crypto.randomBytes(24).toString("hex"),
      displayName: "Demo Admin (Read-Only)",
    });
  }

  const existingClaims = userRecord.customClaims || {};
  if (existingClaims.role !== "admin" || existingClaims.isDemo !== true) {
    await auth.setCustomUserClaims(userRecord.uid, {
      role: "admin",
      isDemo: true,
    });
  }

  return {
    uid: userRecord.uid,
    email: demoEmail,
    name: userRecord.displayName || "Demo Admin (Read-Only)",
    role: "admin",
    isDemo: true,
  };
};

export const resolveShowcaseDoctor = async () => {
  const db = getDb();
  const preferredEmail = getDemoShowcaseDoctorEmail();
  const doctorsSnap = await db.collection(COLLECTIONS.DOCTORS).get();

  if (doctorsSnap.empty) {
    const err = new Error("No clinicians available for Demo Clinician preview.");
    err.status = 404;
    throw err;
  }

  const matched =
    doctorsSnap.docs.find(
      (snap) =>
        String(snap.data()?.email || "")
          .trim()
          .toLowerCase() === preferredEmail
    ) || doctorsSnap.docs[0];

  const data = matched.data() || {};
  return {
    docId: matched.id,
    name: data.name || "Demo Clinician",
    speciality: data.speciality || "",
    email: String(data.email || "")
      .trim()
      .toLowerCase(),
  };
};

export const ensureDemoDoctorAccount = async () => {
  const demoEmail = getDemoDoctorEmail();
  const realAdminEmail = String(process.env.ADMIN_EMAIL || "")
    .trim()
    .toLowerCase();
  const showcase = await resolveShowcaseDoctor();

  if (
    (realAdminEmail && demoEmail === realAdminEmail) ||
    (showcase.email && demoEmail === showcase.email)
  ) {
    const err = new Error(
      "Demo clinician email must differ from real clinician and admin emails"
    );
    err.status = 500;
    throw err;
  }

  const auth = getAuth();
  let userRecord;

  try {
    userRecord = await auth.getUserByEmail(demoEmail);
  } catch (err) {
    if (err?.code !== "auth/user-not-found") {
      throw err;
    }
    userRecord = await auth.createUser({
      email: demoEmail,
      password: crypto.randomBytes(24).toString("hex"),
      displayName: `${showcase.name} (Read-Only Demo)`,
    });
  }

  const existingClaims = userRecord.customClaims || {};
  if (
    existingClaims.role !== "doctor" ||
    existingClaims.isDemo !== true ||
    existingClaims.demoTargetDocId !== showcase.docId
  ) {
    await auth.setCustomUserClaims(userRecord.uid, {
      role: "doctor",
      isDemo: true,
      demoTargetDocId: showcase.docId,
    });
  }

  return {
    uid: userRecord.uid,
    docId: showcase.docId,
    email: demoEmail,
    name: showcase.name,
    speciality: showcase.speciality,
    role: "doctor",
    isDemo: true,
  };
};
