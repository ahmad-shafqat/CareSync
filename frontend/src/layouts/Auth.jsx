import { Layout } from "antd";
import { Outlet } from "react-router-dom";

const { Content } = Layout;

const AuthLayout = () => {
  return (
    <Layout
      style={{
        minHeight: "100vh",
        background: "#f5f7fb",
      }}
    >
      <Content
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: "100vh",
        }}
      >
        <div style={{ width: "100%", maxWidth: 520 }}>
          <Outlet />
        </div>
      </Content>
    </Layout>
  );
};

export default AuthLayout;