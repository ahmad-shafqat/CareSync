const walletService = require("../services/wallet");

exports.getWalletDetails = async (req, res) => {
  try {
    const data = await walletService.getWalletAndTransactions(req.user.id);
    res.json(data);
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message });
  }
};

exports.withdrawEarnings = async (req, res) => {
  try {
    const wallet = await walletService.withdrawDoctorBalance(req.user.id);
    res.json({ message: "Withdrawal completed successfully", wallet });
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message });
  }
};
