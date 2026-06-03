import { useState } from "react";
import { registerUser } from "../../api/auth";
import { useNavigate, Link } from "react-router-dom";
import { Card, Form, Input, Button, Typography, message, InputNumber, Radio } from "antd";

const { Title, Text } = Typography;

function Register() {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const onFinish = async (values) => {
    try {
      setLoading(true);
      setError("");

      const response = await registerUser(values);

      console.log("Success:", response.data);

      message.success("OTP sent to your email!");

      localStorage.setItem("emailForOtp", values.email);

      navigate("/verify-otp", { state: { mode: "register" } });
    } catch (error) {
      const msg =
        error.response?.data?.message || error.message || "Registration failed";

      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center px-4">
      <Card className="w-full max-w-md p-8 rounded-2xl bg-white shadow-lg border border-gray-200">
        <div className="text-center mb-6">
          <Title className="text-gray-800 text-center mb-1" level={2}>
            Create Account
          </Title>
          <Text className="text-gray-600 block text-center" type="secondary">
            Register to continue
          </Text>
        </div>
        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm">
            {error}
          </div>
        )}

        <Form layout="vertical" onFinish={onFinish} initialValues={{ role: "patient" }}>
          <Form.Item name="role">
            <Radio.Group>
              <Radio value="patient">Patient</Radio>
              <Radio value="doctor">Doctor</Radio>
            </Radio.Group>
          </Form.Item>

          <Form.Item label="Age" name="age">
            <InputNumber size="large" className="w-full" min={0} />
          </Form.Item>
          <Form.Item
            label="Name"
            name="name"
            rules={[
              { required: true, message: "Please enter your name" },
              { min: 2, message: "Name must be at least 2 characters" },
            ]}
          >
            <Input size="large" placeholder="Enter your name" />
          </Form.Item>

          <Form.Item
            label="Email"
            name="email"
            rules={[
              { required: true, message: "Please enter your email" },
              { type: "email", message: "Enter valid email" },
            ]}
          >
            <Input size="large" placeholder="Enter your email" />
          </Form.Item>

          <Form.Item
            label="Password"
            name="password"
            rules={[
              { required: true, message: "Please enter password" },
              { min: 8, message: "Password must be at least 8 characters" },
            ]}
          >
            <Input.Password size="large" placeholder="Enter password" />
          </Form.Item>

          <Button
            type="primary"
            htmlType="submit"
            size="large"
            block
            loading={loading}
          >
            Register
          </Button>
        </Form>

        <div className="text-center mt-4">
          <Text type="secondary">
            Already have an account?{" "}
            <Link to="/login" className="text-blue-500 font-medium">
              Login
            </Link>
          </Text>
        </div>
      </Card>
    </div>
  );
}

export default Register;
