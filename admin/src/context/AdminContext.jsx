import { createContext, useCallback, useEffect, useState } from "react";
import axios from "axios";
import {
  browserSessionPersistence,
  onAuthStateChanged,
  setPersistence,
  signInWithCustomToken,
  signOut,
} from "firebase/auth";
import { toast } from "react-hot-toast";
import { auth } from "../config/firebase";
import {
  adminApi,
  notifyApiError,
  setUnauthorizedHandler,
} from "../utils/apiClient";

export const AdminContext = createContext();

const AdminContextProvider = (props) => {
  const backendUrl = import.meta.env.VITE_BACKEND_URL;

  const [aToken, setATokenState] = useState("");
  const [isDemoAdmin, setIsDemoAdmin] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [dashData, setDashData] = useState(false);

  const logoutAdmin = useCallback(async () => {
    try {
      await signOut(auth);
    } catch {
      setATokenState("");
    } finally {
      localStorage.removeItem("aToken");
      setATokenState("");
      setIsDemoAdmin(false);
      setDoctors([]);
      setAppointments([]);
      setDashData(false);
    }
  }, []);

  const setAToken = useCallback(
    (next) => {
      if (next) {
        setATokenState(next);
      } else {
        logoutAdmin();
      }
    },
    [logoutAdmin]
  );

  useEffect(() => {
    localStorage.removeItem("aToken");
    setUnauthorizedHandler("aToken", () => {
      logoutAdmin();
    });
  }, [logoutAdmin]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setATokenState("");
        setIsDemoAdmin(false);
        setAuthLoading(false);
        return;
      }

      try {
        const tokenResult = await firebaseUser.getIdTokenResult();
        if (tokenResult.claims?.role === "admin") {
          setATokenState(tokenResult.token);
          setIsDemoAdmin(Boolean(tokenResult.claims?.isDemo));
        } else {
          setATokenState("");
          setIsDemoAdmin(false);
        }
      } catch {
        setATokenState("");
        setIsDemoAdmin(false);
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const loginAsDemoAdmin = useCallback(async () => {
    const { data } = await axios.post(`${backendUrl}/api/admin/demo-login`);
    if (!data?.success || !data?.customToken) {
      throw new Error(data?.message || "Unable to start Demo Admin session.");
    }

    await setPersistence(auth, browserSessionPersistence);
    const cred = await signInWithCustomToken(auth, data.customToken);
    const tokenResult = await cred.user.getIdTokenResult(true);

    if (tokenResult.claims?.role !== "admin") {
      await signOut(auth);
      throw new Error("Demo Admin session could not be verified.");
    }

    setATokenState(tokenResult.token);
    setIsDemoAdmin(Boolean(tokenResult.claims?.isDemo || data.isDemo));
    return true;
  }, [backendUrl]);

  const getAllDoctors = useCallback(async () => {
    try {
      const { data } = await adminApi.get("/api/admin/all-doctors");
      if (data.success) {
        setDoctors(data.doctors);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      notifyApiError(error);
    }
  }, []);

  const changeAvailability = useCallback(
    async (docId) => {
      try {
        const { data } = await adminApi.post(
          "/api/admin/change-availability",
          { docId }
        );
        if (data.success) {
          toast.success(data.message);
          getAllDoctors();
          return true;
        }
        toast.error(data.message);
        return false;
      } catch (error) {
        notifyApiError(error);
        return false;
      }
    },
    [getAllDoctors]
  );

  const getAllAppointments = useCallback(async () => {
    try {
      const { data } = await adminApi.get("/api/admin/appointments");
      if (data.success) {
        setAppointments(data.appointments);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      notifyApiError(error);
    }
  }, []);

  const cancelAppointment = useCallback(
    async (appointmentId) => {
      try {
        const { data } = await adminApi.post("/api/admin/cancel-appointment", {
          appointmentId,
        });
        if (data.success) {
          toast.success(data.message);
          getAllAppointments();
          return true;
        }
        toast.error(data.message);
        return false;
      } catch (error) {
        notifyApiError(error);
        return false;
      }
    },
    [getAllAppointments]
  );

  const getDashData = useCallback(async () => {
    try {
      const { data } = await adminApi.get("/api/admin/dashboard");
      if (data.success) {
        setDashData(data.dashData);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      notifyApiError(error);
    }
  }, []);

  const value = {
    aToken,
    setAToken,
    isDemoAdmin,
    setIsDemoAdmin,
    loginAsDemoAdmin,
    authLoading,
    logoutAdmin,
    backendUrl,
    doctors,
    getAllDoctors,
    changeAvailability,
    appointments,
    getAllAppointments,
    setAppointments,
    cancelAppointment,
    dashData,
    getDashData,
  };

  return (
    <AdminContext.Provider value={value}>
      {props.children}
    </AdminContext.Provider>
  );
};

export default AdminContextProvider;
