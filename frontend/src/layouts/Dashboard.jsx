import { useEffect } from "react";
import { Layout, Menu, Dropdown, Avatar, Modal } from "antd";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  DashboardOutlined,
  UserOutlined,
  LogoutOutlined,
} from "@ant-design/icons";
import axios from "axios";

import useAuthStore from "../store/authStore";
const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

const { Header, Sider, Content } = Layout;

const DashboardLayout = ({ sidebarItems }) => {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const setUser = useAuthStore((state) => state.setUser);



  // DashboardLayout rendered

  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    Modal.confirm({
      title: "Are you sure you want to logout?",
      okText: "Logout",
      cancelText: "Cancel",
      onOk: () => {
        logout();
        navigate("/login");
      },
    });
  };

  const userMenuItems = [
    {
      key: "profile",
      icon: <UserOutlined />,
      label: "Profile",
      onClick: () => navigate(`/${user?.role || "patient"}/profile`),
    },
    {
      key: "logout",
      icon: <LogoutOutlined />,
      label: "Logout",
      onClick: handleLogout,
    },
  ];

  return (
    <Layout style={{ minHeight: "100vh" }}>
      {/* Sidebar */}
      <Sider
        width={220}
        theme="dark"
        style={{
          position: "fixed",
          left: 0,
          top: 0,
          bottom: 0,
          height: "100vh",
          background: "#001529",
        }}
      >
        <div
          style={{
            color: "white",
            textAlign: "center",
            padding: "20px 16px",
            borderBottom: "1px solid rgba(255,255,255,0.1)",
          }}
        >
          <div style={{ fontSize: 20, fontWeight: "bold" }}>Appointments</div>
          {user?.role && (
            <div
              style={{
                fontSize: 14,
                fontWeight: 500,
                color: "#3c3cffff",
                marginTop: 4,
                textTransform: "uppercase",
                letterSpacing: "1px",
              }}
            >
              {user.role}
            </div>
          )}
        </div>

        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          onClick={({ key }) => navigate(key)}
          style={{
            background: "#001529",
            borderRight: 0,
          }}
          items={sidebarItems || [
            { key: "/dashboard", icon: <DashboardOutlined />, label: "Dashboard" },
            { key: "/profile", icon: <UserOutlined />, label: "Profile" },
          ]}
        />
      </Sider>

      {/* Main Layout */}
      <Layout
        style={{
          marginLeft: 220,
          minHeight: "100vh",
        }}
      >
        {/* Header */}
        <Header
          style={{
            background: "#fff",
            padding: "0 24px",
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            borderBottom: "1px solid #f0f0f0",
            position: "sticky",
            top: 0,
            zIndex: 100,
          }}
        >
          <Dropdown menu={{ items: userMenuItems }} trigger={["click"]}>
            <button
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                border: "none",
                background: "transparent",
                cursor: "pointer",
              }}
            >
              <Avatar
                style={{ backgroundColor: "#1677ff" }}
                src={user?.avatar ? (user.avatar.startsWith("http") ? user.avatar : `${API_BASE}${user.avatar}`) : undefined}
              >
                {!user?.avatar && (user?.name?.charAt(0)?.toUpperCase() || "U")}
              </Avatar>

              <span style={{ fontWeight: 500 }}>{user?.name || "User"}</span>
            </button>
          </Dropdown>

        </Header>

        {/* Content */}
        <Content
          style={{
            padding: 24,
            background: "#f5f5f5",
            minHeight: "calc(100vh - 64px)",
            overflowX: "hidden",
          }}
        >
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
};

export default DashboardLayout;