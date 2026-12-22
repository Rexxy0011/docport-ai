import { buildDemoReadOnlyResponse } from "../utils/demoAdmin.js";

const READ_ONLY_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

const SAFE_DEMO_PATHS = new Set([
  "/logout",
  "/api/admin/logout",
  "/api/doctor/logout",
]);

const blockDemoMutations = (req, res, next) => {
  const isDemo = Boolean(req.auth?.isDemo || req.user?.isDemo);
  if (!isDemo) {
    return next();
  }

  const method = String(req.method || "").toUpperCase();
  if (READ_ONLY_METHODS.has(method)) {
    return next();
  }

  const routePath = String(req.path || "").toLowerCase();
  const originalPath = String(req.originalUrl || "")
    .split("?")[0]
    .toLowerCase();

  if (SAFE_DEMO_PATHS.has(routePath) || SAFE_DEMO_PATHS.has(originalPath)) {
    return next();
  }

  const role = req.auth?.role || req.user?.role;
  return res.status(403).json(buildDemoReadOnlyResponse(role));
};

export default blockDemoMutations;
