const appointmentService = require("../services/appointment");

exports.createAppointment = async (req, res) => {
  try {
    const { appointment, clientSecret } = await appointmentService.createAppointment(req.user.id, req.body);
    res.status(201).json({ appointment, clientSecret });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message });
  }
};

exports.getPatientAppointments = async (req, res) => {
  try {
    const appts = await appointmentService.getPatientAppointments(req.user.id);
    res.json({ appointments: appts });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message });
  }
};

exports.getDoctorAppointments = async (req, res) => {
  try {
    const appts = await appointmentService.getDoctorAppointments(req.user.id);
    res.json({ appointments: appts });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message });
  }
};

exports.updateAppointmentStatus = async (req, res) => {
  try {
    const appt = await appointmentService.updateAppointmentStatus(req.user.id, req.params.id, req.body.status);
    res.json({ message: "Appointment updated", appointment: appt });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message });
  }
};

exports.getAvailableSlots = async (req, res) => {
  try {
    const { doctorId, date } = req.query;
    if (!doctorId || !date) {
      return res.status(400).json({ message: "doctorId and date are required query parameters" });
    }
    const slots = await appointmentService.getAvailableSlots(doctorId, date, req.user.id);
    res.json({ slots });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message });
  }
};

exports.verifyAppointment = async (req, res) => {
  try {
    const { isCompleted } = req.body;
    if (isCompleted === undefined) {
      return res.status(400).json({ message: "isCompleted is required" });
    }
    const appt = await appointmentService.verifyAppointment(req.params.id, isCompleted, req.user.id);
    res.json({ message: "Appointment verification status updated", appointment: appt });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message });
  }
};

exports.patientCancelAppointment = async (req, res) => {
  try {
    const appt = await appointmentService.patientCancelAppointment(req.user.id, req.params.id);
    const message = appt.wasPaid
      ? "Appointment request cancelled and Stripe refund initiated."
      : "Appointment request cancelled successfully.";
    res.json({ message, appointment: appt });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message });
  }
};

exports.getPaymentIntentForAppointment = async (req, res) => {
  try {
    const { clientSecret, amount } = await appointmentService.getPaymentIntentForAppointment(req.params.id, req.user.id);
    res.json({ clientSecret, amount });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message });
  }
};
