import React from "react";
import {
  DashboardOutlined,
  UserOutlined,
  UnorderedListOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import DashboardLayout from "./Dashboard";

export default function PatientLayout() {
  const patientMenuItems = [
    { key: "/patient/dashboard", icon: <DashboardOutlined />, label: "Dashboard" },
    { key: "/patient/profile", icon: <UserOutlined />, label: "Profile" },
    { key: "/patient/book", icon: <UnorderedListOutlined />, label: "Book Appointment" },
    { key: "/patient/appointments", icon: <UnorderedListOutlined />, label: "My Appointments" },
    { key: "/patient/wallet", icon: <WalletOutlined />, label: "Payments" },
  ];

  return <DashboardLayout sidebarItems={patientMenuItems} />;
}
