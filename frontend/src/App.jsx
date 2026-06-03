import { useEffect } from "react";
import { Routes, Route } from "react-router-dom";
import axios from "axios";

import Register from "./pages/auth/Register";
import VerifyOtp from "./pages/auth/VerifyOtp";
import Login from "./pages/auth/Login";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";
import Dashboard from "./pages/Dashboard";
import Profile from "./pages/Profile";
import DoctorWizard from "./pages/doctor/settings/Form";
import DoctorAvailability from "./pages/doctor/settings/Availability";
import DoctorPending from "./pages/doctor/settings/Pending";
import AdminDoctors from "./pages/admin/DoctorApproval";
import AdminVouchers from "./pages/admin/Vouchers";
import BookAppointment from "./pages/patient/appointments/Book";
import MyAppointments from "./pages/patient/appointments/My";
import BookingSuccess from "./pages/patient/appointments/Success";
import DoctorAppointments from "./pages/doctor/appointments/Appointments";
import WalletPage from "./pages/Wallet";

import AuthLayout from "./layouts/Auth";
import RoleLayout from "./layouts/Role";
import PatientLayout from "./layouts/Patient";
import DoctorLayout from "./layouts/Doctor";
import AdminLayout from "./layouts/Admin";

import ProtectedRoute, { RoleRedirect } from "./routes/ProtectedRoute";
import useAuthStore from "./store/authStore";

function App() {
  const fetchUser = useAuthStore((state) => state.fetchUser);
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  // Top-level Timezone synchronization
  useEffect(() => {
    const syncTimezone = async () => {
      if (!user) return;
      const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      if (user.timeZone !== browserTz) {
        try {
          const token = localStorage.getItem("token");
          const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";
          const response = await axios.put(`${API_BASE}/api/users/profile`, {
            timeZone: browserTz
          }, {
            headers: { Authorization: `Bearer ${token}` }
          });
          setUser(response.data.user);
          console.log(`Auto-synchronized timezone to: ${browserTz}`);
        } catch (err) {
          console.error("Failed to auto-sync timezone:", err);
        }
      }
    };
    syncTimezone();
  }, [user, setUser]);

  return (
    <Routes>

//Public routes (Register, Login, Forgot Password)
      <Route element={<AuthLayout />}>
        <Route path="/" element={<Register />} />
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/verify-otp" element={<VerifyOtp />} />
        <Route path="/verify-forgot-otp" element={<VerifyOtp />} />
      </Route>


      <Route
        element={
          <ProtectedRoute requireResetToken={true}>
            <AuthLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/reset-password" element={<ResetPassword />} />
      </Route>

// Protected routes (Dashboard, Tasks, Profile)
      <Route
        path="/doctor/wizard"
        element={
          <ProtectedRoute>
            <DoctorWizard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/doctor/pending"
        element={
          <ProtectedRoute>
            <DoctorPending />
          </ProtectedRoute>
        }
      />

      {/* Shared routes (Dashboard, Profile) which auto-redirect to role-specific layouts */}
      <Route
        element={
          <ProtectedRoute>
            <RoleLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<RoleRedirect target="dashboard" />} />
        <Route path="/profile" element={<RoleRedirect target="profile" />} />
      </Route>

      {/* Patient-specific routes */}
      <Route
        element={
          <ProtectedRoute allowedRoles={["patient"]}>
            <PatientLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/patient/dashboard" element={<Dashboard />} />
        <Route path="/patient/profile" element={<Profile />} />
        <Route path="/patient/book" element={<BookAppointment />} />
        <Route path="/book" element={<BookAppointment />} />
        <Route path="/patient/appointments" element={<MyAppointments />} />
        <Route path="/patient/appointments/success" element={<BookingSuccess />} />
        <Route path="/patient/wallet" element={<WalletPage />} />
        {/* Retain my-appointments route for backward compatibility/redirect support */}
        <Route path="/my-appointments" element={<MyAppointments />} />
      </Route>

      {/* Doctor-specific routes */}
      <Route
        element={
          <ProtectedRoute allowedRoles={["doctor"]}>
            <DoctorLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/doctor/dashboard" element={<Dashboard />} />
        <Route path="/doctor/profile" element={<Profile />} />
        <Route path="/doctor/appointments" element={<DoctorAppointments />} />
        <Route path="/doctor/availability" element={<DoctorAvailability />} />
        <Route path="/doctor/wallet" element={<WalletPage />} />
      </Route>

      {/* Admin-specific routes */}
      <Route
        element={
          <ProtectedRoute allowedRoles={["admin"]}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/admin/dashboard" element={<Dashboard />} />
        <Route path="/admin/profile" element={<Profile />} />
        <Route path="/admin/doctors" element={<AdminDoctors />} />
        <Route path="/admin/vouchers" element={<AdminVouchers />} />
      </Route>

    </Routes>
  );
}

export default App;