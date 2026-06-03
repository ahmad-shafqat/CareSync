import { useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  Select,
  Skeleton,
  message,
  Upload,
  Avatar,
  Rate,
} from "antd";
import dayjs from "dayjs";
import { updateProfile as updateProfileApi } from "../api/auth";
import useAuthStore from "../store/authStore";
const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

const genderOptions = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
  { value: "prefer-not-to-say", label: "Prefer not to say" },
];

function Profile() {
  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);
  const setUser = useAuthStore((state) => state.setUser);

  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();
  const [selectedFile, setSelectedFile] = useState(null);
  const previewSrc = useMemo(() => {
    if (selectedFile) {
      return URL.createObjectURL(selectedFile);
    }

    const av = user?.avatar;
    if (!av) return "";
    if (av.startsWith("http")) return av;
    return `${API_BASE}${av}`;
  }, [selectedFile, user?.avatar]);

  const clearFieldError = (fieldName) => {
    form.setFields([{ name: fieldName, errors: [] }]);
  };

  useEffect(() => {
    if (!user) return;

    form.setFieldsValue({
      name: user.name || "",
      email: user.email || "",
      gender: user.gender || "prefer-not-to-say",
      dob: user.dob ? dayjs(user.dob) : null,
      country: user.country || "",
    });
  }, [form, user]);

  useEffect(() => {
    if (!selectedFile) return undefined;

    const objectUrl = previewSrc;

    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedFile, previewSrc]);

  const onFinish = async (values) => {
    try {
      setSaving(true);

      form.setFields([
        { name: "name", errors: [] },
        { name: "gender", errors: [] },
        { name: "dob", errors: [] },
        { name: "country", errors: [] },
      ]);

      const trimmedCountry = values.country?.trim();

      // If user selected an image, use FormData
      let response;

      if (selectedFile) {
        const fd = new FormData();
        fd.append("avatar", selectedFile);
        fd.append("name", values.name?.trim());
        fd.append("gender", values.gender);
        if (values.dob) fd.append("dob", values.dob.format("YYYY-MM-DD"));
        if (trimmedCountry) fd.append("country", trimmedCountry);

        response = await updateProfileApi(fd, token);
      } else {
        const payload = {
          name: values.name?.trim(),
          gender: values.gender,
          dob: values.dob ? values.dob.format("YYYY-MM-DD") : null,
          ...(trimmedCountry ? { country: trimmedCountry } : {}),
        };

        response = await updateProfileApi(payload, token);
      }
      setUser(response.data.user);
      setSelectedFile(null);
      message.success(response.data.message || "Profile updated successfully");
    } catch (error) {
      const validationErrors = error?.response?.data?.errors;

      if (Array.isArray(validationErrors) && validationErrors.length > 0) {
        form.setFields(
          validationErrors.map((item) => ({
            name: item.field,
            errors: [item.message],
          })),
        );
        return;
      }

      const fallbackMessage =
        error?.response?.data?.message || "Failed to update profile";
      message.error(fallbackMessage);
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <div style={{ padding: 24 }}>
        <Card bordered={false} style={{ borderRadius: 16 }}>
          <Skeleton active paragraph={{ rows: 6 }} />
        </Card>
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: "90vh",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        padding: 24,
      }}
    >
      <Card
        style={{
          width: "100%",
          maxWidth: 500,
          borderRadius: 20,
          boxShadow: "0 15px 40px rgba(0,0,0,0.08)",
          border: "none",
        }}
      >
        {/* HEADER */}
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          <Upload
            accept="image/*"
            showUploadList={false}
            beforeUpload={(file) => {
              const isImg = /^image\/(jpeg|png|webp|gif)$/.test(file.type);
              if (!isImg) {
                message.error("Only image files (JPEG, PNG, WEBP, GIF) are allowed!");
                return Upload.LIST_IGNORE;
              }
              const isLt5M = file.size / 1024 / 1024 < 5;
              if (!isLt5M) {
                message.error("Image file must be smaller than 5MB!");
                return Upload.LIST_IGNORE;
              }
              setSelectedFile(file);
              return false; // prevent auto upload
            }}
            onRemove={() => setSelectedFile(null)}
          >
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                marginBottom: 12,
              }}
              title="Click to change image"
            >
              <Avatar
                size={80}
                src={previewSrc || undefined}
                style={{ border: "1px solid black" }}
              >
                {!previewSrc && user?.name?.charAt(0)?.toUpperCase()}
              </Avatar>
            </div>
          </Upload>

          <h2 style={{ margin: 0 }}>{user?.name}</h2>
          {user?.role === "doctor" && user?.ratingAverage !== undefined && (
            <div style={{ marginTop: 6, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
              <Rate disabled allowHalf value={user.ratingAverage} style={{ fontSize: 10, color: "#FBBF24" }} />
              <span style={{ fontSize: 10, color: "#64748B", fontWeight: 600 }}>
                ({user.reviewCount || 0})
              </span>
            </div>
          )}
          <p style={{ margin: "4px 0 0 0", color: "gray" }}>{user?.email}</p>
        </div>

        {/* FORM */}
        <Form form={form} layout="vertical" onFinish={onFinish}>
          <Form.Item
            label="Full Name"
            name="name"
            rules={[
              { required: true, message: "Please enter your name" },
              { min: 2, message: "Name must be at least 2 characters" },
              { max: 30, message: "Name too long" },
            ]}
          >
            <Input size="large" onChange={() => clearFieldError("name")} />
          </Form.Item>

          <Form.Item label="Email" name="email">
            <Input disabled size="large" />
          </Form.Item>

          <Form.Item
            label="Gender"
            name="gender"
            rules={[{ required: true, message: "Please select your gender" }]}
          >
            <Select size="large" options={genderOptions} />
          </Form.Item>

          <Form.Item
            label="Date of Birth"
            name="dob"
            rules={[
              {
                validator: (_, value) =>
                  value && !value.isValid()
                    ? Promise.reject(new Error("Invalid date of birth"))
                    : Promise.resolve(),
              },
            ]}
          >
            <DatePicker
              style={{ width: "100%" }}
              size="large"
              format="YYYY-MM-DD"
            />
          </Form.Item>

          <Form.Item
            label="Country"
            name="country"
            rules={[
              {
                validator: (_, value) => {
                  if (!value) return Promise.resolve();

                  if (value.trim().length < 2) {
                    return Promise.reject(
                      new Error("Country must be at least 2 characters"),
                    );
                  }

                  if (value.trim().length > 60) {
                    return Promise.reject(new Error("Country too long"));
                  }

                  return Promise.resolve();
                },
              },
            ]}
          >
            <Input size="large" onChange={() => clearFieldError("country")} />
          </Form.Item>

          <div style={{ textAlign: "right", marginTop: 10 }}>
            <Button
              type="primary"
              htmlType="submit"
              loading={saving}
              size="large"
              style={{
                borderRadius: 10,
                paddingInline: 30,
              }}
            >
              Update Profile
            </Button>
          </div>
        </Form>
      </Card>
    </div>
  );
}

export default Profile;
