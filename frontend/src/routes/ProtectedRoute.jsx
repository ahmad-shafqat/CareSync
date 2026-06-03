import { Navigate, useLocation } from "react-router-dom";
import useAuthStore from "../store/authStore";

// Minimal JWT decode helper that safely extracts the payload without verifying signature.
// This avoids runtime issues with dependency ESM/CJS interop for `jwt-decode`.
function decodeJwt(token) {
  try {
    const parts = token.split(".");
    if (parts.length < 2) return null;
    // payload is the second part
    let payload = parts[1];
    // add padding if necessary
    payload = payload.replace(/-/g, "+").replace(/_/g, "/");
    while (payload.length % 4) payload += "=";
    const decoded = atob(payload);
    return JSON.parse(decoded);
  } catch (e) {
    return null;
  }
}

function ProtectedRoute({
  children,
  requireAuth = true,
  requireResetToken = false,
  allowedRoles = [],
}) {
  const token = localStorage.getItem("token");
  const resetToken = localStorage.getItem("resetToken");
  const user = useAuthStore((s) => s.user);
  const location = useLocation();

  const actualRequireAuth = requireResetToken ? false : requireAuth;

  const isTokenValid = () => {
    if (!token) return false;

    try {
      const decoded = decodeJwt(token);
        if (!decoded) {
          localStorage.removeItem("token");
          return false;
        }
      const currentTime = Date.now() / 1000;
      if (decoded.exp < currentTime) {
        localStorage.removeItem("token");
        return false;
      }
      return true;
    } catch (error) {
      localStorage.removeItem("token");
      return false;
    }
  };

  if (actualRequireAuth && !isTokenValid()) {
    return <Navigate to="/login" replace />;
  }

  if (requireResetToken && !resetToken) {
    return <Navigate to="/forgot-password" replace />;
  }

  // Additional guard: check role constraints
  if (isTokenValid() && user) {
    if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
      return <Navigate to="/dashboard" replace />;
    }

    // If the user tries to manually access onboarding wizard or pending page, but is already approved
    if (user.status === "approved" && (location.pathname === "/doctor/wizard" || location.pathname === "/doctor/pending")) {
      return <Navigate to="/dashboard" replace />;
    }

    // If a non-doctor tries to access the doctor-only onboarding wizard or pending page
    if (user.role !== "doctor" && (location.pathname === "/doctor/wizard" || location.pathname === "/doctor/pending")) {
      return <Navigate to="/dashboard" replace />;
    }

    if (user.role === "doctor") {
      if (user.status === "incomplete" && location.pathname !== "/doctor/wizard") {
        // send to wizard to complete profile
        return <Navigate to="/doctor/wizard" replace />;
      }

      if (user.status === "pending" && location.pathname !== "/doctor/pending") {
        // waiting for admin approval
        return <Navigate to="/doctor/pending" replace />;
      }
    }
  }

  // If user is authenticated and tries to access login or forgot password page, redirect to dashboard
  if (!actualRequireAuth && !requireResetToken && isTokenValid()) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

export default ProtectedRoute;

export function RoleRedirect({ target = "dashboard" }) {
  const user = useAuthStore((s) => s.user);
  if (!user) return null;
  return <Navigate to={`/${user.role}/${target}`} replace />;
}