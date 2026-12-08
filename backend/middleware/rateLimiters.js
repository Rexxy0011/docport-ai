import rateLimit from "express-rate-limit";

// Per-route limiter for credential endpoints (login, register).
// Counts only failed attempts so valid logins during testing don't lock out a user.
export const createAuthLimiter = () =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 15,
    skipSuccessfulRequests: true,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: {
      success: false,
      message: "Too many attempts. Please try again later.",
    },
  });

export const authLimiter = createAuthLimiter();
