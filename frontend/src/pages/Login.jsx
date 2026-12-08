import React, { useState, useContext, useEffect } from "react";
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import { AppContext } from "../context/AppContext";
import { toast } from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { auth, firebaseAuthErrorMessage } from "../config/firebase";
import apiClient from "../utils/apiClient";

const HEADINGS = {
  login: {
    title: "Login",
    subtitle: "Log in to book an appointment",
    button: "Login",
  },
  register: {
    title: "Create Account",
    subtitle: "Sign up to book an appointment",
    button: "Create Account",
  },
  forgot: {
    title: "Forgot Password",
    subtitle: "Enter your email to receive a password reset link",
    button: "Send Reset Email",
  },
};

const Login = () => {
  const { token, setToken, setUserData, loadUserProfileData } =
    useContext(AppContext);
  const navigate = useNavigate();

  // "login" | "register" | "forgot"
  const [state, setState] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const onSubmitHandler = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);

    try {
      const cleanEmail = email.trim();

      if (state === "forgot") {
        await sendPasswordResetEmail(auth, cleanEmail);
        toast.success(
          "Password reset email sent! Check your inbox (and spam folder)."
        );
        setPassword("");
        setState("login");
        return;
      }

      if (state === "register") {
        const cleanName = name.trim();
        const cred = await createUserWithEmailAndPassword(
          auth,
          cleanEmail,
          password
        );
        if (cleanName) {
          await updateProfile(cred.user, { displayName: cleanName });
        }

        const initialToken = await cred.user.getIdToken();
        const { data } = await apiClient.post(
          "/api/user/sync-profile",
          { name: cleanName },
          { headers: { Authorization: `Bearer ${initialToken}` } }
        );

        const refreshedToken = await cred.user.getIdToken(true);
        setToken(refreshedToken);
        if (data?.success && data.userData) {
          setUserData(data.userData);
        } else {
          await loadUserProfileData();
        }
        toast.success("Account created successfully");
        return;
      }

      // Login
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      const tokenResult = await cred.user.getIdTokenResult();
      const role = tokenResult.claims?.role;

      if (role === "admin" || role === "doctor") {
        await signOut(auth);
        toast.error("Please use the Admin/Doctor portal for staff accounts.");
        return;
      }

      if (role !== "patient") {
        const { data } = await apiClient.post(
          "/api/user/sync-profile",
          { name: cred.user.displayName || "" },
          { headers: { Authorization: `Bearer ${tokenResult.token}` } }
        );
        const refreshedToken = await cred.user.getIdToken(true);
        setToken(refreshedToken);
        if (data?.success && data.userData) {
          setUserData(data.userData);
        }
      } else {
        setToken(tokenResult.token);
      }
    } catch (error) {
      toast.error(firebaseAuthErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (token) {
      navigate("/");
    }
  }, [token, navigate]);

  const { title, subtitle, button } = HEADINGS[state];

  const switchToLogin = () => {
    setPassword("");
    setState("login");
  };

  return (
    <form onSubmit={onSubmitHandler} className="min-h-[80vh] flex items-center">
      <div className="flex flex-col gap-3 m-auto items-start p-8 min-w-[340px] sm:min-w-96 border rounded-xl text-zinc-600 text-sm shadow-lg">
        <p className="text-2xl font-semibold">{title}</p>
        <p className="text-gray-500 text-sm mt-1 tracking-wide">{subtitle}</p>

        {state === "register" && (
          <div className="w-full">
            <p>Full Name</p>
            <input
              className="border border-zinc-300 rounded w-full p-2 mt-1"
              type="text"
              onChange={(e) => setName(e.target.value)}
              value={name}
              required
            />
          </div>
        )}

        <div className="w-full">
          <p>Email</p>
          <input
            className="border border-zinc-300 rounded w-full p-2 mt-1"
            type="email"
            onChange={(e) => setEmail(e.target.value)}
            value={email}
            required
          />
        </div>

        {state !== "forgot" && (
          <div className="w-full">
            <p>Password</p>
            <div className="relative mt-1">
              <input
                className="border border-zinc-300 rounded w-full p-2 pr-10"
                type={showPassword ? "text" : "password"}
                onChange={(e) => setPassword(e.target.value)}
                value={password}
                required
                minLength={state === "register" ? 8 : 6}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-700 cursor-pointer"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {state === "login" && (
              <p className="text-right mt-1">
                <span
                  onClick={() => {
                    setPassword("");
                    setState("forgot");
                  }}
                  className="text-primary underline cursor-pointer text-xs"
                >
                  Forgot password?
                </span>
              </p>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="bg-primary text-white w-full py-2 rounded-md text-base cursor-pointer disabled:opacity-60"
        >
          {submitting ? "Please wait..." : button}
        </button>

        {state === "register" && (
          <p>
            Already have an account?{" "}
            <span
              onClick={switchToLogin}
              className="text-primary underline cursor-pointer"
            >
              Login
            </span>
          </p>
        )}

        {state === "login" && (
          <p>
            <span
              onClick={() => setState("register")}
              className="text-primary underline cursor-pointer"
            >
              Click
            </span>{" "}
            here to create a new Account
          </p>
        )}

        {state === "forgot" && (
          <p>
            Remembered your password?{" "}
            <span
              onClick={switchToLogin}
              className="text-primary underline cursor-pointer"
            >
              Back to login
            </span>
          </p>
        )}
      </div>
    </form>
  );
};

export default Login;
