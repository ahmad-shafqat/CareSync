// role-based layout selector
import useAuthStore from "../store/authStore";
import AdminLayout from "./Admin";
import DoctorLayout from "./Doctor";
import PatientLayout from "./Patient";
import DashboardLayout from "./Dashboard";

export default function RoleLayout() {
  const user = useAuthStore((s) => s.user);

  if (!user) return <DashboardLayout />;

  if (user.role === "admin") return <AdminLayout />;
  if (user.role === "doctor") return <DoctorLayout />;
  if (user.role === "patient") return <PatientLayout />;
  return <DashboardLayout />;
}
