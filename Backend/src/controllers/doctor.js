const doctorService = require("../services/doctor");

exports.createOrUpdateProfile = async (req, res) => {
  try {
    const profile = await doctorService.createOrUpdateProfile(req.user.id, req.body);
    res.json({ message: "Profile saved", profile });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message });
  }
};

exports.saveOnboardingProgress = async (req, res) => {
  try {
    const profile = await doctorService.saveOnboardingProgress(req.user.id, req.body);
    res.json({ message: "Progress saved successfully", profile });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message });
  }
};

exports.getMyProfile = async (req, res) => {
  try {
    const profile = await doctorService.getMyProfile(req.user.id);
    res.json({ profile });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message });
  }
};

exports.getProfileById = async (req, res) => {
  try {
    const profile = await doctorService.getProfileById(req.params.id);
    res.json({ profile });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message });
  }
};

exports.getSpecializations = async (req, res) => {
  try {
    const specializations = await doctorService.getSpecializations();
    res.json({ specializations });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message });
  }
};
