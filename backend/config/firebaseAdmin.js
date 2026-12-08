import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { initializeApp, getApps, cert, applicationDefault } from "firebase-admin/app";
import { getFirestore, FieldValue, Timestamp } from "firebase-admin/firestore";
import { getAuth as getFirebaseAuth } from "firebase-admin/auth";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const parseServiceAccountJson = (raw) => {
  const trimmed = raw.trim();
  if (trimmed.startsWith("{")) {
    return JSON.parse(trimmed);
  }
  // Support base64-encoded JSON (handy for single-line Vercel env vars).
  const decoded = Buffer.from(trimmed, "base64").toString("utf8");
  return JSON.parse(decoded);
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
    const serviceAccount = JSON.parse(fs.readFileSync(resolved, "utf8"));
    return cert(serviceAccount);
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
