import crypto from "crypto";

const authIntegration = (req, res, next) => {
  const configuredKey = process.env.INTEGRATION_API_KEY;
  if (!configuredKey) {
    return res.status(503).json({
      success: false,
      message: "Integration API key not configured",
    });
  }

  const providedKey = req.headers["x-api-key"];
  if (typeof providedKey !== "string" || !providedKey) {
    return res
      .status(401)
      .json({ success: false, message: "Missing integration API key" });
  }

  const expectedBuf = Buffer.from(configuredKey, "utf8");
  const providedBuf = Buffer.from(providedKey, "utf8");

  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    return res
      .status(401)
      .json({ success: false, message: "Invalid integration API key" });
  }

  next();
};

export default authIntegration;
