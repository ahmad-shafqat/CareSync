import { useEffect, useState } from "react";
import {
  Button,
  message,
  TimePicker,
  InputNumber,
  Card,
  Row,
  Col,
  Tag,
  Typography,
  Space,
  Divider,
  Spin,
  Calendar,
  Badge,
} from "antd";
import {
  PlusOutlined,
  DeleteOutlined,
  SaveOutlined,
  LeftOutlined,
  RightOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { saveDoctorProfile, getMyDoctorProfile } from "../../../api/doctor";

const { Title, Paragraph, Text } = Typography;

const createEmptyWeeklySchedule = () => ({
  Monday: [{ startTime: null, endTime: null }],
  Tuesday: [{ startTime: null, endTime: null }],
  Wednesday: [{ startTime: null, endTime: null }],
  Thursday: [{ startTime: null, endTime: null }],
  Friday: [{ startTime: null, endTime: null }],
  Saturday: [{ startTime: null, endTime: null }],
  Sunday: [{ startTime: null, endTime: null }]
});

export default function DoctorAvailability() {
  const defaultWeeklySchedule = createEmptyWeeklySchedule();
  const [weeklySchedule, setWeeklySchedule] = useState(defaultWeeklySchedule);
  const [unavailableDates, setUnavailableDates] = useState([]);
  const [buffer, setBuffer] = useState(10);
  const slotDuration = 30; // fixed at 30 minutes (disabled in UI)
  const [loading, setLoading] = useState(true);
  const [savingAvailability, setSavingAvailability] = useState(false);
  const [savingUnavailable, setSavingUnavailable] = useState(false);

  const daysOfWeek = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

  // Helper functions for weeklySchedule management
  const addPeriod = (day) => {
    setWeeklySchedule((prev) => ({
      ...prev,
      [day]: [...prev[day], { startTime: null, endTime: null }]
    }));
  };

  const removePeriod = (day, index) => {
    setWeeklySchedule((prev) => ({
      ...prev,
      [day]: prev[day].filter((_, idx) => idx !== index)
    }));
  };

  const updatePeriod = (day, index, field, value) => {
    const targetPeriod = { ...weeklySchedule[day][index], [field]: value };

    if (targetPeriod.startTime && targetPeriod.endTime) {
      const startMin = targetPeriod.startTime.hour() * 60 + targetPeriod.startTime.minute();
      const endMin = targetPeriod.endTime.hour() * 60 + targetPeriod.endTime.minute();

      if (startMin === endMin) {
        message.error("Start time and end time cannot be the same");
        return;
      }
      if (endMin < startMin) {
        message.error("End time must be later than start time");
        return;
      }
      if (endMin - startMin < slotDuration) {
        message.warning(`This time window is too short to generate a ${slotDuration}-minute booking slot.`);
      }
    }

    setWeeklySchedule((prev) => {
      const updatedPeriods = [...prev[day]];
      updatedPeriods[index] = targetPeriod;
      return {
        ...prev,
        [day]: updatedPeriods
      };
    });
  };

  // Helper to merge overlapping or adjacent time periods before calculation
  const mergePeriods = (periods) => {
    const validPeriods = periods
      .filter((p) => p.startTime && p.endTime)
      .map((p) => {
        const startMin = p.startTime.hour() * 60 + p.startTime.minute();
        const endMin = p.endTime.hour() * 60 + p.endTime.minute();
        return { startMin, endMin };
      });

    if (validPeriods.length === 0) return [];

    // Sort periods by start time
    validPeriods.sort((a, b) => a.startMin - b.startMin);

    const merged = [];
    let current = validPeriods[0];

    for (let i = 1; i < validPeriods.length; i++) {
      const next = validPeriods[i];
      // If the next period starts at or before the current period ends (adjacent or overlapping)
      if (next.startMin <= current.endMin) {
        current.endMin = Math.max(current.endMin, next.endMin);
      } else {
        merged.push(current);
        current = next;
      }
    }
    merged.push(current);
    return merged;
  };

  // Get unique, chronologically sorted slots for a single day, treating continuing/touching ranges as unified blocks
  const getSlotsForDay = (periods) => {
    const merged = mergePeriods(periods);
    const allSlots = [];

    merged.forEach(({ startMin, endMin }) => {
      const formatTime = (totalMin) => {
        const h = Math.floor(totalMin / 60) % 24;
        const m = totalMin % 60;
        const period = h >= 12 ? "PM" : "AM";
        const displayH = h % 12 === 0 ? 12 : h % 12;
        return `${String(displayH).padStart(2, "0")}:${String(m).padStart(2, "0")} ${period}`;
      };

      let currentStart = startMin;
      while (currentStart + slotDuration <= endMin) {
        const slotStartStr = formatTime(currentStart);
        const slotEndStr = formatTime(currentStart + slotDuration);
        allSlots.push(`${slotStartStr} - ${slotEndStr}`);
        currentStart += slotDuration + buffer;
      }
    });

    const uniqueSlots = [];
    allSlots.forEach((slot) => {
      if (!uniqueSlots.includes(slot)) {
        uniqueSlots.push(slot);
      }
    });
    return uniqueSlots;
  };

  // Helper to parse availability from database schema back into schedule and auto-detect the buffer
  const parseAvailabilityToSchedule = (availabilityList) => {
    let detectedBuffer = 10; // default fallback
    const gaps = [];
    const schedule = createEmptyWeeklySchedule();

    const parseTimeStr = (str) => {
      if (!str) return 0;
      const match = str.trim().match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
      if (!match) return 0;

      let h = Number(match[1]);
      const m = Number(match[2]);
      const ampm = match[3];

      if (ampm) {
        const isPM = ampm.toUpperCase() === "PM";
        if (isPM && h !== 12) h += 12;
        if (!isPM && h === 12) h = 0;
      }
      return h * 60 + m;
    };

    const buildPeriodsFromSlots = (slots = []) => {
      const parsedSlots = slots.map((s) => {
        const [startStr, endStr] = s.split(" - ");
        return {
          startMin: parseTimeStr(startStr),
          endMin: parseTimeStr(endStr),
        };
      });

      parsedSlots.sort((a, b) => a.startMin - b.startMin);

      const periods = [];
      let currentPeriod = null;

      for (let i = 0; i < parsedSlots.length; i++) {
        const slot = parsedSlots[i];
        if (!currentPeriod) {
          currentPeriod = { startMin: slot.startMin, endMin: slot.endMin };
        } else if (slot.startMin === currentPeriod.endMin + detectedBuffer) {
          currentPeriod.endMin = slot.endMin;
        } else {
          periods.push(currentPeriod);
          currentPeriod = { startMin: slot.startMin, endMin: slot.endMin };
        }
      }

      if (currentPeriod) {
        periods.push(currentPeriod);
      }

      return periods;
    };

    // 1. Detect buffer
    if (availabilityList && availabilityList.length > 0) {
      availabilityList.forEach((item) => {
        const slots = item.slots || [];
        const parsed = slots.map((s) => {
          const [startStr, endStr] = s.split(" - ");
          return {
            startMin: parseTimeStr(startStr),
            endMin: parseTimeStr(endStr),
          };
        });
        parsed.sort((a, b) => a.startMin - b.startMin);

        for (let i = 0; i < parsed.length - 1; i++) {
          const gap = parsed[i + 1].startMin - parsed[i].endMin;
          if (gap >= 0 && gap <= 120) {
            gaps.push(gap);
          }
        }
      });
    }

    if (gaps.length > 0) {
      const counts = {};
      let maxCount = 0;
      let mostFrequentGap = 10;
      gaps.forEach((g) => {
        counts[g] = (counts[g] || 0) + 1;
        if (counts[g] > maxCount) {
          maxCount = counts[g];
          mostFrequentGap = g;
        }
      });
      detectedBuffer = mostFrequentGap;
    }

    if (availabilityList && availabilityList.length > 0) {
      availabilityList.forEach((item) => {
        const day = item.day;
        if (!schedule[day]) return;

        const slots = Array.isArray(item.slots) ? item.slots : [];
        const directPeriods = Array.isArray(item.periods) ? item.periods : [];
        const timeRanges = Array.isArray(item.timeRanges) ? item.timeRanges : [];

        let parsedPeriods = [];
        if (directPeriods.length > 0) {
          parsedPeriods = directPeriods
            .map((period) => {
              const startValue = period.startTime || period.start || period.from;
              const endValue = period.endTime || period.end || period.to;
              if (!startValue || !endValue) return null;

              return {
                startMin: parseTimeStr(startValue),
                endMin: parseTimeStr(endValue),
              };
            })
            .filter(Boolean);
        } else if (timeRanges.length > 0) {
          parsedPeriods = timeRanges
            .map((period) => {
              const startValue = period.startTime || period.start || period.from;
              const endValue = period.endTime || period.end || period.to;
              if (!startValue || !endValue) return null;

              return {
                startMin: parseTimeStr(startValue),
                endMin: parseTimeStr(endValue),
              };
            })
            .filter(Boolean);
        } else if (slots.length > 0) {
          parsedPeriods = buildPeriodsFromSlots(slots);
        }

        if (parsedPeriods.length === 0) {
          schedule[day] = [{ startTime: null, endTime: null }];
          return;
        }

        schedule[day] = parsedPeriods.map((p) => {
          const startHour = Math.floor(p.startMin / 60);
          const startMin = p.startMin % 60;
          const endHour = Math.floor(p.endMin / 60);
          const endMin = p.endMin % 60;

          return {
            startTime: dayjs().hour(startHour).minute(startMin).second(0).millisecond(0),
            endTime: dayjs().hour(endHour).minute(endMin).second(0).millisecond(0),
          };
        });
      });
    }

    return { schedule, buffer: detectedBuffer };
  };

  // Fetch availability from backend
  useEffect(() => {
    const fetch = async () => {
      try {
        setLoading(true);
        const token = localStorage.getItem("token");
        const res = await getMyDoctorProfile(token);
        const profileAvailability = res.data.profile?.availability;
        const profileBuffer = res.data.profile?.buffer;
        const profileUnavailableDates = res.data.profile?.unavailableDates;
        const availabilityList = Array.isArray(profileAvailability) ? profileAvailability : [];
        const { schedule, buffer: detectedBuffer } = parseAvailabilityToSchedule(availabilityList);
        setWeeklySchedule(schedule);
        setUnavailableDates(Array.isArray(profileUnavailableDates) ? profileUnavailableDates : []);
        setBuffer(profileBuffer !== undefined && profileBuffer !== null ? profileBuffer : detectedBuffer);
      } catch (err) {
        if (err.response?.status !== 404) {
          message.error(err.response?.data?.message || "Failed to load current availability settings");
        }
        setWeeklySchedule(defaultWeeklySchedule);
        setUnavailableDates([]);
        setBuffer(10);
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, []);

  const onDateSelect = (dateValue) => {
    if (dateValue.isBefore(dayjs().startOf('day'))) {
      return;
    }
    const dateStr = dateValue.format("YYYY-MM-DD");
    setUnavailableDates((prev) => {
      if (prev.includes(dateStr)) {
        return prev.filter((d) => d !== dateStr);
      } else {
        return [...prev, dateStr];
      }
    });
  };

  const dateCellRender = (dateValue) => {
    const dateStr = dateValue.format("YYYY-MM-DD");
    const isUnavailable = unavailableDates.includes(dateStr);
    if (isUnavailable) {
      return <span className="premium-calendar-dot" style={{ background: "#ef4444" }} />;
    }
    return null;
  };

  const validateWeeklySchedule = (schedule) => {
    for (const day of daysOfWeek) {
      const periods = schedule[day] || [];
      for (let idx = 0; idx < periods.length; idx++) {
        const p = periods[idx];

        // 1. Partial completion check
        if ((p.startTime && !p.endTime) || (!p.startTime && p.endTime)) {
          message.error(`Please complete both start and end times for ${day} (Period ${idx + 1})`);
          return false;
        }

        // 2. Chronological check (if both are selected)
        if (p.startTime && p.endTime) {
          const startMin = p.startTime.hour() * 60 + p.startTime.minute();
          const endMin = p.endTime.hour() * 60 + p.endTime.minute();

          if (startMin === endMin) {
            message.error(`Start time and end time cannot be the same on ${day} (Period ${idx + 1})`);
            return false;
          }
          if (endMin < startMin) {
            message.error(`End time must be later than start time on ${day} (Period ${idx + 1})`);
            return false;
          }
        }
      }
    }
    return true;
  };

  const saveWeeklyAvailability = async () => {
    // Run pre-save validation
    if (!validateWeeklySchedule(weeklySchedule)) {
      return;
    }

    // Generate active availability payload
    const calculatedAvailability = daysOfWeek
      .map((day) => {
        const slots = getSlotsForDay(weeklySchedule[day]);
        const periods = weeklySchedule[day]
          .filter((p) => p.startTime && p.endTime)
          .map((p) => ({
            startTime: p.startTime.format("hh:mm A"),
            endTime: p.endTime.format("hh:mm A"),
          }));
        return { day, slotsCount: slots.length, periods };
      })
      .filter((item) => item.slotsCount > 0)
      .map((item) => ({ day: item.day, periods: item.periods }));

    try {
      setSavingAvailability(true);
      const token = localStorage.getItem("token");
      await saveDoctorProfile({ availability: calculatedAvailability, unavailableDates, buffer, submit: false }, token);
      message.success("Weekly availability settings saved successfully!");
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to save availability settings");
    } finally {
      setSavingAvailability(false);
    }
  };

  const saveBlockedDates = async () => {
    // Generate active availability payload to include any unsaved weekly hours changes!
    const calculatedAvailability = daysOfWeek
      .map((day) => {
        const slots = getSlotsForDay(weeklySchedule[day]);
        const periods = weeklySchedule[day]
          .filter((p) => p.startTime && p.endTime)
          .map((p) => ({
            startTime: p.startTime.format("hh:mm A"),
            endTime: p.endTime.format("hh:mm A"),
          }));
        return { day, slotsCount: slots.length, periods };
      })
      .filter((item) => item.slotsCount > 0)
      .map((item) => ({ day: item.day, periods: item.periods }));

    try {
      setSavingUnavailable(true);
      const token = localStorage.getItem("token");
      await saveDoctorProfile({ availability: calculatedAvailability, unavailableDates, buffer, submit: false }, token);
      message.success("Blocked dates saved successfully!");
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to save blocked dates");
    } finally {
      setSavingUnavailable(false);
    }
  };

  if (loading) {
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: "100vh",
          background: "#f8fafc",
        }}
      >
        <Spin size="large" tip="Loading availability settings..." />
      </div>
    );
  }

  return (
    <div
      style={{
        padding: "30px 20px",
        background: "#f8fafc",
        minHeight: "100vh",
      }}
    >
      <div style={{ maxWidth: 850, margin: "0 auto" }}>
        <Card
          style={{
            borderRadius: 16,
            boxShadow: "0 4px 20px rgba(0, 0, 0, 0.04)",
            border: "none",
            marginBottom: 24,
          }}
        >
          <div style={{ marginBottom: 24 }}>
            <Title level={3} style={{ margin: 0, fontWeight: 700 }}>
              Manage Availability Slots
            </Title>
            <Paragraph type="secondary" style={{ marginTop: 6, fontSize: 14 }}>
              Define the working windows for each day of the week. Slots will be
              automatically generated using a fixed 30-minute booking duration
              and your custom buffer interval.
            </Paragraph>
          </div>

          <Divider style={{ margin: "16px 0" }} />

          <Card
            style={{
              background: "#fafafa",
              border: "1px dashed #d9d9d9",
              borderRadius: 12,
              marginBottom: 24,
            }}
          >
            {/* Slot Config at the top */}
            <div style={{ marginBottom: 20, padding: "0 4px" }}>
              <Text strong style={{ fontSize: 14, color: "#475569", display: "block", marginBottom: 12 }}>
                Global Booking Settings
              </Text>
              <Row gutter={[16, 16]}>
                {/* Slot Duration (Disabled) */}
                <Col xs={12} sm={12}>
                  <label
                    style={{
                      display: "block",
                      marginBottom: 6,
                      fontWeight: 600,
                      fontSize: 13,
                    }}
                  >
                    Slot Duration
                  </label>
                  <InputNumber
                    value={slotDuration}
                    disabled
                    size="large"
                    style={{ width: "100%" }}
                    addonAfter="min"
                  />
                </Col>

                {/* Buffer Time */}
                <Col xs={12} sm={12}>
                  <label
                    style={{
                      display: "block",
                      marginBottom: 6,
                      fontWeight: 600,
                      fontSize: 13,
                    }}
                  >
                    Rest Buffer
                  </label>
                  <InputNumber
                    min={0}
                    max={60}
                    step={5}
                    value={buffer}
                    onChange={(val) => setBuffer(val === null ? 0 : val)}
                    size="large"
                    style={{ width: "100%" }}
                    addonAfter="min"
                  />
                </Col>
              </Row>
            </div>

            <Divider style={{ margin: "16px 0" }} />

            {/* 7-Day Scheduler List */}
            <div style={{ padding: "0 4px" }}>
              <Text strong style={{ fontSize: 14, color: "#475569", display: "block", marginBottom: 16 }}>
                Configure Daily Scheduling Hours
              </Text>

              <Space direction="vertical" style={{ width: "100%" }} size={16}>
                {daysOfWeek.map((day) => {
                  const periods = weeklySchedule[day];
                  const slots = getSlotsForDay(periods);

                  return (
                    <div
                      key={day}
                      style={{
                        background: "#fff",
                        padding: "16px",
                        borderRadius: 12,
                        border: "1px solid #f0f0f0",
                        boxShadow: "0 1px 3px rgba(0,0,0,0.02)",
                      }}
                    >
                      <Row gutter={[16, 12]} align="middle">
                        {/* Day Title & Slot Count Badge */}
                        <Col xs={24} sm={6}>
                          <div style={{ display: "flex", flexDirection: "column" }}>
                            <Text strong style={{ fontSize: 15, color: "#1e293b" }}>
                              {day}
                            </Text>
                            <div style={{ marginTop: 4 }}>
                              {slots.length > 0 ? (
                                <Tag color="processing" style={{ borderRadius: 4, fontWeight: 600 }}>
                                  {slots.length} {slots.length === 1 ? "slot" : "slots"}
                                </Tag>
                              ) : (
                                <Tag color="default" style={{ borderRadius: 4, color: "#94a3b8" }}>
                                  Inactive
                                </Tag>
                              )}
                            </div>
                          </div>
                        </Col>

                        {/* Dynamic Time Period Pickers Row */}
                        <Col xs={24} sm={18}>
                          <Space direction="vertical" style={{ width: "100%" }} size={8}>
                            {periods.map((period, idx) => (
                              <Row gutter={8} align="middle" key={idx}>
                                <Col span={10}>
                                  <TimePicker
                                    use12Hours
                                    format="h:mm a"
                                    minuteStep={5}
                                    value={period.startTime}
                                    onChange={(val) => updatePeriod(day, idx, "startTime", val)}
                                    size="middle"
                                    placeholder="Start"
                                    style={{ width: "100%" }}
                                  />
                                </Col>
                                <Col span={10}>
                                  <TimePicker
                                    use12Hours
                                    format="h:mm a"
                                    minuteStep={5}
                                    value={period.endTime}
                                    onChange={(val) => updatePeriod(day, idx, "endTime", val)}
                                    size="middle"
                                    placeholder="End"
                                    style={{ width: "100%" }}
                                  />
                                </Col>
                                <Col span={4} style={{ display: "flex", gap: 4 }}>
                                  {idx === periods.length - 1 && (
                                    <Button
                                      type="primary"
                                      ghost
                                      size="middle"
                                      icon={<PlusOutlined />}
                                      onClick={() => addPeriod(day)}
                                      style={{
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        borderColor: "#1677ff"
                                      }}
                                    />
                                  )}
                                  {periods.length > 1 && (
                                    <Button
                                      type="text"
                                      danger
                                      size="middle"
                                      icon={<DeleteOutlined />}
                                      onClick={() => removePeriod(day, idx)}
                                      style={{
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center"
                                      }}
                                    />
                                  )}
                                </Col>
                              </Row>
                            ))}
                          </Space>
                        </Col>
                      </Row>
                    </div>
                  );
                })}
              </Space>
            </div>

            <Divider style={{ margin: "24px 0 16px 0" }} />
            <div style={{ textAlign: "right" }}>
              <Button
                type="primary"
                icon={<SaveOutlined />}
                onClick={saveWeeklyAvailability}
                loading={savingAvailability}
                style={{
                  borderRadius: 8,
                  height: 40,
                  padding: "0 24px",
                  fontSize: 14,
                  fontWeight: 600,
                  background: "#1677ff",
                  borderColor: "#1677ff",
                  boxShadow: "0 2px 8px rgba(22, 119, 255, 0.15)",
                }}
              >
                Save Weekly Availability
              </Button>
            </div>
          </Card>

          {/* Manage Unavailable Dates Calendar */}
          <Card
            style={{
              borderRadius: 16,
              boxShadow: "0 4px 20px rgba(0, 0, 0, 0.04)",
              border: "none",
              marginBottom: 24,
            }}
          >
            <div style={{ marginBottom: 20 }}>
              <Title level={4} style={{ margin: 0, fontWeight: 700 }}>
                Manage Unavailable Dates
              </Title>
              <Paragraph type="secondary" style={{ marginTop: 6, fontSize: 13 }}>
                Click on any specific date in the calendar below to toggle your availability. Dates marked in red will be disabled and completely blocked from patient bookings.
              </Paragraph>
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
                /* Hide next/prev month dates to keep only current month dates */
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
                /* Absolute Positioned Dot to Prevent Shifting and keep minimal gap */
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
                /* Selected Cell Styling */
                .premium-calendar .ant-picker-cell-selected .ant-picker-cell-inner {
                  border: 2px solid #2563EB !important;
                  border-radius: 12px !important;
                  background: #EFF6FF !important;
                }
                .premium-calendar .ant-picker-cell-selected .ant-picker-calendar-date-value {
                  color: #2563EB !important;
                  font-weight: 700 !important;
                }
                /* Disabled Cell Styling: Entire Box Light Gray */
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
                headerRender={({ value, onChange }) => {
                  const current = value.clone();
                  const selectPrevMonth = () => {
                    const newValue = current.subtract(1, 'month');
                    onChange(newValue);
                  };
                  const selectNextMonth = () => {
                    const newValue = current.add(1, 'month');
                    onChange(newValue);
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
                          justifyContent: 'center', 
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
                onSelect={onDateSelect}
                cellRender={(current, info) => {
                  if (info.type === 'date') return dateCellRender(current);
                  return info.originNode;
                }}
                disabledDate={(current) => {
                  if (!current) return false;
                  const isPast = current.isBefore(dayjs().startOf('day'));
                  
                  const weekday = current.format("dddd");
                  const periods = weeklySchedule[weekday] || [];
                  const slots = getSlotsForDay(periods);
                  const isInactive = slots.length === 0;
                  
                  return isPast || isInactive;
                }}
                style={{
                  padding: 8
                }}
              />
            </div>

            {unavailableDates.length > 0 && (
              <div style={{ marginTop: 24 }}>
                <Text strong style={{ fontSize: 14, color: "#475569", display: "block", marginBottom: 12 }}>
                  Selected Blocked Dates ({unavailableDates.length})
                </Text>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {unavailableDates.map((dateStr) => (
                    <Tag
                      key={dateStr}
                      color="error"
                      closable
                      onClose={() => setUnavailableDates(prev => prev.filter(d => d !== dateStr))}
                      style={{
                        padding: "6px 12px",
                        borderRadius: 8,
                        fontSize: 13,
                        fontWeight: 600,
                        margin: 0,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4
                      }}
                    >
                      {dayjs(dateStr).format("MMMM D, YYYY")}
                    </Tag>
                  ))}
                </div>
              </div>
            )}

            <Divider style={{ margin: "24px 0 16px 0" }} />
            <div style={{ textAlign: "right" }}>
              <Button
                type="primary"
                icon={<SaveOutlined />}
                onClick={saveBlockedDates}
                loading={savingUnavailable}
                style={{
                  borderRadius: 8,
                  height: 40,
                  padding: "0 24px",
                  fontSize: 14,
                  fontWeight: 600,
                  background: "#52c41a",
                  borderColor: "#52c41a",
                  boxShadow: "0 2px 8px rgba(82, 196, 26, 0.15)",
                }}
              >
                Save Blocked Dates
              </Button>
            </div>
          </Card>
        </Card>
      </div>
    </div>
  );
}
