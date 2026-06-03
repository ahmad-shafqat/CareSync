import { useEffect, useState } from "react";
import { List, Card, Button, Space, message, Row, Col, Tag, Divider, Tabs, Empty, Skeleton, Modal, Calendar, Spin, Input, Rate } from "antd";
import axios from "axios";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import {
  BookOutlined,
  TrophyOutlined,
  HistoryOutlined,
  CalendarOutlined,
  LeftOutlined,
  RightOutlined,
  CloseOutlined,
  ArrowLeftOutlined
} from "@ant-design/icons";
import { bookAppointment } from "../../../api/appointment";

dayjs.extend(utc);
dayjs.extend(timezone);

const stripePublishableKey = import.meta.env.VITE_STRIPE_PUBLIC_KEY || import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;

const stripePromise = stripePublishableKey
  ? loadStripe(stripePublishableKey)
  : null;

const browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

const getCleanDoctorName = (name) => {
  if (!name) return "Practitioner";
  const cleaned = name.trim();
  if (/^dr\.?/i.test(cleaned)) {
    return cleaned.replace(/^dr\.?\s*/i, "Dr. ");
  }
  return `Dr. ${cleaned}`;
};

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

export default function BookAppointment() {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(false);

  // Wizard view state: "list" | "schedule" | "checkout"
  const [view, setView] = useState("list");

  // Selected Doctor
  const [selectedDoctor, setSelectedDoctor] = useState(null);

  // Scheduling states
  const [selectedDate, setSelectedDate] = useState(null);
  const [slots, setSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedSlots, setSelectedSlots] = useState([]);
  const [calendarViewDate, setCalendarViewDate] = useState(dayjs());

  // Checkout states
  const [reason, setReason] = useState("");
  const [bookingInProgress, setBookingInProgress] = useState(false);
  const [paymentClientSecret, setPaymentClientSecret] = useState("");
  const [createdAppointment, setCreatedAppointment] = useState(null);

  // Voucher states
  const [voucherCodeInput, setVoucherCodeInput] = useState("");
  const [validatingVoucher, setValidatingVoucher] = useState(false);
  const [appliedVoucher, setAppliedVoucher] = useState(null);

  // Doctor Profile credentials overlay modal state
  const [profileModalVisible, setProfileModalVisible] = useState(false);
  const [profileDoctor, setProfileDoctor] = useState(null);

  const openProfileModal = (doctor) => {
    setProfileDoctor(doctor);
    setProfileModalVisible(true);
  };

  const closeProfileModal = () => {
    setProfileDoctor(null);
    setProfileModalVisible(false);
  };

  const startBooking = (doctor) => {
    setSelectedDoctor(doctor);
    setSelectedSlots([]);
    setReason("");
    setAppliedVoucher(null);
    setVoucherCodeInput("");
    setPaymentClientSecret("");
    setCreatedAppointment(null);

    // Initially no date should be selected
    setSelectedDate(null);
    const firstAvail = findFirstAvailableDate(doctor);
    setCalendarViewDate(firstAvail || dayjs());
    setSlots([]);

    setView("schedule");
  };

  const handleBackToList = () => {
    setSelectedDoctor(null);
    setSelectedSlots([]);
    setSelectedDate(null);
    setSlots([]);
    setReason("");
    setAppliedVoucher(null);
    setVoucherCodeInput("");
    setPaymentClientSecret("");
    setCreatedAppointment(null);
    setView("list");
  };

  const handleBackToSlots = () => {
    setPaymentClientSecret("");
    setCreatedAppointment(null);
    setView("schedule");
  };

  const handleSlotClick = (startTime, endTime) => {
    const isSelected = selectedSlots.some(s => s.startTime === startTime);
    if (isSelected) {
      setSelectedSlots(selectedSlots.filter(s => s.startTime !== startTime));
    } else {
      setSelectedSlots([...selectedSlots, { startTime, endTime }]);
    }
  };

  const handleApplyVoucher = async () => {
    if (!voucherCodeInput.trim()) {
      message.warning("Please enter a voucher code");
      return;
    }
    const docUserId = typeof selectedDoctor.user === "object" ? selectedDoctor.user?._id : selectedDoctor.user;
    if (!docUserId) {
      message.error("Doctor information is missing");
      return;
    }
    setValidatingVoucher(true);
    try {
      const token = localStorage.getItem("token");
      const res = await axios.post("http://localhost:5000/api/vouchers/validate", {
        code: voucherCodeInput,
        doctorId: docUserId
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAppliedVoucher(res.data);
      message.success(`Voucher "${res.data.code}" applied!`);
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to apply voucher");
    } finally {
      setValidatingVoucher(false);
    }
  };

  const handleRemoveVoucher = () => {
    setAppliedVoucher(null);
    setVoucherCodeInput("");
    message.info("Voucher removed");
  };

  const selectedDoctorId = () => {
    if (!selectedDoctor) return null;
    return typeof selectedDoctor.user === "object" ? selectedDoctor.user?._id : selectedDoctor.user;
  };

  const formatSlotRange = (startTime, endTime) => {
    const startObj = dayjs.utc(startTime).tz(browserTimeZone);
    const endObj = dayjs.utc(endTime).tz(browserTimeZone);
    return `${startObj.format("hh:mm A")} - ${endObj.format("hh:mm A")}`;
  };

  const fetchDoctors = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      const res = await axios.get("http://localhost:5000/api/users/doctors", {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      setDoctors(res.data.doctors || []);
    } catch {
      message.error("Failed to fetch medical practitioners");
    } finally {
      setLoading(false);
    }
  };

  const findFirstAvailableDate = (doctor) => {
    if (!doctor) return null;
    let checkDate = dayjs().startOf('day');

    for (let i = 0; i < 90; i++) {
      const weekday = checkDate.format("dddd");
      const dateStr = checkDate.format("YYYY-MM-DD");

      const weekdayAvail = doctor.availability?.find(a => a.day === weekday);
      const hasSlots = weekdayAvail && weekdayAvail.periods && weekdayAvail.periods.length > 0;
      const isUnavailable = doctor.unavailableDates?.includes(dateStr);

      if (hasSlots && !isUnavailable) {
        return checkDate;
      }
      checkDate = checkDate.add(1, 'day');
    }
    return dayjs();
  };

  const fetchAvailableSlots = async (doctorId, dateVal) => {
    setSlotsLoading(true);
    setSlots([]);
    try {
      const dateStr = dateVal.format("YYYY-MM-DD");
      const token = localStorage.getItem("token");
      const res = await axios.get(`http://localhost:5000/api/appointments/slots?doctorId=${doctorId}&date=${dateStr}`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      setSlots(res.data.slots || []);
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to fetch available slots");
    } finally {
      setSlotsLoading(false);
    }
  };

  const handleBookAppointment = async () => {
    if (selectedSlots.length === 0) {
      message.warning("Please select at least one slot first");
      return;
    }

    if (!selectedDoctorId()) {
      message.error("Doctor information is missing");
      return;
    }

    setBookingInProgress(true);
    try {
      const token = localStorage.getItem("token");
      const res = await bookAppointment({
        doctorId: selectedDoctorId(),
        slots: selectedSlots,
        reason,
        voucherCode: appliedVoucher ? appliedVoucher.code : undefined,
      }, token);

      const clientSecret = res.data?.clientSecret;
      const appt = res.data?.appointment;
      if (!clientSecret) {
        throw new Error("Missing Stripe client secret");
      }

      setCreatedAppointment(appt);
      setPaymentClientSecret(clientSecret);
      message.success("Slots reserved. Complete payment to confirm your booking.");
    } catch (err) {
      message.error(err.response?.data?.message || "Appointment booking failed");
    } finally {
      setBookingInProgress(false);
    }
  };

  useEffect(() => {
    let active = true;
    const loadDoctors = async () => {
      if (!active) return;
      await fetchDoctors();
    };
    void loadDoctors();
    return () => {
      active = false;
    };
  }, []);

  // Compute Order Totals dynamically
  const docFee = selectedDoctor?.consultationFee || 0;
  const subtotal = docFee * selectedSlots.length;
  const discountAmount = appliedVoucher
    ? Math.min(Math.round(docFee * (appliedVoucher.discountPercentage / 100)), docFee) * selectedSlots.length
    : 0;
  const netAmount = subtotal - discountAmount;

  return (
    <div style={{ background: "#F8FAFC", minHeight: "100vh", padding: "40px 24px" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>

        {/* Wizard Steps Navigation Bar (Only for scheduling/checkout) */}
        {view !== "list" && selectedDoctor && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 32, position: "relative", minHeight: 40 }}>
            {/* Back Button aligned to the far-left corner */}
            <Button
              icon={<ArrowLeftOutlined />}
              onClick={view === "checkout" ? (bookingInProgress || !!paymentClientSecret ? undefined : handleBackToSlots) : handleBackToList}
              disabled={view === "checkout" && (bookingInProgress || !!paymentClientSecret)}
              style={{
                position: "absolute",
                left: 0,
                top: "50%",
                transform: "translateY(-50%)",
                borderRadius: 10,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: "1px solid #CBD5E1",
                boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
                width: 40,
                height: 40
              }}
            />

            {/* Wizard Steps */}
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, cursor: view === "checkout" && !(bookingInProgress || !!paymentClientSecret) ? "pointer" : "default" }} onClick={view === "checkout" && !(bookingInProgress || !!paymentClientSecret) ? handleBackToSlots : undefined}>
                <div style={{
                  width: 32,
                  height: 32,
                  borderRadius: "50%",
                  background: view === "schedule" ? "linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)" : "#EFF6FF",
                  color: view === "schedule" ? "#FFFFFF" : "#2563EB",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 700,
                  boxShadow: view === "schedule" ? "0 4px 10px rgba(37, 99, 235, 0.25)" : "none"
                }}>1</div>
                <span style={{ fontWeight: 600, color: view === "schedule" ? "#0F172A" : "#64748B" }}>Select Slots</span>
              </div>
              <div style={{ width: 48, height: 2, background: "#E2E8F0", alignSelf: "center" }} />
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{
                  width: 32,
                  height: 32,
                  borderRadius: "50%",
                  background: view === "checkout" ? "linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)" : "#F1F5F9",
                  color: view === "checkout" ? "#FFFFFF" : "#64748B",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 700,
                  boxShadow: view === "checkout" ? "0 4px 10px rgba(37, 99, 235, 0.25)" : "none"
                }}>2</div>
                <span style={{ fontWeight: 600, color: view === "checkout" ? "#0F172A" : "#64748B" }}>Confirm & Pay</span>
              </div>
            </div>
          </div>
        )}

        {/* View 1: Doctor List View */}
        {view === "list" && (
          <>
            {/* Header */}
            <div style={{ marginBottom: 32 }}>
              <h1 style={{ fontSize: 28, fontWeight: 800, color: "#0F172A", margin: 0, tracking: "-0.5px" }}>
                Book an Appointment
              </h1>
              <p style={{ fontSize: 15, color: "#64748B", margin: "6px 0 0 0" }}>
                Browse certified medical specialists and schedule your consultation today.
              </p>
            </div>

            {loading ? (
              <List
                dataSource={[1, 2, 3]}
                renderItem={() => (
                  <List.Item style={{ padding: 0, marginBottom: 16 }}>
                    <Card
                      variant="borderless"
                      style={{
                        width: '100%',
                        borderRadius: 16,
                        boxShadow: "0 4px 20px -2px rgba(0, 0, 0, 0.02)",
                        border: "1px solid #F1F5F9",
                        overflow: "hidden"
                      }}
                      styles={{ body: { padding: "20px 24px" } }}
                    >
                      <Row align="middle" gutter={[24, 16]}>
                        <Col xs={24} md={12}>
                          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                            <Skeleton.Avatar active size={56} />
                            <div style={{ flex: 1 }}>
                              <Skeleton.Input active size="small" style={{ width: 140, height: 18, marginBottom: 8, borderRadius: 4 }} />
                              <div style={{ display: "flex", gap: 6 }}>
                                <Skeleton.Button active size="small" style={{ width: 70, height: 18, borderRadius: 4 }} />
                                <Skeleton.Button active size="small" style={{ width: 60, height: 18, borderRadius: 4 }} />
                              </div>
                            </div>
                          </div>
                        </Col>
                        <Col xs={12} sm={12} md={6}>
                          <Skeleton active paragraph={{ rows: 2, width: [120, 100] }} title={false} style={{ margin: 0 }} />
                        </Col>
                        <Col xs={12} sm={12} md={6} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                          <Skeleton.Button active style={{ width: "100%", height: 36, borderRadius: 8 }} />
                          <Skeleton.Button active style={{ width: "100%", height: 36, borderRadius: 8 }} />
                        </Col>
                      </Row>
                    </Card>
                  </List.Item>
                )}
              />
            ) : doctors.length === 0 ? (
              <Card variant="borderless" style={{ borderRadius: 20, textAlign: "center", padding: "64px 24px", boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.02)" }}>
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={
                    <div>
                      <h3 style={{ fontSize: 18, color: "#0F172A", fontWeight: 700, margin: "16px 0 4px 0" }}>No Doctors Available</h3>
                      <p style={{ color: "#64748B", fontSize: 14 }}>There are no approved medical staff profiles available at this time.</p>
                    </div>
                  }
                />
              </Card>
            ) : (
              <List
                dataSource={doctors}
                rowKey={(item) => item._id}
                pagination={{
                  pageSize: 4,
                  showSizeChanger: false,
                  style: { textAlign: 'center', marginTop: 32 }
                }}
                renderItem={(item) => {
                  const nameInitial = item.user?.name ? item.user.name.trim().replace(/^dr\.?\s*/i, "").charAt(0).toUpperCase() || "D" : "D";
                  return (
                    <List.Item style={{ padding: 0, marginBottom: 16 }}>
                      <Card
                        hoverable
                        variant="borderless"
                        onClick={() => openProfileModal(item)}
                        style={{
                          width: '100%',
                          borderRadius: 16,
                          boxShadow: "0 4px 20px -2px rgba(0, 0, 0, 0.02), 0 2px 8px -1px rgba(0, 0, 0, 0.02)",
                          overflow: "hidden",
                          border: "1px solid #F1F5F9",
                          transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
                          cursor: "pointer"
                        }}
                        styles={{ body: { padding: "20px 24px" } }}
                      >
                        <Row align="middle" gutter={[24, 16]}>
                          <Col xs={24} md={12}>
                            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                              {item.user?.avatar ? (
                                <img
                                  src={`http://localhost:5000${item.user.avatar}`}
                                  alt={item.user?.name || "Avatar"}
                                  style={{
                                    width: 56,
                                    height: 56,
                                    borderRadius: "50%",
                                    objectFit: "cover",
                                    boxShadow: "0 4px 10px rgba(59, 130, 246, 0.15)",
                                    flexShrink: 0
                                  }}
                                />
                              ) : (
                                <div style={{
                                  width: 56,
                                  height: 56,
                                  borderRadius: "50%",
                                  background: "linear-gradient(135deg, #3B82F6 0%, #60A5FA 100%)",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  fontSize: 20,
                                  fontWeight: 800,
                                  color: "#FFFFFF",
                                  boxShadow: "0 4px 10px rgba(59, 130, 246, 0.15)",
                                  flexShrink: 0
                                }}>
                                  {nameInitial}
                                </div>
                              )}
                              <div>
                                <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "0 0 6px 0", flexWrap: "wrap" }}>
                                  <h3 style={{ color: "#0F172A", fontSize: 18, fontWeight: 700, margin: 0 }}>
                                    {getCleanDoctorName(item.user?.name)}
                                  </h3>
                                </div>
                                <div>
                                  {item.specialization && item.specialization.length > 0 ? (
                                    <Space size={[4, 4]} wrap style={{ justifyContent: "flex-start" }}>
                                      {item.specialization.flatMap((spec) => {
                                        const name = typeof spec === "string" ? spec : spec.name;
                                        const subs = spec.subSpecialization || [];
                                        return [name, ...subs].filter(Boolean);
                                      }).map((specName, i) => (
                                        <Tag key={i} color="blue" style={{ background: "#EFF6FF", border: "1px solid #BFDBFE", color: "#1D4ED8", borderRadius: 6, fontWeight: 600, padding: "1px 6px", fontSize: 11 }}>
                                          {specName}
                                        </Tag>
                                      ))}
                                    </Space>
                                  ) : (
                                    <span style={{ color: "#64748B", fontSize: 13 }}>General Practice</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </Col>
                          <Col xs={24} sm={12} md={6}>
                            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                <HistoryOutlined style={{ color: "#10B981", fontSize: 15 }} />
                                <span style={{ color: "#334155", fontSize: 13, fontWeight: 600 }}>
                                  {item.experience || 0} Years Experience
                                </span>
                              </div>
                              {item.ratingAverage !== undefined && (
                                <div style={{ display: "flex", alignItems: "center", gap: 6, marginLeft: 8, marginTop: 8 }}>
                                  <Rate disabled allowHalf value={item.ratingAverage} style={{ fontSize: 14, color: "#FBBF24" }} />
                                  <span style={{ fontSize: 14, color: "#64748B", fontWeight: 600 }}>
                                    ({item.reviewCount || 0})
                                  </span>
                                </div>
                              )}
                            </div>
                          </Col>
                          <Col xs={24} sm={12} md={6} style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", justifyContent: "center", gap: 8 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 6, marginRight: 22 }}>
                              <span style={{ color: "#64748B", fontSize: 12 }}>Consultation Fee:</span>
                              <span style={{ color: "#F59E0B", fontSize: 16, fontWeight: 800 }}>
                                ${item.consultationFee !== undefined ? item.consultationFee : 0}
                              </span>
                            </div>
                            <Button
                              type="primary"
                              onClick={(e) => {
                                e.stopPropagation();
                                startBooking(item);
                              }}
                              style={{
                                borderRadius: 10,
                                fontSize: 13,
                                fontWeight: 700,
                                background: "linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)",
                                borderColor: "#2563EB",
                                height: 40,
                                width: "100%",
                                maxWidth: 160,
                                boxShadow: "0 4px 12px rgba(37, 99, 235, 0.2)"
                              }}
                            >
                              Book Appointment
                            </Button>
                          </Col>
                        </Row>
                      </Card>
                    </List.Item>
                  );
                }}
              />
            )}
          </>
        )}

        {/* View 2: Inline Scheduling Calendar View */}
        {view === "schedule" && selectedDoctor && (
          <div>

            {/* Doctor Info Card */}
            <Card
              variant="borderless"
              style={{
                borderRadius: 16,
                border: "1px solid #E2E8F0",
                marginBottom: 24,
                background: "#FFFFFF",
                boxShadow: "0 4px 12px rgba(0, 0, 0, 0.02)"
              }}
              styles={{ body: { padding: "16px 20px" } }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
                {selectedDoctor.user?.avatar ? (
                  <img
                    src={`http://localhost:5000${selectedDoctor.user.avatar}`}
                    alt={selectedDoctor.user?.name || "Avatar"}
                    style={{ width: 48, height: 48, borderRadius: "50%", objectFit: "cover" }}
                  />
                ) : (
                  <div style={{
                    width: 48,
                    height: 48,
                    borderRadius: "50%",
                    background: "linear-gradient(135deg, #3B82F6 0%, #60A5FA 100%)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: 800,
                    color: "#FFFFFF",
                    fontSize: 18
                  }}>
                    {selectedDoctor.user?.name ? selectedDoctor.user.name.trim().replace(/^dr\.?\s*/i, "").charAt(0).toUpperCase() : "D"}
                  </div>
                )}
                <div>
                  <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#0F172A" }}>
                    {getCleanDoctorName(selectedDoctor.user?.name)}
                  </h3>
                  <span style={{ color: "#64748B", fontSize: 13 }}>
                    {selectedDoctor.specialization?.map(s => typeof s === "string" ? s : s.name).join(", ") || "General Practice"}
                  </span>
                </div>
                <div style={{ marginLeft: "auto", textAlign: "right" }}>
                  <span style={{ display: "block", color: "#64748B", fontSize: 11, fontWeight: 600, textTransform: "uppercase" }}>Fee per slot</span>
                  <span style={{ fontSize: 18, fontWeight: 800, color: "#F59E0B" }}>${selectedDoctor.consultationFee}</span>
                </div>
              </div>
            </Card>

            <Row gutter={[24, 24]}>
              {/* Left Column: Calendar (More Width) */}
              <Col xs={24} md={14}>
                <div>
                  <span style={{ fontSize: 14, fontWeight: 700, color: "#475569", display: "block", marginBottom: 12 }}>
                    1. Select a Consultation Date
                  </span>

                  {/* Visual Legend */}
                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 12, justifyContent: "center", background: "#F8FAFC", padding: "8px 16px", border: "1px solid #E2E8F0", borderRadius: 10 }}>
                    <span style={{ fontSize: 11, display: "flex", alignItems: "center", gap: 4, fontWeight: 600 }}>
                      <span style={{ display: "inline-block", width: 6, height: 6, borderRadius: "50%", background: "#10b981" }} /> Available
                    </span>
                    <span style={{ fontSize: 11, display: "flex", alignItems: "center", gap: 4, fontWeight: 600 }}>
                      <span style={{ display: "inline-block", width: 6, height: 6, borderRadius: "50%", background: "#ef4444" }} /> No Slots
                    </span>
                    <span style={{ fontSize: 11, display: "flex", alignItems: "center", gap: 4, fontWeight: 600 }}>
                      <span style={{ display: "inline-block", width: 6, height: 6, borderRadius: "50%", background: "#3b82f6" }} /> Doctor Busy
                    </span>
                  </div>

                  <div className="premium-calendar">
                    <style>{`
                      .premium-calendar .ant-picker-calendar {
                        background: #FFFFFF !important;
                        border: 1px solid #CBD5E1 !important;
                        border-radius: 16px !important;
                        overflow: hidden !important;
                        box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.025) !important;
                      }
                      .premium-calendar .ant-picker-calendar-header {
                        display: none !important;
                      }
                      .premium-calendar .ant-picker-calendar-table {
                        border-collapse: collapse !important;
                        width: 100% !important;
                      }
                      .premium-calendar th {
                        text-align: center !important;
                        padding: 12px 0 !important;
                        font-size: 13px !important;
                        font-weight: 600 !important;
                        color: #475569 !important;
                        border-bottom: 1px solid #CBD5E1 !important;
                        text-transform: uppercase !important;
                        letter-spacing: 0.5px !important;
                      }
                      .premium-calendar .ant-picker-cell {
                        border: 1px solid #CBD5E1 !important;
                        height: 52px !important;
                        vertical-align: middle !important;
                        padding: 0 !important;
                        transition: all 0.2s ease !important;
                      }
                      .premium-calendar .ant-picker-cell:not(.ant-picker-cell-in-view) {
                        visibility: hidden !important;
                        pointer-events: none !important;
                      }
                      .premium-calendar .ant-picker-cell:hover {
                        background: #F8FAFC !important;
                      }
                      .premium-calendar .ant-picker-cell-inner {
                        width: 100% !important;
                        height: 100% !important;
                        border-radius: 0 !important;
                        background: transparent !important;
                        border: 2px solid transparent !important;
                        display: flex !important;
                        flex-direction: column !important;
                        align-items: center !important;
                        justify-content: flex-start !important;
                        padding-top: 6px !important;
                        position: relative !important;
                      }
                      .premium-calendar .ant-picker-calendar-date-value {
                        margin: 0 !important;
                        padding: 0 !important;
                        font-size: 14px !important;
                        font-weight: 500 !important;
                        color: #334155 !important;
                        line-height: 1.2 !important;
                      }
                      .premium-calendar .premium-calendar-dot {
                        position: absolute !important;
                        bottom: 6px !important;
                        left: 50% !important;
                        transform: translateX(-50%) !important;
                        width: 6px !important;
                        height: 6px !important;
                        border-radius: 50% !important;
                        display: inline-block !important;
                      }
                      .premium-calendar .ant-picker-cell-selected .ant-picker-cell-inner {
                        border: 2px solid transparent !important;
                        background: transparent !important;
                      }
                      .premium-calendar .ant-picker-cell-selected .ant-picker-calendar-date-value {
                        color: #334155 !important;
                        font-weight: 500 !important;
                      }
                      .premium-calendar .ant-picker-cell-disabled {
                        background: #F1F5F9 !important;
                        pointer-events: none !important;
                      }
                      .premium-calendar .ant-picker-cell-disabled .ant-picker-cell-inner {
                        background: #F1F5F9 !important;
                      }
                      .premium-calendar .ant-picker-cell-disabled .ant-picker-calendar-date-value {
                        color: #94A3B8 !important;
                        font-weight: 500 !important;
                      }
                      .premium-calendar .ant-picker-cell-disabled:hover {
                        background: #F1F5F9 !important;
                      }
                    `}</style>

                    <Calendar
                      fullscreen={false}
                      value={calendarViewDate}
                      headerRender={({ value }) => {
                        const current = value.clone();
                        const selectPrevMonth = () => {
                          const newValue = current.subtract(1, 'month');
                          setCalendarViewDate(newValue);
                        };
                        const selectNextMonth = () => {
                          const newValue = current.add(1, 'month');
                          setCalendarViewDate(newValue);
                        };
                        return (
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 12px', background: '#FFFFFF', borderBottom: '1px solid #CBD5E1' }}>
                            <Button
                              onClick={selectPrevMonth}
                              icon={<LeftOutlined />}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                width: 38,
                                height: 38,
                                borderRadius: 10,
                                border: '1px solid #CBD5E1',
                                boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
                              }}
                            />
                            <span style={{ fontSize: 16, fontWeight: 700, color: '#0F172A' }}>
                              {value.format("MMMM YYYY")}
                            </span>
                            <Button
                              onClick={selectNextMonth}
                              icon={<RightOutlined />}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justify: 'center',
                                width: 38,
                                height: 38,
                                borderRadius: 10,
                                border: '1px solid #CBD5E1',
                                boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
                              }}
                            />
                          </div>
                        );
                      }}
                      onSelect={(dateVal) => {
                        if (!selectedDoctor) return;

                        if (!dateVal.isSame(calendarViewDate, 'month')) {
                          setCalendarViewDate(dateVal);
                          return;
                        }

                        const weekday = dateVal.format("dddd");
                        const dateStr = dateVal.format("YYYY-MM-DD");

                        const weekdayAvail = selectedDoctor.availability?.find(a => a.day === weekday);
                        const hasSlots = weekdayAvail && weekdayAvail.periods && weekdayAvail.periods.length > 0;
                        const isUnavailable = selectedDoctor.unavailableDates?.includes(dateStr);
                        const isPast = dateVal.isBefore(dayjs().startOf('day'));

                        if (!hasSlots || isUnavailable || isPast) {
                          setSelectedDate(null);
                          setSlots([]);
                          return;
                        }

                        setSelectedDate(dateVal);
                        setCalendarViewDate(dateVal);
                        const docUserId = typeof selectedDoctor.user === "object" ? selectedDoctor.user?._id : selectedDoctor.user;
                        fetchAvailableSlots(docUserId, dateVal);
                      }}
                      disabledDate={(currentDate) => {
                        if (!selectedDoctor) return true;
                        if (currentDate.isBefore(dayjs().startOf('day'))) return true;

                        const weekday = currentDate.format("dddd");
                        const dateStr = currentDate.format("YYYY-MM-DD");

                        const weekdayAvail = selectedDoctor.availability?.find(a => a.day === weekday);
                        const hasSlots = weekdayAvail && weekdayAvail.periods && weekdayAvail.periods.length > 0;
                        const isUnavailable = selectedDoctor.unavailableDates?.includes(dateStr);

                        return !hasSlots || isUnavailable;
                      }}
                      cellRender={(current, info) => {
                        if (info.type !== 'date') return info.originNode;
                        if (!selectedDoctor) return null;

                        const isPast = current.isBefore(dayjs().startOf('day'));
                        if (isPast) {
                          return null;
                        }

                        const weekday = current.format("dddd");
                        const dateStr = current.format("YYYY-MM-DD");

                        const weekdayAvail = selectedDoctor.availability?.find(a => a.day === weekday);
                        const hasSlots = weekdayAvail && weekdayAvail.periods && weekdayAvail.periods.length > 0;
                        const isUnavailable = selectedDoctor.unavailableDates?.includes(dateStr);

                        const dotColor = isUnavailable ? "#3b82f6" : !hasSlots ? "#ef4444" : "#10b981";

                        const isSelected = selectedDate && current.isSame(selectedDate, 'day');
                        const hasSelectedSlots = selectedSlots.some(s => dayjs.utc(s.startTime).tz(browserTimeZone).isSame(current, 'day'));

                        if (isSelected || hasSelectedSlots) {
                          return (
                            <div style={{
                              position: "absolute",
                              top: 0,
                              left: 0,
                              right: 0,
                              bottom: 0,
                              border: isSelected ? "2px solid #2563EB" : "2px dashed #3B82F6",
                              borderRadius: 12,
                              background: isSelected ? "#EFF6FF" : "rgba(239, 246, 255, 0.5)",
                              display: "flex",
                              flexDirection: "column",
                              alignItems: "center",
                              justifyContent: "flex-start",
                              paddingTop: 6,
                              zIndex: 10
                            }}>
                              <span style={{ fontSize: 14, fontWeight: 700, color: "#2563EB", lineHeight: 1.2 }}>
                                {current.date()}
                              </span>
                              {dotColor && <span className="premium-calendar-dot" style={{ background: dotColor, bottom: 6 }} />}
                            </div>
                          );
                        }

                        return dotColor ? <span className="premium-calendar-dot" style={{ background: dotColor }} /> : null;
                      }}
                      style={{
                        padding: 8
                      }}
                    />
                  </div>
                </div>
              </Col>

              {/* Right Column: Time Slots Selection & Actions (Less Width) */}
              <Col xs={24} md={10}>
                <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
                  <span style={{ fontSize: 14, fontWeight: 700, color: "#475569", display: "block", marginBottom: 12 }}>
                    2. Select Available Time Slot {selectedDate && `(${selectedDate.format("MMMM D, YYYY")})`}
                  </span>

                  {!selectedDate ? (
                    <div style={{ padding: "24px 16px", background: "#F8FAFC", border: "1px dashed #CBD5E1", borderRadius: 12, color: "#64748B", textAlign: "center", fontSize: 13, fontWeight: 500 }}>
                      Please select an available date from the calendar to view time slots.
                    </div>
                  ) : slotsLoading ? (
                    <div style={{ padding: "30px 0", textAlign: "center" }}>
                      <Spin size="default" tip="Retrieving available slots..." />
                    </div>
                  ) : slots.length === 0 ? (
                    <div style={{ padding: "16px", background: "#FEF2F2", border: "1px solid #FEE2E2", borderRadius: 8, color: "#991B1B", textAlign: "center", fontSize: 13, fontWeight: 600 }}>
                      No available slots found for this date.
                    </div>
                  ) : (
                    <div>
                      <style>{`
                        .slots-grid-scrollbar::-webkit-scrollbar {
                          width: 6px;
                        }
                        .slots-grid-scrollbar::-webkit-scrollbar-track {
                          background: #F1F5F9;
                          border-radius: 4px;
                        }
                        .slots-grid-scrollbar::-webkit-scrollbar-thumb {
                          background: #CBD5E1;
                          border-radius: 4px;
                        }
                        .slots-grid-scrollbar::-webkit-scrollbar-thumb:hover {
                          background: #94A3B8;
                        }
                      `}</style>
                      <div
                        className="slots-grid-scrollbar"
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fill, minmax(95px, 1fr))",
                          gap: 8,
                          maxHeight: "330px",
                          overflowY: "auto",
                          paddingRight: 4
                        }}
                      >
                        {slots.map((slotObj) => {
                          const slotStart = typeof slotObj === "string" ? slotObj : slotObj.startTime || slotObj.time;
                          const slotEnd = typeof slotObj === "string" ? dayjs.utc(slotStart).add(30, "minute").toISOString() : slotObj.endTime || dayjs.utc(slotStart).add(30, "minute").toISOString();
                          const isBooked = typeof slotObj === "object" && slotObj.booked;
                          const isSelected = selectedSlots.some(s => s.startTime === slotStart);
                          const displayTime = formatSlotRange(slotStart, slotEnd);

                          return (
                            <Button
                              key={slotStart}
                              type={isSelected ? "primary" : "default"}
                              disabled={isBooked}
                              onClick={() => handleSlotClick(slotStart, slotEnd)}
                              style={{
                                height: 38,
                                borderRadius: 8,
                                fontSize: 11,
                                fontWeight: 600,
                                borderColor: isSelected ? "#2563EB" : isBooked ? "#E2E8F0" : "#E2E8F0",
                                background: isSelected ? "#2563EB" : isBooked ? "#F8FAFC" : "#FFFFFF",
                                color: isSelected ? "#FFFFFF" : isBooked ? "#94A3B8" : "#475569",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                cursor: isBooked ? "not-allowed" : "pointer",
                                textDecoration: isBooked ? "line-through" : "none",
                                transition: "all 0.2s ease"
                              }}
                            >
                              {displayTime}
                            </Button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Selected Slots List */}
                  <div style={{ marginTop: 16 }}>
                    <Card
                      title={
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <CalendarOutlined style={{ color: "#2563EB" }} />
                          <span style={{ fontSize: 14, fontWeight: 700, color: "#1E293B" }}>Selected Slots ({selectedSlots.length})</span>
                        </div>
                      }
                      variant="borderless"
                      style={{ borderRadius: 12, border: "1px solid #E2E8F0", boxShadow: "0 2px 8px rgba(0, 0, 0, 0.01)" }}
                      styles={{ body: { padding: "12px 16px" } }}
                    >
                      {selectedSlots.length === 0 ? (
                        <div style={{ color: "#94A3B8", fontSize: 12, textAlign: "center", padding: "8px 0" }}>
                          No slots selected. Click available slots in the grid above.
                        </div>
                      ) : (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                          {selectedSlots.map((slot, index) => {
                            const slotDate = dayjs.utc(slot.startTime).tz(browserTimeZone).format("MMM D");
                            const slotTime = formatSlotRange(slot.startTime, slot.endTime);
                            return (
                              <Tag
                                key={index}
                                closable
                                onClose={() => handleSlotClick(slot.startTime, slot.endTime)}
                                style={{
                                  padding: "4px 8px",
                                  borderRadius: 6,
                                  fontSize: 12,
                                  fontWeight: 600,
                                  background: "#EFF6FF",
                                  color: "#2563EB",
                                  border: "1px solid #BFDBFE",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 4,
                                  margin: 0
                                }}
                              >
                                <span>{slotDate} at {slotTime}</span>
                              </Tag>
                            );
                          })}
                        </div>
                      )}
                    </Card>
                  </div>

                  {/* Consultation Cost Summary & Proceed Button */}
                  <div style={{ marginTop: 16 }}>
                    <Card
                      variant="borderless"
                      style={{
                        background: "linear-gradient(135deg, #FEF3C7 0%, #FDE68A 100%)",
                        border: "1px solid #FCD34D",
                        borderRadius: 12,
                        boxShadow: "0 2px 8px rgba(251, 191, 36, 0.04)"
                      }}
                      styles={{ body: { padding: "12px 16px" } }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div>
                          <span style={{ fontSize: 10, color: "#92400E", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px", display: "block" }}>Consultation Cost</span>
                          <span style={{ fontSize: 12, color: "#78350F", fontWeight: 600 }}>{selectedSlots.length} slot(s) selected</span>
                        </div>
                        <span style={{ fontSize: 20, fontWeight: 800, color: "#B45309" }}>
                          ${selectedDoctor.consultationFee * selectedSlots.length}
                        </span>
                      </div>
                    </Card>

                    <Button
                      type="primary"
                      size="large"
                      disabled={selectedSlots.length === 0}
                      onClick={() => setView("checkout")}
                      style={{
                        marginTop: 12,
                        width: "100%",
                        height: 44,
                        borderRadius: 10,
                        fontWeight: 700,
                        fontSize: 14,
                        background: "linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)",
                        borderColor: "#2563EB",
                        boxShadow: selectedSlots.length > 0 ? "0 4px 12px rgba(37, 99, 235, 0.2)" : "none"
                      }}
                    >
                      Proceed to Checkout
                    </Button>
                  </div>
                </div>
              </Col>
            </Row>
          </div>
        )}

        {/* View 3: Confirm & Pay View */}
        {view === "checkout" && selectedDoctor && (
          <div>

            <Row gutter={[32, 24]}>
              <Col xs={24} lg={15}>
                <Card
                  title={<span style={{ fontSize: 16, fontWeight: 700, color: "#1E293B" }}>1. Review Slots & Patient Info</span>}
                  variant="borderless"
                  style={{ borderRadius: 16, border: "1px solid #E2E8F0", boxShadow: "0 4px 12px rgba(0,0,0,0.02)", marginBottom: 24 }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
                      {selectedDoctor.user?.avatar ? (
                        <img
                          src={`http://localhost:5000${selectedDoctor.user.avatar}`}
                          alt={selectedDoctor.user?.name || "Avatar"}
                          style={{ width: 44, height: 44, borderRadius: "50%", objectFit: "cover" }}
                        />
                      ) : (
                        <div style={{
                          width: 44,
                          height: 44,
                          borderRadius: "50%",
                          background: "linear-gradient(135deg, #3B82F6 0%, #60A5FA 100%)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontWeight: 800,
                          color: "#FFFFFF",
                          fontSize: 16
                        }}>
                          {selectedDoctor.user?.name ? selectedDoctor.user.name.trim().replace(/^dr\.?\s*/i, "").charAt(0).toUpperCase() : "D"}
                        </div>
                      )}
                      <div>
                        <div style={{ fontWeight: 700, color: "#0F172A", fontSize: 15 }}>{getCleanDoctorName(selectedDoctor.user?.name)}</div>
                        <div style={{ color: "#64748B", fontSize: 12 }}>{selectedDoctor.specialization?.map(s => typeof s === "string" ? s : s.name).join(", ") || "General Practice"}</div>
                      </div>
                    </div>

                    <Divider style={{ margin: "4px 0" }} />

                    {selectedSlots.map((slot, index) => {
                      const slotDate = dayjs.utc(slot.startTime).tz(browserTimeZone).format("dddd, MMMM D, YYYY");
                      const slotTime = formatSlotRange(slot.startTime, slot.endTime);
                      return (
                        <div key={index} style={{ padding: "10px 14px", border: "1px solid #E2E8F0", borderRadius: 10, background: "#F8FAFC" }}>
                          <div style={{ fontWeight: 600, color: "#334155", fontSize: 13 }}>{slotDate}</div>
                          <div style={{ color: "#64748B", fontSize: 12 }}>{slotTime}</div>
                        </div>
                      );
                    })}
                  </div>
                </Card>

                <Card
                  title={<span style={{ fontSize: 16, fontWeight: 700, color: "#1E293B" }}>2. Reason for Appointment (Optional)</span>}
                  variant="borderless"
                  style={{ borderRadius: 16, border: "1px solid #E2E8F0", boxShadow: "0 4px 12px rgba(0,0,0,0.02)", marginBottom: 24 }}
                >
                  <Input.TextArea
                    placeholder="Please enter a brief description of symptoms or reasons for booking..."
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    rows={4}
                    style={{ borderRadius: 10 }}
                    disabled={!!paymentClientSecret}
                  />
                </Card>

              </Col>

              <Col xs={24} lg={9}>
                <Card
                  title={<span style={{ fontSize: 16, fontWeight: 700, color: "#1E293B" }}>Order Summary</span>}
                  variant="borderless"
                  style={{ borderRadius: 16, border: "1px solid #E2E8F0", boxShadow: "0 4px 12px rgba(0,0,0,0.02)" }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", color: "#64748B" }}>
                      <span>Subtotal ({selectedSlots.length} slots)</span>
                      <span style={{ fontWeight: 600, color: "#334155" }}>${subtotal}</span>
                    </div>
                    {appliedVoucher && (
                      <div style={{ display: "flex", justifyContent: "space-between", color: "#10B981" }}>
                        <span>Discount ({appliedVoucher.discountPercentage}%)</span>
                        <span style={{ fontWeight: 600 }}>-${discountAmount}</span>
                      </div>
                    )}

                    <Divider style={{ margin: "8px 0" }} />

                    {/* Discount Voucher Input embedded inside Order Summary */}
                    <div style={{ marginBottom: 4 }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: "#475569", display: "block", marginBottom: 6 }}>
                        Promo Code / Discount Voucher
                      </span>
                      <div style={{ display: "flex", gap: 8 }}>
                        <Input
                          placeholder="ENTER CODE"
                          value={voucherCodeInput}
                          onChange={(e) => setVoucherCodeInput(e.target.value)}
                          disabled={appliedVoucher !== null || validatingVoucher || !!paymentClientSecret}
                          size="middle"
                          style={{ borderRadius: 8, textTransform: "uppercase" }}
                        />
                        {appliedVoucher ? (
                          <Button
                            danger
                            onClick={handleRemoveVoucher}
                            size="middle"
                            style={{ borderRadius: 8, fontWeight: 600 }}
                            disabled={!!paymentClientSecret}
                          >
                            Remove
                          </Button>
                        ) : (
                          <Button
                            type="primary"
                            loading={validatingVoucher}
                            onClick={handleApplyVoucher}
                            size="middle"
                            style={{
                              borderRadius: 8,
                              fontWeight: 700,
                              background: "linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)",
                              borderColor: "#2563EB",
                            }}
                            disabled={!!paymentClientSecret}
                          >
                            Apply
                          </Button>
                        )}
                      </div>
                    </div>

                    <Divider style={{ margin: "8px 0" }} />

                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 16, fontWeight: 800 }}>
                      <span style={{ color: "#0F172A" }}>Net Total</span>
                      <span style={{ color: "#2563EB" }}>${netAmount}</span>
                    </div>

                    <Divider style={{ margin: "12px 0", borderStyle: "dashed" }} />

                    {/* Integrated Payment Section */}
                    {paymentClientSecret ? (
                      stripePromise ? (
                        <Elements
                          key={paymentClientSecret}
                          stripe={stripePromise}
                          options={{
                            clientSecret: paymentClientSecret,
                            appearance: {
                              theme: "stripe",
                            },
                          }}
                        >
                          <div style={{ padding: "4px 0" }}>
                            <div style={{ background: "#EFF6FF", border: "1px solid #BFDBFE", borderRadius: 12, padding: 12, marginBottom: 16, fontSize: 12, color: "#1E3A8A" }}>
                              <strong>Safe Checkout:</strong> Please enter your card details below to complete the booking.
                            </div>
                            <StripePaymentForm returnUrl={`${window.location.origin}/patient/appointments/success?appointmentId=${createdAppointment?._id || ""}`} />
                            <Button
                              type="link"
                              onClick={handleBackToSlots}
                              style={{ width: "100%", textAlign: "center", marginTop: 12, padding: 0 }}
                            >
                              Modify Slots / Details
                            </Button>
                          </div>
                        </Elements>
                      ) : (
                        <div style={{ color: "#ef4444", fontSize: 13, fontWeight: 600 }}>Stripe publishable key is not configured.</div>
                      )
                    ) : (
                      <Button
                        type="primary"
                        size="large"
                        loading={bookingInProgress}
                        onClick={handleBookAppointment}
                        style={{
                          width: "100%",
                          height: 46,
                          borderRadius: 12,
                          fontWeight: 700,
                          fontSize: 15,
                          background: "linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)",
                          borderColor: "#2563EB",
                          boxShadow: "0 4px 14px rgba(37, 99, 235, 0.2)",
                          marginTop: 8
                        }}
                      >
                        Pay Now
                      </Button>
                    )}
                  </div>
                </Card>
              </Col>
            </Row>
          </div>
        )}
      </div>

      {/* Doctor Profile Credentials Overlay Modal (Used to inspect details from the Doctor List) */}
      <Modal
        title={null}
        open={profileModalVisible}
        onCancel={closeProfileModal}
        width={750}
        destroyOnClose
        footer={[
          <Button key="close" onClick={closeProfileModal} style={{ borderRadius: 8 }}>
            Close
          </Button>,
          <Button
            key="book"
            type="primary"
            onClick={() => {
              closeProfileModal();
              startBooking(profileDoctor);
            }}
            style={{
              borderRadius: 8,
              background: "linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)",
              borderColor: "#2563EB",
              color: "white"
            }}
          >
            Book Appointment
          </Button>
        ]}
        styles={{ body: { padding: 0 } }}
        style={{ top: 60 }}
      >
        {profileDoctor && (
          <div>
            {/* Banner Header */}
            <div style={{
              background: "linear-gradient(135deg, #1E3A8A 0%, #0F172A 100%)",
              padding: "32px 24px",
              color: "#FFFFFF",
              borderTopLeftRadius: 12,
              borderTopRightRadius: 12,
              position: "relative",
              overflow: "hidden"
            }}>
              <div style={{
                position: "absolute",
                top: "-20%",
                right: "-10%",
                width: 250,
                height: 250,
                borderRadius: "50%",
                background: "rgba(59, 130, 246, 0.15)",
                filter: "blur(40px)",
                pointerEvents: "none"
              }} />

              <Row align="middle" gutter={24}>
                <Col>
                  {profileDoctor.user?.avatar ? (
                    <img
                      src={`http://localhost:5000${profileDoctor.user.avatar}`}
                      alt={profileDoctor.user?.name || "Avatar"}
                      style={{
                        width: 72,
                        height: 72,
                        borderRadius: "50%",
                        objectFit: "cover",
                        border: "3px solid rgba(255, 255, 255, 0.2)",
                        boxShadow: "0 8px 20px rgba(0,0,0,0.3)"
                      }}
                    />
                  ) : (
                    <div style={{
                      width: 72,
                      height: 72,
                      borderRadius: "50%",
                      background: "linear-gradient(135deg, #3B82F6 0%, #60A5FA 100%)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 28,
                      fontWeight: 800,
                      color: "#FFFFFF",
                      border: "3px solid rgba(255, 255, 255, 0.2)",
                      boxShadow: "0 8px 20px rgba(0,0,0,0.3)"
                    }}>
                      {profileDoctor.user?.name ? profileDoctor.user.name.trim().replace(/^dr\.?\s*/i, "").charAt(0).toUpperCase() || "D" : "D"}
                    </div>
                  )}
                </Col>
                <Col flex="1">
                  <h2 style={{ color: "#FFFFFF", fontSize: 24, fontWeight: 800, margin: 0 }}>
                    {getCleanDoctorName(profileDoctor.user?.name)}
                  </h2>
                  <div style={{ marginTop: 8 }}>
                    {profileDoctor.specialization && profileDoctor.specialization.length > 0 ? (
                      <Space size={[4, 4]} wrap>
                        {profileDoctor.specialization.flatMap((spec) => {
                          const name = typeof spec === "string" ? spec : spec.name;
                          const subs = spec.subSpecialization || [];
                          return [name, ...subs].filter(Boolean);
                        }).map((specName, i) => (
                          <Tag key={i} style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.2)", color: "#93C5FD", borderRadius: 6, fontWeight: 600, padding: "2px 8px" }}>
                            {specName}
                          </Tag>
                        ))}
                      </Space>
                    ) : (
                      <span style={{ color: "#94A3B8", fontSize: 14 }}>General Practice</span>
                    )}
                  </div>
                </Col>
              </Row>

              <div style={{ display: "flex", gap: 16, marginTop: 24 }}>
                <div style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "8px 12px", flex: 1, textAlign: "center" }}>
                  <span style={{ display: "block", color: "#94A3B8", fontSize: 11, textTransform: "uppercase", fontWeight: 700, letterSpacing: "0.5px" }}>Rating</span>
                  <span style={{ fontSize: 16, fontWeight: 800, color: "#FBBF24" }}>★ {profileDoctor.ratingAverage !== undefined ? profileDoctor.ratingAverage.toFixed(1) : "0.0"} ({profileDoctor.reviewCount || 0})</span>
                </div>
                <div style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "8px 12px", flex: 1, textAlign: "center" }}>
                  <span style={{ display: "block", color: "#94A3B8", fontSize: 11, textTransform: "uppercase", fontWeight: 700, letterSpacing: "0.5px" }}>Experience</span>
                  <span style={{ fontSize: 16, fontWeight: 800, color: "#10B981" }}>{profileDoctor.experience || 0} Years</span>
                </div>
                <div style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "8px 12px", flex: 1, textAlign: "center" }}>
                  <span style={{ display: "block", color: "#94A3B8", fontSize: 11, textTransform: "uppercase", fontWeight: 700, letterSpacing: "0.5px" }}>Consultation Fee</span>
                  <span style={{ fontSize: 16, fontWeight: 800, color: "#F59E0B" }}>${profileDoctor.consultationFee !== undefined ? profileDoctor.consultationFee : 0}</span>
                </div>
              </div>
            </div>

            {/* Content Tabs */}
            <div style={{ padding: "24px" }}>
              <Tabs defaultActiveKey="1" style={{ width: "100%" }}>
                <Tabs.TabPane
                  tab={
                    <span style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 600 }}>
                      <BookOutlined /> Qualifications
                    </span>
                  }
                  key="1"
                >
                  <div style={{ minHeight: 180, paddingTop: 16 }}>
                    {profileDoctor.qualification && profileDoctor.qualification.length > 0 ? (
                      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                        {[...profileDoctor.qualification]
                          .sort((a, b) => {
                            const yA = typeof a === "string" ? 0 : Number(a.year) || 0;
                            const yB = typeof b === "string" ? 0 : Number(b.year) || 0;
                            return yB - yA;
                          })
                          .map((q, idx) => {
                            if (typeof q === "string") {
                              return (
                                <div key={idx} style={{ background: "#F1F5F9", padding: "12px 16px", borderRadius: 12, color: "#334155" }}>
                                  {q}
                                </div>
                              );
                            }
                            return (
                              <div key={idx} style={{
                                border: "1px solid #E2E8F0",
                                borderRadius: 12,
                                padding: 16,
                                background: "#FAFAFA",
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center"
                              }}>
                                <div>
                                  <div style={{ fontWeight: 700, color: "#1E293B", fontSize: 15 }}>{q.degree}</div>
                                  <div style={{ color: "#64748B", fontSize: 13, marginTop: 2 }}>
                                    {q.college} &bull; {q.country} ({q.year})
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    ) : (
                      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No qualification details uploaded." />
                    )}
                  </div>
                </Tabs.TabPane>

                <Tabs.TabPane
                  tab={
                    <span style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 600 }}>
                      <TrophyOutlined /> Certifications
                    </span>
                  }
                  key="2"
                >
                  <div style={{ minHeight: 180, paddingTop: 16 }}>
                    {profileDoctor.certification && profileDoctor.certification.length > 0 ? (
                      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                        {[...profileDoctor.certification]
                          .sort((a, b) => {
                            const yA = typeof a === "string" ? 0 : Number(a.year) || 0;
                            const yB = typeof b === "string" ? 0 : Number(b.year) || 0;
                            return yB - yA;
                          })
                          .map((c, idx) => {
                            if (typeof c === "string") {
                              return (
                                <div key={idx} style={{ background: "#F1F5F9", padding: "12px 16px", borderRadius: 12, color: "#334155" }}>
                                  {c}
                                </div>
                              );
                            }
                            return (
                              <div key={idx} style={{
                                border: "1px solid #E2E8F0",
                                borderRadius: 12,
                                padding: 16,
                                background: "#FAFAFA",
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center"
                              }}>
                                <div>
                                  <div style={{ fontWeight: 700, color: "#1E293B", fontSize: 15 }}>{c.name}</div>
                                  <div style={{ color: "#64748B", fontSize: 13, marginTop: 2 }}>
                                    Issued by {c.authority} &bull; {c.year}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    ) : (
                      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No board certifications listed." />
                    )}
                  </div>
                </Tabs.TabPane>

                <Tabs.TabPane
                  tab={
                    <span style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 600 }}>
                      <HistoryOutlined /> Experience
                    </span>
                  }
                  key="3"
                >
                  <div style={{ minHeight: 180, paddingTop: 16 }}>
                    {((profileDoctor.experiences && profileDoctor.experiences.length > 0) || (profileDoctor.experienceDetails && profileDoctor.experienceDetails.length > 0)) ? (
                      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                        {[...(profileDoctor.experiences || profileDoctor.experienceDetails || [])]
                          .sort((a, b) => {
                            if (typeof a === "string" || typeof b === "string") return 0;
                            const getEndYear = (exp) => exp.present ? Infinity : (Number(exp.toYear) || Number(exp.fromYear) || 0);
                            return getEndYear(b) - getEndYear(a);
                          })
                          .map((exp, idx) => {
                            if (typeof exp === "string") {
                              return (
                                <div key={idx} style={{ background: "#F1F5F9", padding: "12px 16px", borderRadius: 12, color: "#334155" }}>
                                  {exp}
                                </div>
                              );
                            }
                            return (
                              <div key={idx} style={{
                                background: "#F8FAFC",
                                borderRadius: 12,
                                padding: "14px 16px",
                                borderLeft: "4px solid #3B82F6",
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center"
                              }}>
                                <div>
                                  <div style={{ fontWeight: 700, color: "#0F172A", fontSize: 14 }}>
                                    {exp.designation}
                                  </div>
                                  <div style={{ color: "#475569", fontSize: 13, marginTop: 1 }}>
                                    {exp.hospital}
                                  </div>
                                </div>
                                <Tag color={exp.present ? "success" : "default"} style={{ fontWeight: 600, borderRadius: 6, padding: "2px 8px" }}>
                                  {exp.fromYear} - {exp.present ? "Present" : exp.toYear}
                                </Tag>
                              </div>
                            );
                          })}
                      </div>
                    ) : (
                      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No clinical experience records." />
                    )}
                  </div>
                </Tabs.TabPane>
              </Tabs>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
