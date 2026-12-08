import { describe, it, expect, beforeEach, vi } from "vitest";
import express from "express";
import bcrypt from "bcrypt";
import request from "supertest";
import jwt from "jsonwebtoken";

process.env.JWT_SECRET = "test-secret";
process.env.PAYSTACK_SECRET_KEY = "sk_test_xyz";

vi.mock("cloudinary", () => ({
  v2: {
    config: vi.fn(),
    uploader: { upload: vi.fn().mockResolvedValue({ secure_url: "x" }) },
  },
}));

const { default: userRouter } = await import("../routes/userRoute.js");
const { default: doctorRouter } = await import("../routes/doctorRoute.js");
const { default: doctorModel } = await import("../models/doctorModel.js");
const { default: userModel } = await import("../models/userModel.js");
const { default: appointmentModel } = await import(
  "../models/appointmentModel.js"
);

const buildApp = () => {
  const app = express();
  app.use(express.json());
  app.use("/api/user", userRouter);
  app.use("/api/doctor", doctorRouter);
  return app;
};

const seedDoctor = async (overrides = {}) =>
  doctorModel.create({
    name: "Dr. Test",
    email: `dr${Date.now()}${Math.random()}@test.com`,
    password: await bcrypt.hash("password1", 10),
    image: "img",
    speciality: "General Physician",
    degree: "MBBS",
    experience: "3 Years",
    about: "test",
    fees: 500,
    address: { line1: "1", line2: "2" },
    date: Date.now(),
    ...overrides,
  });

const seedUser = async () =>
  userModel.create({
    name: "Test User",
    email: `user${Date.now()}${Math.random()}@test.com`,
    password: await bcrypt.hash("password1", 10),
  });

const userToken = (id) =>
  jwt.sign({ id, role: "user" }, process.env.JWT_SECRET);
const doctorToken = (id) =>
  jwt.sign({ id, role: "doctor" }, process.env.JWT_SECRET);

describe("bookAppointment — race safety", () => {
  let app;
  beforeEach(() => {
    app = buildApp();
  });

  it("only lets one of two concurrent bookings win the same slot", async () => {
    const doctor = await seedDoctor();
    const userA = await seedUser();
    const userB = await seedUser();

    const body = {
      docId: String(doctor._id),
      slotDate: "2030-1-1",
      slotTime: "10:00",
      paymentMethod: "cash",
    };

    const [resA, resB] = await Promise.all([
      request(app)
        .post("/api/user/book-appointment")
        .set("Authorization", `Bearer ${userToken(userA._id)}`)
        .send(body),
      request(app)
        .post("/api/user/book-appointment")
        .set("Authorization", `Bearer ${userToken(userB._id)}`)
        .send(body),
    ]);

    const successes = [resA.body, resB.body].filter((b) => b.success).length;
    expect(successes).toBe(1);

    const appts = await appointmentModel.find({ docId: doctor._id });
    expect(appts).toHaveLength(1);
  });

  it("rejects booking when doctor is unavailable", async () => {
    const doctor = await seedDoctor({ available: false });
    const user = await seedUser();

    const res = await request(app)
      .post("/api/user/book-appointment")
      .set("Authorization", `Bearer ${userToken(user._id)}`)
      .send({
        docId: String(doctor._id),
        slotDate: "2030-1-1",
        slotTime: "10:00",
        paymentMethod: "cash",
      });

    expect(res.body.success).toBe(false);
  });
});

describe("doctor login — regression for inverted-logic bug", () => {
  let app;
  beforeEach(() => {
    app = buildApp();
  });

  it("issues a token on the correct password", async () => {
    const doc = await seedDoctor();
    const res = await request(app)
      .post("/api/doctor/login")
      .send({ email: doc.email, password: "password1" });
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeTruthy();
  });

  it("rejects the wrong password", async () => {
    const doc = await seedDoctor();
    const res = await request(app)
      .post("/api/doctor/login")
      .send({ email: doc.email, password: "wrong-password" });
    expect(res.body.success).toBe(false);
    expect(res.body.token).toBeUndefined();
  });
});

describe("initiatePayment — trust boundary", () => {
  let app;
  beforeEach(() => {
    app = buildApp();
    vi.resetModules();
  });

  it("ignores a client-supplied amount and uses the appointment's stored amount", async () => {
    // Spy on axios.post to intercept the Paystack call.
    const axios = (await import("axios")).default;
    const spy = vi.spyOn(axios, "post").mockResolvedValue({
      data: { data: { authorization_url: "https://paystack/redir" } },
    });

    const doctor = await seedDoctor({ fees: 500 });
    const user = await seedUser();
    const appointment = await appointmentModel.create({
      userId: user._id,
      docId: doctor._id,
      slotDate: "2030-1-1",
      slotTime: "10:00",
      userData: { email: user.email },
      docData: { fees: 500 },
      amount: 500,
      date: Date.now(),
      paymentMethod: "online",
      paymentExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
    });

    await request(app)
      .post("/api/user/initiate-payment")
      .set("Authorization", `Bearer ${userToken(user._id)}`)
      .send({ appointmentId: String(appointment._id), amount: 1 });

    // Server must use 500 * 100 (kobo), not 1 * 100.
    const call = spy.mock.calls[0];
    expect(call?.[1]?.amount).toBe(50000);
    spy.mockRestore();
  });
});

describe("expired online bookings — lazy sweep", () => {
  let app;
  beforeEach(() => {
    app = buildApp();
  });

  it("releases the slot so a second user can book it", async () => {
    const { default: sweep } = await import(
      "../utils/sweepExpiredBookings.js"
    );

    const userA = await seedUser();
    const userB = await seedUser();
    const doctor = await seedDoctor({
      slots_booked: { "2030-1-1": ["10:00"] },
    });

    // Create an expired online appointment holding the slot.
    await appointmentModel.create({
      userId: userA._id,
      docId: doctor._id,
      userData: { name: "a" },
      docData: { fees: 500 },
      amount: 500,
      slotDate: "2030-1-1",
      slotTime: "10:00",
      date: Date.now(),
      paymentMethod: "online",
      paymentExpiresAt: new Date(Date.now() - 1000),
    });

    const released = await sweep();
    expect(released).toBe(1);

    const res = await request(app)
      .post("/api/user/book-appointment")
      .set("Authorization", `Bearer ${userToken(userB._id)}`)
      .send({
        docId: String(doctor._id),
        slotDate: "2030-1-1",
        slotTime: "10:00",
        paymentMethod: "cash",
      });
    expect(res.body.success).toBe(true);
  });

  it("does not sweep cash bookings or unexpired online bookings", async () => {
    const { default: sweep } = await import(
      "../utils/sweepExpiredBookings.js"
    );

    const user = await seedUser();
    const doctor = await seedDoctor();

    await appointmentModel.create({
      userId: user._id,
      docId: doctor._id,
      userData: { name: "a" },
      docData: { fees: 500 },
      amount: 500,
      slotDate: "2030-1-1",
      slotTime: "10:00",
      date: Date.now(),
      paymentMethod: "cash",
    });
    await appointmentModel.create({
      userId: user._id,
      docId: doctor._id,
      userData: { name: "b" },
      docData: { fees: 500 },
      amount: 500,
      slotDate: "2030-1-1",
      slotTime: "11:00",
      date: Date.now(),
      paymentMethod: "online",
      paymentExpiresAt: new Date(Date.now() + 60 * 1000),
    });

    const released = await sweep();
    expect(released).toBe(0);
  });
});

describe("regression fixes — profile, role isolation, doctor cancel & earnings", () => {
  let app;
  beforeEach(() => {
    app = buildApp();
  });

  it("persists multipart /update-profile edits even when authUser runs before multer", async () => {
    const user = await seedUser();
    const res = await request(app)
      .post("/api/user/update-profile")
      .set("Authorization", `Bearer ${userToken(user._id)}`)
      .field("name", "Updated Name")
      .field("phone", "08012345678")
      .field("dob", "1995-05-10")
      .field("gender", "Male")
      .field("address", JSON.stringify({ line1: "12 Main St", line2: "Lagos" }));

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const updated = await userModel.findById(user._id);
    expect(updated.name).toBe("Updated Name");
    expect(updated.phone).toBe("08012345678");
  });

  it("rejects a patient token on doctor endpoints", async () => {
    const user = await seedUser();
    const res = await request(app)
      .get("/api/doctor/dashboard")
      .set("Authorization", `Bearer ${userToken(user._id)}`);

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it("releases slots_booked when a doctor cancels an appointment", async () => {
    const user = await seedUser();
    const doctor = await seedDoctor({
      slots_booked: { "2030-1-1": ["10:00"] },
    });
    const appt = await appointmentModel.create({
      userId: user._id,
      docId: doctor._id,
      userData: { name: user.name },
      docData: { fees: 500 },
      amount: 500,
      slotDate: "2030-1-1",
      slotTime: "10:00",
      date: Date.now(),
      paymentMethod: "cash",
    });

    const res = await request(app)
      .post("/api/doctor/cancel-appointment")
      .set("Authorization", `Bearer ${doctorToken(doctor._id)}`)
      .send({ appointmentId: String(appt._id) });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const updatedDoc = await doctorModel.findById(doctor._id);
    expect(updatedDoc.slots_booked["2030-1-1"]).not.toContain("10:00");
  });

  it("excludes cancelled paid appointments from doctor earnings", async () => {
    const user = await seedUser();
    const doctor = await seedDoctor({ fees: 500 });
    await appointmentModel.create({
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
    });

    const res = await request(app)
      .get("/api/doctor/dashboard")
      .set("Authorization", `Bearer ${doctorToken(doctor._id)}`);

    expect(res.status).toBe(200);
    expect(res.body.dashData.earnings).toBe(0);
  });
});

describe("forgot / reset password — 2-step 6-digit OTP flow", () => {
  let app;
  beforeEach(() => {
    app = buildApp();
  });

  it("generates a 6-digit OTP, resets the password, and prevents OTP reuse", async () => {
    const user = await seedUser();

    const forgotRes = await request(app)
      .post("/api/user/forgot-password")
      .send({ email: user.email });

    expect(forgotRes.status).toBe(200);
    expect(forgotRes.body.success).toBe(true);
    expect(forgotRes.body.devOtp).toMatch(/^\d{6}$/);

    // Wrong OTP is rejected.
    const badRes = await request(app)
      .post("/api/user/reset-password")
      .send({
        email: user.email,
        otp: "000000",
        newPassword: "newpassword1",
      });
    expect(badRes.body.success).toBe(false);

    // Valid OTP resets password and clears stored OTP.
    const resetRes = await request(app)
      .post("/api/user/reset-password")
      .send({
        email: user.email,
        otp: forgotRes.body.devOtp,
        newPassword: "newpassword1",
      });
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.success).toBe(true);

    // Login works with the new password.
    const loginRes = await request(app)
      .post("/api/user/login")
      .send({ email: user.email, password: "newpassword1" });
    expect(loginRes.body.success).toBe(true);

    // Same OTP cannot be reused.
    const reuseRes = await request(app)
      .post("/api/user/reset-password")
      .send({
        email: user.email,
        otp: forgotRes.body.devOtp,
        newPassword: "anotherpassword",
      });
    expect(reuseRes.body.success).toBe(false);
  });

  it("rejects and clears an expired OTP", async () => {
    const user = await seedUser();
    user.resetOtp = await bcrypt.hash("123456", 10);
    user.resetOtpExpireAt = Date.now() - 1000;
    await user.save();

    const res = await request(app)
      .post("/api/user/reset-password")
      .send({
        email: user.email,
        otp: "123456",
        newPassword: "newpassword1",
      });

    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/expired/i);

    const refreshed = await userModel.findById(user._id);
    expect(refreshed.resetOtp).toBe("");
    expect(refreshed.resetOtpExpireAt).toBe(0);
  });
});
