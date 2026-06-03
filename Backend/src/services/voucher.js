const Voucher = require("../models/voucher");
const User = require("../models/user");
const Appointment = require("../models/appointment");
const DoctorProfile = require("../models/doctorProfile");

const checkAdmin = async (userId) => {
  const user = await User.findById(userId);
  if (!user || user.role !== "admin") {
    const err = new Error("Forbidden: Admin access required");
    err.status = 403;
    throw err;
  }
};

exports.createVoucher = async (adminUserId, data) => {
  await checkAdmin(adminUserId);

  const { code, discountPercentage, maxUses, limitPerUser } = data;

  if (!code || discountPercentage === undefined || maxUses === undefined) {
    const err = new Error("Missing required fields");
    err.status = 400;
    throw err;
  }

  const uppercaseCode = code.trim().toUpperCase();

  const existing = await Voucher.findOne({ code: uppercaseCode });
  if (existing) {
    const err = new Error("Voucher code already exists");
    err.status = 400;
    throw err;
  }

  const voucher = await Voucher.create({
    code: uppercaseCode,
    discountPercentage: Number(discountPercentage),
    maxUses: Number(maxUses),
    limitPerUser: limitPerUser !== undefined ? Number(limitPerUser) : 1,
    isActive: true,
  });

  return voucher;
};

exports.listVouchers = async (adminUserId) => {
  await checkAdmin(adminUserId);

  const vouchers = await Voucher.find().sort({ createdAt: -1 }).lean();

  const enrichedVouchers = vouchers.map((voucher) => {
    return {
      ...voucher,
      usesCount: voucher.usedCount || 0,
    };
  });

  return enrichedVouchers;
};

exports.updateVoucher = async (adminUserId, voucherId, data) => {
  await checkAdmin(adminUserId);

  const updateFields = {};
  if (data.discountPercentage !== undefined) updateFields.discountPercentage = Number(data.discountPercentage);
  if (data.maxUses !== undefined) updateFields.maxUses = Number(data.maxUses);
  if (data.limitPerUser !== undefined) updateFields.limitPerUser = Number(data.limitPerUser);
  if (data.isActive !== undefined) updateFields.isActive = Boolean(data.isActive);

  const voucher = await Voucher.findByIdAndUpdate(
    voucherId,
    { $set: updateFields },
    { new: true, runValidators: true }
  );

  if (!voucher) {
    const err = new Error("Voucher not found");
    err.status = 404;
    throw err;
  }

  return voucher;
};

exports.deleteVoucher = async (adminUserId, voucherId) => {
  await checkAdmin(adminUserId);

  const voucher = await Voucher.findByIdAndDelete(voucherId);
  if (!voucher) {
    const err = new Error("Voucher not found");
    err.status = 404;
    throw err;
  }

  return voucher;
};

exports.validateVoucher = async (userId, code, doctorId) => {
  if (!code || !doctorId) {
    const err = new Error("Voucher code and doctor ID are required");
    err.status = 400;
    throw err;
  }

  const uppercaseCode = code.trim().toUpperCase();

  const voucher = await Voucher.findOne({ code: uppercaseCode });
  if (!voucher) {
    const err = new Error("Invalid voucher code");
    err.status = 404;
    throw err;
  }

  if (!voucher.isActive) {
    const err = new Error("This voucher is inactive");
    err.status = 400;
    throw err;
  }

  // 1. Check total usage count
  if ((voucher.usedCount || 0) >= voucher.maxUses) {
    const err = new Error("Voucher limit has been reached");
    err.status = 400;
    throw err;
  }

  // 2. Check user usage count
  const VoucherUsage = require("../models/voucherUsage");
  const userUses = await VoucherUsage.countDocuments({
    patientId: userId,
    voucherCode: uppercaseCode,
  });

  if (userUses >= voucher.limitPerUser) {
    const err = new Error("You have already used this voucher the maximum number of times");
    err.status = 400;
    throw err;
  }

  // 3. Resolve fee of the doctor to compute discount amount
  const profile = await DoctorProfile.findOne({ user: doctorId });
  const fee = Math.max(Number(profile?.consultationFee) || 0, 1);

  const discountAmount = Math.min(
    Math.round(fee * (voucher.discountPercentage / 100)),
    fee
  );

  return {
    valid: true,
    code: voucher.code,
    discountPercentage: voucher.discountPercentage,
    discountAmount,
    netAmount: fee - discountAmount,
  };
};
