import axios from "axios";
import { toast } from "react-hot-toast";
import { auth } from "../config/firebase";

const unauthorizedHandlers = {};

export const DEMO_READ_ONLY_MESSAGE =
  "Demo Admin mode is read-only. Changes are disabled.";

export const setUnauthorizedHandler = (tokenKey, fn) => {
  unauthorizedHandlers[tokenKey] = fn;
};

export const isDemoReadOnlyError = (error) =>
  error?.response?.status === 403 &&
  error?.response?.data?.code === "DEMO_READ_ONLY";

export const apiErrorMessage = (error, fallback = "Request failed") =>
  error?.response?.data?.message || error?.message || fallback;

export const notifyApiError = (error, fallback = "Request failed") => {
  if (isDemoReadOnlyError(error)) {
    toast(apiErrorMessage(error, DEMO_READ_ONLY_MESSAGE), {
      id: "demo-read-only",
      icon: "🔒",
    });
    return;
  }
  toast.error(apiErrorMessage(error, fallback));
};

const createApiClient = (tokenKey) => {
  const client = axios.create({
    baseURL: import.meta.env.VITE_BACKEND_URL,
  });

  client.interceptors.request.use(async (config) => {
    if (!config.headers?.Authorization && auth.currentUser) {
      const idToken = await auth.currentUser.getIdToken();
      config.headers.Authorization = `Bearer ${idToken}`;
    }
    return config;
  });

  client.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error?.response?.status === 401 && unauthorizedHandlers[tokenKey]) {
        if (error?.response?.data?.code === "DEMO_SESSION_EXPIRED") {
          toast("Demo Admin session expired. Please sign in again.", {
            id: "demo-session-expired",
            icon: "⏱️",
          });
        }
        unauthorizedHandlers[tokenKey]();
      }
      return Promise.reject(error);
    }
  );

  return client;
};

export const adminApi = createApiClient("aToken");
export const doctorApi = createApiClient("dToken");
