import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Card, Input, Button, Typography, message } from "antd";
import { verifyOtp, verifyForgotOtp } from "../api/auth.api";

const { Title, Text } = Typography;

function VerifyOtp() {
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();

  const mode = location.state?.mode; // "register" | "forgot"

  const handleVerify = async (e) => {
    e.preventDefault();

    try {
      setLoading(true);

      const email =
        mode === "register"
          ? localStorage.getItem("emailForOtp")
          : localStorage.getItem("resetEmail");

      let res;

      if (mode === "register") {
        res = await verifyOtp({ email, otp });

        message.success(res.data.message);
        navigate("/login");
      } else {
        res = await verifyForgotOtp({ email, otp });

        message.success(res.data.message);

        localStorage.setItem("resetToken", res.data.resetToken);
        navigate("/reset-password");
      }

    } catch (error) {
      message.error(
        error.response?.data?.message || "OTP verification failed"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 px-4">
      <Card className="w-full max-w-md shadow-lg rounded-2xl p-8 border border-gray-200">

        <Title level={3} className="text-center mb-1">
          Verify OTP
        </Title>

        <Text type="secondary" className="block text-center mb-6 text-gray-600">
          {mode === "register" ? "Verify your email" : "Reset your password"}
        </Text>

        <form onSubmit={handleVerify} className="space-y-4">
          <Input
            size="large"
            placeholder="Enter OTP"
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            className="rounded-lg h-11"
          />

          <Button
            type="primary"
            htmlType="submit"
            block
            loading={loading}
            className="h-11 rounded-lg font-medium bg-blue-600 hover:bg-blue-700"
          >
            Verify OTP
          </Button>
        </form>

      </Card>
    </div>
  );
}

export default VerifyOtp;