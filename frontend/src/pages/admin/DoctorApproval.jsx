import { useEffect, useState } from "react";
import { List, Card, Button, Space, message, Row, Col, Tag, Divider, Tabs, Empty, Statistic } from "antd";
import {
  getPendingDoctors,
  approveDoctor,
  rejectDoctor
} from "../../api/admin";
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  SolutionOutlined,
  MailOutlined,
  ClockCircleOutlined,
  BookOutlined,
  TrophyOutlined,
  HistoryOutlined,
  InfoCircleOutlined,
  SafetyCertificateOutlined,
  EyeOutlined
} from "@ant-design/icons";

export default function AdminDoctors() {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetch = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      const res = await getPendingDoctors(token);
      setDoctors(res.data.doctors || []);
    } catch (err) {
      message.error("Failed to fetch pending applications");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetch();
  }, []);

  const handle = async (id, action) => {
    const token = localStorage.getItem("token");
    try {
      if (action === 'approve') {
        await approveDoctor(id, token);
        message.success('Doctor application approved successfully!');
      } else {
        await rejectDoctor(id, token);
        message.warning('Doctor application rejected');
      }
      fetch();
    } catch (err) {
      message.error(`Operation failed: ${err.response?.data?.message || 'Server error'}`);
    }
  };

  // Helper calculations for metrics
  const totalPending = doctors.length;
  const uniqueSpecialties = Array.from(
    new Set(doctors.flatMap(d => (d.specialization || []).flatMap(s => {
      const name = typeof s === "string" ? s : s.name;
      const subs = s.subSpecialization || [];
      return [name, ...subs].filter(Boolean);
    })))
  ).length;
  const avgExperience = doctors.length > 0
    ? Math.round(doctors.reduce((sum, d) => sum + (Number(d.experience) || 0), 0) / doctors.length)
    : 0;

  return (
    <div style={{ background: "#F8FAFC", minHeight: "100vh", padding: "40px 24px" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>

        {/* Dashboard Header */}
        <div style={{ marginBottom: 32, display: "flex", justifyContent: "space-between", justifyContent: "center" }}>
          <div>
            <h1 style={{ fontSize: 28, fontWeight: 800, color: "#0F172A", margin: 0, tracking: "-0.5px" }}>
              Medical Staff Verification
            </h1>
            <p style={{ fontSize: 15, color: "#64748B", margin: "6px 0 0 0" }}>
              Review credentials, degrees, and clinical records for onboarding practitioners.
            </p>
          </div>

        </div>

        {/* Quick Stats Grid */}
        {totalPending > 0 && (
          <Row justify="end" gutter={[16, 16]} style={{ marginBottom: 32 }}>
            <Col xs={24} sm={8}>
              <Card bordered={false} style={{ borderRadius: 16, boxShadow: "0 4px 12px rgba(0,0,0,0.02)" }}>
                <Statistic
                  title={<span style={{ color: "#64748B", fontWeight: 600 }}>Pending Review</span>}
                  value={totalPending}
                  valueStyle={{ color: "#F59E0B", fontWeight: 800, fontSize: 32 }}
                  prefix={<ClockCircleOutlined style={{ marginRight: 8, fontSize: 24, color: "#F59E0B" }} />}
                />
              </Card>
            </Col>
          </Row>
        )}

        {/* Doctor Application List */}
        {totalPending === 0 ? (
          <Card bordered={false} style={{ borderRadius: 20, textAlign: "center", padding: "64px 24px", boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.02)" }}>
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={
                <div>
                  <h3 style={{ fontSize: 18, color: "#0F172A", fontWeight: 700, margin: "16px 0 4px 0" }}>All Caught Up!</h3>
                  <p style={{ color: "#64748B", fontSize: 14 }}>There are no practitioner profiles pending verification at this time.</p>
                </div>
              }
            />
          </Card>
        ) : (
          <List
            loading={loading}
            dataSource={doctors}
            rowKey={(item) => item._id}
            renderItem={(item) => {
              const nameInitial = item.user?.name ? item.user.name.charAt(0).toUpperCase() : "D";
              return (
                <List.Item style={{ padding: 0, marginBottom: 24 }}>
                  <Card
                    bordered={false}
                    style={{
                      width: '100%',
                      borderRadius: 20,
                      boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.03), 0 8px 10px -6px rgba(0, 0, 0, 0.03)",
                      overflow: "hidden"
                    }}
                    bodyStyle={{ padding: 0 }}
                  >
                    <Row>
                      {/* Left Sidebar - Profile Summary */}
                      <Col xs={24} md={8} style={{
                        background: "linear-gradient(135deg, #1E3A8A 0%, #0F172A 100%)",
                        padding: 32,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                        color: "#FFFFFF"
                      }}>
                        <div>
                           {/* Profile Avatar */}
                           {item.user?.avatar ? (
                             <img
                               src={`http://localhost:5000${item.user.avatar}`}
                               alt={item.user?.name || "Avatar"}
                               style={{
                                 width: 64,
                                 height: 64,
                                 borderRadius: "50%",
                                 objectFit: "cover",
                                 boxShadow: "0 4px 14px rgba(59, 130, 246, 0.4)",
                                 margin: "0 auto 20px auto",
                                 display: "block"
                               }}
                             />
                           ) : (
                             <div style={{
                               width: 64,
                               height: 64,
                               borderRadius: "50%",
                               background: "linear-gradient(135deg, #3B82F6 0%, #60A5FA 100%)",
                               display: "flex",
                               alignItems: "center",
                               justifyContent: "center",
                               fontSize: 24,
                               fontWeight: 800,
                               color: "#FFFFFF",
                               boxShadow: "0 4px 14px rgba(59, 130, 246, 0.4)",
                               margin: "0 auto 20px auto"
                             }}>
                               {nameInitial}
                             </div>
                           )}

                          <h2 style={{ color: "#FFFFFF", fontSize: 22, fontWeight: 800, margin: "0 0 4px 0", textAlign: "center" }}>
                            {item.user?.name || "Practitioner"}
                          </h2>

                          <div style={{ display: "flex", justifyContent: "center", gap: 8, color: "#94A3B8", fontSize: 13, marginBottom: 20 }}>
                            <MailOutlined />
                            <span>{item.user?.email}</span>
                          </div>

                          <Divider style={{ borderColor: "rgba(255,255,255,0.08)", margin: "16px 0" }} />

                          <div style={{ marginBottom: 16, display: "flex", flexDirection: "column", alignItems: "center" }}>
                            <span style={{ fontSize: 11, color: "#64748B", textTransform: "uppercase", fontWeight: 700, letterSpacing: "1px", display: "block", marginBottom: 8, textAlign: "center" }}>
                              Specialization Area
                            </span>
                            {item.specialization && item.specialization.length > 0 ? (
                              <Space size={[4, 8]} wrap style={{ justifyContent: "center" }}>
                                {item.specialization.flatMap((spec) => {
                                  const name = typeof spec === "string" ? spec : spec.name;
                                  const subs = spec.subSpecialization || [];
                                  return [name, ...subs].filter(Boolean);
                                }).map((specName, i) => (
                                  <Tag key={i} color="blue" style={{ background: "rgba(59, 130, 246, 0.15)", border: "1px solid rgba(59, 130, 246, 0.3)", color: "#93C5FD", borderRadius: 6, fontWeight: 600, padding: "2px 8px" }}>
                                    {specName}
                                  </Tag>
                                ))}
                              </Space>
                            ) : (
                              <span style={{ color: "#94A3B8", fontSize: 13 }}>General Practice</span>
                            )}
                          </div>
                        </div>

                        <div style={{
                          background: "rgba(255, 255, 255, 0.04)",
                          border: "1px solid rgba(255, 255, 255, 0.08)",
                          borderRadius: 12,
                          padding: "12px 16px",
                          marginTop: 20,
                          textAlign: "center"
                        }}>
                          <span style={{ color: "#94A3B8", fontSize: 11, textTransform: "uppercase", fontWeight: 700, letterSpacing: "1px", display: "block" }}>
                            Total Experience
                          </span>
                          <span style={{ fontSize: 24, fontWeight: 800, color: "#10B981" }}>
                            {item.experience || 0} <span style={{ fontSize: 14, fontWeight: 500, color: "#94A3B8" }}>Years Practice</span>
                          </span>
                        </div>
                      </Col>

                      {/* Right Panel - Detailed Subdocument Tabs */}
                      <Col xs={24} md={16} style={{ padding: 32, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                        <Tabs defaultActiveKey="1" style={{ width: "100%" }}>
                          {/* 1. Qualifications Drawer */}
                          <Tabs.TabPane
                            tab={
                              <span style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 600 }}>
                                <BookOutlined /> Qualifications
                              </span>
                            }
                            key="1"
                          >
                            <div style={{ minHeight: 180, paddingTop: 16 }}>
                              {item.qualification && item.qualification.length > 0 ? (
                                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                                  {[...item.qualification]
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
                                        {q.fileName && (
                                          <Button
                                            type="primary"
                                            ghost
                                            icon={<EyeOutlined />}
                                            onClick={() => window.open(`http://localhost:5000${q.fileName}`, "_blank")}
                                            style={{ borderRadius: 8, fontWeight: 600 }}
                                          >
                                            View Degree
                                          </Button>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              ) : (
                                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No qualification details uploaded." />
                              )}
                            </div>
                          </Tabs.TabPane>

                          {/* 2. Certifications Drawer */}
                          <Tabs.TabPane
                            tab={
                              <span style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 600 }}>
                                <TrophyOutlined /> Certifications
                              </span>
                            }
                            key="2"
                          >
                            <div style={{ minHeight: 180, paddingTop: 16 }}>
                               {item.certification && item.certification.length > 0 ? (
                                 <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                                   {[...item.certification]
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
                                            {c.fileName && (
                                              <Button
                                                type="primary"
                                                ghost
                                                icon={<EyeOutlined />}
                                                onClick={() => window.open(`http://localhost:5000${c.fileName}`, "_blank")}
                                                style={{ borderRadius: 8, fontWeight: 600 }}
                                              >
                                                View Certificate
                                              </Button>
                                            )}
                                         </div>
                                       );
                                     })}
                                 </div>
                              ) : (
                                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No board certifications listed." />
                              )}
                            </div>
                          </Tabs.TabPane>

                          {/* 3. Clinical Experiences Timeline */}
                          <Tabs.TabPane
                            tab={
                              <span style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 600 }}>
                                <HistoryOutlined /> Experience
                              </span>
                            }
                            key="3"
                          >
                            <div style={{ minHeight: 180, paddingTop: 16 }}>
                               {((item.experiences && item.experiences.length > 0) || (item.experienceDetails && item.experienceDetails.length > 0)) ? (
                                 <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                                   {[...(item.experiences || item.experienceDetails || [])]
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

                        {/* Actions Center */}
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: 12, marginTop: 24, paddingTop: 16, borderTop: "1px solid #F1F5F9" }}>
                          <Button
                            danger
                            type="text"
                            onClick={() => handle(item._id, 'reject')}
                            style={{
                              height: 42,
                              borderRadius: 10,
                              fontWeight: 600,
                              display: "flex",
                              alignItems: "center",
                              gap: 6
                            }}
                          >
                            <CloseCircleOutlined /> Reject Application
                          </Button>

                          <Button
                            type="primary"
                            onClick={() => handle(item._id, 'approve')}
                            style={{
                              height: 42,
                              background: "linear-gradient(135deg, #10B981 0%, #059669 100%)",
                              borderColor: "#10B981",
                              borderRadius: 10,
                              fontWeight: 600,
                              boxShadow: "0 4px 12px rgba(16, 185, 129, 0.25)",
                              display: "flex",
                              alignItems: "center",
                              gap: 6
                            }}
                          >
                            <CheckCircleOutlined /> Verify & Approve
                          </Button>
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
