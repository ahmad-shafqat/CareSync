import { useEffect, useState } from "react";
import { Card, Button, Row, Col, Table, Tag, Space, Spin, message, Popconfirm } from "antd";
import {
  WalletOutlined,
  DollarCircleOutlined,
  ArrowDownOutlined,
  SwapOutlined,
  RedoOutlined,
  CheckCircleOutlined,
  InfoCircleOutlined
} from "@ant-design/icons";
import axios from "axios";
import dayjs from "dayjs";
import useAuthStore from "../store/authStore";

const API_BASE = "http://localhost:5000/api";

export default function WalletPage() {
  const user = useAuthStore((state) => state.user);
  const [wallet, setWallet] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [withdrawing, setWithdrawing] = useState(false);

  const fetchWalletData = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      const res = await axios.get(`${API_BASE}/wallet`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      setWallet(res.data.wallet || { availableBalance: 0, earning: 0 });
      setTransactions(res.data.transactions || []);
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to load wallet data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWalletData();
  }, []);

  const handleWithdraw = async () => {
    setWithdrawing(true);
    try {
      const token = localStorage.getItem("token");
      const res = await axios.post(`${API_BASE}/wallet/withdraw`, {}, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      message.success(res.data.message || "Withdrawal completed successfully!");
      fetchWalletData();
    } catch (err) {
      message.error(err.response?.data?.message || "Withdrawal failed");
    } finally {
      setWithdrawing(false);
    }
  };

  if (loading && !wallet) {
    return (
      <div style={{ textAlign: "center", padding: "80px 0" }}>
        <Spin size="large" tip="Retrieving account ledger..." />
      </div>
    );
  }

  const isDoctor = user?.role === "doctor";

  // Calculate totals for patient spending and refunds (using net paid amounts)
  const totalSpent = transactions
    .filter((t) => t.type === "deposit" && t.status === "SUCCESS")
    .reduce((sum, t) => sum + (t.amount - (t.discount || 0)), 0);

  const totalRefunded = transactions
    .filter((t) => t.type === "refunded" && t.status === "SUCCESS")
    .reduce((sum, t) => sum + (t.amount - (t.discount || 0)), 0);

  // Define table columns for transaction ledger
  const columns = [
    {
      title: "Transaction / Payment ID",
      key: "txOrPaymentId",
      render: (_, record) => {
        const displayId = record.stripePaymentIntentId || record.paymentId || record._id;
        return <span style={{ fontFamily: "monospace", fontSize: 12, color: "#64748B" }}>{displayId}</span>;
      }
    },
    {
      title: "Date & Time",
      dataIndex: "createdAt",
      key: "createdAt",
      render: (text) => dayjs(text).format("MMM DD, YYYY hh:mm A")
    },
    {
      title: "Type",
      dataIndex: "type",
      key: "type",
      render: (type) => {
        let color = "blue";
        let label = type.toUpperCase();
        if (type === "released") {
          color = "green";
          label = "EARNING";
        } else if (type === "withdrawn") {
          color = "purple";
          label = "WITHDRAWAL";
        } else if (type === "refunded") {
          color = "volcano";
          label = "REFUND";
        } else if (type === "deposit") {
          color = "cyan";
          label = "PAYMENT";
        }
        return <Tag color={color} style={{ fontWeight: 700, borderRadius: 6 }}>{label}</Tag>;
      }
    },
    {
      title: "Amount",
      dataIndex: "amount",
      key: "amount",
      render: (amount, record) => {
        const hasDiscount = record.discount > 0 && (record.type === "deposit" || record.type === "refunded");
        const netAmount = hasDiscount ? (amount - record.discount) : amount;
        const isNegative = record.type === "withdrawn" || (record.type === "deposit" && !isDoctor);
        const prefix = isNegative ? "-" : "+";
        const color = isNegative ? "#EF4444" : "#10B981";
        return (
          <Space direction="vertical" size={0}>
            <span style={{ color, fontWeight: 800, fontSize: 15 }}>
              {prefix}${netAmount.toFixed(2)}
            </span>
            {hasDiscount && (
              <span style={{ fontSize: 11, color: "#64748B", fontWeight: 500, display: "block" }}>
                (Fee: ${amount.toFixed(2)}, Discount: ${record.discount.toFixed(2)})
              </span>
            )}
          </Space>
        );
      }
    },
    {
      title: "Description",
      dataIndex: "description",
      key: "description",
      render: (desc) => <span style={{ color: "#334155", fontSize: 13 }}>{desc}</span>
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (status) => {
        const color = status === "SUCCESS" ? "success" : status === "PENDING" ? "warning" : "error";
        return <Tag color={color} style={{ fontWeight: 600, borderRadius: 6 }}>{status}</Tag>;
      }
    }
  ];

  return (
    <div style={{ background: "#F8FAFC", minHeight: "100vh", padding: "40px 24px" }}>
      <div style={{ maxWidth: 1000, margin: "0 auto" }}>

        {/* Header section */}
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", marginBottom: 32, flexWrap: "wrap", gap: 16 }}>
          <div>
            <h1 style={{ fontSize: 28, fontWeight: 800, color: "#0F172A", margin: 0, letterSpacing: "-0.5px" }}>
              Payments
            </h1>
            <p style={{ fontSize: 14, color: "#64748B", margin: "6px 0 0 0" }}>
              Track consult payouts, pending escrows, Stripe automatic refunds, and earnings logs.
            </p>
          </div>
        </div>

        {/* Dashboard balances cards */}
        <Row gutter={[24, 24]} style={{ marginBottom: 32 }}>
          {isDoctor ? (
            <>
              {/* Card 1: Available Balance */}
              <Col xs={24} sm={12}>
                <Card
                  bordered={false}
                  style={{
                    background: "linear-gradient(135deg, #1E3A8A 0%, #3B82F6 100%)",
                    borderRadius: 20,
                    color: "#FFFFFF",
                    boxShadow: "0 10px 25px -5px rgba(59, 130, 246, 0.3)"
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <span style={{ fontSize: 12, color: "#BFDBFE", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1px" }}>
                        Available Balance
                      </span>
                      <h2 style={{ fontSize: 36, fontWeight: 900, color: "#FFFFFF", margin: "8px 0", letterSpacing: "-1px" }}>
                        ${wallet?.availableBalance?.toFixed(2) || "0.00"}
                      </h2>
                    </div>
                    <WalletOutlined style={{ fontSize: 40, color: "#BFDBFE", opacity: 0.8 }} />
                  </div>
                </Card>
              </Col>

              {/* Card 2: Total Earnings */}
              <Col xs={24} sm={12}>
                <Card
                  bordered={false}
                  style={{
                    background: "linear-gradient(135deg, #065F46 0%, #10B981 100%)",
                    borderRadius: 20,
                    color: "#FFFFFF",
                    boxShadow: "0 10px 25px -5px rgba(16, 185, 129, 0.3)"
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <span style={{ fontSize: 12, color: "#A7F3D0", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1px" }}>
                        Accumulated Earnings
                      </span>
                      <h2 style={{ fontSize: 36, fontWeight: 900, color: "#FFFFFF", margin: "8px 0", letterSpacing: "-1px" }}>
                        ${wallet?.earning?.toFixed(2) || "0.00"}
                      </h2>
                    </div>
                    <DollarCircleOutlined style={{ fontSize: 40, color: "#A7F3D0", opacity: 0.8 }} />
                  </div>
                </Card>
              </Col>
            </>
          ) : (
            <>
              {/* Card 1: Total Amount Spent */}
              <Col xs={24} sm={12}>
                <Card
                  bordered={false}
                  style={{
                    background: "linear-gradient(135deg, #0F172A 0%, #334155 100%)",
                    borderRadius: 20,
                    color: "#FFFFFF",
                    boxShadow: "0 10px 25px -5px rgba(15, 23, 42, 0.3)"
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "center", alignItems: "center" }}>
                    <div>
                      <span style={{ fontSize: 12, color: "#CBD5E1", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1px" }}>
                        Total Amount Spent
                      </span>
                      <h2 style={{ fontSize: 36, fontWeight: 900, color: "#FFFFFF", margin: "8px 0", letterSpacing: "-1px" }}>
                        ${totalSpent.toFixed(2)}
                      </h2>
                    </div>
                  </div>
                </Card>
              </Col>

              {/* Card 2: Total Amount Refunded */}
              <Col xs={24} sm={12}>
                <Card
                  bordered={false}
                  style={{
                    background: "linear-gradient(135deg, #C2410C 0%, #EA580C 100%)",
                    borderRadius: 20,
                    color: "#FFFFFF",
                    boxShadow: "0 10px 25px -5px rgba(234, 88, 12, 0.3)"
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "center", alignItems: "center" }}>
                    <div>
                      <span style={{ fontSize: 12, color: "#FFEDD5", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1px" }}>
                        Total Amount Refunded
                      </span>
                      <h2 style={{ fontSize: 36, fontWeight: 900, color: "#FFFFFF", margin: "8px 0", letterSpacing: "-1px" }}>
                        ${totalRefunded.toFixed(2)}
                      </h2>
                    </div>
                  </div>
                </Card>
              </Col>
            </>
          )}
        </Row>


        {/* Transaction History Section */}
        <Card
          bordered={false}
          style={{ borderRadius: 20, boxShadow: "0 4px 20px -2px rgba(0,0,0,0.02)", border: "1px solid #F1F5F9" }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24, flexWrap: "wrap", gap: 12 }}>
            <span style={{ fontSize: 18, fontWeight: 800, color: "#0F172A" }}>Ledger Activity Audit Log</span>
            {isDoctor && (
              <Popconfirm
                title="Are you sure you want to withdraw all available earnings?"
                onConfirm={handleWithdraw}
                okText="Yes, Withdraw"
                cancelText="No"
                disabled={!wallet || wallet.availableBalance <= 0}
              >
                <Button
                  type="primary"
                  icon={<ArrowDownOutlined />}
                  loading={withdrawing}
                  disabled={!wallet || wallet.availableBalance <= 0}
                  style={{
                    background: (!wallet || wallet.availableBalance <= 0) ? "#F1F5F9" : "linear-gradient(135deg, #1E3A8A 0%, #3B82F6 100%)",
                    color: (!wallet || wallet.availableBalance <= 0) ? "#94A3B8" : "#FFFFFF",
                    border: "none",
                    borderRadius: 12,
                    fontWeight: 700,
                    height: 40,
                    boxShadow: (!wallet || wallet.availableBalance <= 0) ? "none" : "0 4px 10px rgba(59, 130, 246, 0.2)"
                  }}
                >
                  Withdraw Payout
                </Button>
              </Popconfirm>
            )}
          </div>
          <Table
            columns={columns}
            dataSource={transactions}
            rowKey={(item) => item._id}
            loading={loading}
            pagination={{ pageSize: 10, showSizeChanger: false }}
            expandable={{
              expandedRowRender: (record) => {
                const subColumns = [
                  {
                    title: "Appointment ID",
                    dataIndex: "appointmentId",
                    key: "appointmentId",
                    render: (text) => <span style={{ fontFamily: "monospace", fontSize: 11, color: "#64748B", fontWeight: 500 }}>{text}</span>
                  },
                  {
                    title: isDoctor ? "Patient" : "Doctor",
                    key: "partyName",
                    render: (_, sub) => <span style={{ fontWeight: 600, color: "#334155" }}>{isDoctor ? sub.patientName : sub.doctorName}</span>
                  },
                  {
                    title: "Date & Time",
                    key: "time",
                    render: (_, sub) => <span style={{ color: "#475569" }}>{dayjs(sub.startTime).format("MMM DD, YYYY hh:mm A")}</span>
                  },
                  {
                    title: "Base Fee",
                    dataIndex: "fee",
                    key: "fee",
                    render: (fee) => <span style={{ color: "#475569", fontWeight: 500 }}>${fee.toFixed(2)}</span>
                  },
                  {
                    title: "Discount",
                    dataIndex: "discount",
                    key: "discount",
                    render: (disc) => (
                      <span style={{ color: disc > 0 ? "#EF4444" : "#64748B", fontWeight: disc > 0 ? 600 : 400 }}>
                        {disc > 0 ? `-$${disc.toFixed(2)}` : "$0.00"}
                      </span>
                    )
                  },
                  {
                    title: "Net Paid",
                    key: "netPaid",
                    render: (_, sub) => (
                      <span style={{ color: "#10B981", fontWeight: 700 }}>
                        ${(sub.fee - sub.discount).toFixed(2)}
                      </span>
                    )
                  }
                ];
                return (
                  <div style={{ padding: "12px 24px", background: "#F8FAFC", borderRadius: 12, border: "1px solid #E2E8F0" }}>
                    <h4 style={{ margin: "0 0 12px 0", fontSize: 13, fontWeight: 700, color: "#1E293B", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                      Appointment Breakdown
                    </h4>
                    <Table
                      columns={subColumns}
                      dataSource={record.appointments}
                      rowKey={(subItem) => subItem._id}
                      pagination={false}
                      size="small"
                      bordered={false}
                      style={{ background: "#FFFFFF", borderRadius: 8, overflow: "hidden", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}
                    />
                  </div>
                );
              },
              rowExpandable: (record) => record.appointments && record.appointments.length > 1,
            }}
            locale={{
              emptyText: (
                <div style={{ padding: "40px 0" }}>
                  <InfoCircleOutlined style={{ fontSize: 24, color: "#94A3B8", marginBottom: 8 }} />
                  <p style={{ color: "#64748B", fontSize: 14 }}>No transactions found for this account ledger.</p>
                </div>
              )
            }}
          />
        </Card>

      </div>
    </div>
  );
}
