import React, { useEffect, useRef, useContext, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AppContext } from "../context/AppContext";
import { toast } from "react-hot-toast";
import apiClient, { apiErrorMessage } from "../utils/apiClient";

const PaymentSuccess = () => {
  const { getDoctorsData, authLoading, token } = useContext(AppContext);
  const [params] = useSearchParams();
  const appointmentId = params.get("appointmentId") || "";
  const orderId = params.get("orderId") || "";
  const reference = params.get("reference") || params.get("transactionId") || "";
  const navigate = useNavigate();

  const hasRun = useRef(false);
  const [status, setStatus] = useState("verifying");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (authLoading || !token) return;
    if (hasRun.current) return;
    hasRun.current = true;

    if (!appointmentId && !orderId && !reference) {
      setStatus("error");
      setErrorMsg("Missing payment reference.");
      return;
    }

    const verifyPayment = async () => {
      try {
        const { data } = await apiClient.post("/api/user/verify-payment", {
          appointmentId,
          orderId,
          reference,
        });

        if (data.success) {
          setStatus("success");
          toast.success("Payment Successful!");
          getDoctorsData?.();
          setTimeout(() => navigate("/my-appointments"), 800);
        } else {
          setStatus("error");
          setErrorMsg(data.message || "Payment could not be verified.");
          toast.error(data.message || "Payment could not be verified.");
        }
      } catch (error) {
        const msg = apiErrorMessage(error, "Payment verification failed");
        setStatus("error");
        setErrorMsg(msg);
        toast.error(msg);
      }
    };

    verifyPayment();
  }, [
    authLoading,
    token,
    appointmentId,
    orderId,
    reference,
    navigate,
    getDoctorsData,
  ]);

  return (
    <div className="p-6 text-center">
      {status === "verifying" && (
        <>
          <h2 className="text-xl font-semibold">Verifying Payment...</h2>
          <p className="text-gray-500 mt-2">
            Please wait while we confirm your transaction.
          </p>
        </>
      )}

      {status === "success" && (
        <>
          <h2 className="text-xl font-semibold text-green-600">
            Payment Verified!
          </h2>
          <p className="text-gray-500 mt-2">
            Redirecting you to your appointments...
          </p>
        </>
      )}

      {status === "error" && (
        <>
          <h2 className="text-xl font-semibold text-red-600">
            Payment Verification Failed
          </h2>
          <p className="text-gray-500 mt-2">{errorMsg}</p>
          <button
            onClick={() => navigate("/my-appointments")}
            className="mt-4 bg-primary text-white text-sm px-6 py-2 rounded-full cursor-pointer"
          >
            Back to My Appointments
          </button>
        </>
      )}
    </div>
  );
};

export default PaymentSuccess;
