import { useEffect, useState } from "react";
import { Card, Button, Spin, Result, Typography, Space, Divider } from "antd";
import {
  CheckCircleOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  UserOutlined,
  WalletOutlined,
  DoubleLeftOutlined,
  UnorderedListOutlined,
  SyncOutlined,
} from "@ant-design/icons";
import { getPatientAppointments } from "../../../api/appointment";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";

dayjs.extend(utc);
dayjs.extend(timezone);

const { Title, Paragraph, Text } = Typography;
const browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

export default function BookingSuccess() {
  const [verifying, setVerifying] = useState(true);
  const [appointment, setAppointment] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const redirectStatus = params.get("redirect_status");
    const paymentIntent = params.get("payment_intent");
    const token = localStorage.getItem("token");

    const appointmentId = params.get("appointmentId");

    const fetchLatest = async () => {
      try {
        const res = await getPatientAppointments(token);
        const list = res.data.appointments || [];
        if (appointmentId) {
          return list.find(a => String(a._id) === appointmentId) || null;
        }
        return list.length > 0 ? list[0] : null;
      } catch (err) {
        console.error("Failed to load appointments", err);
        return null;
      }
    };

    const pollStatus = async () => {
      let attempts = 0;
      const maxAttempts = 6; // Up to 12 seconds

      const runPoll = async () => {
        const latest = await fetchLatest();
        if (latest) {
          const isConfirmed =
            latest.paymentStatus === "PAID" ||
            String(latest.status).toUpperCase() === "CONFIRMED";

          if (isConfirmed || attempts >= maxAttempts) {
            setAppointment(latest);
            setVerifying(false);
          } else {
            attempts++;
            setTimeout(runPoll, 2000);
          }
        } else {
          setVerifying(false);
        }
      };

      await runPoll();
    };

    if (redirectStatus === "succeeded" || paymentIntent) {
      void pollStatus();
    } else {
      // Fallback: If landed directly without Stripe params, just show the latest appointment if any
      const loadStatic = async () => {
        const latest = await fetchLatest();
        setAppointment(latest);
        setVerifying(false);
      };
      void loadStatic();
    }
  }, []);

  const formatSlotTime = (appt) => {
    if (!appt) return "";
    const startObj = dayjs.utc(appt.startTime).tz(browserTimeZone);
    const endObj = appt.endTime ? dayjs.utc(appt.endTime).tz(browserTimeZone) : startObj.add(30, "minute");
    return `${startObj.format("dddd, MMMM D, YYYY")} at ${startObj.format("hh:mm A")} - ${endObj.format("hh:mm A")}`;
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        padding: "40px 24px",
        fontFamily: "'Inter', sans-serif"
      }}
    >
      <style>{`
        @keyframes pulse-ring {
          0% { transform: scale(0.95); opacity: 1; }
          50% { transform: scale(1.1); opacity: 0.5; }
          100% { transform: scale(1.3); opacity: 0; }
        }
        @keyframes check-appear {
          0% { transform: scale(0.5); opacity: 0; }
          100% { transform: scale(1); opacity: 1; }
        }
        .success-checkmark-container {
          position: relative;
          width: 88px;
          height: 88px;
          margin: 0 auto 24px auto;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .success-pulse-ring {
          position: absolute;
          width: 100%;
          height: 100%;
          border-radius: 50%;
          background: rgba(16, 185, 129, 0.15);
          animation: pulse-ring 2s infinite ease-out;
        }
        .success-circle-ball {
          position: relative;
          z-index: 2;
          width: 72px;
          height: 72px;
          border-radius: 50%;
          background: linear-gradient(135deg, #10B981 0%, #059669 100%);
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 10px 20px rgba(16, 185, 129, 0.3);
          animation: check-appear 0.6s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
        }
        .receipt-label {
          font-size: 11px;
          text-transform: uppercase;
          font-weight: 700;
          color: #94A3B8;
          letter-spacing: 0.8px;
          margin-bottom: 4px;
          display: block;
        }
        .receipt-value {
          font-size: 15px;
          font-weight: 700;
          color: #1E293B;
        }
      `}</style>

      <Card
        bordered={false}
        style={{
          width: "100%",
          maxWidth: 580,
          borderRadius: 24,
          boxShadow: "0 25px 50px -12px rgba(15, 23, 42, 0.08), 0 10px 15px -3px rgba(15, 23, 42, 0.04)",
          border: "1px solid rgba(255, 255, 255, 0.7)",
          background: "rgba(255, 255, 255, 0.85)",
          backdropFilter: "blur(20px)",
          padding: "24px 8px"
        }}
      >
        {verifying ? (
          <div style={{ textAlign: "center", padding: "48px 0" }}>
            <Spin indicator={<SyncOutlined spin style={{ fontSize: 44, color: "#3B82F6" }} />} />
            <Title level={3} style={{ marginTop: 28, fontWeight: 800, color: "#1E3A8A", margin: "24px 0 8px 0" }}>
              Verifying Your Payment
            </Title>
            <Paragraph style={{ color: "#475569", fontSize: 14, maxWidth: 360, margin: "0 auto" }}>
              Please hold on while we confirm details with Stripe. This will only take a couple of seconds. Do not reload.
            </Paragraph>
          </div>
        ) : (
          <div style={{ textAlign: "center" }}>
            {/* Pulsing Success Ring & Icon */}
            <div className="success-checkmark-container">
              <div className="success-pulse-ring" />
              <div className="success-circle-ball">
                <CheckCircleOutlined style={{ fontSize: 36, color: "#FFFFFF" }} />
              </div>
            </div>

            <Title level={2} style={{ fontWeight: 900, color: "#0F172A", margin: "0 0 6px 0", letterSpacing: "-0.5px" }}>
              Appointment Booked!
            </Title>
            <Paragraph style={{ color: "#64748B", fontSize: 15, margin: "0 0 32px 0" }}>
              Your transaction was successful and your consultation has been officially scheduled.
            </Paragraph>

            {appointment && (
              <div
                style={{
                  background: "#F8FAFC",
                  border: "1px solid #E2E8F0",
                  borderRadius: 20,
                  padding: "24px",
                  textAlign: "left",
                  marginBottom: 36
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: "50%",
                      background: "linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 100%)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 18,
                      color: "#2563EB"
                    }}
                  >
                    <UserOutlined />
                  </div>
                  <div>
                    <span className="receipt-label">Medical Specialist</span>
                    <span className="receipt-value">Dr. {appointment.doctorId?.name || "Specialist"}</span>
                  </div>
                </div>

                <Divider style={{ margin: "14px 0", borderColor: "#E2E8F0" }} />

                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: "50%",
                      background: "linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 100%)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 18,
                      color: "#10B981"
                    }}
                  >
                    <CalendarOutlined />
                  </div>
                  <div>
                    <span className="receipt-label">Consultation Schedule</span>
                    <span className="receipt-value" style={{ fontSize: 14 }}>{formatSlotTime(appointment)}</span>
                  </div>
                </div>

                <Divider style={{ margin: "14px 0", borderColor: "#E2E8F0" }} />

                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: "50%",
                      background: "linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 18,
                      color: "#D97706"
                    }}
                  >
                    <WalletOutlined />
                  </div>
                  <div>
                    <span className="receipt-label">Consultation Fee</span>
                    <span className="receipt-value">${appointment.fee !== undefined ? appointment.fee : 0} (Paid)</span>
                  </div>
                </div>
              </div>
            )}

            {/* Navigation Buttons Center */}
            <Space direction="vertical" size={12} style={{ width: "100%" }}>
              <Button
                type="primary"
                size="large"
                icon={<UnorderedListOutlined />}
                onClick={() => navigate("/patient/appointments")}
                style={{
                  height: 46,
                  width: "100%",
                  borderRadius: 12,
                  fontWeight: 700,
                  fontSize: 15,
                  background: "linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)",
                  border: "none",
                  boxShadow: "0 10px 15px -3px rgba(37, 99, 235, 0.25)"
                }}
              >
                View My Appointments
              </Button>
              <Button
                type="default"
                size="large"
                icon={<DoubleLeftOutlined />}
                onClick={() => navigate("/patient/dashboard")}
                style={{
                  height: 46,
                  width: "100%",
                  borderRadius: 12,
                  fontWeight: 700,
                  fontSize: 15,
                  border: "1px solid #CBD5E1",
                  color: "#475569",
                  background: "#FFFFFF"
                }}
              >
                Back to Dashboard
              </Button>
            </Space>
          </div>
        )}
      </Card>
    </div>
  );
}
