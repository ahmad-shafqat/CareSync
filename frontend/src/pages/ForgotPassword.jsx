import { useState } from "react";
import { Card, Input, Button, Typography, message } from "antd";
import { useNavigate } from "react-router-dom";
import { forgotPassword } from "../api/auth.api";

const { Title, Text } = Typography;

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setLoading(true);

      const response = await forgotPassword(email);

      message.success(response.data.message);

      // move to OTP verify page
      localStorage.setItem("resetEmail", email);

      navigate("/verify-forgot-otp");

    } catch (error) {
      message.error(
        error.response?.data?.message || "Failed to send OTP"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 px-4">
      <Card className="w-full max-w-md shadow-lg rounded-2xl p-8 border border-gray-200">
        <Title level={3} className="text-center mb-1">
          Forgot Password
        </Title>

        <Text type="secondary" className="block text-center mb-6 text-gray-600">
          Enter your email to receive OTP
        </Text>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            size="large"
            placeholder="Enter email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-lg h-11"
          />

          <Button
            type="primary"
            htmlType="submit"
            block
            loading={loading}
            className="h-11 rounded-lg font-medium bg-blue-600 hover:bg-blue-700"
          >
            Send OTP
          </Button>
        </form>
      </Card>
    </div>
  );
}

export default ForgotPassword;