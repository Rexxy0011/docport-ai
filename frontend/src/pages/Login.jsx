import React, { useState, useContext, useEffect } from "react";
import { AppContext } from "../context/AppContext";
import { toast } from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import apiClient, { apiErrorMessage } from "../utils/apiClient";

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
    subtitle: "Enter your email to receive a 6-digit reset code",
    button: "Send Reset Code",
  },
  reset: {
    title: "Reset Password",
    subtitle: "Enter the 6-digit code and your new password",
    button: "Reset Password",
  },
};

const Login = () => {
  const { token, setToken } = useContext(AppContext);
  const navigate = useNavigate();

  // "login" | "register" | "forgot" | "reset"
  const [state, setState] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [devOtp, setDevOtp] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const onSubmitHandler = async (event) => {
    event.preventDefault();

    try {
      if (state === "forgot") {
        const { data } = await apiClient.post("/api/user/forgot-password", {
          email,
        });
        if (data.success) {
          toast.success(data.message);
          setDevOtp(data.devOtp || "");
          setOtp("");
          setPassword("");
          setState("reset");
        } else {
          toast.error(data.message);
        }
        return;
      }

      if (state === "reset") {
        const { data } = await apiClient.post("/api/user/reset-password", {
          email,
          otp,
          newPassword: password,
        });
        if (data.success) {
          toast.success(data.message);
          setOtp("");
          setDevOtp("");
          setPassword("");
          setState("login");
        } else {
          toast.error(data.message);
        }
        return;
      }

      const endpoint =
        state === "register" ? "/api/user/register" : "/api/user/login";
      const payload =
        state === "register" ? { name, password, email } : { email, password };

      const { data } = await apiClient.post(endpoint, payload);

      if (data.success) {
        setToken(data.token);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(apiErrorMessage(error));
    }
  };

  useEffect(() => {
    if (token) {
      navigate("/");
    }
  }, [token, navigate]);

  const { title, subtitle, button } = HEADINGS[state];

  const switchToLogin = () => {
    setOtp("");
    setDevOtp("");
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
            className={`border border-zinc-300 rounded w-full p-2 mt-1 ${
              state === "reset" ? "bg-zinc-100 text-zinc-500 cursor-not-allowed" : ""
            }`}
            type="email"
            onChange={(e) => setEmail(e.target.value)}
            value={email}
            disabled={state === "reset"}
            required
          />
        </div>

        {state === "reset" && devOtp && (
          <div className="w-full bg-amber-50 border border-amber-300 text-amber-800 rounded p-2.5 text-xs">
            Dev reset code:{" "}
            <span className="font-mono font-semibold text-sm tracking-widest">
              {devOtp}
            </span>
          </div>
        )}

        {state === "reset" && (
          <div className="w-full">
            <p>6-Digit Code</p>
            <input
              className="border border-zinc-300 rounded w-full p-2 mt-1 tracking-widest font-mono"
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="123456"
              onChange={(e) => setOtp(e.target.value)}
              value={otp}
              required
            />
          </div>
        )}

        {state !== "forgot" && (
          <div className="w-full">
            <p>{state === "reset" ? "New Password" : "Password"}</p>
            <div className="relative mt-1">
              <input
                className="border border-zinc-300 rounded w-full p-2 pr-10"
                type={showPassword ? "text" : "password"}
                onChange={(e) => setPassword(e.target.value)}
                value={password}
                required
                minLength={state === "reset" ? 6 : 8}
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
          className="bg-primary text-white w-full py-2 rounded-md text-base cursor-pointer"
        >
          {button}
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

        {(state === "forgot" || state === "reset") && (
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
