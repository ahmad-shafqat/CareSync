import { useEffect, useState } from "react";
import { List, Card, Button, Space, Popconfirm, message, Row, Col, Tag, Divider, Spin, Empty, Tabs } from "antd";
import {
  CalendarOutlined,
  CheckCircleOutlined,
  SyncOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
} from "@ant-design/icons";
import { getDoctorAppointments, updateAppointmentStatus } from "../../../api/appointment";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";

dayjs.extend(utc);
dayjs.extend(timezone);

const browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

const normalizeStatus = (status) => String(status || "").toUpperCase();

export default function DoctorAppointments() {
  const [appts, setAppts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("all");

  const fetch = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      const res = await getDoctorAppointments(token);
      setAppts(res.data.appointments || []);
    } catch (err) {
      console.error("Failed to load appointments", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    const loadAppointments = async () => {
      if (!active) return;
      await fetch();
    };

    void loadAppointments();

    return () => {
      active = false;
    };
  }, []);

  const handleUpdate = async (id, status) => {
    try {
      const token = localStorage.getItem("token");
      const normalizedStatus = String(status || "").toUpperCase();
      await updateAppointmentStatus(id, normalizedStatus, token);
      let actionWord = "updated";
      if (normalizedStatus === "CONFIRMED") actionWord = "confirmed";
      else if (normalizedStatus === "COMPLETED") actionWord = "completed";
      else if (normalizedStatus === "CANCELLED") actionWord = "cancelled";
      
      message.success(`Appointment successfully ${actionWord}`);
      fetch();
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to update status");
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
        <div style={{ marginBottom: 32 }}>
          <h1 style={{ fontSize: 28, fontWeight: 800, color: "#0F172A", margin: 0, letterSpacing: "-0.5px" }}>
            Appointment Requests
          </h1>
          <p style={{ fontSize: 14, color: "#64748B", margin: "6px 0 0 0" }}>
            Review, confirm, or cancel your patient schedules and consultation requests.
          </p>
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
                <span style={{ fontSize: 12, color: "#1E40AF", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px", display: "block", marginBottom: 4 }}>Total Requests</span>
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
            <Spin size="large" tip="Retrieving consultation schedule..." />
          </div>
        ) : filteredAppts.length === 0 ? (
          <Card bordered={false} style={{ borderRadius: 20, border: "1px solid #E2E8F0", textAlign: "center", padding: "64px 24px", boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.02)" }}>
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={
                <div>
                  <h3 style={{ fontSize: 16, color: "#0F172A", fontWeight: 700, margin: "16px 0 4px 0" }}>No Requests Found</h3>
                  <p style={{ color: "#64748B", fontSize: 14, maxWidth: 380, margin: "0 auto 16px auto" }}>
                    {activeTab === "all"
                      ? "You do not have any patient appointment requests registered currently."
                      : `You do not have any appointments categorized under "${activeTab}" status.`}
                  </p>
                </div>
              }
            />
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
              const patientName = item.patientId?.name || "Patient";
              const patientAvatar = item.patientId?.avatar;
              const nameInitial = patientName.charAt(0).toUpperCase();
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

                      {/* Avatar of Patient */}
                      <Col xs={24} sm={4} style={{ display: "flex", justifyContent: "center" }}>
                        {patientAvatar ? (
                          <img
                            src={`http://localhost:5000${patientAvatar}`}
                            alt={patientName}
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
                            background: "linear-gradient(135deg, #10B981 0%, #059669 100%)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: 22,
                            fontWeight: 800,
                            color: "#FFFFFF",
                            boxShadow: "0 4px 12px rgba(16, 185, 129, 0.15)"
                          }}>
                            {nameInitial}
                          </div>
                        )}
                      </Col>

                      {/* Content block */}
                      <Col xs={24} sm={14}>
                        <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                          <span style={{ fontSize: 11, textTransform: "uppercase", fontWeight: 700, color: "#94A3B8", letterSpacing: "1px" }}>
                            Consultation Request from
                          </span>
                          <h3 style={{ fontSize: 18, fontWeight: 800, color: "#0F172A", margin: 0 }}>
                            {patientName}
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
                        </div>
                      </Col>

                      {/* Status Tag & Action Controls */}
                      <Col xs={24} sm={6} style={{ display: "flex", justifyContent: "flex-end" }}>
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 12 }}>
                          {statusTag}

                          {/* Render action confirm controls only if appointment is pending */}
                          {normalizeStatus(item.status) === "PENDING" && (
                            <Space size={8}>
                              <Popconfirm
                                title="Confirm this appointment schedule?"
                                onConfirm={() => handleUpdate(item._id, "CONFIRMED")}
                                okText="Yes, Confirm"
                                cancelText="No"
                                style={{ borderRadius: 8 }}
                              >
                                <Button
                                  type="primary"
                                  size="small"
                                  style={{
                                    background: "linear-gradient(135deg, #10B981 0%, #059669 100%)",
                                    borderColor: "#10B981",
                                    borderRadius: 6,
                                    fontWeight: 600,
                                    fontSize: 12
                                  }}
                                >
                                  Confirm
                                </Button>
                              </Popconfirm>

                              <Popconfirm
                                title="Cancel this appointment request?"
                                onConfirm={() => handleUpdate(item._id, "CANCELLED")}
                                okText="Yes, Cancel"
                                cancelText="No"
                              >
                                <Button
                                  danger
                                  size="small"
                                  style={{
                                    borderRadius: 6,
                                    fontWeight: 600,
                                    fontSize: 12
                                  }}
                                >
                                  Cancel
                                </Button>
                              </Popconfirm>
                            </Space>
                          )}

                           {/* Render complete controls only if appointment is confirmed */}
                           {normalizeStatus(item.status) === "CONFIRMED" && (() => {
                             const isSlotElapsed = dayjs().isAfter(endObj);
                             return (
                               <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-end" }}>
                                 {isSlotElapsed ? (
                                   <Popconfirm
                                     title="Mark this appointment as completed?"
                                     onConfirm={() => handleUpdate(item._id, "COMPLETED")}
                                     okText="Yes, Complete"
                                     cancelText="No"
                                   >
                                     <Button
                                       type="primary"
                                       size="small"
                                       style={{
                                         background: "linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)",
                                         borderColor: "#2563EB",
                                         borderRadius: 6,
                                         fontWeight: 600,
                                         fontSize: 12
                                       }}
                                     >
                                       Complete Slot
                                     </Button>
                                   </Popconfirm>
                                 ) : (
                                   <Button
                                     disabled
                                     size="small"
                                     style={{
                                       borderRadius: 6,
                                       fontWeight: 600,
                                       fontSize: 12,
                                       background: "#F1F5F9",
                                       borderColor: "#E2E8F0",
                                       color: "#94A3B8"
                                     }}
                                   >
                                     Complete Slot (Active)
                                   </Button>
                                 )}
                               </div>
                             );
                           })()}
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
    </div>
  );
}
