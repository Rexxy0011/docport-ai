import React, { useContext, useState } from "react";
import {
  browserLocalPersistence,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { AdminContext } from "../context/AdminContext";
import { toast } from "react-hot-toast";
import { DoctorContext } from "../context/DoctorContext";
import { useNavigate } from "react-router-dom";
import { auth, firebaseAuthErrorMessage } from "../config/firebase";
import { assets } from "../assets/assets";

const Login = () => {
  const [state, setState] = useState("Doctor");
  const [forgotMode, setForgotMode] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [demoLoadingRole, setDemoLoadingRole] = useState("");

  const navigate = useNavigate();

  const { setDToken, setIsDemoDoctor, loginAsDemoDoctor } =
    useContext(DoctorContext);
  const { setAToken, setIsDemoAdmin, loginAsDemoAdmin } =
    useContext(AdminContext);

  const busy = submitting || Boolean(demoLoadingRole);

  const onSubmitHandler = async (event) => {
    event.preventDefault();
    if (busy) return;
    setSubmitting(true);

    try {
      const cleanEmail = email.trim().toLowerCase();

      if (forgotMode) {
        if (
          cleanEmail.startsWith("demo-admin@") ||
          cleanEmail.startsWith("demo-doctor@")
        ) {
          toast("Password reset is disabled for demo accounts.", {
            id: "demo-read-only",
            icon: "🔒",
          });
          return;
        }
        await sendPasswordResetEmail(auth, cleanEmail);
        toast.success(
          "Password reset email sent. Check your inbox and spam folder."
        );
        setPassword("");
        setForgotMode(false);
        return;
      }

      await setPersistence(auth, browserLocalPersistence);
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
        setIsDemoAdmin(Boolean(tokenResult.claims?.isDemo));
        navigate("/admin-dashboard");
      } else {
        if (role !== "doctor") {
          await signOut(auth);
          toast.error("This account does not have Clinician access.");
          return;
        }
        setDToken(tokenResult.token);
        setIsDemoDoctor(Boolean(tokenResult.claims?.isDemo));
        navigate("/doctor-dashboard");
      }
    } catch (error) {
      toast.error(firebaseAuthErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoAdminLogin = async () => {
    if (busy) return;
    setDemoLoadingRole("admin");

    try {
      await loginAsDemoAdmin();
      toast("Signed in to Demo Admin Mode (Read-Only).", {
        id: "demo-signin",
        icon: "🔒",
      });
      navigate("/admin-dashboard");
    } catch (error) {
      toast.error(
        firebaseAuthErrorMessage(error, "Unable to sign in to Demo Admin.")
      );
    } finally {
      setDemoLoadingRole("");
    }
  };

  const handleDemoDoctorLogin = async () => {
    if (busy) return;
    setDemoLoadingRole("doctor");

    try {
      await loginAsDemoDoctor();
      toast("Signed in to Demo Clinician Mode (Read-Only).", {
        id: "demo-signin",
        icon: "🔒",
      });
      navigate("/doctor-dashboard");
    } catch (error) {
      toast.error(
        firebaseAuthErrorMessage(error, "Unable to sign in to Demo Clinician.")
      );
    } finally {
      setDemoLoadingRole("");
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-slate-50 px-4 py-12 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 h-72 w-[38rem] rounded-full bg-[#a2ccda]/30 blur-3xl"
      />

      <div className="relative w-full max-w-md">
        <div className="flex flex-col items-center text-center mb-7">
          <img
            src={assets.admin_logo}
            alt="DocPort"
            className="h-10 w-auto object-contain mb-3"
          />
          <p className="text-xs font-medium uppercase tracking-widest text-slate-400">
            Clinic & Clinician Workspace
          </p>
        </div>

        <form
          onSubmit={onSubmitHandler}
          className="rounded-2xl border border-slate-200/80 bg-white p-7 sm:p-8 shadow-[0_8px_30px_rgba(15,23,42,0.06)]"
        >
          {!forgotMode && (
            <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setState("Doctor")}
                className={`rounded-lg py-2 text-xs font-semibold transition ${
                  state === "Doctor"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                Clinician
              </button>
              <button
                type="button"
                onClick={() => setState("Admin")}
                className={`rounded-lg py-2 text-xs font-semibold transition ${
                  state === "Admin"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                Admin
              </button>
            </div>
          )}

          <div className="mb-6">
            <h1 className="text-xl font-semibold text-slate-900">
              {forgotMode
                ? "Reset your password"
                : state === "Admin"
                  ? "Admin sign in"
                  : "Clinician sign in"}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {forgotMode
                ? "Enter your clinic email and we will send you a reset link."
                : state === "Admin"
                  ? "Manage clinicians, bookings, and clinic operations."
                  : "View upcoming consultations, AI call briefs, and clinic availability."}
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Work email
              </label>
              <input
                id="login-email"
                onChange={(e) => setEmail(e.target.value)}
                value={email}
                placeholder={
                  state === "Admin"
                    ? "admin@docport.com"
                    : "clinician@docport.co.uk"
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                type="email"
                required
              />
            </div>

            {!forgotMode && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setPassword("");
                      setForgotMode(true);
                    }}
                    className="text-xs font-medium text-sky-700 hover:text-sky-900 transition"
                  >
                    Forgot password?
                  </button>
                </div>

                <div className="relative">
                  <input
                    id="login-password"
                    onChange={(e) => setPassword(e.target.value)}
                    value={password}
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 pr-11 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                    type={showPassword ? "text" : "password"}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700 transition"
                  >
                    {showPassword ? (
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="17"
                        height="17"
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
                        width="17"
                        height="17"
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
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="mt-2 w-full rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-60"
            >
              {submitting
                ? "Please wait..."
                : forgotMode
                  ? "Send reset link"
                  : `Sign in as ${state === "Admin" ? "Admin" : "Clinician"}`}
            </button>

            {forgotMode ? (
              <button
                type="button"
                onClick={() => setForgotMode(false)}
                className="w-full rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
              >
                Back to sign in
              </button>
            ) : (
              <div className="pt-2">
                <div className="relative flex items-center py-2">
                  <div className="flex-grow border-t border-slate-200" />
                  <span className="mx-3 shrink text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Recruiter Preview
                  </span>
                  <div className="flex-grow border-t border-slate-200" />
                </div>

                <div className="mt-1 space-y-2">
                  <button
                    type="button"
                    onClick={handleDemoDoctorLogin}
                    disabled={busy}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-2.5 text-sm font-semibold text-sky-900 transition hover:border-sky-300 hover:bg-sky-50 disabled:opacity-60"
                  >
                    {demoLoadingRole === "doctor" ? (
                      <>
                        <span className="h-4 w-4 rounded-full border-2 border-sky-300 border-t-sky-900 animate-spin" />
                        <span>Signing in to Demo Clinician...</span>
                      </>
                    ) : (
                      <>
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="15"
                          height="15"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6 6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3" />
                          <path d="M8 15v1a6 6 0 0 0 6 6 6 6 0 0 0 6-6v-4" />
                          <circle cx="20" cy="10" r="2" />
                        </svg>
                        <span>Try Demo Clinician (Read-Only)</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleDemoAdminLogin}
                    disabled={busy}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:border-slate-300 hover:bg-slate-100 disabled:opacity-60"
                  >
                    {demoLoadingRole === "admin" ? (
                      <>
                        <span className="h-4 w-4 rounded-full border-2 border-slate-300 border-t-slate-800 animate-spin" />
                        <span>Signing in to Demo Admin...</span>
                      </>
                    ) : (
                      <>
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="15"
                          height="15"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <rect
                            width="18"
                            height="11"
                            x="3"
                            y="11"
                            rx="2"
                            ry="2"
                          />
                          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                        </svg>
                        <span>Try Demo Admin (Read-Only)</span>
                      </>
                    )}
                  </button>
                </div>

                <p className="mt-2 text-center text-[11px] text-slate-400">
                  1-click sandboxed tours. Edits, uploads, and deletions are disabled.
                </p>
              </div>
            )}
          </div>
        </form>

        <p className="mt-6 text-center text-xs text-slate-400">
          Looking to book an appointment?{" "}
          <a
            href="https://docport-ai-web.vercel.app"
            target="_blank"
            rel="noreferrer"
            className="font-medium text-slate-600 underline decoration-slate-300 underline-offset-2 hover:text-slate-900"
          >
            Return to DocPort patient site
          </a>
        </p>
      </div>
    </div>
  );
};

export default Login;
