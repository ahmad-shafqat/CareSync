import { useState } from "react";
import { Card, Form, Input, Button, Typography, message } from "antd";
import { useNavigate, Link } from "react-router-dom";
import { forgotPassword } from "../../api/auth";


const { Title, Text } = Typography;

function ForgotPassword() {

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const onFinish = async (values) => {

    try {

      setLoading(true);

      const response = await forgotPassword(values.email);

      message.success(response.data.message);

      localStorage.setItem("resetEmail", values.email);

      navigate("/verify-forgot-otp", {
        state: { mode: "forgot" }
      });

    } catch (error) {

      const msg =
        error.response?.data?.message || error.message || "Failed to send OTP";

      setError(msg);

    } finally {

      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center px-4">

      <Card className="w-full max-w-md shadow-lg rounded-2xl p-8 border border-gray-200">

        <Title level={3} className="text-center mb-1">
          Forgot Password
        </Title>

        <Text type="secondary" className="block text-center mb-6 text-gray-600">
          Enter your email to receive OTP
        </Text>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm">
            {error}
          </div>
        )}

        <Form layout="vertical" onFinish={onFinish}>

          <Form.Item
            name="email"
            rules={[
              {
                required: true,
                message: "Please enter your email",
              },
              {
                type: "email",
                message: "Enter valid email",
              },
            ]}
          >
            <Input
              size="large"
              placeholder="Enter email"
              className="rounded-lg h-11"
            />
          </Form.Item>

          <Button
            type="primary"
            htmlType="submit"
            block
            loading={loading}
            className="h-11 rounded-lg font-medium bg-blue-600 hover:bg-blue-700"
          >
            Send OTP
          </Button>

        </Form>

        <div className="text-center mt-4">

          <Text type="secondary">
            Remember your password?{" "}

            <Link to="/login" className="text-blue-600 hover:underline">
              Login
            </Link>

          </Text>

        </div>

      </Card>

    </div>
  );
}

export default ForgotPassword;