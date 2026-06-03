const Review = require("../models/review");
const Appointment = require("../models/appointment");
const DoctorProfile = require("../models/doctorProfile");

exports.createReview = async (req, res) => {
  try {
    const { appointmentId, rating } = req.body;

    if (!appointmentId || rating === undefined) {
      return res.status(400).json({ message: "appointmentId and rating are required" });
    }

    const numericRating = Number(rating);
    if (Number.isNaN(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ message: "Rating must be a number between 1 and 5" });
    }

    // 1. Fetch appointment and validate it belongs to the logged-in patient
    const appt = await Appointment.findById(appointmentId);
    if (!appt) {
      return res.status(404).json({ message: "Appointment not found" });
    }

    if (String(appt.patientId) !== req.user.id) {
      return res.status(403).json({ message: "You are not authorized to rate this appointment" });
    }

    // 2. Validate status is COMPLETED
    if (String(appt.status).toUpperCase() !== "COMPLETED") {
      return res.status(400).json({ message: "Reviews can only be added for completed appointments" });
    }

    // 3. Prevent duplicate reviews
    const existingReview = await Review.findOne({ appointment: appointmentId });
    if (existingReview) {
      return res.status(409).json({ message: "You have already reviewed this appointment" });
    }

    // 4. Create the Review document
    const review = await Review.create({
      appointment: appointmentId,
      patient: req.user.id,
      doctor: appt.doctorId,
      rating: numericRating,
    });

    // 5. Aggregate and recalculate doctor ratings
    const stats = await Review.aggregate([
      { $match: { doctor: appt.doctorId } },
      {
        $group: {
          _id: "$doctor",
          ratingAverage: { $avg: "$rating" },
          reviewCount: { $sum: 1 }
        }
      }
    ]);

    if (stats.length > 0) {
      const avg = Math.round(stats[0].ratingAverage * 10) / 10;
      await DoctorProfile.findOneAndUpdate(
        { user: appt.doctorId },
        {
          ratingAverage: avg,
          reviewCount: stats[0].reviewCount
        }
      );
    }

    res.status(201).json({ message: "Review submitted successfully", review });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
