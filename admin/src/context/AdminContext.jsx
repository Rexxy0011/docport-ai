import { createContext, useCallback, useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { toast } from "react-hot-toast";
import { auth } from "../config/firebase";
import {
  adminApi,
  apiErrorMessage,
  setUnauthorizedHandler,
} from "../utils/apiClient";

export const AdminContext = createContext();

const AdminContextProvider = (props) => {
  const backendUrl = import.meta.env.VITE_BACKEND_URL;

  const [aToken, setATokenState] = useState("");
  const [authLoading, setAuthLoading] = useState(true);
  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [dashData, setDashData] = useState(false);

  const logoutAdmin = useCallback(async () => {
    try {
      await signOut(auth);
    } catch {
      // ignore sign-out error
    } finally {
      localStorage.removeItem("aToken");
      setATokenState("");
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
        setAuthLoading(false);
        return;
      }

      try {
        const tokenResult = await firebaseUser.getIdTokenResult();
        if (tokenResult.claims?.role === "admin") {
          setATokenState(tokenResult.token);
        } else {
          setATokenState("");
        }
      } catch {
        setATokenState("");
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const getAllDoctors = useCallback(async () => {
    try {
      const { data } = await adminApi.post("/api/admin/all-doctors", {});
      if (data.success) {
        setDoctors(data.doctors);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(apiErrorMessage(error));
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
        } else {
          toast.error(data.message);
        }
      } catch (error) {
        toast.error(apiErrorMessage(error));
      }
    },
    [getAllDoctors]
  );

  const getAllAppointments = useCallback(async () => {
    try {
      const { data } = await adminApi.post("/api/admin/appointments", {});
      if (data.success) {
        setAppointments(data.appointments);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(apiErrorMessage(error));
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
        } else {
          toast.error(data.message);
        }
      } catch (error) {
        toast.error(apiErrorMessage(error));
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
      toast.error(apiErrorMessage(error));
    }
  }, []);

  const value = {
    aToken,
    setAToken,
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
