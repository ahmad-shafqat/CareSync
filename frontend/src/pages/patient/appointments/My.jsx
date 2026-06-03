import { useEffect, useState } from "react";
import { List, Card, Button, Row, Col, Tag, Space, Divider, Spin, Empty, Tabs, message, Rate, Modal, Popconfirm } from "antd";
import {
  CalendarOutlined,
  CheckCircleOutlined,
  SyncOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
  StarOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import { getPatientAppointments, createReview } from "../../../api/appointment";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import axios from "axios";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";

dayjs.extend(utc);
dayjs.extend(timezone);

const stripePublishableKey = import.meta.env.VITE_STRIPE_PUBLIC_KEY || import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
const stripePromise = stripePublishableKey ? loadStripe(stripePublishableKey) : null;

const browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

const normalizeStatus = (status) => String(status || "").toUpperCase();

function StripePaymentForm({ returnUrl }) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!stripe || !elements) {
      message.error("Stripe is still loading. Please try again in a moment.");
      return;
    }

    setSubmitting(true);
    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: returnUrl,
      },
    });

    if (error) {
      message.error(error.message || "Payment confirmation failed");
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div style={{ marginBottom: 16 }}>
        <PaymentElement />
      </div>
      <Button
        type="primary"
        htmlType="submit"
        loading={submitting}
        disabled={!stripe || !elements}
        style={{
          height: 42,
          width: "100%",
          background: "linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)",
          borderColor: "#2563EB",
          borderRadius: 12,
          fontWeight: 700,
        }}
      >
        Pay Securely
      </Button>
    </form>
  );
}

export default function MyAppointments() {
  const [appts, setAppts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("all");
  const navigate = useNavigate();

  // Rating and review states
  const [ratingModalVisible, setRatingModalVisible] = useState(false);
  const [ratingAppointment, setRatingAppointment] = useState(null);
  const [ratingValue, setRatingValue] = useState(5);
  const [submittingRating, setSubmittingRating] = useState(false);

  // Payment states
  const [payingClientSecret, setPayingClientSecret] = useState("");
  const [payingAppointmentId, setPayingAppointmentId] = useState(null);
  const [paymentModalVisible, setPaymentModalVisible] = useState(false);
  const [loadingPaymentSecret, setLoadingPaymentSecret] = useState(false);

  const handleOpenPaymentModal = async (apptId) => {
    setLoadingPaymentSecret(true);
    setPayingAppointmentId(apptId);
    try {
      const token = localStorage.getItem("token");
      const res = await axios.get(`http://localhost:5000/api/appointments/${apptId}/payment-intent`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setPayingClientSecret(res.data.clientSecret);
      setPaymentModalVisible(true);
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to initiate Stripe payment checkout");
    } finally {
      setLoadingPaymentSecret(false);
    }
  };

  const fetchAppointments = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      const res = await getPatientAppointments(token);
      setAppts(res.data.appointments || []);
    } catch (err) {
      console.error("Failed to load appointments", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAppointments();
  }, []);

  const openRatingModal = (appt) => {
    setRatingAppointment(appt);
    setRatingValue(5);
    setRatingModalVisible(true);
  };

  const handleRatingSubmit = async () => {
    if (!ratingAppointment) return;
    setSubmittingRating(true);
    try {
      const token = localStorage.getItem("token");
      await createReview({
        appointmentId: ratingAppointment._id,
        rating: ratingValue
      }, token);
      message.success("Thank you for rating your consultation!");
      setRatingModalVisible(false);
      setRatingAppointment(null);
      fetchAppointments();
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to submit rating");
    } finally {
      setSubmittingRating(false);
    }
  };

  const handleVerifyCompletion = async (id, isCompleted) => {
    try {
      const token = localStorage.getItem("token");
      await axios.put(`http://localhost:5000/api/appointments/${id}/verify`, { isCompleted }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      message.success(isCompleted ? "Thank you for confirming completion!" : "Dispute recorded. Escrow is held.");
      fetchAppointments();
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to submit verification status");
    }
  };

  const handlePatientCancel = async (id) => {
    try {
      const token = localStorage.getItem("token");
      const res = await axios.put(`http://localhost:5000/api/appointments/${id}/cancel-patient`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      message.success(res.data?.message || "Appointment request cancelled successfully.");
      fetchAppointments();
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to cancel request");
    }
  };

  const totalCount = appts.length;
  const confirmedCount = appts.filter(a => normalizeStatus(a.status) === "CONFIRMED").length;
  const completedCount = appts.filter(a => normalizeStatus(a.status) === "COMPLETED").length;
  const pendingCount = appts.filter(a => normalizeStatus(a.status) === "PENDING").length;
  const cancelledCount = appts.filter(a => normalizeStatus(a.status) === "CANCELLED").length;
  const failedCount = appts.filter(a => normalizeStatus(a.status) === "PAYMENT_FAILED").length;

  const filteredAppts = appts.filter(appt => {
    if (activeTab === "all") return true;
    return normalizeStatus(appt.status).toLowerCase() === activeTab;
  });

  return (
    <div style={{ background: "#F8FAFC", minHeight: "100vh", padding: "40px 24px" }}>
      <div style={{ maxWidth: 900, margin: "0 auto" }}>

        {/* Header Block */}
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", marginBottom: 32, flexWrap: "wrap", gap: 16 }}>
          <div>
            <h1 style={{ fontSize: 28, fontWeight: 800, color: "#0F172A", margin: 0, letterSpacing: "-0.5px" }}>
              My Appointments
            </h1>
            <p style={{ fontSize: 14, color: "#64748B", margin: "6px 0 0 0" }}>
              Manage your upcoming sessions and view your booking request logs.
            </p>
          </div>
        </div>

        {/* Stats Metrics Grid */}
        <Row gutter={[16, 16]} style={{ marginBottom: 32 }}>
          <Col xs={24} sm={8}>
            <div style={{
              background: "linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 100%)",
              border: "1px solid #BFDBFE",
              borderRadius: 16,
              padding: "18px 20px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.02)"
            }}>
              <div>
                <span style={{ fontSize: 12, color: "#1E40AF", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px", display: "block", marginBottom: 4 }}>Total Bookings</span>
                <span style={{ fontSize: 28, fontWeight: 800, color: "#1E3A8A", lineHeight: 1.2 }}>{totalCount}</span>
              </div>
              <div style={{ background: "#3B82F6", color: "white", width: 44, height: 44, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>
                <CalendarOutlined />
              </div>
            </div>
          </Col>
          <Col xs={24} sm={8}>
            <div style={{
              background: "linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 100%)",
              border: "1px solid #A7F3D0",
              borderRadius: 16,
              padding: "18px 20px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.02)"
            }}>
              <div>
                <span style={{ fontSize: 12, color: "#065F46", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px", display: "block", marginBottom: 4 }}>Confirmed</span>
                <span style={{ fontSize: 28, fontWeight: 800, color: "#064E3B", lineHeight: 1.2 }}>{confirmedCount}</span>
              </div>
              <div style={{ background: "#10B981", color: "white", width: 44, height: 44, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>
                <CheckCircleOutlined />
              </div>
            </div>
          </Col>
          <Col xs={24} sm={8}>
            <div style={{
              background: "linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%)",
              border: "1px solid #FDE68A",
              borderRadius: 16,
              padding: "18px 20px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.02)"
            }}>
              <div>
                <span style={{ fontSize: 12, color: "#92400E", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px", display: "block", marginBottom: 4 }}>Pending</span>
                <span style={{ fontSize: 28, fontWeight: 800, color: "#78350F", lineHeight: 1.2 }}>{pendingCount}</span>
              </div>
              <div style={{ background: "#F59E0B", color: "white", width: 44, height: 44, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>
                <SyncOutlined />
              </div>
            </div>
          </Col>
        </Row>



        {/* Tab Filters */}
        <div style={{ background: "#FFFFFF", padding: "8px 16px", borderRadius: 16, border: "1px solid #E2E8F0", marginBottom: 24, boxShadow: "0 2px 8px rgba(0,0,0,0.01)" }}>
          <Tabs
            activeKey={activeTab}
            onChange={setActiveTab}
            tabBarStyle={{ borderBottom: "none", margin: 0 }}
            items={[
              { key: "all", label: <span style={{ fontWeight: 600 }}>All ({totalCount})</span> },
              { key: "confirmed", label: <span style={{ fontWeight: 600, color: "#10B981" }}>Confirmed ({confirmedCount})</span> },
              { key: "completed", label: <span style={{ fontWeight: 600, color: "#3B82F6" }}>Completed ({completedCount})</span> },
              { key: "pending", label: <span style={{ fontWeight: 600, color: "#F59E0B" }}>Pending ({pendingCount})</span> },
              { key: "cancelled", label: <span style={{ fontWeight: 600, color: "#EF4444" }}>Cancelled ({cancelledCount})</span> },
              { key: "payment_failed", label: <span style={{ fontWeight: 600, color: "#DC2626" }}>Payment Failed ({failedCount})</span> },
            ]}
          />
        </div>

        {/* List Content */}
        {loading ? (
          <div style={{ textAlign: "center", padding: "64px 0", background: "#FFFFFF", borderRadius: 20, border: "1px solid #E2E8F0", boxShadow: "0 4px 10px rgba(0,0,0,0.01)" }}>
            <Spin size="large" tip="Retrieving your schedule..." />
          </div>
        ) : filteredAppts.length === 0 ? (
          <Card bordered={false} style={{ borderRadius: 20, border: "1px solid #E2E8F0", textAlign: "center", padding: "64px 24px", boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.02)" }}>
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={
                <div>
                  <h3 style={{ fontSize: 16, color: "#0F172A", fontWeight: 700, margin: "16px 0 4px 0" }}>No Appointments Found</h3>
                  <p style={{ color: "#64748B", fontSize: 14, maxWidth: 380, margin: "0 auto 16px auto" }}>
                    {activeTab === "all"
                      ? "You haven't scheduled any medical consultations yet. Find a medical practitioner to get started!"
                      : `You do not have any appointments categorized under "${activeTab}" status.`}
                  </p>
                </div>
              }
            >
              {activeTab === "all" && (
                <Button
                  type="primary"
                  onClick={() => navigate("/patient/book")}
                  style={{
                    height: 40,
                    background: "linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)",
                    borderColor: "#2563EB",
                    borderRadius: 10,
                    fontWeight: 600,
                    boxShadow: "0 4px 12px rgba(37, 99, 235, 0.15)"
                  }}
                >
                  Schedule Your First Consult
                </Button>
              )}
            </Empty>
          </Card>
        ) : (
          <List
            grid={{ gutter: 16, column: 1 }}
            dataSource={filteredAppts}
            pagination={{
              pageSize: 5,
              showSizeChanger: false,
              style: { textAlign: "center", marginTop: 32 }
            }}
            renderItem={(item) => {
              let startObj = null;
              let endObj = null;

              const rawStart = item.startTime || item.slotTime;
              if (rawStart) {
                const parsed = dayjs.utc(rawStart);
                if (parsed.isValid()) {
                  startObj = parsed.tz(browserTimeZone);
                  if (item.endTime) {
                    const parsedEnd = dayjs.utc(item.endTime);
                    if (parsedEnd.isValid()) {
                      endObj = parsedEnd.tz(browserTimeZone);
                    }
                  }
                  if (!endObj) {
                    endObj = startObj.add(30, 'minute');
                  }
                }
              }

              if (!startObj && item.time) {
                const parts = String(item.time).split("-").map(p => p.trim());
                const startTimeStr = parts[0];
                const endTimeStr = parts[1];
                const dateBase = item.createdAt ? dayjs.utc(item.createdAt).tz(browserTimeZone) : dayjs.utc().tz(browserTimeZone);

                const parseTimeStr = (str, baseDate) => {
                  if (!str) return null;
                  const match = str.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
                  if (!match) return null;
                  let h = Number(match[1]);
                  const m = Number(match[2]);
                  const ampm = match[3];
                  if (ampm) {
                    const isPM = ampm.toUpperCase() === "PM";
                    if (isPM && h !== 12) h += 12;
                    if (!isPM && h === 12) h = 0;
                  }
                  return baseDate.hour(h).minute(m).second(0).millisecond(0);
                };

                const parsedStart = parseTimeStr(startTimeStr, dateBase);
                if (parsedStart && parsedStart.isValid()) {
                  startObj = parsedStart;
                  const parsedEnd = parseTimeStr(endTimeStr, dateBase);
                  if (parsedEnd && parsedEnd.isValid()) {
                    endObj = parsedEnd;
                  } else {
                    endObj = startObj.add(30, 'minute');
                  }
                }
              }

              if (!startObj && item.createdAt) {
                const parsed = dayjs.utc(item.createdAt);
                if (parsed.isValid()) {
                  startObj = parsed.tz(browserTimeZone);
                  endObj = startObj.add(30, 'minute');
                }
              }

              if (!startObj) {
                startObj = dayjs.utc(0).tz(browserTimeZone);
                endObj = startObj.add(30, 'minute');
              }

              const formattedDate = startObj.format("dddd, MMMM D, YYYY");
              const formattedTime = `${startObj.format("hh:mm A")} - ${endObj.format("hh:mm A")}`;
              const doctorName = item.doctorId?.name || "Practitioner";
              const docAvatar = item.doctorId?.avatar;
              const nameInitial = doctorName.charAt(0).toUpperCase();
              const normalizedStatus = normalizeStatus(item.status);
              const normalizedPaymentStatus = normalizeStatus(item.paymentStatus);

              // Custom color-coded indicators
              let borderLeftStyle = "6px solid #CBD5E1";
              let statusTag = <Tag color="default">Unknown</Tag>;
              let paymentTag = null;

              if (normalizedStatus === "CONFIRMED") {
                borderLeftStyle = "6px solid #10B981";
                statusTag = (
                  <Tag color="success" style={{ display: "flex", alignItems: "center", gap: 6, borderRadius: 8, fontWeight: 700, padding: "4px 10px", fontSize: 12 }}>
                    <CheckCircleOutlined /> Confirmed
                  </Tag>
                );
              } else if (normalizedStatus === "COMPLETED") {
                borderLeftStyle = "6px solid #3B82F6";
                statusTag = (
                  <Tag color="processing" style={{ display: "flex", alignItems: "center", gap: 6, borderRadius: 8, fontWeight: 700, padding: "4px 10px", fontSize: 12 }}>
                    <CheckCircleOutlined style={{ color: "#3B82F6" }} /> Completed
                  </Tag>
                );
              } else if (normalizedStatus === "PENDING") {
                borderLeftStyle = "6px solid #F59E0B";
                statusTag = (
                  <Tag color="warning" style={{ display: "flex", alignItems: "center", gap: 6, borderRadius: 8, fontWeight: 700, padding: "4px 10px", fontSize: 12 }}>
                    <SyncOutlined spin /> Pending Request
                  </Tag>
                );
              } else if (normalizedStatus === "CANCELLED") {
                borderLeftStyle = "6px solid #EF4444";
                statusTag = (
                  <Tag color="error" style={{ display: "flex", alignItems: "center", gap: 6, borderRadius: 8, fontWeight: 700, padding: "4px 10px", fontSize: 12 }}>
                    <CloseCircleOutlined /> Cancelled
                  </Tag>
                );
              } else if (normalizedStatus === "PAYMENT_FAILED") {
                borderLeftStyle = "6px solid #DC2626";
                statusTag = (
                  <Tag color="error" style={{ display: "flex", alignItems: "center", gap: 6, borderRadius: 8, fontWeight: 700, padding: "4px 10px", fontSize: 12 }}>
                    <CloseCircleOutlined /> Payment Failed
                  </Tag>
                );
              }

              if (normalizedPaymentStatus === "PAID") {
                paymentTag = <Tag color="success">Payment: Paid</Tag>;
              } else if (normalizedPaymentStatus === "FAILED") {
                paymentTag = <Tag color="error">Payment: Failed</Tag>;
              } else if (normalizedPaymentStatus === "UNPAID") {
                paymentTag = <Tag color="warning">Payment: Unpaid</Tag>;
              }

              return (
                <List.Item style={{ marginBottom: 16, paddingBottom: 0 }}>
                  <style>{`
                    .appointment-item-card {
                      transition: transform 0.2s ease, box-shadow 0.2s ease !important;
                    }
                    .appointment-item-card:hover {
                      transform: translateY(-2px);
                      box-shadow: 0 12px 24px -10px rgba(0, 0, 0, 0.06), 0 4px 8px -2px rgba(0, 0, 0, 0.02) !important;
                    }
                  `}</style>
                  <Card
                    bordered={false}
                    className="appointment-item-card"
                    style={{
                      borderRadius: 16,
                      borderLeft: borderLeftStyle,
                      boxShadow: "0 4px 12px rgba(0,0,0,0.015), 0 1px 2px rgba(0,0,0,0.01)",
                      overflow: "hidden"
                    }}
                    bodyStyle={{ padding: "24px" }}
                  >
                    <Row align="middle" gutter={[24, 16]}>

                      {/* Avatar of Doctor */}
                      <Col xs={24} sm={4} style={{ display: "flex", justifyContent: "center" }}>
                        {docAvatar ? (
                          <img
                            src={`http://localhost:5000${docAvatar}`}
                            alt={doctorName}
                            style={{
                              width: 64,
                              height: 64,
                              borderRadius: "50%",
                              objectFit: "cover",
                              boxShadow: "0 4px 12px rgba(0,0,0,0.06)",
                              border: "2px solid #FFFFFF"
                            }}
                          />
                        ) : (
                          <div style={{
                            width: 64,
                            height: 64,
                            borderRadius: "50%",
                            background: "linear-gradient(135deg, #3B82F6 0%, #1D4ED8 100%)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: 22,
                            fontWeight: 800,
                            color: "#FFFFFF",
                            boxShadow: "0 4px 12px rgba(37, 99, 235, 0.15)"
                          }}>
                            {nameInitial}
                          </div>
                        )}
                      </Col>

                      {/* Content block */}
                      <Col xs={24} sm={14}>
                        <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                          <span style={{ fontSize: 11, textTransform: "uppercase", fontWeight: 700, color: "#94A3B8", letterSpacing: "1px" }}>
                            Assigned Medical Specialist
                          </span>
                          <h3 style={{ fontSize: 18, fontWeight: 800, color: "#0F172A", margin: 0 }}>
                            Dr. {doctorName}
                          </h3>


                          <Divider style={{ margin: "14px 0", borderColor: "#F1F5F9" }} />

                          <Space size={16} wrap>
                            <span style={{ fontSize: 13, color: "#334155", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 6 }}>
                              <CalendarOutlined style={{ color: "#3B82F6", fontSize: 14 }} /> {formattedDate}
                            </span>
                            <span style={{ fontSize: 13, color: "#334155", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 6 }}>
                              <ClockCircleOutlined style={{ color: "#3B82F6", fontSize: 14 }} /> {formattedTime}
                            </span>
                            <span style={{ fontSize: 13, color: "#B45309", fontWeight: 700, background: "#FEF3C7", padding: "2px 8px", borderRadius: 6, display: "inline-flex", alignItems: "center" }}>
                              Fee: ${item.fee !== undefined ? item.fee : 0}
                            </span>
                            {paymentTag}
                          </Space>
                          {item.reason && (
                            <p style={{ fontSize: 12, color: "#64748B", margin: "8px 0 0 0", fontStyle: "italic" }}>
                              Reason: {item.reason}
                            </p>
                          )}

                          {/* Verification Box: PENDING */}
                          {item.status === "COMPLETED" && item.verificationStatus === "PENDING" && (
                            <div style={{
                              marginTop: 16,
                              padding: "12px 16px",
                              background: "#FFFBEB",
                              border: "1px solid #FDE68A",
                              borderRadius: 12,
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              flexWrap: "wrap",
                              gap: 12
                            }}>
                              <div>
                                <span style={{ fontWeight: 700, color: "#78350F", display: "block", fontSize: 13 }}>
                                  Verify Consultation Completion
                                </span>
                                <span style={{ color: "#92400E", fontSize: 12 }}>
                                  Doctor marked this session as completed. Did it take place?
                                </span>
                              </div>
                              <Space size={8}>
                                <Popconfirm
                                  title="Confirm that the session took place successfully?"
                                  onConfirm={() => handleVerifyCompletion(item._id, true)}
                                  okText="Yes"
                                  cancelText="Cancel"
                                >
                                  <Button
                                    type="primary"
                                    size="small"
                                    style={{
                                      background: "#10B981",
                                      borderColor: "#10B981",
                                      borderRadius: 6,
                                      fontWeight: 700,
                                      fontSize: 12
                                    }}
                                  >
                                    Yes
                                  </Button>
                                </Popconfirm>
                                <Popconfirm
                                  title="Flag this session as incomplete? Escrow funds will be held in dispute."
                                  onConfirm={() => handleVerifyCompletion(item._id, false)}
                                  okText="No, not completed"
                                  cancelText="Cancel"
                                >
                                  <Button
                                    danger
                                    size="small"
                                    style={{
                                      borderRadius: 6,
                                      fontWeight: 700,
                                      fontSize: 12
                                    }}
                                  >
                                    No
                                  </Button>
                                </Popconfirm>
                              </Space>
                            </div>
                          )}

                          {/* Verification Box: DISPUTED */}
                          {item.status === "COMPLETED" && item.verificationStatus === "DISPUTED" && (
                            <div style={{
                              marginTop: 16,
                              padding: "10px 14px",
                              background: "#FEF2F2",
                              border: "1px solid #FEE2E2",
                              borderRadius: 10,
                              color: "#991B1B",
                              fontSize: 12,
                              fontWeight: 600
                            }}>
                              ⚠️ You marked this appointment as incomplete. Escrow is currently held in dispute for admin review.
                            </div>
                          )}
                        </div>
                      </Col>

                      {/* Status Tag & Rate Action */}
                      <Col xs={24} sm={6} style={{ display: "flex", justifyContent: "flex-end" }}>
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 10 }}>
                          {statusTag}

                          {/* Patient Cancel Option (only allowed if PENDING) */}
                          {normalizedStatus === "PENDING" && (
                            <Popconfirm
                              title={normalizedPaymentStatus === "UNPAID" ? "Cancel this booking request?" : "Cancel this booking request? Your Stripe payment will be fully refunded."}
                              onConfirm={() => handlePatientCancel(item._id)}
                              okText="Yes, Cancel"
                              cancelText="No"
                            >
                              <Button
                                danger
                                size="small"
                                style={{
                                  borderRadius: 8,
                                  fontWeight: 700,
                                  fontSize: 12,
                                  marginTop: 4
                                }}
                              >
                                Cancel Request
                              </Button>
                            </Popconfirm>
                          )}

                          {normalizedStatus === "PENDING" && normalizedPaymentStatus === "UNPAID" && (
                            <Button
                              type="primary"
                              size="small"
                              loading={loadingPaymentSecret && payingAppointmentId === item._id}
                              onClick={() => handleOpenPaymentModal(item._id)}
                              style={{
                                borderRadius: 8,
                                fontWeight: 700,
                                fontSize: 12,
                                background: "linear-gradient(135deg, #10B981 0%, #059669 100%)",
                                borderColor: "#10B981",
                                marginTop: 4
                              }}
                            >
                              Pay Now
                            </Button>
                          )}

                          {normalizedStatus === "COMPLETED" && (
                            <div style={{ marginTop: 4 }}>
                              {/* Only allow rating if verified */}
                              {item.verificationStatus === "VERIFIED" ? (
                                item.review ? (
                                  <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
                                    <span style={{ fontSize: 11, color: "#94A3B8", fontWeight: 600 }}>Your Rating</span>
                                    <Rate disabled defaultValue={item.review.rating} style={{ fontSize: 15, color: "#FBBF24" }} />
                                  </div>
                                ) : (
                                  <Button
                                    type="primary"
                                    size="small"
                                    icon={<StarOutlined />}
                                    onClick={() => openRatingModal(item)}
                                    style={{
                                      borderRadius: 8,
                                      fontSize: 12,
                                      fontWeight: 700,
                                      background: "linear-gradient(135deg, #F59E0B 0%, #D97706 100%)",
                                      borderColor: "#F59E0B",
                                      height: 32,
                                      boxShadow: "0 4px 10px rgba(245, 158, 11, 0.2)"
                                    }}
                                  >
                                    Rate Session
                                  </Button>
                                )
                              ) : (
                                <span style={{ fontSize: 11, color: "#64748B", fontWeight: 500, fontStyle: "italic" }}>
                                  {item.verificationStatus === "DISPUTED" ? "Rating blocked" : "Verification pending"}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </Col>
                    </Row>
                  </Card>
                </List.Item>
              );
            }}
          />
        )}

      </div>

      {/* Interactive Review and Rating Modal */}
      <Modal
        title={
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <span style={{ fontSize: 18, fontWeight: 800, color: "#0F172A" }}>Rate Consultation</span>
            <span style={{ fontSize: 13, fontWeight: 500, color: "#64748B" }}>
              with Dr. {ratingAppointment?.doctorId?.name || "Practitioner"}
            </span>
          </div>
        }
        open={ratingModalVisible}
        onCancel={() => setRatingModalVisible(false)}
        width={400}
        destroyOnClose
        footer={[
          <Button key="cancel" onClick={() => setRatingModalVisible(false)} style={{ borderRadius: 8 }}>
            Cancel
          </Button>,
          <Button
            key="submit"
            type="primary"
            loading={submittingRating}
            onClick={handleRatingSubmit}
            style={{
              borderRadius: 8,
              background: "linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)",
              borderColor: "#2563EB",
              fontWeight: 700
            }}
          >
            Submit Rating
          </Button>
        ]}
        styles={{ body: { padding: "24px 0", textAlign: "center" } }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
          <p style={{ color: "#475569", fontSize: 14, margin: 0 }}>
            How would you rate your consultation experience?
          </p>
          <Rate
            allowClear={false}
            value={ratingValue}
            onChange={setRatingValue}
            style={{ fontSize: 36, color: "#FBBF24" }}
          />
          <span style={{ fontSize: 24, fontWeight: 800, color: "#D97706" }}>
            {ratingValue} / 5
          </span>
        </div>
      </Modal>

      {/* Stripe Payment Modal */}
      <Modal
        title={
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <span style={{ fontSize: 18, fontWeight: 800, color: "#0F172A" }}>Secure Payment Checkout</span>
            <span style={{ fontSize: 13, fontWeight: 500, color: "#64748B" }}>
              Complete payment for your scheduled slot(s)
            </span>
          </div>
        }
        open={paymentModalVisible}
        onCancel={() => setPaymentModalVisible(false)}
        width={480}
        destroyOnClose
        footer={null}
        styles={{ body: { padding: "16px 0" } }}
      >
        <div style={{ padding: "0 24px" }}>
          {payingClientSecret && stripePromise ? (
            <Elements
              key={payingClientSecret}
              stripe={stripePromise}
              options={{
                clientSecret: payingClientSecret,
                appearance: {
                  theme: "stripe",
                },
              }}
            >
              <div style={{ background: "#EFF6FF", border: "1px solid #BFDBFE", borderRadius: 12, padding: 12, marginBottom: 16, fontSize: 12, color: "#1E3A8A" }}>
                <strong>Safe Checkout:</strong> Please enter your card details below to complete your payment.
              </div>
              <StripePaymentForm returnUrl={`${window.location.origin}/patient/appointments/success?appointmentId=${payingAppointmentId || ""}`} />
            </Elements>
          ) : (
            <div style={{ textAlign: "center", padding: "20px 0" }}>
              <Spin size="large" tip="Loading Stripe Checkout..." />
            </div>
          )}
        </div>
      </Modal>

    </div>
  );
}
