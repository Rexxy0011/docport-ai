import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { initializeApp, getApps, cert, applicationDefault } from "firebase-admin/app";
import { getFirestore, FieldValue, Timestamp } from "firebase-admin/firestore";
import { getAuth as getFirebaseAuth } from "firebase-admin/auth";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const parseServiceAccountJson = (raw) => {
  const trimmed = String(raw || "").trim().replace(/^["']|["']$/g, "");
  let parsed;
  if (trimmed.startsWith("{")) {
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      parsed = JSON.parse(trimmed.replace(/\r?\n/g, "\\n"));
    }
  } else {
    const decoded = Buffer.from(trimmed.replace(/\s+/g, ""), "base64").toString("utf8");
    parsed = JSON.parse(decoded);
  }
  if (parsed && typeof parsed.private_key === "string") {
    parsed.private_key = parsed.private_key.replace(/\\n/g, "\n");
  }
  return parsed;
};

const loadCredential = () => {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    return cert(parseServiceAccountJson(process.env.FIREBASE_SERVICE_ACCOUNT_JSON));
  }

  if (process.env.FIREBASE_SERVICE_ACCOUNT_PATH) {
    const rawPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH.trim();
    const resolved = path.isAbsolute(rawPath)
      ? rawPath
      : path.resolve(__dirname, "..", rawPath);
    if (fs.existsSync(resolved)) {
      const serviceAccount = JSON.parse(fs.readFileSync(resolved, "utf8"));
      return cert(serviceAccount);
    }
  }

  if (
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY
  ) {
    return cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
    });
  }

  return applicationDefault();
};

export const initFirebaseAdmin = () => {
  if (getApps().length > 0) {
    return getApps()[0];
  }

  const projectId =
    process.env.FIREBASE_PROJECT_ID ||
    process.env.GCLOUD_PROJECT ||
    "docport-ai-rexxy";

  return initializeApp({
    credential: loadCredential(),
    projectId,
  });
};

export const getDb = () => {
  initFirebaseAdmin();
  return getFirestore();
};

export const getAuth = () => {
  initFirebaseAdmin();
  return getFirebaseAuth();
};

export { FieldValue, Timestamp };
