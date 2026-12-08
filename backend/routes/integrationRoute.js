import express from "express";
import authIntegration from "../middleware/authIntegration.js";
import {
  getAvailability,
  voiceBookAppointment,
  voiceCancelAppointment,
  attachCallRecord,
  getUpcomingAppointments,
} from "../controllers/integrationController.js";

const integrationRouter = express.Router();

integrationRouter.use(authIntegration);

integrationRouter.get("/availability", getAvailability);
integrationRouter.post("/voice-book", voiceBookAppointment);
integrationRouter.post("/voice-cancel", voiceCancelAppointment);
integrationRouter.post("/attach-call-record", attachCallRecord);
integrationRouter.get("/upcoming", getUpcomingAppointments);

export default integrationRouter;
