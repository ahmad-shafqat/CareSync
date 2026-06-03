const voucherService = require("../services/voucher");

exports.createVoucher = async (req, res) => {
  try {
    const voucher = await voucherService.createVoucher(req.user.id, req.body);
    res.status(201).json({ message: "Voucher created successfully", voucher });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message });
  }
};

exports.listVouchers = async (req, res) => {
  try {
    const vouchers = await voucherService.listVouchers(req.user.id);
    res.json({ vouchers });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message });
  }
};

exports.updateVoucher = async (req, res) => {
  try {
    const voucher = await voucherService.updateVoucher(req.user.id, req.params.id, req.body);
    res.json({ message: "Voucher updated successfully", voucher });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message });
  }
};

exports.deleteVoucher = async (req, res) => {
  try {
    await voucherService.deleteVoucher(req.user.id, req.params.id);
    res.json({ message: "Voucher deleted successfully" });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message });
  }
};

exports.validateVoucher = async (req, res) => {
  try {
    const { code, doctorId } = req.body;
    const validationResult = await voucherService.validateVoucher(req.user.id, code, doctorId);
    res.json(validationResult);
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message });
  }
};
