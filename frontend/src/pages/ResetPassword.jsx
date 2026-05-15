import { useState } from "react";
import { Card, Input, Button, Typography, message } from "antd";
import axios from "axios";
import { useNavigate } from "react-router-dom";

const { Title } = Typography;

function ResetPassword() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  const handleReset = async (e) => {
    e.preventDefault();

    try {
      setLoading(true);

      const token = localStorage.getItem("resetToken");

      const res = await axios.post(
        "http://localhost:5000/api/users/reset-password",
        {
          password,
          confirmPassword,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      message.success(res.data.message);

      // clear storage
      localStorage.removeItem("resetToken");
      localStorage.removeItem("resetEmail");

      navigate("/login");

    } catch (error) {
      message.error(
        error.response?.data?.message || "Reset failed"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 px-4">
      <Card className="w-full max-w-md shadow-lg rounded-2xl p-8 border border-gray-200">

        <Title level={3} className="text-center mb-2">
          Reset Password
        </Title>

        <form onSubmit={handleReset} className="space-y-4">

          <Input.Password
            size="large"
            placeholder="New password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-lg h-11"
          />

          <Input.Password
            size="large"
            placeholder="Confirm password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="rounded-lg h-11"
          />

          <Button
            type="primary"
            htmlType="submit"
            block
            loading={loading}
            className="h-11 rounded-lg font-medium bg-blue-600 hover:bg-blue-700"
          >
            Reset Password
          </Button>

        </form>

      </Card>
    </div>
  );
}

export default ResetPassword;