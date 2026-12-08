import React, { useContext, useState } from "react";
import {
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { AdminContext } from "../context/AdminContext";
import { toast } from "react-hot-toast";
import { DoctorContext } from "../context/DoctorContext";
import { useNavigate } from "react-router-dom";
import { auth, firebaseAuthErrorMessage } from "../config/firebase";

const Login = () => {
  const [state, setState] = useState("Admin");
  const [forgotMode, setForgotMode] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const navigate = useNavigate();

  const { setDToken } = useContext(DoctorContext);
  const { setAToken } = useContext(AdminContext);

  const onSubmitHandler = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);

    try {
      const cleanEmail = email.trim().toLowerCase();

      if (forgotMode) {
        await sendPasswordResetEmail(auth, cleanEmail);
        toast.success(
          "Password reset email sent! Check your inbox (and spam folder)."
        );
        setPassword("");
        setForgotMode(false);
        return;
      }

      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      const tokenResult = await cred.user.getIdTokenResult(true);
      const role = tokenResult.claims?.role;

      if (state === "Admin") {
        if (role !== "admin") {
          await signOut(auth);
          toast.error("This account does not have Admin access.");
          return;
        }
        setAToken(tokenResult.token);
        navigate("/admin-dashboard");
      } else {
        if (role !== "doctor") {
          await signOut(auth);
          toast.error("This account does not have Doctor access.");
          return;
        }
        setDToken(tokenResult.token);
        navigate("/doctor-dashboard");
      }
    } catch (error) {
      toast.error(firebaseAuthErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={onSubmitHandler} className="min-h-[80vh] flex items-center">
      <div className="flex flex-col gap-3 m-auto items-start p-8 min-w-[340px] sm:min-w-96 border rounded-xl text-[#5E5E5E] text-sm shadow-lg">
        <p className="text-2xl font-semibold m-auto">
          {forgotMode ? (
            <>
              <span className="text-primary">Reset</span> Password
            </>
          ) : (
            <>
              <span className="text-primary">{state}</span> Login
            </>
          )}
        </p>

        <div className="w-full">
          <p>Email</p>
          <input
            onChange={(e) => setEmail(e.target.value)}
            value={email}
            className="border border-[#DADADA] rounded w-full p-2 mt-1"
            type="email"
            required
          />
        </div>

        {!forgotMode && (
          <div className="w-full">
            <p>Password</p>
            <div className="relative mt-1">
              <input
                onChange={(e) => setPassword(e.target.value)}
                value={password}
                className="border border-[#DADADA] rounded w-full p-2 pr-10"
                type={showPassword ? "text" : "password"}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 cursor-pointer"
              >
                {showPassword ? (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
                    <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
                    <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
                    <path d="m2 2 20 20" />
                  </svg>
                ) : (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
            <p className="text-right mt-1">
              <span
                onClick={() => {
                  setPassword("");
                  setForgotMode(true);
                }}
                className="text-primary underline cursor-pointer text-xs"
              >
                Forgot password?
              </span>
            </p>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="bg-primary text-white w-full py-2 rounded-md text-base cursor-pointer disabled:opacity-60"
        >
          {submitting
            ? "Please wait..."
            : forgotMode
              ? "Send Reset Email"
              : "Login"}
        </button>

        {forgotMode ? (
          <p>
            Back to{" "}
            <span
              className="text-primary underline cursor-pointer"
              onClick={() => setForgotMode(false)}
            >
              Login
            </span>
          </p>
        ) : state === "Admin" ? (
          <p>
            Doctor Login?{" "}
            <span
              className="text-primary cursor-pointer"
              onClick={() => setState("Doctor")}
            >
              Click here
            </span>
          </p>
        ) : (
          <p>
            Admin Login?{" "}
            <span
              className="text-primary cursor-pointer"
              onClick={() => setState("Admin")}
            >
              Click here
            </span>
          </p>
        )}
      </div>
    </form>
  );
};

export default Login;
