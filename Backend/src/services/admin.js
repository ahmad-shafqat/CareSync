const DoctorProfile = require("../models/doctorProfile");
const User = require("../models/user");

exports.listPendingDoctors = async (adminUserId) => {
  const admin = await User.findById(adminUserId);
  if (!admin || admin.role !== "admin") {
    const err = new Error("Forbidden");
    err.status = 403;
    throw err;
  }

  const pending = await DoctorProfile.find({ status: "pending" }).populate("user", "name email status");
  return pending;
};

exports.approveDoctor = async (adminUserId, profileId) => {
  const admin = await User.findById(adminUserId);
  if (!admin || admin.role !== "admin") {
    const err = new Error("Forbidden");
    err.status = 403;
    throw err;
  }

  const profile = await DoctorProfile.findById(profileId);
  if (!profile) {
    const err = new Error("Profile not found");
    err.status = 404;
    throw err;
  }

  profile.status = "approved";
  await profile.save();

  const user = await User.findById(profile.user);
  if (user) {
    user.status = "approved";
    await user.save();
  }

  return profile;
};

exports.rejectDoctor = async (adminUserId, profileId) => {
  const admin = await User.findById(adminUserId);
  if (!admin || admin.role !== "admin") {
    const err = new Error("Forbidden");
    err.status = 403;
    throw err;
  }

  const profile = await DoctorProfile.findById(profileId);
  if (!profile) {
    const err = new Error("Profile not found");
    err.status = 404;
    throw err;
  }

  profile.status = "rejected";
  await profile.save();

  const user = await User.findById(profile.user);
  if (user) {
    user.status = "rejected";
    await user.save();
  }

  return profile;
};
