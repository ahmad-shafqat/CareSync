import { Card, Button, Typography, Result } from "antd";
import { ClockCircleOutlined, LogoutOutlined } from "@ant-design/icons";
import useAuthStore from "../../../store/authStore";
import { useNavigate } from "react-router-dom";

const { Title, Paragraph } = Typography;

export default function DoctorPending() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        background: "linear-gradient(135deg, #f5f7fb, #e9eef7)",
        padding: "40px 20px",
      }}
    >
      <Card
        style={{
          width: "100%",
          maxWidth: 600,
          borderRadius: 24,
          boxShadow: "0 20px 50px rgba(0,0,0,0.06)",
          border: "none",
          textAlign: "center",
          padding: "20px 10px",
        }}
      >
        <Result
          icon={
            <ClockCircleOutlined
              style={{
                fontSize: 72,
                color: "#1677ff",
                animation: "pulse 2s infinite ease-in-out",
              }}
            />
          }
          title={
            <Title level={2} style={{ margin: 0, fontWeight: 700 }}>
              Profile Under Review
            </Title>
          }
          subTitle={
            <Paragraph
              type="secondary"
              style={{ fontSize: 16, marginTop: 12, lineHeight: "1.6" }}
            >
              Hi <strong style={{ color: "#111827" }}>Dr. {user?.name || "Doctor"}</strong>, 
              your professional profile credentials have been submitted successfully and are currently pending review by our administrator. 
              You will receive full access to the clinical dashboard as soon as your account is approved.
            </Paragraph>
          }
          extra={[
            <Button
              key="logout"
              type="primary"
              size="large"
              icon={<LogoutOutlined />}
              onClick={handleLogout}
              style={{
                borderRadius: 8,
                padding: "0 32px",
                height: 48,
                fontSize: 16,
                fontWeight: "600",
                boxShadow: "0 4px 12px rgba(22, 119, 255, 0.2)",
              }}
            >
              Sign Out
            </Button>,
          ]}
        />
        
        {/* Simple inline keyframe style inject for pulse micro-animation */}
        <style dangerouslySetInnerHTML={{__html: `
          @keyframes pulse {
            0% { transform: scale(1); opacity: 1; }
            50% { transform: scale(1.08); opacity: 0.85; }
            100% { transform: scale(1); opacity: 1; }
          }
        `}} />
      </Card>
    </div>
  );
}
