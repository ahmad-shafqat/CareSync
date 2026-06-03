const adminService = require("../services/admin");

exports.listPendingDoctors = async (req, res) => {
  try {
    const pending = await adminService.listPendingDoctors(req.user.id);
    res.json({ doctors: pending });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message });
  }
};

exports.approveDoctor = async (req, res) => {
  try {
    const profile = await adminService.approveDoctor(req.user.id, req.params.id);
    res.json({ message: "Doctor approved", profile });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message });
  }
};

exports.rejectDoctor = async (req, res) => {
  try {
    const profile = await adminService.rejectDoctor(req.user.id, req.params.id);
    res.json({ message: "Doctor rejected", profile });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message });
  }
};
