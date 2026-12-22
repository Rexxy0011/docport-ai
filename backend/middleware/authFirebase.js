import { getAuth } from "../config/firebaseAdmin.js";
import {
  DEMO_SESSION_TTL_SECONDS,
  isDemoAdminIdentity,
} from "../utils/demoAdmin.js";
import blockDemoMutations from "./blockDemoMutations.js";

export const verifyFirebaseToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res
        .status(401)
        .json({ success: false, message: "Not authorized" });
    }

    const token = authHeader.split(" ")[1];
    const decoded = await getAuth().verifyIdToken(token);
    const isDemo = isDemoAdminIdentity({
      isDemo: decoded.isDemo,
      email: decoded.email,
    });

    if (
      isDemo &&
      typeof decoded.auth_time === "number" &&
      Math.floor(Date.now() / 1000) - decoded.auth_time >
        DEMO_SESSION_TTL_SECONDS
    ) {
      return res.status(401).json({
        success: false,
        code: "DEMO_SESSION_EXPIRED",
        message: "Demo session expired. Please sign in again.",
      });
    }

    const demoTargetDocId =
      isDemo && typeof decoded.demoTargetDocId === "string"
        ? decoded.demoTargetDocId.trim()
        : "";

    const identity = {
      uid: decoded.uid,
      email: decoded.email || "",
      name: decoded.name || "",
      role: decoded.role || null,
      isDemo,
      ...(demoTargetDocId ? { demoTargetDocId } : {}),
    };

    req.auth = identity;
    req.user = identity;

    next();
  } catch (error) {
    console.log("Firebase auth error:", error?.code || error?.message || error);
    return res
      .status(401)
      .json({ success: false, message: "Invalid or expired token" });
  }
};

export const requireRole = (expectedRole) => async (req, res, next) => {
  if (!req.auth?.uid) {
    return res
      .status(401)
      .json({ success: false, message: "Not authorized" });
  }

  if (req.auth.role !== expectedRole) {
    return res
      .status(403)
      .json({ success: false, message: "Forbidden: insufficient role" });
  }

  if (expectedRole === "patient") {
    req.userId = req.auth.uid;
    if (!req.body) req.body = {};
    req.body.userId = req.auth.uid;
  } else if (expectedRole === "doctor") {
    const effectiveDocId =
      req.auth.isDemo && req.auth.demoTargetDocId
        ? req.auth.demoTargetDocId
        : req.auth.uid;
    req.docId = effectiveDocId;
    if (!req.body) req.body = {};
    req.body.docId = effectiveDocId;
  } else if (expectedRole === "admin") {
    req.adminId = req.auth.uid;
  }

  next();
};

export const createRoleAuthMiddleware = (expectedRole) => {
  const roleCheck = requireRole(expectedRole);
  return async (req, res, next) => {
    await verifyFirebaseToken(req, res, async () => {
      blockDemoMutations(req, res, async () => {
        await roleCheck(req, res, next);
      });
    });
  };
};
