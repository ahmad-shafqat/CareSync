import React from "react";
import { Layout, Menu } from "antd";
import {
  DashboardOutlined,
  UnorderedListOutlined,
  UserOutlined,
} from "@ant-design/icons";

const { Header, Sider, Content } = Layout;

const DashboardLayout = ({ children }) => {
  return (
    <Layout style={{ minHeight: "100vh", width: "100%" }}>

      {/* SIDEBAR */}
      <Sider>
        <div style={{ color: "white", textAlign: "center", padding: 16, fontWeight: "bold" }}>
          Task Manager
        </div>

        <Menu
          theme="dark"
          mode="inline"
          items={[
            {
              key: "1",
              icon: <DashboardOutlined />,
              label: "Dashboard",
            },
            {
              key: "2",
              icon: <UnorderedListOutlined />,
              label: "Tasks",
            },
            {
              key: "3",
              icon: <UserOutlined />,
              label: "Profile",
            },
          ]}
        />
      </Sider>

      {/* MAIN AREA */}
      <Layout>

        {/* HEADER */}
        <Header style={{ background: "#fff", padding: 0 }} />

        {/* CONTENT */}
        <Content>
          <div style={{minHeight: "100vh", background: "#f5f5f5" }}>
            {children}
          </div>
        </Content>

      </Layout>
    </Layout>
  );
};

export default DashboardLayout;