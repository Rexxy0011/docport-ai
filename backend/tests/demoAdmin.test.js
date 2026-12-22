import { describe, it, expect, beforeEach, vi } from "vitest";
import express from "express";
import request from "supertest";

process.env.ENABLE_DEMO_ADMIN = "true";
process.env.ADMIN_EMAIL = "admin@docport.com";
process.env.DEMO_ADMIN_EMAIL = "demo-admin@docport.co.uk";

const cloudinaryUploadMock = vi
  .fn()
  .mockResolvedValue({ secure_url: "https://cdn.example.com/photo.png" });

vi.mock("cloudinary", () => ({
  v2: {
    config: vi.fn(),
    uploader: {
      upload: cloudinaryUploadMock,
    },
  },
}));

const { default: adminRouter } = await import("../routes/adminRoute.js");
const { default: userRouter } = await import("../routes/userRoute.js");
const { default: doctorRouter } = await import("../routes/doctorRoute.js");
const { COLLECTIONS } = await import("../utils/firestoreHelpers.js");

const { db, auth, mintToken } = globalThis.__MOCK_FIREBASE__;

const buildApp = () => {
  const app = express();
  app.use(express.json());
  app.use("/api/admin", adminRouter);
  app.use("/api/user", userRouter);
  app.use("/api/doctor", doctorRouter);
  return app;
};

const seedDoctorAndAppointment = async () => {
  const docUser = await auth.createUser({
    email: "doctor@docport.co.uk",
    password: "password123",
    displayName: "Dr. Alistair MacLeod",
  });
  await auth.setCustomUserClaims(docUser.uid, { role: "doctor" });

  await db
    .collection(COLLECTIONS.DOCTORS)
    .doc(docUser.uid)
    .set({
      name: "Dr. Alistair MacLeod",
      email: "doctor@docport.co.uk",
      image: "/doctors/dr-alistair-macleod.jpg",
      speciality: "Neurologist",
      degree: "MBChB, FRCP (Neuro)",
      experience: "15 Years",
      about: "Consultant Neurologist",
      available: true,
      fees: 260,
      address: { line1: "23 Queen Square", line2: "London WC1N 3BG" },
      date: Date.now(),
      slots_booked: { "2030-5-10": ["10:00"] },
    });

  const apptRef = db.collection(COLLECTIONS.APPOINTMENTS).doc("appt_demo_1");
  await apptRef.set({
    userId: "patient_1",
    docId: docUser.uid,
    userData: { name: "Olivia Hart", email: "olivia@example.com" },
    docData: { name: "Dr. Alistair MacLeod", speciality: "Neurologist" },
    amount: 260,
    slotDate: "2030-5-10",
    slotTime: "10:00",
    date: Date.now(),
    cancelled: false,
    payment: false,
    isCompleted: false,
    paymentMethod: "cash",
    bookedVia: "voice",
  });

  return { doctorId: docUser.uid, appointmentId: apptRef.id };
};

describe("Read-Only Demo Admin Mode", () => {
  let app;

  beforeEach(() => {
    process.env.ENABLE_DEMO_ADMIN = "true";
    process.env.ADMIN_EMAIL = "admin@docport.com";
    process.env.DEMO_ADMIN_EMAIL = "demo-admin@docport.co.uk";
    cloudinaryUploadMock.mockClear();
    app = buildApp();
  });

  it("returns 403 on POST /api/admin/demo-login when ENABLE_DEMO_ADMIN is not true", async () => {
    process.env.ENABLE_DEMO_ADMIN = "false";

    const res = await request(app).post("/api/admin/demo-login");

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it("lazily creates a sandboxed demo admin without touching the real super-admin", async () => {
    const realAdmin = await auth.createUser({
      email: "admin@docport.com",
      password: "SuperSecretPassword1",
      displayName: "Super Admin",
    });
    await auth.setCustomUserClaims(realAdmin.uid, { role: "admin" });

    const res = await request(app).post("/api/admin/demo-login");

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.isDemo).toBe(true);
    expect(res.body.customToken).toBeTruthy();
    expect(res.body.admin.email).toBe("demo-admin@docport.co.uk");

    const demoRecord = await auth.getUserByEmail("demo-admin@docport.co.uk");
    expect(demoRecord.customClaims).toEqual({ role: "admin", isDemo: true });

    const realRecord = await auth.getUser(realAdmin.uid);
    expect(realRecord.customClaims).toEqual({ role: "admin" });
    expect(realRecord.uid).not.toBe(demoRecord.uid);
  });

  it("allows all read-only admin GET endpoints and safe logout for Demo Admin", async () => {
    await seedDoctorAndAppointment();

    const loginRes = await request(app).post("/api/admin/demo-login");
    const demoToken = loginRes.body.customToken;

    const [sessionRes, dashRes, docsRes, apptsRes, logoutRes] =
      await Promise.all([
        request(app)
          .get("/api/admin/session")
          .set("Authorization", `Bearer ${demoToken}`),
        request(app)
          .get("/api/admin/dashboard")
          .set("Authorization", `Bearer ${demoToken}`),
        request(app)
          .get("/api/admin/all-doctors")
          .set("Authorization", `Bearer ${demoToken}`),
        request(app)
          .get("/api/admin/appointments")
          .set("Authorization", `Bearer ${demoToken}`),
        request(app)
          .post("/api/admin/logout")
          .set("Authorization", `Bearer ${demoToken}`),
      ]);

    expect(sessionRes.status).toBe(200);
    expect(sessionRes.body.admin.isDemo).toBe(true);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.dashData.doctors).toBe(1);
    expect(docsRes.status).toBe(200);
    expect(docsRes.body.doctors).toHaveLength(1);
    expect(apptsRes.status).toBe(200);
    expect(apptsRes.body.appointments).toHaveLength(1);
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.success).toBe(true);
  });

  it("blocks all mutating requests (POST, PUT, PATCH, DELETE, uploads, shared routes) with 403 DEMO_READ_ONLY", async () => {
    const { doctorId, appointmentId } = await seedDoctorAndAppointment();
    const loginRes = await request(app).post("/api/admin/demo-login");
    const demoToken = loginRes.body.customToken;

    const tinyPng = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      "base64"
    );

    const addDocRes = await request(app)
      .post("/api/admin/add-doctor")
      .set("Authorization", `Bearer ${demoToken}`)
      .field("name", "Dr. Blocked")
      .field("email", "blocked@docport.co.uk")
      .field("password", "Docport123")
      .field("speciality", "Neurologist")
      .field("degree", "MBBS")
      .field("experience", "5 Years")
      .field("about", "Bio")
      .field("fees", "200")
      .field("address", JSON.stringify({ line1: "1 St", line2: "London" }))
      .attach("image", tinyPng, {
        filename: "doc.png",
        contentType: "image/png",
      });

    expect(addDocRes.status).toBe(403);
    expect(addDocRes.body).toEqual({
      success: false,
      code: "DEMO_READ_ONLY",
      message: "Demo Admin mode is read-only. Changes are disabled.",
    });
    expect(cloudinaryUploadMock).not.toHaveBeenCalled();

    const availRes = await request(app)
      .post("/api/admin/change-availability")
      .set("Authorization", `Bearer ${demoToken}`)
      .send({ docId: doctorId });
    expect(availRes.status).toBe(403);
    expect(availRes.body.code).toBe("DEMO_READ_ONLY");

    const cancelRes = await request(app)
      .post("/api/admin/cancel-appointment")
      .set("Authorization", `Bearer ${demoToken}`)
      .send({ appointmentId });
    expect(cancelRes.status).toBe(403);
    expect(cancelRes.body.code).toBe("DEMO_READ_ONLY");

    const putRes = await request(app)
      .put("/api/admin/dashboard")
      .set("Authorization", `Bearer ${demoToken}`)
      .send({});
    expect(putRes.status).toBe(403);
    expect(putRes.body.code).toBe("DEMO_READ_ONLY");

    const patchRes = await request(app)
      .patch("/api/admin/all-doctors")
      .set("Authorization", `Bearer ${demoToken}`)
      .send({});
    expect(patchRes.status).toBe(403);
    expect(patchRes.body.code).toBe("DEMO_READ_ONLY");

    const deleteRes = await request(app)
      .delete("/api/admin/appointments")
      .set("Authorization", `Bearer ${demoToken}`);
    expect(deleteRes.status).toBe(403);
    expect(deleteRes.body.code).toBe("DEMO_READ_ONLY");

    const syncRes = await request(app)
      .post("/api/user/sync-profile")
      .set("Authorization", `Bearer ${demoToken}`)
      .send({ name: "Hijack" });
    expect(syncRes.status).toBe(403);
    expect(syncRes.body.code).toBe("DEMO_READ_ONLY");

    const payRes = await request(app)
      .post("/api/user/initiate-payment")
      .set("Authorization", `Bearer ${demoToken}`)
      .send({ appointmentId });
    expect(payRes.status).toBe(403);
    expect(payRes.body.code).toBe("DEMO_READ_ONLY");

    const docSnap = await db.collection(COLLECTIONS.DOCTORS).doc(doctorId).get();
    expect(docSnap.data().available).toBe(true);
    const apptSnap = await db
      .collection(COLLECTIONS.APPOINTMENTS)
      .doc(appointmentId)
      .get();
    expect(apptSnap.data().cancelled).toBe(false);
  });

  it("rejects expired Demo Admin tokens older than 2 hours with 401", async () => {
    const expiredDemoToken = mintToken({
      uid: "demo_uid_old",
      email: "demo-admin@docport.co.uk",
      role: "admin",
      isDemo: true,
      auth_time: Math.floor(Date.now() / 1000) - 3 * 60 * 60,
    });

    const res = await request(app)
      .get("/api/admin/dashboard")
      .set("Authorization", `Bearer ${expiredDemoToken}`);

    expect(res.status).toBe(401);
    expect(res.body.code).toBe("DEMO_SESSION_EXPIRED");
  });

  it("keeps real super-admin mutations working with zero regressions", async () => {
    const { doctorId, appointmentId } = await seedDoctorAndAppointment();
    const realAdminToken = mintToken({
      uid: "real_admin_1",
      email: "admin@docport.com",
      role: "admin",
    });

    const availRes = await request(app)
      .post("/api/admin/change-availability")
      .set("Authorization", `Bearer ${realAdminToken}`)
      .send({ docId: doctorId });
    expect(availRes.status).toBe(200);
    expect(availRes.body.success).toBe(true);

    const docSnap = await db.collection(COLLECTIONS.DOCTORS).doc(doctorId).get();
    expect(docSnap.data().available).toBe(false);

    const cancelRes = await request(app)
      .post("/api/admin/cancel-appointment")
      .set("Authorization", `Bearer ${realAdminToken}`)
      .send({ appointmentId });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.success).toBe(true);

    const apptSnap = await db
      .collection(COLLECTIONS.APPOINTMENTS)
      .doc(appointmentId)
      .get();
    expect(apptSnap.data().cancelled).toBe(true);
  });
});

describe("Read-Only Demo Clinician Mode", () => {
  let app;

  beforeEach(() => {
    process.env.ENABLE_DEMO_ADMIN = "true";
    delete process.env.ENABLE_DEMO_DOCTOR;
    process.env.ADMIN_EMAIL = "admin@docport.com";
    process.env.DEMO_DOCTOR_EMAIL = "demo-doctor@docport.co.uk";
    process.env.DEMO_SHOWCASE_DOCTOR_EMAIL = "doctor@docport.co.uk";
    app = buildApp();
  });

  it("returns 403 on POST /api/doctor/demo-login when demo mode is disabled", async () => {
    process.env.ENABLE_DEMO_ADMIN = "false";
    await seedDoctorAndAppointment();

    const res = await request(app).post("/api/doctor/demo-login");

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it("creates a sandboxed demo clinician account without altering the real doctor or public catalog", async () => {
    const { doctorId } = await seedDoctorAndAppointment();

    const res = await request(app).post("/api/doctor/demo-login");

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.isDemo).toBe(true);
    expect(res.body.customToken).toBeTruthy();
    expect(res.body.doctor.docId).toBe(doctorId);
    expect(res.body.doctor.email).toBe("demo-doctor@docport.co.uk");

    const demoRecord = await auth.getUserByEmail("demo-doctor@docport.co.uk");
    expect(demoRecord.customClaims).toEqual({
      role: "doctor",
      isDemo: true,
      demoTargetDocId: doctorId,
    });
    expect(demoRecord.uid).not.toBe(doctorId);

    const realDocRecord = await auth.getUser(doctorId);
    expect(realDocRecord.customClaims).toEqual({ role: "doctor" });

    const listRes = await request(app).get("/api/doctor/list");
    expect(listRes.status).toBe(200);
    expect(listRes.body.doctors).toHaveLength(1);
  });

  it("allows all doctor read-only GET endpoints and safe logout for Demo Clinician", async () => {
    const { doctorId } = await seedDoctorAndAppointment();
    const loginRes = await request(app).post("/api/doctor/demo-login");
    const demoToken = loginRes.body.customToken;

    const [sessionRes, dashRes, apptsRes, profileRes, logoutRes] =
      await Promise.all([
        request(app)
          .get("/api/doctor/session")
          .set("Authorization", `Bearer ${demoToken}`),
        request(app)
          .get("/api/doctor/dashboard")
          .set("Authorization", `Bearer ${demoToken}`),
        request(app)
          .get("/api/doctor/appointments")
          .set("Authorization", `Bearer ${demoToken}`),
        request(app)
          .get("/api/doctor/profile")
          .set("Authorization", `Bearer ${demoToken}`),
        request(app)
          .post("/api/doctor/logout")
          .set("Authorization", `Bearer ${demoToken}`),
      ]);

    expect(sessionRes.status).toBe(200);
    expect(sessionRes.body.doctor.isDemo).toBe(true);
    expect(sessionRes.body.doctor.docId).toBe(doctorId);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.dashData.appointments).toBe(1);
    expect(apptsRes.status).toBe(200);
    expect(apptsRes.body.appointments).toHaveLength(1);
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.profileData.name).toBe("Dr. Alistair MacLeod");
    expect(logoutRes.status).toBe(200);
  });

  it("blocks all mutating doctor and cross-role endpoints with 403 DEMO_READ_ONLY", async () => {
    const { doctorId, appointmentId } = await seedDoctorAndAppointment();
    const loginRes = await request(app).post("/api/doctor/demo-login");
    const demoToken = loginRes.body.customToken;

    const completeRes = await request(app)
      .post("/api/doctor/complete-appointment")
      .set("Authorization", `Bearer ${demoToken}`)
      .send({ appointmentId });
    expect(completeRes.status).toBe(403);
    expect(completeRes.body).toEqual({
      success: false,
      code: "DEMO_READ_ONLY",
      message: "Demo Clinician mode is read-only. Changes are disabled.",
    });

    const cancelRes = await request(app)
      .post("/api/doctor/cancel-appointment")
      .set("Authorization", `Bearer ${demoToken}`)
      .send({ appointmentId });
    expect(cancelRes.status).toBe(403);
    expect(cancelRes.body.code).toBe("DEMO_READ_ONLY");

    const updateRes = await request(app)
      .post("/api/doctor/update-profile")
      .set("Authorization", `Bearer ${demoToken}`)
      .send({ fees: 999, available: false, address: { line1: "X", line2: "Y" } });
    expect(updateRes.status).toBe(403);
    expect(updateRes.body.code).toBe("DEMO_READ_ONLY");

    const patchRes = await request(app)
      .patch("/api/doctor/profile")
      .set("Authorization", `Bearer ${demoToken}`)
      .send({});
    expect(patchRes.status).toBe(403);
    expect(patchRes.body.code).toBe("DEMO_READ_ONLY");

    const adminMutRes = await request(app)
      .post("/api/admin/change-availability")
      .set("Authorization", `Bearer ${demoToken}`)
      .send({ docId: doctorId });
    expect(adminMutRes.status).toBe(403);
    expect(adminMutRes.body.code).toBe("DEMO_READ_ONLY");

    const docSnap = await db.collection(COLLECTIONS.DOCTORS).doc(doctorId).get();
    expect(docSnap.data().fees).toBe(260);
    expect(docSnap.data().available).toBe(true);
    const apptSnap = await db
      .collection(COLLECTIONS.APPOINTMENTS)
      .doc(appointmentId)
      .get();
    expect(apptSnap.data().isCompleted).toBe(false);
    expect(apptSnap.data().cancelled).toBe(false);
  });

  it("keeps real clinician login and mutations working with zero regressions", async () => {
    const { doctorId, appointmentId } = await seedDoctorAndAppointment();
    const realDoctorToken = mintToken({
      uid: doctorId,
      email: "doctor@docport.co.uk",
      role: "doctor",
    });

    const completeRes = await request(app)
      .post("/api/doctor/complete-appointment")
      .set("Authorization", `Bearer ${realDoctorToken}`)
      .send({ appointmentId });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.success).toBe(true);

    const updateRes = await request(app)
      .post("/api/doctor/update-profile")
      .set("Authorization", `Bearer ${realDoctorToken}`)
      .send({
        fees: 275,
        available: true,
        address: { line1: "23 Queen Square", line2: "London WC1N 3BG" },
      });
    expect(updateRes.status).toBe(200);

    const docSnap = await db.collection(COLLECTIONS.DOCTORS).doc(doctorId).get();
    expect(docSnap.data().fees).toBe(275);
  });
});
