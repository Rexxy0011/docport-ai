import express from "express";
import {
  demoAdminLogin,
  adminSession,
  adminLogout,
  addDoctor,
  allDoctors,
  AppointmentsAdmin,
  appointmentCancel,
  adminDashboard,
} from "../controllers/adminController.js";
import upload from "../middleware/multer.js";
import authAdmin from "../middleware/authAdmin.js";
import blockDemoMutations from "../middleware/blockDemoMutations.js";
import { createDemoLoginLimiter } from "../middleware/rateLimiters.js";
import { changeAvailability } from "../controllers/doctorController.js";

const adminRouter = express.Router();

adminRouter.post("/demo-login", createDemoLoginLimiter(), demoAdminLogin);

adminRouter.use(authAdmin, blockDemoMutations);

adminRouter.get("/session", adminSession);
adminRouter.post("/logout", adminLogout);
adminRouter.get("/dashboard", adminDashboard);
adminRouter.get("/all-doctors", allDoctors);
adminRouter.get("/appointments", AppointmentsAdmin);

adminRouter.post("/add-doctor", upload.single("image"), addDoctor);
adminRouter.post("/all-doctors", allDoctors);
adminRouter.post("/change-availability", changeAvailability);
adminRouter.post("/appointments", AppointmentsAdmin);
adminRouter.post("/cancel-appointment", appointmentCancel);

export default adminRouter;
