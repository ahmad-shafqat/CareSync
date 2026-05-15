import { Navigate } from "react-router-dom";

function ProtectedRoute({
  children,
  requireAuth = false,
  requireResetToken = false,
}) {

  const token = localStorage.getItem("token");
  const resetToken = localStorage.getItem("resetToken");

  // Dashboard protection
  if (requireAuth && !token) {
    return <Navigate to="/login" />;
  }

  // Reset password protection
  if (requireResetToken && !resetToken) {
    return <Navigate to="/forgot-password" />;
  }

  // Verify OTP protection
    if (!requireAuth && !requireResetToken && token) {
        return <Navigate to="/dashboard" />;
    }

  return children;
}

export default ProtectedRoute;