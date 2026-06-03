const mongoose = require("mongoose");

const connectDB = async () => {

  try {

    await mongoose.connect(process.env.MONGO_URI);

    console.log("MongoDB Connected");

    // Auto-seed specializations if collection is empty
    const Specialization = require("../models/specialization");
    const count = await Specialization.countDocuments();
    if (count === 0) {
      console.log("Seeding default medical specializations...");
      const defaultSpecializations = [
        {
          name: "Cardiology",
          subSpecializations: ["Interventional Cardiology", "Clinical Cardiac Electrophysiology", "Heart Failure", "Other"]
        },
        {
          name: "Dermatology",
          subSpecializations: ["Pediatric Dermatology", "Cosmetic Dermatology", "Dermatopathology", "Other"]
        },
        {
          name: "Pediatrics",
          subSpecializations: ["Neonatology", "Pediatric Cardiology", "Pediatric Emergency Medicine", "Other"]
        },
        {
          name: "Neurology",
          subSpecializations: ["Clinical Neurophysiology", "Stroke Neurology", "Child Neurology", "Other"]
        },
        {
          name: "Psychiatry",
          subSpecializations: ["Child & Adolescent Psychiatry", "Geriatric Psychiatry", "Addiction Psychiatry", "Other"]
        },
        {
          name: "Orthopedics",
          subSpecializations: ["Spine Surgery", "Sports Medicine", "Joint Reconstruction", "Other"]
        },
        {
          name: "Gynecology",
          subSpecializations: ["Obstetrics", "Reproductive Endocrinology", "Gynecologic Oncology", "Other"]
        },
        {
          name: "Ophthalmology",
          subSpecializations: ["Retina Specialist", "Cornea Specialist", "Glaucoma Specialist", "Other"]
        },
        {
          name: "General Medicine",
          subSpecializations: ["Family Medicine", "Internal Medicine", "Geriatric Medicine", "Other"]
        },
        {
          name: "Oncology",
          subSpecializations: ["Medical Oncology", "Radiation Oncology", "Surgical Oncology", "Other"]
        },
        {
          name: "Other",
          subSpecializations: ["None", "Other"]
        }
      ];
      await Specialization.insertMany(defaultSpecializations);
      console.log("Medical specializations seeded successfully!");
    }

  } catch (error) {

    console.log(error.message);

    process.exit(1);

  }

};

module.exports = connectDB;