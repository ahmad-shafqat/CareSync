const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlewares/auth");
const appointmentController = require("../controllers/appointment");

router.post("/", authMiddleware, appointmentController.createAppointment);
router.get("/slots", authMiddleware, appointmentController.getAvailableSlots);
router.get("/patient", authMiddleware, appointmentController.getPatientAppointments);
router.get("/:id/payment-intent", authMiddleware, appointmentController.getPaymentIntentForAppointment);
router.get("/doctor", authMiddleware, appointmentController.getDoctorAppointments);
router.patch("/:id/status", authMiddleware, appointmentController.updateAppointmentStatus);
router.put("/:id/verify", authMiddleware, appointmentController.verifyAppointment);
router.put("/:id/cancel-patient", authMiddleware, appointmentController.patientCancelAppointment);

module.exports = router;
