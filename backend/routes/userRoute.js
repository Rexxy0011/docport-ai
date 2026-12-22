import express from "express";
import {
  syncUserProfile,
  getProfile,
  updateProfile,
  bookAppointment,
  listAppointment,
  cancelAppointment,
  initiatePayment,
  verifyPayment,
  getPaymentConfig,
  processPayment,
} from "../controllers/userController.js";
import authUser from "../middleware/authUser.js";
import { verifyFirebaseToken } from "../middleware/authFirebase.js";
import blockDemoMutations from "../middleware/blockDemoMutations.js";
import upload from "../middleware/multer.js";
import { createAuthLimiter } from "../middleware/rateLimiters.js";

const userRouter = express.Router();

userRouter.post(
  "/sync-profile",
  createAuthLimiter(),
  verifyFirebaseToken,
  blockDemoMutations,
  syncUserProfile
);
userRouter.post(
  "/register",
  createAuthLimiter(),
  verifyFirebaseToken,
  blockDemoMutations,
  syncUserProfile
);
userRouter.post("/get-profile", authUser, getProfile);
userRouter.post("/book-appointment", authUser, bookAppointment);
userRouter.get("/appointments", authUser, listAppointment);
userRouter.post("/cancel-appointment", authUser, cancelAppointment);
userRouter.post("/initiate-payment", authUser, initiatePayment);
userRouter.post("/verify-payment", authUser, verifyPayment);
userRouter.get("/payment-config", authUser, getPaymentConfig);
userRouter.post("/process-payment", authUser, processPayment);

userRouter.post(
  "/update-profile",
  authUser,
  upload.single("image"),
  updateProfile
);

export default userRouter;
