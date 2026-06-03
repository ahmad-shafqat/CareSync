import { useState, useEffect } from "react";
import {
  Form,
  Input,
  Button,
  InputNumber,
  message,
  Select,
  Card,
  Typography,
  Space,
  Row,
  Col,
  Divider,
  TimePicker,
  Checkbox,
} from "antd";
import {
  PlusOutlined,
  DeleteOutlined,
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CheckOutlined,
  LockOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { saveDoctorProfile, getSpecializations, saveOnboardingProgress, getMyDoctorProfile } from "../../../api/doctor";
import { useNavigate } from "react-router-dom";
import useAuthStore from "../../../store/authStore";
import axios from "axios";
import { LoadingOutlined } from "@ant-design/icons";

const { Title, Paragraph, Text } = Typography;

export default function DoctorWizard() {
  const [current, setCurrent] = useState(0);
  const [form] = Form.useForm();
  const token = localStorage.getItem("token");
  const navigate = useNavigate();
  const fetchUser = useAuthStore((s) => s.fetchUser);
  const [buffer, setBuffer] = useState(10);
  const [consultationFee, setConsultationFee] = useState(0);
  const slotDuration = 30; // fixed at 30 minutes
  const [submitting, setSubmitting] = useState(false);
  const [uploadingState, setUploadingState] = useState({});

  // Dynamic lists states
  const [qualifications, setQualifications] = useState([
    { id: 1, degree: "", college: "", year: null, country: "", fileName: null }
  ]);
  const [certifications, setCertifications] = useState([
    { id: 1, name: "", authority: "", year: null, fileName: null }
  ]);
  const [experiences, setExperiences] = useState([
    { id: 1, designation: "", hospital: "", fromYear: null, toYear: null, present: false }
  ]);
  const [dbSpecializations, setDbSpecializations] = useState([]);
  const [selectedSpecialty, setSelectedSpecialty] = useState(null);

  // Load specializations from DB
  useEffect(() => {
    const loadSpecializations = async () => {
      try {
        const res = await getSpecializations();
        setDbSpecializations(res.data.specializations || []);
      } catch (err) {
        message.error("Failed to load specializations from database");
      }
    };
    loadSpecializations();
  }, []);

  // Load existing profile progress on mount
  useEffect(() => {
    const loadProfile = async () => {
      if (!token) return;
      try {
        const res = await getMyDoctorProfile(token);
        const p = res.data.profile;
        if (p) {
          // Pre-fill qualifications state
          if (p.qualification && p.qualification.length > 0) {
            setQualifications(p.qualification.map((q, idx) => ({
              id: idx + 1,
              degree: q.degree,
              college: q.college,
              year: q.year ? String(q.year) : null,
              country: q.country,
              fileName: q.fileName || null
            })));
          }

          // Pre-fill specialization form values
          if (p.specialization && p.specialization.length > 0) {
            const primarySpecObj = p.specialization[0];
            const primary = primarySpecObj?.name;
            // Support both new nested format and old array format for backward compatibility
            const sub = (primarySpecObj?.subSpecialization && primarySpecObj.subSpecialization.length > 0)
              ? primarySpecObj.subSpecialization[0]
              : (p.specialization[1]?.name || "None");
            form.setFieldsValue({
              primarySpecialization: primary,
              subSpecialization: sub
            });
            setSelectedSpecialty(primary);
          }

          // Pre-fill certifications state
          if (p.certification && p.certification.length > 0) {
            setCertifications(p.certification.map((c, idx) => ({
              id: idx + 1,
              name: c.name,
              authority: c.authority,
              year: c.year ? String(c.year) : null,
              fileName: c.fileName || null
            })));
          }

          // Pre-fill experiences state
          if (p.experiences && p.experiences.length > 0) {
            setExperiences(p.experiences.map((e, idx) => ({
              id: idx + 1,
              designation: e.designation,
              hospital: e.hospital,
              fromYear: e.fromYear ? String(e.fromYear) : null,
              toYear: e.toYear ? String(e.toYear) : null,
              present: e.present || false
            })));
          }

          // Pre-fill availability schedule
          if (p.availability && p.availability.length > 0) {
            const sched = {
              Monday: [],
              Tuesday: [],
              Wednesday: [],
              Thursday: [],
              Friday: [],
              Saturday: [],
              Sunday: []
            };
            daysOfWeek.forEach(d => { sched[d] = []; });

            p.availability.forEach(avail => {
              const day = avail.day;
              if (avail.periods && avail.periods.length > 0) {
                sched[day] = avail.periods.map(per => ({
                  startTime: per.startTime ? dayjs(per.startTime, "hh:mm A") : null,
                  endTime: per.endTime ? dayjs(per.endTime, "hh:mm A") : null
                }));
              }
            });

            // Fallback to null rows if empty
            daysOfWeek.forEach(d => {
              if (sched[d].length === 0) {
                sched[d] = [{ startTime: null, endTime: null }];
              }
            });
            setWeeklySchedule(sched);
          }

          if (p.buffer !== undefined) {
            setBuffer(p.buffer);
          }

          if (p.consultationFee !== undefined) {
            setConsultationFee(p.consultationFee);
          }

          // Set active step to saved onboardingStep
          if (p.onboardingStep !== undefined && p.onboardingStep >= 0 && p.onboardingStep <= 4) {
            setCurrent(p.onboardingStep);
          }
        }
      } catch (err) {
        // Gracefully ignore profile 404/not found errors for fresh signups
      }
    };
    loadProfile();
  }, [token]);

  // Step 5 availability is handled statically across the 7 days of the week, matching Availability.jsx

  // Initialize weekly schedule for all 7 days as empty (null)
  const [weeklySchedule, setWeeklySchedule] = useState({
    Monday: [{ startTime: null, endTime: null }],
    Tuesday: [{ startTime: null, endTime: null }],
    Wednesday: [{ startTime: null, endTime: null }],
    Thursday: [{ startTime: null, endTime: null }],
    Friday: [{ startTime: null, endTime: null }],
    Saturday: [{ startTime: null, endTime: null }],
    Sunday: [{ startTime: null, endTime: null }],
  });

  const daysOfWeek = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ];

  // Year generator
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 60 }, (_, i) => String(currentYear - i));

  // Dynamic qualification managers
  const addQualification = () => {
    setQualifications(prev => [
      ...prev,
      { id: Date.now(), degree: "", college: "", year: null, country: "", fileName: null }
    ]);
  };

  const removeQualification = (id) => {
    if (qualifications.length === 1) return;
    setQualifications(prev => prev.filter(q => q.id !== id));
  };

  const updateQualification = (id, field, value) => {
    setQualifications(prev => prev.map(q => q.id === id ? { ...q, [field]: value } : q));
  };

  // Dynamic certification managers
  const addCertification = () => {
    setCertifications(prev => [
      ...prev,
      { id: Date.now(), name: "", authority: "", year: null, fileName: null }
    ]);
  };

  const removeCertification = (id) => {
    if (certifications.length === 1) return;
    setCertifications(prev => prev.filter(c => c.id !== id));
  };

  const updateCertification = (id, field, value) => {
    setCertifications(prev => prev.map(c => c.id === id ? { ...c, [field]: value } : c));
  };

  // Dynamic experience managers
  const addExperience = () => {
    setExperiences(prev => [
      ...prev,
      { id: Date.now(), designation: "", hospital: "", fromYear: null, toYear: null, present: false }
    ]);
  };

  const removeExperience = (id) => {
    if (experiences.length === 1) return;
    setExperiences(prev => prev.filter(e => e.id !== id));
  };

  const updateExperience = (id, field, value) => {
    setExperiences(prev => prev.map(e => {
      if (e.id === id) {
        const updated = { ...e, [field]: value };
        if (field === "present" && value === true) {
          updated.toYear = null;
        }
        return updated;
      }
      return e;
    }));
  };

  // Availability Period Managers
  const addPeriod = (day) => {
    setWeeklySchedule((prev) => ({
      ...prev,
      [day]: [...prev[day], { startTime: null, endTime: null }],
    }));
  };

  const removePeriod = (day, index) => {
    setWeeklySchedule((prev) => ({
      ...prev,
      [day]: prev[day].filter((_, idx) => idx !== index),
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
        [day]: updatedPeriods,
      };
    });
  };

  // Availability calculator helpers
  const mergePeriods = (periods) => {
    const validPeriods = periods
      .filter((p) => p.startTime && p.endTime)
      .map((p) => {
        const startMin = p.startTime.hour() * 60 + p.startTime.minute();
        const endMin = p.endTime.hour() * 60 + p.endTime.minute();
        return { startMin, endMin };
      });

    if (validPeriods.length === 0) return [];

    validPeriods.sort((a, b) => a.startMin - b.startMin);

    const merged = [];
    let currentBlock = validPeriods[0];

    for (let i = 1; i < validPeriods.length; i++) {
      const nextBlock = validPeriods[i];
      if (nextBlock.startMin <= currentBlock.endMin) {
        currentBlock.endMin = Math.max(currentBlock.endMin, nextBlock.endMin);
      } else {
        merged.push(currentBlock);
        currentBlock = nextBlock;
      }
    }
    merged.push(currentBlock);
    return merged;
  };

  const getSlotsForDay = (periods) => {
    const merged = mergePeriods(periods);
    const allSlots = [];

    merged.forEach(({ startMin, endMin }) => {
      const formatTime = (totalMin) => {
        const h = Math.floor(totalMin / 60) % 24;
        const m = totalMin % 60;
        const periodStr = h >= 12 ? "PM" : "AM";
        const displayH = h % 12 === 0 ? 12 : h % 12;
        return `${String(displayH).padStart(2, "0")}:${String(m).padStart(2, "0")} ${periodStr}`;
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

  // Navigations & validations
  const validateCurrentStep = async () => {
    try {
      if (current === 0) {
        for (let i = 0; i < qualifications.length; i++) {
          const q = qualifications[i];
          if (!q.degree.trim()) {
            message.error(`Please enter Degree for item #${i + 1}`);
            return false;
          }
          if (!q.college.trim()) {
            message.error(`Please enter College / University for item #${i + 1}`);
            return false;
          }
          if (!q.year) {
            message.error(`Please select Year of Passing for item #${i + 1}`);
            return false;
          }
          if (!q.country.trim()) {
            message.error(`Please enter Country for item #${i + 1}`);
            return false;
          }
        }
      } else if (current === 1) {
        await form.validateFields([
          "primarySpecialization"
        ]);
      } else if (current === 2) {
        for (let i = 0; i < certifications.length; i++) {
          const c = certifications[i];
          if (!c.name.trim()) {
            message.error(`Please enter Certification Name for item #${i + 1}`);
            return false;
          }
          if (!c.authority.trim()) {
            message.error(`Please enter Issuing Authority for item #${i + 1}`);
            return false;
          }
          if (!c.year) {
            message.error(`Please select Year of Issue for item #${i + 1}`);
            return false;
          }
        }
      } else if (current === 3) {
        for (let i = 0; i < experiences.length; i++) {
          const e = experiences[i];
          if (!e.designation.trim()) {
            message.error(`Please enter Current Designation for item #${i + 1}`);
            return false;
          }
          if (!e.hospital.trim()) {
            message.error(`Please enter Hospital / Clinic for item #${i + 1}`);
            return false;
          }
          if (!e.fromYear) {
            message.error(`Please select 'From' year for item #${i + 1}`);
            return false;
          }
          if (!e.present && !e.toYear) {
            message.error(`Please select 'To' year or mark 'Present' for item #${i + 1}`);
            return false;
          }
          if (!e.present && Number(e.toYear) < Number(e.fromYear)) {
            message.error(`'To' year cannot be earlier than 'From' year for item #${i + 1}`);
            return false;
          }
        }
      }
      return true;
    } catch (err) {
      return false;
    }
  };

  const saveProgressStep = async (nextStep) => {
    try {
      let payload = { onboardingStep: nextStep };

      if (nextStep === 1) {
        payload.qualification = qualifications.map(q => ({
          degree: q.degree,
          college: q.college,
          year: Number(q.year),
          country: q.country,
          fileName: q.fileName || null
        }));
      } else if (nextStep === 2) {
        const values = form.getFieldsValue();
        payload.specialization = [
          {
            name: values.primarySpecialization,
            subSpecialization: values.subSpecialization && values.subSpecialization !== "None"
              ? [values.subSpecialization]
              : []
          }
        ];
      } else if (nextStep === 3) {
        payload.certification = certifications.map(c => ({
          name: c.name,
          authority: c.authority,
          year: Number(c.year),
          fileName: c.fileName || null
        }));
      } else if (nextStep === 4) {
        payload.experiences = experiences.map(e => ({
          designation: e.designation,
          hospital: e.hospital,
          fromYear: Number(e.fromYear),
          toYear: e.present ? null : Number(e.toYear),
          present: e.present
        }));
      }

      await saveOnboardingProgress(payload, token);
    } catch (err) {
      console.error("Failed to auto-save onboarding progress:", err);
    }
  };

  const handleNext = async () => {
    const isValid = await validateCurrentStep();
    if (isValid === true || isValid === undefined) {
      const nextStep = current + 1;
      await saveProgressStep(nextStep);
      setCurrent(nextStep);
    }
  };

  const handlePrev = async () => {
    const prevStep = current - 1;
    setCurrent(prevStep);
    try {
      await saveOnboardingProgress({ onboardingStep: prevStep }, token);
    } catch (err) {
      console.error("Failed to save progress on back click:", err);
    }
  };

  // Submit profile validations
  const validateWeeklySchedule = () => {
    for (const day of daysOfWeek) {
      const periods = weeklySchedule[day] || [];
      for (let idx = 0; idx < periods.length; idx++) {
        const p = periods[idx];

        if ((p.startTime && !p.endTime) || (!p.startTime && p.endTime)) {
          message.error(`Please complete both start and end times for ${day} (Period ${idx + 1})`);
          return false;
        }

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

  const onFinish = async (values) => {
    if (!validateWeeklySchedule()) {
      return;
    }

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

    if (calculatedAvailability.length === 0) {
      message.error("Please configure at least one active availability slot");
      return;
    }

    try {
      setSubmitting(true);

      // Serialize qualification fields
      const qualification = qualifications.map(q => ({
        degree: q.degree,
        college: q.college,
        year: Number(q.year),
        country: q.country,
        fileName: q.fileName || null,
      }));

      // Serialize specialization fields
      const specialization = [
        {
          name: values.primarySpecialization,
          subSpecialization: values.subSpecialization && values.subSpecialization !== "None"
            ? [values.subSpecialization]
            : []
        }
      ];

      // Serialize certifications fields
      const certification = certifications.map(c => ({
        name: c.name,
        authority: c.authority,
        year: Number(c.year),
        fileName: c.fileName || null,
      }));

      // Serialize experiences fields
      const formattedExperiences = experiences.map(e => ({
        designation: e.designation,
        hospital: e.hospital,
        fromYear: Number(e.fromYear),
        toYear: e.present ? null : Number(e.toYear),
        present: e.present
      }));

      const payload = {
        qualification,
        specialization,
        certification,
        experiences: formattedExperiences,
        availability: calculatedAvailability,
        buffer,
        consultationFee,
        submit: true,
        onboardingStep: 4,
      };

      await saveDoctorProfile(payload, token);
      await fetchUser();
      message.success("Doctor profile submitted successfully for review!");
      navigate("/doctor/pending", { replace: true });
    } catch (err) {
      message.error(err.response?.data?.message || "Submission failed");
    } finally {
      setSubmitting(false);
    }
  };

  // Real file picker uploads using Multer on Backend
  const handleFileUpload = async (e, type, indexId) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check size limit (5MB)
    if (file.size > 5 * 1024 * 1024) {
      message.error("File size exceeds 5MB limit");
      return;
    }

    // Check type limit (images only)
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) {
      message.error("Only image files (JPEG, PNG, WEBP, GIF) are allowed");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    const token = localStorage.getItem("token");
    const key = indexId ? `${type}-${indexId}` : type;
    setUploadingState(prev => ({ ...prev, [key]: true }));

    try {
      const res = await axios.post("http://localhost:5000/api/doctors/upload", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
          Authorization: `Bearer ${token}`
        }
      });

      const { filePath } = res.data;
      if (type === "qualification") {
        updateQualification(indexId, "fileName", filePath);
        message.success("Degree certificate uploaded successfully!");
      } else if (type === "certification") {
        updateCertification(indexId, "fileName", filePath);
        message.success("Board certification file uploaded successfully!");
      }
    } catch (err) {
      message.error(err.response?.data?.message || "File upload failed");
    } finally {
      setUploadingState(prev => ({ ...prev, [key]: false }));
    }
  };

  const stepsList = [
    { key: "qualification", label: "Qualification", desc: "Your educational background" },
    { key: "specialization", label: "Specialization", desc: "Your medical expertise" },
    { key: "certification", label: "Certifications", desc: "Professional credentials" },
    { key: "experience", label: "Experience", desc: "Clinical practice record" },
    { key: "availability", label: "Availability", desc: "Your weekly consultation times" },
  ];

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-start",
        background: "linear-gradient(135deg, #EFF6FF, #DBEAFE, #EFF6FF)",
        padding: "40px 20px",
        fontFamily: "'Inter', sans-serif",
        overflowY: "auto"
      }}
    >
      <Card
        style={{
          width: "100%",
          maxWidth: 1100,
          borderRadius: 24,
          boxShadow: "0 25px 60px rgba(30, 41, 59, 0.08)",
          border: "1px solid rgba(226, 232, 240, 0.8)",
          overflow: "hidden",
          background: "#ffffff",
        }}
        bodyStyle={{ padding: 0 }}
      >
        <div style={{ display: "flex", minHeight: 700, flexDirection: "row", flexWrap: "wrap" }}>

          {/* Left Column - Onboarding Brand & Sidebar Nav */}
          <div
            style={{
              width: 320,
              background: "#F8FAFC",
              borderRight: "1px solid #E2E8F0",
              padding: "40px 32px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div>
              {/* Brand Logo Header */}
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 48 }}>
                <div
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 12,
                    background: "linear-gradient(135deg, #3B82F6, #1D4ED8)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: "0 4px 10px rgba(59, 130, 246, 0.3)",
                  }}
                >
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M10 3V17M3 10H17" stroke="white" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                </div>
                <span style={{ fontSize: 21, fontWeight: 800, color: "#0F172A", letterSpacing: "-0.5px" }}>
                  Care<span style={{ color: "#3B82F6" }}>Sync</span>
                </span>
              </div>

              {/* Steps Progress Sidebar Navigation */}
              <div style={{ display: "flex", flexDirection: "column", gap: 32, position: "relative" }}>
                {stepsList.map((step, idx) => {
                  const isActive = current === idx;
                  const isCompleted = idx < current;

                  return (
                    <div
                      key={step.key}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 16,
                        position: "relative",
                        zIndex: 2,
                      }}
                    >
                      {/* Step Indicator Ball */}
                      <div
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: "50%",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontWeight: 700,
                          fontSize: 14,
                          transition: "all 0.3s ease",
                          boxShadow: isActive ? "0 4px 12px rgba(59, 130, 246, 0.25)" : "none",
                          background: isCompleted
                            ? "#10B981"
                            : isActive
                              ? "#3B82F6"
                              : "#FFFFFF",
                          border: isCompleted
                            ? "none"
                            : isActive
                              ? "none"
                              : "2px solid #CBD5E1",
                          color: isCompleted || isActive ? "#FFFFFF" : "#64748B",
                        }}
                      >
                        {isCompleted ? <CheckOutlined style={{ fontSize: 14, fontWeight: "bold" }} /> : idx + 1}
                      </div>

                      {/* Step Labels */}
                      <div style={{ display: "flex", flexDirection: "column" }}>
                        <span
                          style={{
                            fontSize: 14,
                            fontWeight: isActive ? 700 : 500,
                            color: isActive
                              ? "#1D4ED8"
                              : isCompleted
                                ? "#10B981"
                                : "#475569",
                            transition: "all 0.3s ease",
                          }}
                        >
                          {step.label}
                        </span>
                        <span
                          style={{
                            fontSize: 12,
                            color: "#94A3B8",
                            marginTop: 2,
                            fontWeight: 400,
                          }}
                        >
                          {step.desc}
                        </span>
                      </div>
                    </div>
                  );
                })}

                {/* Left Connector Line */}
                <div
                  style={{
                    position: "absolute",
                    left: 17,
                    top: 18,
                    bottom: 18,
                    width: 2,
                    background: "#E2E8F0",
                    zIndex: 1,
                  }}
                />
              </div>
            </div>



          </div>

          {/* Right Column - Steps Form Display */}
          <div
            style={{
              flex: 1,
              padding: "48px 54px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              position: "relative",
              background: "#FFFFFF",
            }}
          >
            {/* Step Counter Indicator */}
            <div style={{ marginBottom: 4 }}>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: "#94A3B8",
                  textTransform: "uppercase",
                  letterSpacing: "1.5px",
                }}
              >
                Step {current + 1} of 5
              </span>
            </div>

            <Form form={form} layout="vertical" onFinish={onFinish} autoComplete="off">
              {/* Step 0: Qualification */}
              <div style={{ display: current === 0 ? "block" : "none" }}>
                <div>
                  {/* Step Header */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 36 }}>
                    <div>
                      <h1 style={{ fontSize: 28, fontWeight: 800, color: "#0F172A", margin: 0 }}>Qualification</h1>
                      <p style={{ fontSize: 15, color: "#64748B", margin: "6px 0 0 0" }}>Tell us about your educational background.</p>
                    </div>

                    {/* Vector illustration badge */}
                    <div style={{ opacity: 0.9, marginTop: -10 }} className="hidden sm:block">
                      <svg width="100" height="100" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <rect x="25" y="65" width="70" height="14" rx="3" fill="#3B82F6" opacity="0.8" />
                        <path d="M25 79H95V83C95 84.6569 93.6569 86 92 86H28C26.3431 86 25 84.6569 25 83V79Z" fill="#1E3A8A" />
                        <rect x="20" y="86" width="80" height="16" rx="3" fill="#60A5FA" opacity="0.9" />
                        <path d="M20 102H100V106C100 107.657 98.6569 109 97 109H23C21.3431 109 20 107.657 20 106V102Z" fill="#1D4ED8" />
                        <line x1="28" y1="72" x2="92" y2="72" stroke="white" strokeWidth="2" strokeDasharray="2 2" />
                        <line x1="23" y1="94" x2="97" y2="94" stroke="white" strokeWidth="2" strokeDasharray="3 3" />
                        <path d="M60 15L105 35L60 55L15 35L60 15Z" fill="#1E293B" />
                        <path d="M35 44V58C35 66 45 70 60 70C75 70 85 66 85 58V44" fill="#334155" />
                        <path d="M60 35L88 47V65C88 67 86 69 84 69C82 69 80 67 80 65V49L60 35Z" fill="#F59E0B" />
                      </svg>
                    </div>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: 24, maxHeight: 380, overflowY: "auto", paddingRight: 10, marginBottom: 20 }}>
                    {qualifications.map((qual, index) => (
                      <Card
                        key={qual.id}
                        size="small"
                        style={{
                          borderRadius: 16,
                          border: "1px solid #E2E8F0",
                          boxShadow: "0 2px 8px rgba(0,0,0,0.01)"
                        }}
                        extra={
                          qualifications.length > 1 && (
                            <Button
                              type="text"
                              danger
                              htmlType="button"
                              icon={<DeleteOutlined />}
                              onClick={() => removeQualification(qual.id)}
                            />
                          )
                        }
                        title={<span style={{ fontSize: 13, fontWeight: 700, color: "#1E293B" }}>Qualification #{index + 1}</span>}
                      >
                        <Row gutter={[16, 12]}>
                          <Col xs={24} sm={12}>
                            <label style={{ display: "block", marginBottom: 6, fontWeight: 600, color: "#475569", fontSize: 13 }}>
                              Degree (e.g. MBBS, MD, PhD)
                            </label>
                            <Input
                              value={qual.degree}
                              onChange={(e) => updateQualification(qual.id, "degree", e.target.value)}
                              placeholder="Enter degree name"
                              size="large"
                            />
                          </Col>

                          <Col xs={24} sm={12}>
                            <label style={{ display: "block", marginBottom: 6, fontWeight: 600, color: "#475569", fontSize: 13 }}>
                              College / University
                            </label>
                            <Input
                              value={qual.college}
                              onChange={(e) => updateQualification(qual.id, "college", e.target.value)}
                              placeholder="Enter college name"
                              size="large"
                            />
                          </Col>

                          <Col xs={24} sm={12}>
                            <label style={{ display: "block", marginBottom: 6, fontWeight: 600, color: "#475569", fontSize: 13 }}>
                              Year of Passing
                            </label>
                            <Select
                              value={qual.year}
                              onChange={(val) => updateQualification(qual.id, "year", val)}
                              placeholder="Select year"
                              size="large"
                              style={{ width: "100%" }}
                            >
                              {years.map(y => <Select.Option key={y} value={y}>{y}</Select.Option>)}
                            </Select>
                          </Col>

                          <Col xs={24} sm={12}>
                            <label style={{ display: "block", marginBottom: 6, fontWeight: 600, color: "#475569", fontSize: 13 }}>
                              Country
                            </label>
                            <Input
                              value={qual.country}
                              onChange={(e) => updateQualification(qual.id, "country", e.target.value)}
                              placeholder="Enter country"
                              size="large"
                            />
                          </Col>

                          <Col xs={24}>
                            <label style={{ display: "block", marginBottom: 6, fontWeight: 600, color: "#475569", fontSize: 13 }}>
                              Upload Degree Certificate
                            </label>
                            <input
                              type="file"
                              id={`qualFileInput-${qual.id}`}
                              accept="image/*"
                              style={{ display: "none" }}
                              onChange={(e) => handleFileUpload(e, "qualification", qual.id)}
                            />
                            <div
                              onClick={() => {
                                const isUploading = uploadingState[`qualification-${qual.id}`];
                                if (!isUploading) {
                                  document.getElementById(`qualFileInput-${qual.id}`).click();
                                }
                              }}
                              style={{
                                border: "1px dashed #CBD5E1",
                                borderRadius: 8,
                                padding: "8px 12px",
                                textAlign: "center",
                                background: "#F8FAFC",
                                cursor: uploadingState[`qualification-${qual.id}`] ? "not-allowed" : "pointer",
                                transition: "all 0.2s ease",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: 8,
                                height: 40,
                              }}
                            >
                              {uploadingState[`qualification-${qual.id}`] ? (
                                <LoadingOutlined style={{ color: "#3B82F6" }} />
                              ) : (
                                <UploadOutlined style={{ color: "#3B82F6" }} />
                              )}
                              <span style={{ fontSize: 12, fontWeight: 600, color: "#475569", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "90%" }}>
                                {uploadingState[`qualification-${qual.id}`] ? (
                                  <span style={{ color: "#3B82F6" }}>Uploading...</span>
                                ) : qual.fileName ? (
                                  <span style={{ color: "#10B981" }}>✓ Degree certificate uploaded</span>
                                ) : (
                                  "Upload file (JPEG, PNG)"
                                )}
                              </span>
                            </div>
                          </Col>
                        </Row>
                      </Card>
                    ))}
                  </div>

                  <Button
                    type="dashed"
                    htmlType="button"
                    onClick={addQualification}
                    block
                    icon={<PlusOutlined />}
                    size="large"
                    style={{ borderRadius: 12, border: "2px dashed #3B82F6", color: "#3B82F6", fontWeight: 600 }}
                  >
                    Add Another Qualification
                  </Button>
                </div>
              </div>

              {/* Step 1: Specialization */}
              <div style={{ display: current === 1 ? "block" : "none" }}>
                <div>
                  {/* Step Header */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 36 }}>
                    <div>
                      <h1 style={{ fontSize: 28, fontWeight: 800, color: "#0F172A", margin: 0 }}>Specialization</h1>
                      <p style={{ fontSize: 15, color: "#64748B", margin: "6px 0 0 0" }}>Select your area of specialization.</p>
                    </div>

                    <div style={{ opacity: 0.9, marginTop: -10 }} className="hidden sm:block">
                      <svg width="100" height="100" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <circle cx="60" cy="50" r="35" stroke="#3B82F6" strokeWidth="6" strokeLinecap="round" opacity="0.15" />
                        <path d="M35 40C35 25 45 20 60 20C75 20 85 25 85 40" stroke="#3B82F6" strokeWidth="4" strokeLinecap="round" />
                        <circle cx="35" cy="40" r="4" fill="#1E3A8A" />
                        <circle cx="85" cy="40" r="4" fill="#1E3A8A" />
                        <path d="M60 20V50C60 65 45 80 45 90" stroke="#60A5FA" strokeWidth="4" strokeLinecap="round" />
                        <path d="M15 80H35L42 65L48 95L55 75L60 80H105" stroke="#EF4444" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                        <circle cx="45" cy="90" r="10" fill="#1E293B" />
                        <circle cx="45" cy="90" r="6" fill="#94A3B8" />
                      </svg>
                    </div>
                  </div>

                  <Row gutter={16}>
                    <Col xs={24}>
                      <Form.Item
                        name="primarySpecialization"
                        label="Primary Specialization"
                        rules={[{ required: true, message: "Please select a primary specialization." }]}
                      >
                        <Select
                          size="large"
                          placeholder="Select primary specialization"
                          onChange={(value) => {
                            setSelectedSpecialty(value);
                            form.setFieldsValue({ subSpecialization: "None" });
                          }}
                        >
                          {dbSpecializations.map(s => <Select.Option key={s.name} value={s.name}>{s.name}</Select.Option>)}
                        </Select>
                      </Form.Item>
                    </Col>

                    <Col xs={24}>
                      <Form.Item
                        name="subSpecialization"
                        label="Sub-specialization (Optional)"
                        initialValue="None"
                      >
                        <Select size="large" placeholder="Select sub-specialization">
                          <Select.Option value="None">None</Select.Option>
                          {(() => {
                            const matchingSpec = dbSpecializations.find(s => s.name === selectedSpecialty);
                            const subSpecs = matchingSpec ? matchingSpec.subSpecializations : [];
                            return subSpecs
                              .filter(s => s !== "None") // Avoid duplicate None option
                              .map(s => <Select.Option key={s} value={s}>{s}</Select.Option>);
                          })()}
                        </Select>
                      </Form.Item>
                    </Col>
                  </Row>
                </div>
              </div>

              {/* Step 2: Certifications */}
              <div style={{ display: current === 2 ? "block" : "none" }}>
                <div>
                  {/* Step Header */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 36 }}>
                    <div>
                      <h1 style={{ fontSize: 28, fontWeight: 800, color: "#0F172A", margin: 0 }}>Certifications</h1>
                      <p style={{ fontSize: 15, color: "#64748B", margin: "6px 0 0 0" }}>Add your professional board certifications.</p>
                    </div>

                    <div style={{ opacity: 0.9, marginTop: -10 }} className="hidden sm:block">
                      <svg width="100" height="100" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <rect x="25" y="15" width="70" height="90" rx="6" fill="white" stroke="#3B82F6" strokeWidth="4" />
                        <line x1="38" y1="35" x2="82" y2="35" stroke="#94A3B8" strokeWidth="3" strokeLinecap="round" />
                        <line x1="38" y1="48" x2="82" y2="48" stroke="#94A3B8" strokeWidth="3" strokeLinecap="round" />
                        <line x1="38" y1="61" x2="65" y2="61" stroke="#94A3B8" strokeWidth="3" strokeLinecap="round" />
                        <circle cx="75" cy="80" r="14" fill="#F59E0B" />
                        <circle cx="75" cy="80" r="10" fill="#D97706" />
                        <path d="M70 90L67 110L75 104L83 110L80 90" fill="#3B82F6" />
                        <path d="M75 90L72 108L77 104L82 108L79 90" fill="#1D4ED8" />
                      </svg>
                    </div>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: 24, maxHeight: 380, overflowY: "auto", paddingRight: 10, marginBottom: 20 }}>
                    {certifications.map((cert, index) => (
                      <Card
                        key={cert.id}
                        size="small"
                        style={{
                          borderRadius: 16,
                          border: "1px solid #E2E8F0",
                          boxShadow: "0 2px 8px rgba(0,0,0,0.01)"
                        }}
                        extra={
                          certifications.length > 1 && (
                            <Button
                              type="text"
                              danger
                              htmlType="button"
                              icon={<DeleteOutlined />}
                              onClick={() => removeCertification(cert.id)}
                            />
                          )
                        }
                        title={<span style={{ fontSize: 13, fontWeight: 700, color: "#1E293B" }}>Certification #{index + 1}</span>}
                      >
                        <Row gutter={[16, 12]}>
                          <Col xs={24} sm={12}>
                            <label style={{ display: "block", marginBottom: 6, fontWeight: 600, color: "#475569", fontSize: 13 }}>
                              Certification Name
                            </label>
                            <Input
                              value={cert.name}
                              onChange={(e) => updateCertification(cert.id, "name", e.target.value)}
                              placeholder="Enter certification name"
                              size="large"
                            />
                          </Col>

                          <Col xs={24} sm={12}>
                            <label style={{ display: "block", marginBottom: 6, fontWeight: 600, color: "#475569", fontSize: 13 }}>
                              Issuing Authority
                            </label>
                            <Input
                              value={cert.authority}
                              onChange={(e) => updateCertification(cert.id, "authority", e.target.value)}
                              placeholder="Enter issuing authority"
                              size="large"
                            />
                          </Col>

                          <Col xs={24} sm={12}>
                            <label style={{ display: "block", marginBottom: 6, fontWeight: 600, color: "#475569", fontSize: 13 }}>
                              Year of Issue
                            </label>
                            <Select
                              value={cert.year}
                              onChange={(val) => updateCertification(cert.id, "year", val)}
                              placeholder="Select year"
                              size="large"
                              style={{ width: "100%" }}
                            >
                              {years.map(y => <Select.Option key={y} value={y}>{y}</Select.Option>)}
                            </Select>
                          </Col>

                          <Col xs={24} sm={12}>
                            <label style={{ display: "block", marginBottom: 6, fontWeight: 600, color: "#475569", fontSize: 13 }}>
                              Upload Certificate
                            </label>
                            <input
                              type="file"
                              id={`certFileInput-${cert.id}`}
                              accept="image/*"
                              style={{ display: "none" }}
                              onChange={(e) => handleFileUpload(e, "certification", cert.id)}
                            />
                            <div
                              onClick={() => {
                                const isUploading = uploadingState[`certification-${cert.id}`];
                                if (!isUploading) {
                                  document.getElementById(`certFileInput-${cert.id}`).click();
                                }
                              }}
                              style={{
                                border: "1px dashed #CBD5E1",
                                borderRadius: 8,
                                padding: "8px 12px",
                                textAlign: "center",
                                background: "#F8FAFC",
                                cursor: uploadingState[`certification-${cert.id}`] ? "not-allowed" : "pointer",
                                transition: "all 0.2s ease",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: 8,
                                height: 40,
                              }}
                            >
                              {uploadingState[`certification-${cert.id}`] ? (
                                <LoadingOutlined style={{ color: "#3B82F6" }} />
                              ) : (
                                <UploadOutlined style={{ color: "#3B82F6" }} />
                              )}
                              <span style={{ fontSize: 12, fontWeight: 600, color: "#475569", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "90%" }}>
                                {uploadingState[`certification-${cert.id}`] ? (
                                  <span style={{ color: "#3B82F6" }}>Uploading...</span>
                                ) : cert.fileName ? (
                                  <span style={{ color: "#10B981" }}>✓ Board certification uploaded</span>
                                ) : (
                                  "Upload file (JPEG, PNG)"
                                )}
                              </span>
                            </div>
                          </Col>
                        </Row>
                      </Card>
                    ))}
                  </div>

                  <Button
                    type="dashed"
                    htmlType="button"
                    onClick={addCertification}
                    block
                    icon={<PlusOutlined />}
                    size="large"
                    style={{ borderRadius: 12, border: "2px dashed #3B82F6", color: "#3B82F6", fontWeight: 600 }}
                  >
                    Add Another Certification
                  </Button>
                </div>
              </div>

              {/* Step 3: Experience */}
              <div style={{ display: current === 3 ? "block" : "none" }}>
                <div>
                  {/* Step Header */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 36 }}>
                    <div>
                      <h1 style={{ fontSize: 28, fontWeight: 800, color: "#0F172A", margin: 0 }}>Experience</h1>
                      <p style={{ fontSize: 15, color: "#64748B", margin: "6px 0 0 0" }}>Share your professional medical experience.</p>
                    </div>

                    <div style={{ opacity: 0.9, marginTop: -10 }} className="hidden sm:block">
                      <svg width="100" height="100" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <rect x="20" y="35" width="80" height="60" rx="8" fill="#3B82F6" opacity="0.9" />
                        <rect x="20" y="35" width="80" height="20" rx="4" fill="#1D4ED8" />
                        <path d="M45 35V25C45 22.2386 47.2386 20 50 20H70C72.7614 20 75 22.2386 75 25V35" stroke="#1D4ED8" strokeWidth="5" strokeLinecap="round" />
                        <rect x="35" y="50" width="10" height="12" rx="2" fill="#F59E0B" />
                        <rect x="75" y="50" width="10" height="12" rx="2" fill="#F59E0B" />
                        <circle cx="60" cy="70" r="12" fill="white" />
                        <path d="M60 63V77M53 70H67" stroke="#EF4444" strokeWidth="3" strokeLinecap="round" />
                      </svg>
                    </div>
                  </div>



                  <div style={{ display: "flex", flexDirection: "column", gap: 20, maxHeight: 240, overflowY: "auto", paddingRight: 10, marginBottom: 20 }}>
                    {experiences.map((exp, index) => (
                      <Card
                        key={exp.id}
                        size="small"
                        style={{
                          borderRadius: 16,
                          border: "1px solid #E2E8F0",
                          boxShadow: "0 2px 8px rgba(0,0,0,0.01)"
                        }}
                        extra={
                          experiences.length > 1 && (
                            <Button
                              type="text"
                              danger
                              htmlType="button"
                              icon={<DeleteOutlined />}
                              onClick={() => removeExperience(exp.id)}
                            />
                          )
                        }
                        title={<span style={{ fontSize: 13, fontWeight: 700, color: "#1E293B" }}>Position #{index + 1}</span>}
                      >
                        <Row gutter={[12, 12]}>
                          <Col xs={24} sm={12}>
                            <label style={{ display: "block", marginBottom: 4, fontWeight: 600, color: "#475569", fontSize: 12 }}>
                              Designation
                            </label>
                            <Input
                              value={exp.designation}
                              onChange={(e) => updateExperience(exp.id, "designation", e.target.value)}
                              placeholder="Enter designation"
                              size="large"
                            />
                          </Col>

                          <Col xs={24} sm={12}>
                            <label style={{ display: "block", marginBottom: 4, fontWeight: 600, color: "#475569", fontSize: 12 }}>
                              Hospital / Clinic
                            </label>
                            <Input
                              value={exp.hospital}
                              onChange={(e) => updateExperience(exp.id, "hospital", e.target.value)}
                              placeholder="Enter hospital name"
                              size="large"
                            />
                          </Col>

                          <Col xs={24} sm={8}>
                            <label style={{ display: "block", marginBottom: 4, fontWeight: 600, color: "#475569", fontSize: 12 }}>
                              From (Year)
                            </label>
                            <Select
                              value={exp.fromYear}
                              onChange={(val) => updateExperience(exp.id, "fromYear", val)}
                              placeholder="Select"
                              size="large"
                              style={{ width: "100%" }}
                            >
                              {years.map(y => <Select.Option key={y} value={y}>{y}</Select.Option>)}
                            </Select>
                          </Col>

                          <Col xs={24} sm={8}>
                            <label style={{ display: "block", marginBottom: 4, fontWeight: 600, color: "#475569", fontSize: 12 }}>
                              To (Year)
                            </label>
                            <Select
                              value={exp.toYear}
                              onChange={(val) => updateExperience(exp.id, "toYear", val)}
                              placeholder="Select"
                              size="large"
                              style={{ width: "100%" }}
                              disabled={exp.present}
                            >
                              {years.map(y => <Select.Option key={y} value={y}>{y}</Select.Option>)}
                            </Select>
                          </Col>

                          <Col xs={24} sm={8} style={{ display: "flex", alignItems: "center", paddingTop: 20 }}>
                            <Checkbox
                              checked={exp.present}
                              onChange={(e) => updateExperience(exp.id, "present", e.target.checked)}
                            >
                              Present
                            </Checkbox>
                          </Col>
                        </Row>
                      </Card>
                    ))}
                  </div>

                  <Button
                    type="dashed"
                    htmlType="button"
                    onClick={addExperience}
                    block
                    icon={<PlusOutlined />}
                    size="large"
                    style={{ borderRadius: 12, border: "2px dashed #3B82F6", color: "#3B82F6", fontWeight: 600 }}
                  >
                    Add Another Experience
                  </Button>
                </div>
              </div>

              {/* Step 4: Availability */}
              <div style={{ display: current === 4 ? "block" : "none" }}>
                <div>
                  {/* Step Header */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 28 }}>
                    <div>
                      <h1 style={{ fontSize: 28, fontWeight: 800, color: "#0F172A", margin: 0 }}>Availability</h1>
                      <p style={{ fontSize: 15, color: "#64748B", margin: "6px 0 0 0" }}>Configure your weekly consultation schedule and buffer preferences.</p>
                    </div>

                    <div style={{ opacity: 0.9, marginTop: -10 }} className="hidden sm:block">
                      <svg width="90" height="90" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <rect x="20" y="25" width="70" height="70" rx="8" fill="white" stroke="#3B82F6" strokeWidth="4" />
                        <rect x="20" y="25" width="70" height="20" rx="4" fill="#3B82F6" />
                        <circle cx="35" cy="25" r="4" fill="#1E293B" />
                        <circle cx="55" cy="25" r="4" fill="#1E293B" />
                        <circle cx="75" cy="25" r="4" fill="#1E293B" />
                        <circle cx="75" cy="75" r="30" fill="white" stroke="#1D4ED8" strokeWidth="4" />
                        <path d="M75 75V58" stroke="#1D4ED8" strokeWidth="3" strokeLinecap="round" />
                        <path d="M75 75L88 75" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
                        <circle cx="75" cy="75" r="3" fill="#1E293B" />
                      </svg>
                    </div>
                  </div>

                  {/* Rest Buffer, Fee & Slot Duration Config (Global Booking Settings) */}
                  <Row gutter={16} style={{ marginBottom: 24 }}>
                    <Col xs={24} sm={8}>
                      <label style={{ display: "block", marginBottom: 6, fontWeight: 600, color: "#475569", fontSize: 13 }}>
                        Slot Duration (Fixed)
                      </label>
                      <InputNumber
                        value={slotDuration}
                        disabled
                        size="large"
                        style={{ width: "100%", borderRadius: 10 }}
                        addonAfter="min"
                      />
                    </Col>

                    <Col xs={24} sm={8}>
                      <label style={{ display: "block", marginBottom: 6, fontWeight: 600, color: "#475569", fontSize: 13 }}>
                        Rest Buffer Time
                      </label>
                      <InputNumber
                        min={0}
                        max={60}
                        step={5}
                        value={buffer}
                        onChange={(val) => setBuffer(val === null ? 0 : val)}
                        size="large"
                        style={{ width: "100%", borderRadius: 10 }}
                        addonAfter="min"
                      />
                    </Col>

                    <Col xs={24} sm={8}>
                      <label style={{ display: "block", marginBottom: 6, fontWeight: 600, color: "#475569", fontSize: 13 }}>
                        Consultation Fee ($)
                      </label>
                      <InputNumber
                        min={0}
                        precision={2}
                        value={consultationFee}
                        onChange={(val) => setConsultationFee(val === null ? 0 : val)}
                        placeholder="e.g. 50"
                        size="large"
                        style={{ width: "100%", borderRadius: 10 }}
                      />
                    </Col>
                  </Row>

                  <div style={{ fontSize: 14, fontWeight: 700, color: "#475569", marginBottom: 12 }}>
                    Daily Consultation Hours
                  </div>

                  {/* Dynamic Periods List for All 7 Days */}
                  <div style={{ maxHeight: 340, overflowY: "auto", paddingRight: 8, marginBottom: 24, border: "1px solid #F1F5F9", borderRadius: 16, padding: "16px 8px 16px 16px", background: "#FAFCFF" }}>
                    <Space direction="vertical" style={{ width: "100%" }} size={14}>
                      {daysOfWeek.map((day) => {
                        const periods = weeklySchedule[day] || [];
                        const slots = getSlotsForDay(periods);
                        const isDayActive = slots.length > 0;

                        return (
                          <div
                            key={day}
                            style={{
                              background: "#FFFFFF",
                              border: "1px solid #E2E8F0",
                              borderRadius: 12,
                              padding: "16px",
                              boxShadow: "0 1px 3px rgba(0,0,0,0.01)"
                            }}
                          >
                            <Row gutter={[16, 12]} align="middle">
                              {/* Day Label & Active Tag */}
                              <Col xs={24} sm={6}>
                                <div style={{ display: "flex", flexDirection: "column" }}>
                                  <Text strong style={{ fontSize: 15, color: "#1E293B" }}>
                                    {day}
                                  </Text>
                                  <div style={{ marginTop: 4 }}>
                                    {isDayActive ? (
                                      <span style={{ fontSize: 11, background: "#D1FAE5", color: "#065F46", padding: "2px 8px", borderRadius: 6, fontWeight: 700 }}>
                                        {slots.length} {slots.length === 1 ? "slot" : "slots"}
                                      </span>
                                    ) : (
                                      <span style={{ fontSize: 11, background: "#F1F5F9", color: "#64748B", padding: "2px 8px", borderRadius: 6, fontWeight: 600 }}>
                                        Inactive
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </Col>

                              {/* Time period pickers */}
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
                                          placeholder="Start Time"
                                          size="middle"
                                          style={{ width: "100%", borderRadius: 8 }}
                                        />
                                      </Col>
                                      <Col span={10}>
                                        <TimePicker
                                          use12Hours
                                          format="h:mm a"
                                          minuteStep={5}
                                          value={period.endTime}
                                          onChange={(val) => updatePeriod(day, idx, "endTime", val)}
                                          placeholder="End Time"
                                          size="middle"
                                          style={{ width: "100%", borderRadius: 8 }}
                                        />
                                      </Col>

                                      <Col span={4} style={{ display: "flex", gap: 4 }}>
                                        {idx === periods.length - 1 && (
                                          <Button
                                            type="primary"
                                            ghost
                                            htmlType="button"
                                            size="middle"
                                            icon={<PlusOutlined />}
                                            onClick={() => addPeriod(day)}
                                            style={{
                                              display: "flex",
                                              alignItems: "center",
                                              justifyContent: "center",
                                              borderRadius: 8,
                                              borderColor: "#3B82F6",
                                              color: "#3B82F6"
                                            }}
                                          />
                                        )}
                                        {periods.length > 1 && (
                                          <Button
                                            type="text"
                                            danger
                                            htmlType="button"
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
                </div>
              </div>

              <Divider style={{ margin: "28px 0" }} />

              {/* Action Buttons footer bar */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div>
                  {current > 0 && (
                    <Button
                      onClick={handlePrev}
                      htmlType="button"
                      size="large"
                      icon={<ArrowLeftOutlined />}
                      style={{
                        borderRadius: 12,
                        fontWeight: 600,
                        border: "1.5px solid #E2E8F0",
                        color: "#475569"
                      }}
                    >
                      Back
                    </Button>
                  )}
                </div>

                <div>
                  {current < 4 ? (
                    <Button
                      key="next-btn"
                      type="primary"
                      htmlType="button"
                      onClick={handleNext}
                      size="large"
                      style={{
                        borderRadius: 12,
                        fontWeight: 700,
                        background: "linear-gradient(135deg, #3B82F6, #1D4ED8)",
                        border: "none",
                        boxShadow: "0 4px 12px rgba(59, 130, 246, 0.3)",
                        padding: "0 28px"
                      }}
                    >
                      Next <ArrowRightOutlined />
                    </Button>
                  ) : (
                    <Button
                      key="finish-btn"
                      type="primary"
                      htmlType="submit"
                      size="large"
                      loading={submitting}
                      style={{
                        borderRadius: 12,
                        fontWeight: 700,
                        background: "linear-gradient(135deg, #10B981, #059669)",
                        border: "none",
                        boxShadow: "0 4px 12px rgba(16, 185, 129, 0.3)",
                        padding: "0 28px"
                      }}
                    >
                      Finish Setup
                    </Button>
                  )}
                </div>
              </div>
            </Form>
          </div>
        </div>
      </Card>
    </div>
  );
}
