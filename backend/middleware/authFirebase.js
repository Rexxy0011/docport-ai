import { getAuth } from "../config/firebaseAdmin.js";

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

    req.auth = {
      uid: decoded.uid,
      email: decoded.email || "",
      name: decoded.name || "",
      role: decoded.role || null,
    };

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
    req.docId = req.auth.uid;
    if (!req.body) req.body = {};
    req.body.docId = req.auth.uid;
  } else if (expectedRole === "admin") {
    req.adminId = req.auth.uid;
  }

  next();
};

export const createRoleAuthMiddleware = (expectedRole) => {
  const roleCheck = requireRole(expectedRole);
  return async (req, res, next) => {
    await verifyFirebaseToken(req, res, async () => {
      await roleCheck(req, res, next);
    });
  };
};
