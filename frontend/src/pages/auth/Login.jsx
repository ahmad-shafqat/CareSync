import { Card, Form, Input, Button, Typography, message, Radio } from "antd";
import { loginUser } from "../../api/auth";
import { useNavigate, Link } from "react-router-dom";
import { useState } from "react";
import useAuthStore from "../../store/authStore";

const { Title, Text } = Typography;

function Login() {
  const login = useAuthStore((state) => state.login);
  const fetchUser = useAuthStore((state) => state.fetchUser);
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const onFinish = async (values) => {
    try {
      setLoading(true);
      setError("");

      const response = await loginUser(values);

      //  If OTP is required
      if (response.data.requiresVerification) {
        message.info(response.data.message);

        localStorage.setItem("emailForOtp", values.email);

        navigate("/verify-otp", {
          state: {
            mode: "register",
          },
        });

        return;
      }

      const { user, token } = response.data;

      // Ensure token is available immediately for any subsequent requests
      localStorage.setItem("token", token);

      login(user, token);

      // Refresh user from API/store to ensure role/status are current
      try {
        await fetchUser();
      } catch (e) {
        // continue even if background refresh fails
      }
      navigate("/dashboard");
    } catch (error) {
      const msg =
        error.response?.data?.message || error.message || "Login failed";

      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center px-4">
      <Card className="w-full max-w-md rounded-2xl shadow-lg border border-gray-200 p-8">
        <Title level={2} className="text-center mb-1">
          Login
        </Title>

        <Text className="block text-center mb-6 text-gray-600">
          Welcome back 👋
        </Text>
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
              <Radio value="admin">Admin</Radio>
            </Radio.Group>
          </Form.Item>
          <Form.Item
            label="Email"
            name="email"
            rules={[
              { required: true, message: "Please enter your email" },
              { type: "email", message: "Enter valid email" },
            ]}
          >
            <Input
              size="large"
              placeholder="Enter your email"
              onChange={() => setError("")}
            />
          </Form.Item>

          <Form.Item
            label="Password"
            name="password"
            rules={[
              { required: true, message: "Please enter password" },
              { min: 8, message: "Password must be at least 8 characters" },
            ]}
          >
            <Input.Password
              size="large"
              placeholder="Enter password"
              onChange={() => setError("")}
            />
          </Form.Item>

          <div className="text-right mb-4">
            <Link
              to="/forgot-password"
              className="text-blue-600 hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          <Button
            type="primary"
            htmlType="submit"
            block
            loading={loading}
            size="large"
          >
            Login
          </Button>
        </Form>

        <div className="text-center mt-4">
          <Text type="secondary">
            Don't have an account?{" "}
            <Link to="/register" className="text-blue-600 hover:underline">
              Sign up
            </Link>
          </Text>
        </div>
      </Card>
    </div>
  );
}

export default Login;
