import { useEffect, useState } from "react";

import { PlusOutlined, DeleteOutlined, GiftOutlined } from "@ant-design/icons";
import { Card as AntCard, Button as AntButton, Table as AntTable, Tag as AntTag, Switch as AntSwitch, Space as AntSpace, Modal as AntModal, Form as AntForm, Input as AntInput, InputNumber as AntInputNumber, Popconfirm as AntPopconfirm, Typography as AntTypography, Row, Col, message } from "antd";
import axios from "axios";

const { Title, Paragraph, Text: AntText } = AntTypography;
const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export default function AdminVouchers() {
  const [vouchers, setVouchers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form] = AntForm.useForm();

  const fetchVouchers = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      const res = await axios.get(`${API_BASE}/vouchers`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setVouchers(res.data.vouchers || []);
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to load vouchers");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVouchers();
  }, []);

  const handleToggleActive = async (id, currentStatus) => {
    try {
      const token = localStorage.getItem("token");
      await axios.patch(
        `${API_BASE}/vouchers/${id}`,
        { isActive: !currentStatus },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      message.success("Voucher status updated successfully");
      fetchVouchers();
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to update voucher status");
    }
  };

  const handleDeleteVoucher = async (id) => {
    try {
      const token = localStorage.getItem("token");
      await axios.delete(`${API_BASE}/vouchers/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      message.success("Voucher deleted successfully");
      fetchVouchers();
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to delete voucher");
    }
  };

  const handleCreateVoucher = async (values) => {
    setSubmitting(true);
    try {
      const token = localStorage.getItem("token");
      await axios.post(
        `${API_BASE}/vouchers`,
        {
          code: values.code,
          discountPercentage: values.discountPercentage,
          maxUses: values.maxUses,
          limitPerUser: values.limitPerUser,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      message.success("Voucher created successfully!");
      setIsModalOpen(false);
      form.resetFields();
      fetchVouchers();
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to create voucher");
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      title: "Voucher Code",
      dataIndex: "code",
      key: "code",
      render: (code) => (
        <AntText
          code
          style={{
            fontSize: 14,
            fontWeight: 700,
            color: "#1E3A8A",
            background: "#EFF6FF",
            padding: "4px 8px",
            borderRadius: 6,
            border: "1px solid #BFDBFE",
          }}
        >
          {code}
        </AntText>
      ),
    },
    {
      title: "Discount Percentage",
      dataIndex: "discountPercentage",
      key: "discountPercentage",
      render: (pct) => (
        <AntTag color="green" style={{ fontSize: 13, fontWeight: 700, padding: "3px 8px", borderRadius: 6 }}>
          {pct}% OFF
        </AntTag>
      ),
    },
    {
      title: "Usage (Current / Limit)",
      key: "usage",
      render: (_, record) => {
        const percentage = Math.min(((record.usesCount || 0) / record.maxUses) * 100, 100);
        let color = "#10B981";
        if (percentage >= 100) color = "#EF4444";
        else if (percentage >= 80) color = "#F59E0B";

        return (
          <AntSpace direction="vertical" size={1} style={{ width: "100%" }}>
            <AntText style={{ fontWeight: 600, fontSize: 13 }}>
              {record.usesCount || 0} / {record.maxUses} uses
            </AntText>
            <div
              style={{
                width: 100,
                height: 5,
                background: "#E2E8F0",
                borderRadius: 3,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${percentage}%`,
                  height: "100%",
                  background: color,
                }}
              />
            </div>
          </AntSpace>
        );
      },
    },
    {
      title: "Limit Per User",
      dataIndex: "limitPerUser",
      key: "limitPerUser",
      render: (limit) => (
        <AntText style={{ fontWeight: 500, color: "#475569" }}>
          {limit} {limit === 1 ? "time" : "times"}
        </AntText>
      ),
    },
    {
      title: "Status",
      dataIndex: "isActive",
      key: "isActive",
      render: (isActive, record) => (
        <AntSpace size="middle">
          <AntSwitch
            checked={isActive}
            onChange={() => handleToggleActive(record._id, isActive)}
            checkedChildren="Active"
            unCheckedChildren="Inactive"
          />
        </AntSpace>
      ),
    },
    {
      title: "Actions",
      key: "actions",
      render: (_, record) => (
        <AntPopconfirm
          title="Delete Voucher"
          description="Are you sure you want to delete this discount voucher? This cannot be undone."
          okText="Yes, Delete"
          cancelText="No"
          onConfirm={() => handleDeleteVoucher(record._id)}
          okButtonProps={{ danger: true }}
        >
          <AntButton
            type="text"
            danger
            icon={<DeleteOutlined />}
            style={{ display: "flex", alignItems: "center", gap: 4 }}
          >
            Delete
          </AntButton>
        </AntPopconfirm>
      ),
    },
  ];

  return (
    <div style={{ background: "#F8FAFC", minHeight: "100vh", padding: "40px 24px" }}>
      <div style={{ maxWidth: 1000, margin: "0 auto" }}>
        
        {/* Header Block */}
        <Row align="middle" justify="space-between" style={{ marginBottom: 32 }}>
          <Col>
            <Title level={2} style={{ margin: 0, fontWeight: 800, color: "#0F172A", letterSpacing: "-0.5px" }}>
              Discount Vouchers
            </Title>
            <Paragraph style={{ margin: "6px 0 0 0", color: "#64748B", fontSize: 14 }}>
              Create, configure, toggle status, and delete promotional voucher codes for booking discounts.
            </Paragraph>
          </Col>
          <Col>
            <AntButton
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setIsModalOpen(true)}
              style={{
                height: 40,
                borderRadius: 10,
                fontWeight: 700,
                background: "linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)",
                borderColor: "#2563EB",
                boxShadow: "0 4px 12px rgba(37, 99, 235, 0.2)",
              }}
            >
              Create Voucher
            </AntButton>
          </Col>
        </Row>

        {/* Content Table Card */}
        <AntCard
          bordered={false}
          style={{
            borderRadius: 20,
            boxShadow: "0 4px 20px -2px rgba(0, 0, 0, 0.02)",
            border: "1px solid #F1F5F9",
          }}
        >
          <AntTable
            columns={columns}
            dataSource={vouchers}
            rowKey={(record) => record._id}
            loading={loading}
            pagination={{ pageSize: 10, showSizeChanger: false }}
            locale={{
              emptyText: (
                <div style={{ padding: "40px 0", textAlign: "center" }}>
                  <GiftOutlined style={{ fontSize: 32, color: "#CBD5E1", marginBottom: 12 }} />
                  <p style={{ color: "#64748B", fontSize: 14 }}>No discount vouchers found. Create one to get started.</p>
                </div>
              ),
            }}
          />
        </AntCard>

        {/* Create Voucher Modal */}
        <AntModal
          title={
            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <span style={{ fontSize: 18, fontWeight: 800, color: "#0F172A" }}>Create New Voucher</span>
              <span style={{ fontSize: 13, fontWeight: 500, color: "#64748B" }}>
                Define promotional settings and usage restrictions.
              </span>
            </div>
          }
          open={isModalOpen}
          onCancel={() => {
            setIsModalOpen(false);
            form.resetFields();
          }}
          destroyOnClose
          footer={null}
          styles={{ body: { paddingTop: 16 } }}
        >
          <AntForm
            form={form}
            layout="vertical"
            onFinish={handleCreateVoucher}
            initialValues={{
              limitPerUser: 1,
            }}
          >
            <AntForm.Item
              name="code"
              label="Voucher Code"
              rules={[
                { required: true, message: "Please input the voucher code!" },
                {
                  pattern: /^[a-zA-Z0-9_-]+$/,
                  message: "Code can only contain alphanumeric characters, hyphens, and underscores",
                },
              ]}
            >
              <AntInput
                placeholder="e.g. SAVE20"
                style={{ height: 40, borderRadius: 8, textTransform: "uppercase" }}
              />
            </AntForm.Item>

            <Row gutter={16}>
              <Col span={12}>
                <AntForm.Item
                  name="discountPercentage"
                  label="Discount Percentage"
                  rules={[
                    { required: true, message: "Required" },
                    { type: "number", min: 1, max: 100, message: "Must be 1-100" },
                  ]}
                >
                  <AntInputNumber
                    placeholder="e.g. 20"
                    formatter={(value) => `${value}%`}
                    parser={(value) => value.replace("%", "")}
                    style={{ width: "100%", height: 40, borderRadius: 8, paddingTop: 4 }}
                  />
                </AntForm.Item>
              </Col>
              <Col span={12}>
                <AntForm.Item
                  name="maxUses"
                  label="Total Voucher Limit"
                  rules={[
                    { required: true, message: "Required" },
                    { type: "number", min: 1, message: "Must be at least 1" },
                  ]}
                >
                  <AntInputNumber
                    placeholder="e.g. 100"
                    style={{ width: "100%", height: 40, borderRadius: 8, paddingTop: 4 }}
                  />
                </AntForm.Item>
              </Col>
            </Row>

            <AntForm.Item
              name="limitPerUser"
              label="Limit Per User"
              rules={[
                { required: true, message: "Please specify user limit" },
                { type: "number", min: 1, message: "Must be at least 1" },
              ]}
            >
              <AntInputNumber
                placeholder="e.g. 1"
                style={{ width: "100%", height: 40, borderRadius: 8, paddingTop: 4 }}
              />
            </AntForm.Item>

            <AntForm.Item style={{ margin: "24px 0 0 0", textAlign: "right" }}>
              <AntSpace>
                <AntButton
                  onClick={() => {
                    setIsModalOpen(false);
                    form.resetFields();
                  }}
                  style={{ height: 40, borderRadius: 8 }}
                >
                  Cancel
                </AntButton>
                <AntButton
                  type="primary"
                  htmlType="submit"
                  loading={submitting}
                  style={{
                    height: 40,
                    borderRadius: 8,
                    background: "linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)",
                    borderColor: "#2563EB",
                  }}
                >
                  Create Voucher
                </AntButton>
              </AntSpace>
            </AntForm.Item>
          </AntForm>
        </AntModal>
      </div>
    </div>
  );
}
