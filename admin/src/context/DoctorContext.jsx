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
  doctorApi,
  notifyApiError,
  setUnauthorizedHandler,
} from "../utils/apiClient";

export const DoctorContext = createContext();

const DoctorContextProvider = (props) => {
  const backendUrl = import.meta.env.VITE_BACKEND_URL;

  const [dToken, setDTokenState] = useState("");
  const [doctorUid, setDoctorUid] = useState("");
  const [isDemoDoctor, setIsDemoDoctor] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [appointments, setAppointments] = useState([]);
  const [dashData, setDashData] = useState(false);
  const [profileData, setProfileData] = useState(false);

  const logoutDoctor = useCallback(async () => {
    try {
      await signOut(auth);
    } catch {
      setDTokenState("");
    } finally {
      localStorage.removeItem("dToken");
      setDTokenState("");
      setDoctorUid("");
      setIsDemoDoctor(false);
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
        setIsDemoDoctor(false);
        setAuthLoading(false);
        return;
      }

      try {
        const tokenResult = await firebaseUser.getIdTokenResult();
        if (tokenResult.claims?.role === "doctor") {
          setDTokenState(tokenResult.token);
          setDoctorUid(firebaseUser.uid);
          setIsDemoDoctor(Boolean(tokenResult.claims?.isDemo));
        } else {
          setDTokenState("");
          setDoctorUid("");
          setIsDemoDoctor(false);
        }
      } catch {
        setDTokenState("");
        setDoctorUid("");
        setIsDemoDoctor(false);
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const loginAsDemoDoctor = useCallback(async () => {
    const { data } = await axios.post(`${backendUrl}/api/doctor/demo-login`);
    if (!data?.success || !data?.customToken) {
      throw new Error(
        data?.message || "Unable to start Demo Clinician session."
      );
    }

    await setPersistence(auth, browserSessionPersistence);
    const cred = await signInWithCustomToken(auth, data.customToken);
    const tokenResult = await cred.user.getIdTokenResult(true);

    if (tokenResult.claims?.role !== "doctor") {
      await signOut(auth);
      throw new Error("Demo Clinician session could not be verified.");
    }

    setDTokenState(tokenResult.token);
    setDoctorUid(cred.user.uid);
    setIsDemoDoctor(Boolean(tokenResult.claims?.isDemo || data.isDemo));
    return true;
  }, [backendUrl]);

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
      notifyApiError(error);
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
          return true;
        }
        toast.error(data.message);
        return false;
      } catch (error) {
        notifyApiError(error);
        return false;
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
          return true;
        }
        toast.error(data.message);
        return false;
      } catch (error) {
        notifyApiError(error);
        return false;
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
      notifyApiError(error);
    }
  }, []);

  const getProfileData = useCallback(async () => {
    try {
      const { data } = await doctorApi.get("/api/doctor/profile");
      if (data.success) {
        setProfileData(data.profileData);
      }
    } catch (error) {
      notifyApiError(error);
    }
  }, []);

  const value = {
    backendUrl,
    dToken,
    setDToken,
    doctorUid,
    isDemoDoctor,
    setIsDemoDoctor,
    loginAsDemoDoctor,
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
