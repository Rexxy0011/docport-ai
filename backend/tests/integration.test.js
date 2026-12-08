import { describe, it, expect, beforeEach, vi } from "vitest";
import express from "express";
import request from "supertest";
import { MockTimestamp } from "./mockFirebase.js";

process.env.INTEGRATION_API_KEY = "test-integration-secret-key-123";
process.env.SQUARE_ACCESS_TOKEN = "sq0atp-test-token";
process.env.SQUARE_LOCATION_ID = "LOC_TEST_UK";
process.env.SQUARE_ENVIRONMENT = "sandbox";

const { default: integrationRouter } = await import(
  "../routes/integrationRoute.js"
);
const { COLLECTIONS, buildSlotLockId } = await import(
  "../utils/firestoreHelpers.js"
);

const { db, auth } = globalThis.__MOCK_FIREBASE__;

const buildApp = () => {
  const app = express();
  app.use(express.json());
  app.use("/api/integrations", integrationRouter);
  return app;
};

const seedDoctor = async (overrides = {}) => {
  const email =
    overrides.email || `dr${Date.now()}${Math.random()}@docport.ai`;
  const userRecord = await auth.createUser({
    email,
    password: "password123",
    displayName: overrides.name || "Dr. Richard James",
  });
  await auth.setCustomUserClaims(userRecord.uid, { role: "doctor" });

  const data = {
    name: "Dr. Richard James",
    email: email.toLowerCase(),
    image: "img",
    speciality: "General Physician",
    degree: "MBBS",
    experience: "4 Years",
    about: "bio",
    available: true,
    fees: 5000,
    address: { line1: "17th Cross", line2: "Lagos" },
    date: Date.now(),
    slots_booked: {},
    ...overrides,
  };
  await db.collection(COLLECTIONS.DOCTORS).doc(userRecord.uid).set(data);
  return { _id: userRecord.uid, id: userRecord.uid, ...data };
};

describe("authIntegration middleware", () => {
  let app;
  beforeEach(() => {
    process.env.INTEGRATION_API_KEY = "test-integration-secret-key-123";
    app = buildApp();
  });

  it("rejects missing and invalid x-api-key headers", async () => {
    const missingRes = await request(app).get("/api/integrations/availability");
    expect(missingRes.status).toBe(401);

    const wrongRes = await request(app)
      .get("/api/integrations/availability")
      .set("x-api-key", "wrong-key");
    expect(wrongRes.status).toBe(401);

    const sameLenWrongRes = await request(app)
      .get("/api/integrations/availability")
      .set("x-api-key", "test-integration-secret-key-999");
    expect(sameLenWrongRes.status).toBe(401);
  });

  it("returns 503 when INTEGRATION_API_KEY is not configured", async () => {
    const prev = process.env.INTEGRATION_API_KEY;
    delete process.env.INTEGRATION_API_KEY;

    const res = await request(app)
      .get("/api/integrations/availability")
      .set("x-api-key", "anything");
    expect(res.status).toBe(503);

    process.env.INTEGRATION_API_KEY = prev;
  });
});

describe("GET /api/integrations/availability", () => {
  let app;
  beforeEach(() => {
    app = buildApp();
  });

  it("filters by speciality, sweeps expired holds, and excludes booked slots", async () => {
    const docA = await seedDoctor({
      name: "Dr. Heart",
      speciality: "General Physician",
      slots_booked: { "2030-1-1": ["10:00", "10:30"] },
    });
    await seedDoctor({
      name: "Dr. Skin",
      speciality: "Dermatologist",
    });
    await seedDoctor({
      name: "Dr. Off",
      speciality: "General Physician",
      available: false,
    });

    await db.collection(COLLECTIONS.APPOINTMENTS).doc("exp_voice_1").set({
      userId: "u1",
      docId: docA.id,
      userData: { name: "a" },
      docData: { name: docA.name },
      amount: 5000,
      slotDate: "2030-1-1",
      slotTime: "10:30",
      date: Date.now(),
      cancelled: false,
      payment: false,
      isCompleted: false,
      paymentMethod: "online",
      paymentExpiresAt: MockTimestamp.fromMillis(Date.now() - 1000),
    });

    const res = await request(app)
      .get("/api/integrations/availability")
      .query({ speciality: "general", date: "2030-01-01" })
      .set("x-api-key", process.env.INTEGRATION_API_KEY);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.doctors).toHaveLength(1);
    expect(res.body.doctors[0].id).toBe(docA.id);
    expect(res.body.doctors[0].openSlots["2030-1-1"]).not.toContain("10:00");
    expect(res.body.doctors[0].openSlots["2030-1-1"]).toContain("10:30");
  });
});

describe("POST /api/integrations/voice-book & voice-cancel", () => {
  let app;
  beforeEach(() => {
    app = buildApp();
  });

  it("creates patient, books atomically via slotLocks, prevents double-book, and cancels cleanly", async () => {
    const doctor = await seedDoctor({ fees: 6000 });

    const bookRes = await request(app)
      .post("/api/integrations/voice-book")
      .set("x-api-key", process.env.INTEGRATION_API_KEY)
      .send({
        patientName: "Jane Voice",
        patientEmail: "Jane.Voice@Example.com",
        patientPhone: "+2348011122233",
        docId: doctor.id,
        slotDate: "2030-05-09",
        slotTime: "11:00",
        paymentMethod: "cash",
        conversationId: "conv_abc_123",
      });

    expect(bookRes.status).toBe(200);
    expect(bookRes.body.success).toBe(true);
    expect(bookRes.body.appointment.bookedVia).toBe("voice");
    expect(bookRes.body.appointment.conversationId).toBe("conv_abc_123");
    expect(bookRes.body.appointment.slotDate).toBe("2030-5-9");

    const authUser = await auth.getUserByEmail("jane.voice@example.com");
    expect(authUser.customClaims.role).toBe("patient");

    const dupRes = await request(app)
      .post("/api/integrations/voice-book")
      .set("x-api-key", process.env.INTEGRATION_API_KEY)
      .send({
        patientName: "Other Caller",
        patientEmail: "other@example.com",
        docId: doctor.id,
        slotDate: "2030-5-9",
        slotTime: "11:00",
        paymentMethod: "cash",
      });
    expect(dupRes.status).toBe(409);

    const cancelRes = await request(app)
      .post("/api/integrations/voice-cancel")
      .set("x-api-key", process.env.INTEGRATION_API_KEY)
      .send({ conversationId: "conv_abc_123" });

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.success).toBe(true);

    const lockSnap = await db
      .collection(COLLECTIONS.SLOT_LOCKS)
      .doc(buildSlotLockId(doctor.id, "2030-5-9", "11:00"))
      .get();
    expect(lockSnap.exists).toBe(false);

    const docSnap = await db.collection(COLLECTIONS.DOCTORS).doc(doctor.id).get();
    expect(docSnap.data().slots_booked["2030-5-9"]).not.toContain("11:00");
  });

  it("returns Square GBP checkout paymentUrl when paymentMethod is online", async () => {
    const axios = (await import("axios")).default;
    const spy = vi.spyOn(axios, "post").mockResolvedValue({
      data: {
        payment_link: {
          id: "plink_voice_1",
          url: "https://square.link/u/voice1",
          order_id: "sq_voice_order_1",
        },
      },
    });

    const doctor = await seedDoctor({ fees: 220 });

    const res = await request(app)
      .post("/api/integrations/voice-book")
      .set("x-api-key", process.env.INTEGRATION_API_KEY)
      .send({
        patientName: "Online Caller",
        patientEmail: "online@example.com",
        docId: doctor.id,
        slotDate: "2030-6-10",
        slotTime: "14:00",
        paymentMethod: "online",
        conversationId: "conv_pay_1",
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.paymentUrl).toBe("https://square.link/u/voice1");
    expect(spy.mock.calls[0]?.[1]?.quick_pay?.price_money).toEqual({
      amount: 22000,
      currency: "GBP",
    });
    spy.mockRestore();
  });
});

describe("POST /api/integrations/attach-call-record & GET /api/integrations/upcoming", () => {
  let app;
  beforeEach(() => {
    app = buildApp();
  });

  it("attaches recording, transcript, and intakeSummary by conversationId and returns emails", async () => {
    const doctor = await seedDoctor({
      name: "Dr. Emily Larson",
      email: "emily.larson@docport.ai",
    });

    const bookRes = await request(app)
      .post("/api/integrations/voice-book")
      .set("x-api-key", process.env.INTEGRATION_API_KEY)
      .send({
        patientName: "Ada Patient",
        patientEmail: "ada@patient.com",
        docId: doctor.id,
        slotDate: "2030-7-12",
        slotTime: "15:00",
        paymentMethod: "cash",
        conversationId: "conv_rec_99",
      });

    const attachRes = await request(app)
      .post("/api/integrations/attach-call-record")
      .set("x-api-key", process.env.INTEGRATION_API_KEY)
      .send({
        conversationId: "conv_rec_99",
        callRecordingUrl: "https://res.cloudinary.com/demo/video/upload/call.mp3",
        callTranscript: "Patient reports persistent headache for 3 days.",
        intakeSummary: {
          chiefComplaint: "Persistent headache",
          symptoms: ["headache", "mild nausea"],
          duration: "3 days",
          urgency: "MEDIUM",
          notes: "Prefers afternoon follow-up",
        },
      });

    expect(attachRes.status).toBe(200);
    expect(attachRes.body.success).toBe(true);
    expect(attachRes.body.appointmentId).toBe(bookRes.body.appointmentId);
    expect(attachRes.body.patientEmail).toBe("ada@patient.com");
    expect(attachRes.body.doctorEmail).toBe("emily.larson@docport.ai");
    expect(attachRes.body.appointment.intakeSummary.urgency).toBe("medium");
    expect(attachRes.body.appointment.callRecordingUrl).toContain("cloudinary.com");

    const upcomingRes = await request(app)
      .get("/api/integrations/upcoming")
      .query({ date: "2030-07-12" })
      .set("x-api-key", process.env.INTEGRATION_API_KEY);

    expect(upcomingRes.status).toBe(200);
    expect(upcomingRes.body.count).toBe(1);
    expect(upcomingRes.body.appointments[0].doctorEmail).toBe(
      "emily.larson@docport.ai"
    );
    expect(upcomingRes.body.byDoctor).toHaveLength(1);
    expect(upcomingRes.body.byDoctor[0].appointments).toHaveLength(1);
  });
});
