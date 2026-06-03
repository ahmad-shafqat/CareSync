import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Card, Input, Button, Typography, message } from "antd";
import { verifyOtp, verifyForgotOtp, forgotPassword } from "../../api/auth";
import useAuthStore from "../../store/authStore";

const { Title, Text } = Typography;

function VerifyOtp() {
  const [otp, setOtp] = useState(["", "", "", ""]);
  const [loading, setLoading] = useState(false);

  // Timer states
  const [timer, setTimer] = useState(30);
  const canResend = timer === 0;

  const location = useLocation();
  const navigate = useNavigate();

  const mode = location.state?.mode;

  useEffect(() => {
    if (!mode) {
      navigate("/login", { replace: true });
    }
  }, [mode, navigate]);

  useEffect(() => {
    if (!mode || timer <= 0) return undefined;

    const interval = setInterval(() => {
      setTimer((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [timer]);

  const handleChange = (value, index) => {
    if (!/^\d*$/.test(value)) return;

    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);

    if (value && index < 3) {
      document.getElementById(`otp-${index + 1}`).focus();
    }
  };

  const handleKeyDown = (e, index) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      document.getElementById(`otp-${index - 1}`).focus();
    }
  };

  //Verify OTP
  const login = useAuthStore((s) => s.login);

  const handleVerify = async (e) => {
    e.preventDefault();

    try {
      setLoading(true);

      const finalOtp = otp.join("");

      if (finalOtp.length !== 4) {
        return message.error("Enter 4-digit OTP");
      }

      const email =
        mode === "register"
          ? localStorage.getItem("emailForOtp")
          : localStorage.getItem("resetEmail");

      let res;

      if (mode === "register") {
        res = await verifyOtp({ email, otp: finalOtp });
        message.success(res.data.message);

        // If service returned a token, log the user in
        if (res.data.token) {
          localStorage.setItem("token", res.data.token);
          login(res.data.user, res.data.token);

          // If doctor and 'incomplete', send to doctor wizard, else dashboard
          if (res.data.user?.role === "doctor" && res.data.user?.status === "incomplete") {
            navigate("/doctor/wizard");
          } else {
            navigate("/dashboard");
          }
        } else {
          navigate("/login");
        }
      } else {
        res = await verifyForgotOtp({ email, otp: finalOtp });
        message.success(res.data.message);

        localStorage.setItem("resetToken", res.data.resetToken);
        navigate("/reset-password");
      }
    } catch (error) {
      message.error(error.response?.data?.message || "OTP failed");
    } finally {
      setLoading(false);
    }
  };

  // Resend OTP
  const handleResend = async () => {
    try {
      setTimer(30);

      const email = localStorage.getItem("resetEmail");

      await forgotPassword(email); 

      message.success("OTP resent successfully");
    } catch {
      message.error("Failed to resend OTP");
      setTimer(0);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 px-4">
      <Card className="w-full max-w-md shadow-lg rounded-2xl p-8">
        <Title level={3} className="text-center mb-1">
          Verify OTP
        </Title>

        <Text type="secondary" className="block text-center mb-6">
          Enter the 4-digit code sent to your email
        </Text>

        <form onSubmit={handleVerify} className="space-y-4">
          <div className="flex justify-center gap-3">
            {otp.map((digit, index) => (
              <Input
                key={index}
                id={`otp-${index}`}
                value={digit}
                onChange={(e) => handleChange(e.target.value, index)}
                onKeyDown={(e) => handleKeyDown(e, index)}
                maxLength={1}
                className="w-12 h-12 text-center text-lg font-semibold"
              />
            ))}
          </div>

          <Button
            type="primary"
            htmlType="submit"
            block
            loading={loading}
            className="h-11"
          >
            Verify OTP
          </Button>
        </form>

        <div className="text-center mt-5">
          {canResend ? (
            <Button type="link" onClick={handleResend}>
              Resend OTP
            </Button>
          ) : (
            <Text type="secondary">
              Resend OTP in <b>{timer}s</b>
            </Text>
          )}
        </div>
        <div className="text-center mt-3">
          <Text type="secondary">
            Remember your password?{" "}
            <span
              onClick={() => navigate("/login")}
              className="text-blue-600 cursor-pointer hover:underline"
            >
              Login
            </span>
          </Text>
        </div>
      </Card>
    </div>
  );
}

export default VerifyOtp;
