import express from "express";
import {
  demoDoctorLogin,
  doctorSession,
  doctorLogout,
  doctorList,
  appointmentsDoctor,
  appointmentComplete,
  appointmentCancel,
  doctorDashboard,
  doctorProfile,
  updateDoctorProfile,
} from "../controllers/doctorController.js";
import authDoctor from "../middleware/authDoctor.js";
import blockDemoMutations from "../middleware/blockDemoMutations.js";
import { createDemoLoginLimiter } from "../middleware/rateLimiters.js";

const doctorRouter = express.Router();

doctorRouter.get("/list", doctorList);
doctorRouter.post("/demo-login", createDemoLoginLimiter(), demoDoctorLogin);

doctorRouter.use(authDoctor, blockDemoMutations);

doctorRouter.get("/session", doctorSession);
doctorRouter.post("/logout", doctorLogout);
doctorRouter.get("/appointments", appointmentsDoctor);
doctorRouter.post("/complete-appointment", appointmentComplete);
doctorRouter.post("/cancel-appointment", appointmentCancel);
doctorRouter.get("/dashboard", doctorDashboard);
doctorRouter.get("/profile", doctorProfile);
doctorRouter.post("/update-profile", updateDoctorProfile);

export default doctorRouter;
