import { createContext, useCallback, useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { toast } from "react-hot-toast";
import { auth } from "../config/firebase";
import {
  doctorApi,
  apiErrorMessage,
  setUnauthorizedHandler,
} from "../utils/apiClient";

export const DoctorContext = createContext();

const DoctorContextProvider = (props) => {
  const backendUrl = import.meta.env.VITE_BACKEND_URL;

  const [dToken, setDTokenState] = useState("");
  const [doctorUid, setDoctorUid] = useState("");
  const [authLoading, setAuthLoading] = useState(true);
  const [appointments, setAppointments] = useState([]);
  const [dashData, setDashData] = useState(false);
  const [profileData, setProfileData] = useState(false);

  const logoutDoctor = useCallback(async () => {
    try {
      await signOut(auth);
    } catch {
      // ignore sign-out error
    } finally {
      localStorage.removeItem("dToken");
      setDTokenState("");
      setDoctorUid("");
      setAppointments([]);
      setDashData(false);
      setProfileData(false);
    }
  }, []);

  const setDToken = useCallback(
    (next) => {
      if (next) {
        setDTokenState(next);
      } else {
        logoutDoctor();
      }
    },
    [logoutDoctor]
  );

  useEffect(() => {
    localStorage.removeItem("dToken");
    setUnauthorizedHandler("dToken", () => {
      logoutDoctor();
    });
  }, [logoutDoctor]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setDTokenState("");
        setDoctorUid("");
        setAuthLoading(false);
        return;
      }

      try {
        const tokenResult = await firebaseUser.getIdTokenResult();
        if (tokenResult.claims?.role === "doctor") {
          setDTokenState(tokenResult.token);
          setDoctorUid(firebaseUser.uid);
        } else {
          setDTokenState("");
          setDoctorUid("");
        }
      } catch {
        setDTokenState("");
        setDoctorUid("");
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const getAppointments = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const { data } = await doctorApi.get("/api/doctor/appointments");
      if (data.success) {
        setAppointments(data.appointments);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(apiErrorMessage(error));
    }
  }, []);

  const completeAppointment = useCallback(
    async (appointmentId) => {
      try {
        const { data } = await doctorApi.post(
          "/api/doctor/complete-appointment",
          { appointmentId }
        );
        if (data.success) {
          toast.success(data.message);
          getAppointments();
        } else {
          toast.error(data.message);
        }
      } catch (error) {
        toast.error(apiErrorMessage(error));
      }
    },
    [getAppointments]
  );

  const cancelAppointment = useCallback(
    async (appointmentId) => {
      try {
        const { data } = await doctorApi.post(
          "/api/doctor/cancel-appointment",
          { appointmentId }
        );
        if (data.success) {
          toast.success(data.message);
          getAppointments();
        } else {
          toast.error(data.message);
        }
      } catch (error) {
        toast.error(apiErrorMessage(error));
      }
    },
    [getAppointments]
  );

  const getDashData = useCallback(async () => {
    try {
      const { data } = await doctorApi.get("/api/doctor/dashboard");
      if (data.success) {
        setDashData(data.dashData);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(apiErrorMessage(error));
    }
  }, []);

  const getProfileData = useCallback(async () => {
    try {
      const { data } = await doctorApi.get("/api/doctor/profile");
      if (data.success) {
        setProfileData(data.profileData);
      }
    } catch (error) {
      toast.error(apiErrorMessage(error));
    }
  }, []);

  const value = {
    backendUrl,
    dToken,
    setDToken,
    doctorUid,
    authLoading,
    logoutDoctor,
    appointments,
    setAppointments,
    getAppointments,
    completeAppointment,
    cancelAppointment,
    dashData,
    setDashData,
    getDashData,
    profileData,
    getProfileData,
    setProfileData,
  };

  return (
    <DoctorContext.Provider value={value}>
      {props.children}
    </DoctorContext.Provider>
  );
};

export default DoctorContextProvider;
