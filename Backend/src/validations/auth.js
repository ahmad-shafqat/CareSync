const { z } = require("zod");

// Register validation
const registerSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(30, "Name too long"),

  email: z.string().email("Invalid email format"),

  password: z.string().min(8, "Password must be at least 8 characters"),
});

const loginSchema = z.object({
  email: z.string().email("Invalid email format"),

  password: z.string().min(8, "Password must be at least 8 characters"),
  // Optional role field to support role-aware login requests from frontend
  role: z
    .enum(["patient", "doctor", "admin"])
    .optional(),
});

const resetPasswordSchema = z.object({
  password: z.string().min(8, "Password must be at least 8 characters"),

  confirmPassword: z.string().min(8, "Password must be at least 8 characters"),
});

const forgotPasswordSchema = z.object({
  email: z.string().email("Invalid email format"),
});

const verifyOtpSchema = z.object({
  email: z.string().email("Invalid email"),
  otp: z.string().min(4, "OTP required"),
});

const updateProfileSchema = z
  .object({
    name: z
      .string()
      .min(2, "Name must be at least 2 characters")
      .max(30, "Name too long")
      .optional(),
    email: z.string().email("Invalid email format").optional(),
    gender: z
      .enum(["male", "female", "other", "prefer-not-to-say"])
      .optional(),
    dob: z
      .union([z.string(), z.null()])
      .optional()
      .refine(
        (value) =>
          value === undefined ||
          value === null ||
          !Number.isNaN(Date.parse(value)),
        "Invalid date of birth"
      ),
    country: z
      .string()
      .trim()
      .min(2, "Country must be at least 2 characters")
      .max(60, "Country too long")
      .optional(),
    timeZone: z
      .string()
      .trim()
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

module.exports = {
  registerSchema,
  loginSchema,
  resetPasswordSchema,
  forgotPasswordSchema,
  verifyOtpSchema,
  updateProfileSchema,
};
