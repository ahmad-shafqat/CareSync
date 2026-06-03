import React from "react";
import {
  DashboardOutlined,
  UserOutlined,
  UnorderedListOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import DashboardLayout from "./Dashboard";

export default function DoctorLayout() {
  const doctorMenuItems = [
    { key: "/doctor/dashboard", icon: <DashboardOutlined />, label: "Dashboard" },
    { key: "/doctor/profile", icon: <UserOutlined />, label: "Profile" },
    { key: "/doctor/appointments", icon: <UnorderedListOutlined />, label: "Appointments" },
    { key: "/doctor/availability", icon: <UserOutlined />, label: "Availability" },
    { key: "/doctor/wallet", icon: <WalletOutlined />, label: "Earnings" },
  ];

  return <DashboardLayout sidebarItems={doctorMenuItems} />;
}
