import { createContext, useCallback, useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { toast } from "react-hot-toast";
import { auth } from "../config/firebase";
import apiClient, {
  apiErrorMessage,
  setUnauthorizedHandler,
} from "../utils/apiClient";

// eslint-disable-next-line react-refresh/only-export-components
export const AppContext = createContext();

const AppContextProvider = (props) => {
  const currencySymbol = "£";
  const backendUrl = import.meta.env.VITE_BACKEND_URL;

  const [doctors, setDoctors] = useState([]);
  const [token, setTokenState] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [userData, setUserData] = useState(null);

  const logout = useCallback(async () => {
    try {
      await signOut(auth);
    } catch {
      // ignore sign-out error
    } finally {
      localStorage.removeItem("token");
      setTokenState(null);
      setUserData(null);
    }
  }, []);

  const setToken = useCallback(
    (next) => {
      if (!next) {
        logout();
      } else {
        setTokenState(next);
      }
    },
    [logout]
  );

  useEffect(() => {
    // Clean up legacy JWT key if present from pre-migration sessions.
    localStorage.removeItem("token");
    setUnauthorizedHandler(() => {
      logout();
    });
  }, [logout]);

  const getDoctorsData = useCallback(async () => {
    try {
      const { data } = await apiClient.get("/api/doctor/list");
      if (data.success) {
        setDoctors(data.doctors);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(apiErrorMessage(error));
    }
  }, []);

  const loadUserProfileData = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const { data } = await apiClient.post("/api/user/get-profile", {});
      if (data.success) {
        setUserData(data.userData);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      if (error?.response?.status !== 401 && error?.response?.status !== 403) {
        toast.error(apiErrorMessage(error));
      }
    }
  }, []);

  useEffect(() => {
    getDoctorsData();
  }, [getDoctorsData]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setTokenState(null);
        setUserData(null);
        setAuthLoading(false);
        return;
      }

      try {
        let tokenResult = await firebaseUser.getIdTokenResult();
        let role = tokenResult.claims?.role;

        // Block staff accounts from signing into the patient app.
        if (role === "admin" || role === "doctor") {
          toast.error("Please use the Admin/Doctor portal for staff accounts.");
          await signOut(auth);
          setTokenState(null);
          setUserData(null);
          setAuthLoading(false);
          return;
        }

        // First-time Firebase Auth user (or fresh registration): sync Firestore
        // profile and assign `{ role: "patient" }` custom claim, then refresh token.
        if (role !== "patient") {
          const { data } = await apiClient.post(
            "/api/user/sync-profile",
            { name: firebaseUser.displayName || "" },
            { headers: { Authorization: `Bearer ${tokenResult.token}` } }
          );
          const refreshedToken = await firebaseUser.getIdToken(true);
          setTokenState(refreshedToken);
          if (data?.success && data.userData) {
            setUserData(data.userData);
          } else {
            await loadUserProfileData();
          }
          setAuthLoading(false);
          return;
        }

        setTokenState(tokenResult.token);
        await loadUserProfileData();
      } catch (error) {
        if (error?.response?.status === 403) {
          toast.error(apiErrorMessage(error));
          await signOut(auth);
          setTokenState(null);
          setUserData(null);
        }
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, [loadUserProfileData]);

  const value = {
    doctors,
    getDoctorsData,
    currencySymbol,
    token,
    setToken,
    authLoading,
    logout,
    backendUrl,
    userData,
    setUserData,
    loadUserProfileData,
  };

  return (
    <AppContext.Provider value={value}>{props.children}</AppContext.Provider>
  );
};

export default AppContextProvider;
