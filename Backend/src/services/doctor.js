const DoctorProfile = require("../models/doctorProfile");
const User = require("../models/user");
const Specialization = require("../models/specialization");

exports.createOrUpdateProfile = async (userId, data) => {
  const {
    qualification = [],
    specialization = [],
    certification = [],
    experiences = [],
    availability = [],
    unavailableDates = [],
    buffer = 10,
    consultationFee = 0,
    submit = false,
  } = data;

  let profile = await DoctorProfile.findOne({ user: userId });

  if (!profile) {
    profile = await DoctorProfile.create({
      user: userId,
      qualification,
      specialization,
      certification,
      experiences,
      availability,
      unavailableDates,
      buffer,
      consultationFee,
      status: submit ? "pending" : "incomplete",
    });
  } else {
    if (data.qualification !== undefined) profile.qualification = qualification;
    if (data.specialization !== undefined) profile.specialization = specialization;
    if (data.certification !== undefined) profile.certification = certification;
    if (data.experiences !== undefined) profile.experiences = experiences;
    if (data.availability !== undefined) profile.availability = availability;
    if (data.unavailableDates !== undefined) profile.unavailableDates = unavailableDates;
    if (data.buffer !== undefined) profile.buffer = buffer;
    if (data.consultationFee !== undefined) profile.consultationFee = consultationFee;
    if (submit) profile.status = "pending";
    await profile.save();
  }

  const user = await User.findById(userId);
  if (!user) {
    const err = new Error("User not found");
    err.status = 404;
    throw err;
  }

  if (!user.doctorProfile) {
    user.doctorProfile = profile._id;
  }

  if (submit) {
    user.status = "pending";
  }

  await user.save();
  return profile;
};

exports.saveOnboardingProgress = async (userId, data) => {
  const { onboardingStep, ...fields } = data;

  let profile = await DoctorProfile.findOne({ user: userId });

  if (!profile) {
    profile = new DoctorProfile({
      user: userId,
      status: "incomplete",
    });
  }

  profile.onboardingStep = onboardingStep;

  // Selective update of fields only if they are passed in body
  if (fields.qualification !== undefined) profile.qualification = fields.qualification;
  if (fields.specialization !== undefined) profile.specialization = fields.specialization;
  if (fields.certification !== undefined) profile.certification = fields.certification;
  if (fields.experiences !== undefined) profile.experiences = fields.experiences;
  if (fields.availability !== undefined) profile.availability = fields.availability;
  if (fields.unavailableDates !== undefined) profile.unavailableDates = fields.unavailableDates;
  if (fields.buffer !== undefined) profile.buffer = fields.buffer;
  if (fields.consultationFee !== undefined) profile.consultationFee = fields.consultationFee;

  await profile.save();

  const user = await User.findById(userId);
  if (user) {
    if (!user.doctorProfile) {
      user.doctorProfile = profile._id;
    }
    if (user.status !== "approved" && user.status !== "pending") {
      user.status = "incomplete";
    }
    await user.save();
  }

  return profile;
};

exports.getMyProfile = async (userId) => {
  const profile = await DoctorProfile.findOne({ user: userId }).populate("user", "name email");
  if (!profile) {
    const err = new Error("Doctor profile not found");
    err.status = 404;
    throw err;
  }
  return profile;
};

exports.getProfileById = async (userId) => {
  const profile = await DoctorProfile.findOne({ user: userId }).populate("user", "name email avatar");
  if (!profile) {
    const err = new Error("Doctor profile not found");
    err.status = 404;
    throw err;
  }
  return profile;
};

exports.getSpecializations = async () => {
  const specializations = await Specialization.find().sort({ name: 1 });
  return specializations;
};
