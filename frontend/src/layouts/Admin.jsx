import React from "react";
import {
  DashboardOutlined,
  UserOutlined,
  UnorderedListOutlined,
  GiftOutlined,
} from "@ant-design/icons";
import DashboardLayout from "./Dashboard";

export default function AdminLayout() {
  const adminMenuItems = [
    { key: "/admin/dashboard", icon: <DashboardOutlined />, label: "Dashboard" },
    { key: "/admin/profile", icon: <UserOutlined />, label: "Profile" },
    { key: "/admin/doctors", icon: <UnorderedListOutlined />, label: "Doctors Approval" },
    { key: "/admin/users", icon: <UserOutlined />, label: "Users" },
    { key: "/admin/vouchers", icon: <GiftOutlined />, label: "Discount Vouchers" },
  ];

  return <DashboardLayout sidebarItems={adminMenuItems} />;
}
