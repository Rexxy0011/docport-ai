import axios from "axios";
import { auth } from "../config/firebase";

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_BACKEND_URL,
});

let onUnauthorized = null;

export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

apiClient.interceptors.request.use(async (config) => {
  // Respect an explicit Authorization header if caller already supplied one
  // (e.g., immediately after force-refreshing a new ID token).
  if (!config.headers?.Authorization && auth.currentUser) {
    const idToken = await auth.currentUser.getIdToken();
    config.headers.Authorization = `Bearer ${idToken}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401 && onUnauthorized) {
      onUnauthorized();
    }
    return Promise.reject(error);
  }
);

export const apiErrorMessage = (error, fallback = "Request failed") =>
  error?.response?.data?.message || error?.message || fallback;

export default apiClient;
