import { describe, it, expect, beforeEach, vi } from "vitest";
import express from "express";
import request from "supertest";
import path from "path";
import { fileURLToPath } from "url";
import { MockTimestamp } from "./mockFirebase.js";

process.env.SQUARE_ACCESS_TOKEN = "sq0atp-test-token";
process.env.SQUARE_LOCATION_ID = "LOC_TEST_UK";
process.env.SQUARE_ENVIRONMENT = "sandbox";

vi.mock("cloudinary", () => ({
  v2: {
    config: vi.fn(),
    uploader: {
      upload: vi
        .fn()
        .mockResolvedValue({ secure_url: "https://cdn.example.com/photo.png" }),
    },
  },
}));

const { default: userRouter } = await import("../routes/userRoute.js");
const { default: doctorRouter } = await import("../routes/doctorRoute.js");
const { default: adminRouter } = await import("../routes/adminRoute.js");
const { default: sweepExpiredOnlineBookings } = await import(
  "../utils/sweepExpiredBookings.js"
);
const { COLLECTIONS, buildSlotLockId } = await import(
  "../utils/firestoreHelpers.js"
);

const { db, auth, mintToken } = globalThis.__MOCK_FIREBASE__;

const buildApp = () => {
  const app = express();
  app.use(express.json());
  app.use("/api/user", userRouter);
  app.use("/api/doctor", doctorRouter);
  app.use("/api/admin", adminRouter);
  return app;
};

const seedDoctor = async (overrides = {}) => {
  const email =
    overrides.email || `dr${Date.now()}${Math.random()}@test.com`;
  const userRecord = await auth.createUser({
    email,
    password: "password1",
    displayName: overrides.name || "Dr. Test",
  });
  await auth.setCustomUserClaims(userRecord.uid, { role: "doctor" });

  const data = {
    name: "Dr. Test",
    email: email.toLowerCase(),
    image: "img",
    speciality: "General Physician",
    degree: "MBBS",
    experience: "3 Years",
    about: "test",
    available: true,
    fees: 500,
    address: { line1: "1", line2: "2" },
    date: Date.now(),
    slots_booked: {},
    ...overrides,
  };
  await db.collection(COLLECTIONS.DOCTORS).doc(userRecord.uid).set(data);
  return { _id: userRecord.uid, id: userRecord.uid, ...data };
};

const seedUser = async (overrides = {}) => {
  const email =
    overrides.email || `user${Date.now()}${Math.random()}@test.com`;
  const userRecord = await auth.createUser({
    email,
    password: "password1",
    displayName: overrides.name || "Test User",
  });
  await auth.setCustomUserClaims(userRecord.uid, { role: "patient" });

  const data = {
    name: "Test User",
    email: email.toLowerCase(),
    image: "avatar",
    address: { line1: "", line2: "" },
    gender: "Not Selected",
    dob: "Not Selected",
    phone: "000000000",
    role: "patient",
    ...overrides,
  };
  await db.collection(COLLECTIONS.USERS).doc(userRecord.uid).set(data);
  return { _id: userRecord.uid, id: userRecord.uid, ...data };
};

const patientToken = (uid, email = "patient@test.com") =>
  mintToken({ uid, email, role: "patient" });
const doctorToken = (uid, email = "doctor@test.com") =>
  mintToken({ uid, email, role: "doctor" });
const adminToken = (uid = "admin_1", email = "admin@docport.ai") =>
  mintToken({ uid, email, role: "admin" });

describe("bookAppointment — Firestore transaction + slotLocks race safety", () => {
  let app;
  beforeEach(() => {
    app = buildApp();
  });

  it("only lets one of two concurrent bookings win the same slot", async () => {
    const doctor = await seedDoctor();
    const userA = await seedUser();
    const userB = await seedUser();

    const body = {
      docId: doctor._id,
      slotDate: "2030-1-1",
      slotTime: "10:00",
      paymentMethod: "cash",
    };

    const [resA, resB] = await Promise.all([
      request(app)
        .post("/api/user/book-appointment")
        .set("Authorization", `Bearer ${patientToken(userA._id, userA.email)}`)
        .send(body),
      request(app)
        .post("/api/user/book-appointment")
        .set("Authorization", `Bearer ${patientToken(userB._id, userB.email)}`)
        .send(body),
    ]);

    const successes = [resA.body, resB.body].filter((b) => b.success).length;
    expect(successes).toBe(1);

    const apptsSnap = await db
      .collection(COLLECTIONS.APPOINTMENTS)
      .where("docId", "==", doctor._id)
      .get();
    expect(apptsSnap.docs).toHaveLength(1);

    const lockSnap = await db
      .collection(COLLECTIONS.SLOT_LOCKS)
      .doc(buildSlotLockId(doctor._id, "2030-1-1", "10:00"))
      .get();
    expect(lockSnap.exists).toBe(true);
  });

  it("rejects booking when doctor is unavailable", async () => {
    const doctor = await seedDoctor({ available: false });
    const user = await seedUser();

    const res = await request(app)
      .post("/api/user/book-appointment")
      .set("Authorization", `Bearer ${patientToken(user._id, user.email)}`)
      .send({
        docId: doctor._id,
        slotDate: "2030-1-1",
        slotTime: "10:00",
        paymentMethod: "cash",
      });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });
});

describe("initiatePayment & verifyPayment — Square UK trust boundary", () => {
  let app;
  beforeEach(() => {
    app = buildApp();
  });

  it("ignores client-supplied amount and sends server-stored GBP pence to Square", async () => {
    const axios = (await import("axios")).default;
    const spy = vi.spyOn(axios, "post").mockResolvedValue({
      data: {
        payment_link: {
          id: "plink_123",
          url: "https://square.link/u/test123",
          order_id: "sq_order_123",
        },
      },
    });

    const doctor = await seedDoctor({ fees: 110 });
    const user = await seedUser();
    const apptRef = db.collection(COLLECTIONS.APPOINTMENTS).doc();
    await apptRef.set({
      userId: user._id,
      docId: doctor._id,
      slotDate: "2030-1-1",
      slotTime: "10:00",
      userData: { email: user.email },
      docData: { name: doctor.name, fees: 110 },
      amount: 110,
      date: Date.now(),
      cancelled: false,
      payment: false,
      isCompleted: false,
      paymentMethod: "online",
      paymentExpiresAt: MockTimestamp.fromMillis(Date.now() + 15 * 60 * 1000),
    });

    const res = await request(app)
      .post("/api/user/initiate-payment")
      .set("Authorization", `Bearer ${patientToken(user._id, user.email)}`)
      .send({ appointmentId: apptRef.id, amount: 1 });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.authorization_url).toBe("https://square.link/u/test123");
    expect(spy.mock.calls[0]?.[1]?.quick_pay?.price_money).toEqual({
      amount: 11000,
      currency: "GBP",
    });

    const stored = await apptRef.get();
    expect(stored.data().squareOrderId).toBe("sq_order_123");
    spy.mockRestore();
  });

  it("verifies Square GBP order tenders, marks paid, and clears paymentExpiresAt", async () => {
    const axios = (await import("axios")).default;
    const spy = vi.spyOn(axios, "get").mockResolvedValue({
      data: {
        order: {
          id: "sq_order_pay_1",
          state: "COMPLETED",
          tenders: [
            {
              id: "tender_1",
              payment_id: "pay_1",
              amount_money: { amount: 11000, currency: "GBP" },
            },
          ],
        },
      },
    });

    const doctor = await seedDoctor({ fees: 110 });
    const user = await seedUser();
    await db
      .collection(COLLECTIONS.APPOINTMENTS)
      .doc("appt_pay_1")
      .set({
        userId: user._id,
        docId: doctor._id,
        slotDate: "2030-1-1",
        slotTime: "10:00",
        userData: { email: user.email },
        docData: { fees: 110 },
        amount: 110,
        squareOrderId: "sq_order_pay_1",
        date: Date.now(),
        cancelled: false,
        payment: false,
        isCompleted: false,
        paymentMethod: "online",
        paymentExpiresAt: MockTimestamp.fromMillis(Date.now() + 15 * 60 * 1000),
      });

    const res = await request(app)
      .post("/api/user/verify-payment")
      .set("Authorization", `Bearer ${patientToken(user._id, user.email)}`)
      .send({ appointmentId: "appt_pay_1" });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const updated = await db
      .collection(COLLECTIONS.APPOINTMENTS)
      .doc("appt_pay_1")
      .get();
    expect(updated.data().payment).toBe(true);
    expect(updated.data().paymentProvider).toBe("square");
    expect(updated.data().paymentExpiresAt).toBeUndefined();
    spy.mockRestore();
  });
});

describe("expired online bookings — lazy sweep", () => {
  let app;
  beforeEach(() => {
    app = buildApp();
  });

  it("releases the slot and slotLock so a second user can book it", async () => {
    const userA = await seedUser();
    const userB = await seedUser();
    const doctor = await seedDoctor({
      slots_booked: { "2030-1-1": ["10:00"] },
    });

    const apptRef = db.collection(COLLECTIONS.APPOINTMENTS).doc("appt_exp_1");
    await apptRef.set({
      userId: userA._id,
      docId: doctor._id,
      userData: { name: "a" },
      docData: { fees: 500 },
      amount: 500,
      slotDate: "2030-1-1",
      slotTime: "10:00",
      date: Date.now(),
      cancelled: false,
      payment: false,
      isCompleted: false,
      paymentMethod: "online",
      paymentExpiresAt: MockTimestamp.fromMillis(Date.now() - 1000),
    });

    await db
      .collection(COLLECTIONS.SLOT_LOCKS)
      .doc(buildSlotLockId(doctor._id, "2030-1-1", "10:00"))
      .set({
        docId: doctor._id,
        slotDate: "2030-1-1",
        slotTime: "10:00",
        appointmentId: apptRef.id,
      });

    const released = await sweepExpiredOnlineBookings();
    expect(released).toBe(1);

    const res = await request(app)
      .post("/api/user/book-appointment")
      .set("Authorization", `Bearer ${patientToken(userB._id, userB.email)}`)
      .send({
        docId: doctor._id,
        slotDate: "2030-1-1",
        slotTime: "10:00",
        paymentMethod: "cash",
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it("does not sweep cash bookings or unexpired online bookings", async () => {
    const user = await seedUser();
    const doctor = await seedDoctor();

    await db.collection(COLLECTIONS.APPOINTMENTS).doc().set({
      userId: user._id,
      docId: doctor._id,
      userData: { name: "a" },
      docData: { fees: 500 },
      amount: 500,
      slotDate: "2030-1-1",
      slotTime: "10:00",
      date: Date.now(),
      cancelled: false,
      payment: false,
      isCompleted: false,
      paymentMethod: "cash",
    });

    await db.collection(COLLECTIONS.APPOINTMENTS).doc().set({
      userId: user._id,
      docId: doctor._id,
      userData: { name: "b" },
      docData: { fees: 500 },
      amount: 500,
      slotDate: "2030-1-1",
      slotTime: "11:00",
      date: Date.now(),
      cancelled: false,
      payment: false,
      isCompleted: false,
      paymentMethod: "online",
      paymentExpiresAt: MockTimestamp.fromMillis(Date.now() + 60 * 1000),
    });

    const released = await sweepExpiredOnlineBookings();
    expect(released).toBe(0);
  });
});

describe("Firebase Auth claims, profile sync, role isolation, cancel & earnings", () => {
  let app;
  beforeEach(() => {
    app = buildApp();
  });

  it("bootstraps patient claim and Firestore profile on /sync-profile", async () => {
    const newUser = await auth.createUser({
      email: "newpatient@test.com",
      password: "password123",
      displayName: "New Patient",
    });

    const token = mintToken({
      uid: newUser.uid,
      email: newUser.email,
      name: "New Patient",
    });

    const res = await request(app)
      .post("/api/user/sync-profile")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "New Patient" });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.userData.email).toBe("newpatient@test.com");

    const authUserRecord = await auth.getUser(newUser.uid);
    expect(authUserRecord.customClaims.role).toBe("patient");
  });

  it("refuses to downgrade a doctor account on /sync-profile", async () => {
    const doc = await seedDoctor();
    const res = await request(app)
      .post("/api/user/sync-profile")
      .set("Authorization", `Bearer ${doctorToken(doc._id, doc.email)}`)
      .send({ name: "Hijack" });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    const authUserRecord = await auth.getUser(doc._id);
    expect(authUserRecord.customClaims.role).toBe("doctor");
  });

  it("persists multipart /update-profile edits when authUser runs before multer", async () => {
    const user = await seedUser();
    const res = await request(app)
      .post("/api/user/update-profile")
      .set("Authorization", `Bearer ${patientToken(user._id, user.email)}`)
      .field("name", "Updated Name")
      .field("phone", "08012345678")
      .field("dob", "1995-05-10")
      .field("gender", "Male")
      .field("address", JSON.stringify({ line1: "12 Main St", line2: "Lagos" }));

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const updated = await db.collection(COLLECTIONS.USERS).doc(user._id).get();
    expect(updated.data().name).toBe("Updated Name");
    expect(updated.data().phone).toBe("08012345678");
  });

  it("rejects a patient token on doctor and admin endpoints", async () => {
    const user = await seedUser();
    const token = patientToken(user._id, user.email);

    const docRes = await request(app)
      .get("/api/doctor/dashboard")
      .set("Authorization", `Bearer ${token}`);
    expect(docRes.status).toBe(403);
    expect(docRes.body.success).toBe(false);

    const adminRes = await request(app)
      .get("/api/admin/dashboard")
      .set("Authorization", `Bearer ${token}`);
    expect(adminRes.status).toBe(403);
    expect(adminRes.body.success).toBe(false);
  });

  it("releases slots_booked and slotLocks when a doctor cancels an appointment", async () => {
    const user = await seedUser();
    const doctor = await seedDoctor({
      slots_booked: { "2030-1-1": ["10:00"] },
    });

    const apptRef = db.collection(COLLECTIONS.APPOINTMENTS).doc("appt_cancel_1");
    await apptRef.set({
      userId: user._id,
      docId: doctor._id,
      userData: { name: user.name },
      docData: { fees: 500 },
      amount: 500,
      slotDate: "2030-1-1",
      slotTime: "10:00",
      date: Date.now(),
      cancelled: false,
      payment: false,
      isCompleted: false,
      paymentMethod: "cash",
    });

    const lockRef = db
      .collection(COLLECTIONS.SLOT_LOCKS)
      .doc(buildSlotLockId(doctor._id, "2030-1-1", "10:00"));
    await lockRef.set({
      docId: doctor._id,
      slotDate: "2030-1-1",
      slotTime: "10:00",
      appointmentId: apptRef.id,
    });

    const res = await request(app)
      .post("/api/doctor/cancel-appointment")
      .set("Authorization", `Bearer ${doctorToken(doctor._id, doctor.email)}`)
      .send({ appointmentId: apptRef.id });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const updatedDoc = await db
      .collection(COLLECTIONS.DOCTORS)
      .doc(doctor._id)
      .get();
    expect(updatedDoc.data().slots_booked["2030-1-1"]).not.toContain("10:00");

    const updatedLock = await lockRef.get();
    expect(updatedLock.exists).toBe(false);
  });

  it("excludes cancelled paid appointments from doctor earnings", async () => {
    const user = await seedUser();
    const doctor = await seedDoctor({ fees: 500 });

    await db.collection(COLLECTIONS.APPOINTMENTS).doc().set({
      userId: user._id,
      docId: doctor._id,
      userData: { name: user.name },
      docData: { fees: 500 },
      amount: 500,
      slotDate: "2030-1-1",
      slotTime: "10:00",
      date: Date.now(),
      payment: true,
      cancelled: true,
      isCompleted: false,
    });

    const res = await request(app)
      .get("/api/doctor/dashboard")
      .set("Authorization", `Bearer ${doctorToken(doctor._id, doctor.email)}`);

    expect(res.status).toBe(200);
    expect(res.body.dashData.earnings).toBe(0);
  });

  it("lets admin add a doctor in Firebase Auth + Firestore without storing password in Firestore", async () => {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const tinyPng = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      "base64"
    );

    const res = await request(app)
      .post("/api/admin/add-doctor")
      .set("Authorization", `Bearer ${adminToken()}`)
      .field("name", "Dr. Ada Lovelace")
      .field("email", "Ada.Lovelace@Docport.AI")
      .field("password", "Docport123")
      .field("speciality", "Neurologist")
      .field("degree", "MBBS")
      .field("experience", "5 Years")
      .field("about", "Experienced neurologist")
      .field("fees", "9000")
      .field("address", JSON.stringify({ line1: "10 Ikoyi", line2: "Lagos" }))
      .attach("image", tinyPng, { filename: "doc.png", contentType: "image/png" });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.doctorId).toBeTruthy();

    const authUser = await auth.getUserByEmail("ada.lovelace@docport.ai");
    expect(authUser.customClaims.role).toBe("doctor");

    const docSnap = await db
      .collection(COLLECTIONS.DOCTORS)
      .doc(res.body.doctorId)
      .get();
    expect(docSnap.exists).toBe(true);
    expect(docSnap.data().password).toBeUndefined();
    expect(docSnap.data().email).toBe("ada.lovelace@docport.ai");

    // Duplicate email rejected
    const dupRes = await request(app)
      .post("/api/admin/add-doctor")
      .set("Authorization", `Bearer ${adminToken()}`)
      .field("name", "Dr. Duplicate")
      .field("email", "ada.lovelace@docport.ai")
      .field("password", "Docport123")
      .field("speciality", "Neurologist")
      .field("degree", "MBBS")
      .field("experience", "5 Years")
      .field("about", "Dup")
      .field("fees", "9000")
      .field("address", JSON.stringify({ line1: "10 Ikoyi", line2: "Lagos" }))
      .attach("image", tinyPng, { filename: "doc.png", contentType: "image/png" });

    expect(dupRes.status).toBe(409);
    expect(dupRes.body.success).toBe(false);
    void __dirname;
  });
});
