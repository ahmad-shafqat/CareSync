import axios from "axios";
import ProtectedRoute from "../routes/ProtectedRoute";

const BASE_URL = "http://localhost:5000/api/users";

// Register
export const registerUser = (data) => {
  return axios.post(`${BASE_URL}/register`, data);
};

// Verify OTP
export const verifyOtp = (data) => {
  return axios.post(`${BASE_URL}/verify-otp`, data);
};

// Login
export const loginUser = (data) => {
  return axios.post(`${BASE_URL}/login`, data);
};

// Forgot Password
export const forgotPassword = (email) => {
  return axios.post(`${BASE_URL}/forgot-password`, { email });
};

// Verify Forgot OTP
export const verifyForgotOtp = (data) => {
  return axios.post(`${BASE_URL}/verify-forgot-otp`, data);
};

// Reset Password
export const resetPassword = (data, token) => {
  return axios.post(`${BASE_URL}/reset-password`, data, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
};