import React, { useContext, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import { AppContext } from "../context/AppContext";
import apiClient, { apiErrorMessage } from "../utils/apiClient";

const MONTHS = [
  "",
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const formatSlotDate = (slotDate) => {
  if (!slotDate) return "";
  const parts = String(slotDate).split("-");
  if (parts.length !== 3) return slotDate;
  return `${parts[2]} ${MONTHS[Number(parts[1])] || parts[1]} ${parts[0]}`;
};

const formatCountdown = (ms) => {
  if (ms <= 0) return "Expired";
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
};

const loadSquareSdk = (environment) => {
  const src =
    environment === "production"
      ? "https://web.squarecdn.com/v1/square.js"
      : "https://sandbox.web.squarecdn.com/v1/square.js";

  return new Promise((resolve, reject) => {
    if (window.Square) {
      resolve(window.Square);
      return;
    }

    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve(window.Square));
      existing.addEventListener("error", () =>
        reject(new Error("Could not load Square card form"))
      );
      return;
    }

    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve(window.Square);
    script.onerror = () => reject(new Error("Could not load Square card form"));
    document.head.appendChild(script);
  });
};

const Checkout = () => {
  const { appointmentId } = useParams();
  const navigate = useNavigate();
  const { token, currencySymbol, getDoctorsData } = useContext(AppContext);

  const [appointment, setAppointment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cardReady, setCardReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [configError, setConfigError] = useState("");
  const [paidResult, setPaidResult] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  const cardRef = useRef(null);
  const cardContainerRef = useRef(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!token || !appointmentId) return;

    let cancelled = false;
    let mountedCard = null;

    const setupCheckout = async () => {
      try {
        setLoading(true);
        setConfigError("");

        const [apptsRes, configRes] = await Promise.all([
          apiClient.get("/api/user/appointments"),
          apiClient.get("/api/user/payment-config"),
        ]);

        if (cancelled) return;

        const matched = (apptsRes.data?.appointments || []).find(
          (item) => String(item._id || item.id) === String(appointmentId)
        );

        if (!matched) {
          setConfigError("We could not find that appointment.");
          setLoading(false);
          return;
        }

        setAppointment(matched);

        if (matched.payment) {
          setPaidResult({
            paymentId: matched.squarePaymentId || "",
            receiptUrl: matched.squareReceiptUrl || "",
          });
          setLoading(false);
          return;
        }

        if (matched.cancelled) {
          setConfigError("This appointment has already been cancelled.");
          setLoading(false);
          return;
        }

        const { applicationId, locationId, environment } = configRes.data || {};
        if (!applicationId || !locationId) {
          setConfigError(
            "Online card checkout is not configured yet. Please pay at the clinic or try again shortly."
          );
          setLoading(false);
          return;
        }

        setLoading(false);

        const Square = await loadSquareSdk(environment);
        if (cancelled || !Square || !cardContainerRef.current) return;

        cardContainerRef.current.innerHTML = "";
        const payments = Square.payments(applicationId, locationId);
        const card = await payments.card();
        if (cancelled) {
          await card.destroy();
          return;
        }
        await card.attach(cardContainerRef.current);
        mountedCard = card;
        cardRef.current = card;
        setCardReady(true);
      } catch (error) {
        if (!cancelled) {
          setConfigError(
            apiErrorMessage(error, "Unable to load secure card checkout.")
          );
          setLoading(false);
        }
      }
    };

    setupCheckout();

    return () => {
      cancelled = true;
      setCardReady(false);
      cardRef.current = null;
      if (mountedCard) {
        mountedCard.destroy().catch(() => {});
      }
    };
  }, [token, appointmentId]);

  const expiryMs = appointment?.paymentExpiresAt
    ? new Date(appointment.paymentExpiresAt).getTime() - now
    : null;
  const isExpired = expiryMs !== null && expiryMs <= 0 && !paidResult;

  const handlePaySubmit = async (event) => {
    event.preventDefault();
    if (!cardRef.current || submitting || isExpired) return;

    try {
      setSubmitting(true);
      const tokenResult = await cardRef.current.tokenize();

      if (tokenResult.status !== "OK") {
        const msg =
          tokenResult.errors?.[0]?.message ||
          "Please check your card details and postcode.";
        toast.error(msg);
        setSubmitting(false);
        return;
      }

      const { data } = await apiClient.post("/api/user/process-payment", {
        appointmentId,
        sourceId: tokenResult.token,
      });

      if (data.success) {
        toast.success("Payment confirmed!");
        setPaidResult({
          paymentId: data.paymentId || "",
          receiptUrl: data.receiptUrl || "",
        });
        getDoctorsData?.();
      } else {
        toast.error(data.message || "Payment could not be completed");
      }
    } catch (error) {
      toast.error(apiErrorMessage(error, "Payment could not be completed"));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto py-16 text-center text-gray-600">
        Loading secure checkout...
      </div>
    );
  }

  if (paidResult && appointment) {
    return (
      <div className="max-w-xl mx-auto my-12 bg-white border border-gray-200 rounded-2xl p-8 text-center shadow-sm">
        <div className="w-14 h-14 mx-auto rounded-full bg-green-50 text-green-600 flex items-center justify-center text-2xl font-semibold">
          ✓
        </div>
        <h1 className="text-2xl font-semibold text-gray-900 mt-4">
          Payment Confirmed
        </h1>
        <p className="text-gray-600 mt-2">
          Your appointment with{" "}
          <span className="font-medium text-gray-900">
            {appointment.docData?.name}
          </span>{" "}
          is confirmed for {formatSlotDate(appointment.slotDate)} at{" "}
          {appointment.slotTime}.
        </p>

        <div className="mt-6 bg-gray-50 rounded-xl p-4 text-sm text-left space-y-2 border border-gray-100">
          <div className="flex justify-between">
            <span className="text-gray-500">Amount paid</span>
            <span className="font-semibold text-gray-900">
              {currencySymbol}
              {Number(appointment.amount || 0).toLocaleString()}
            </span>
          </div>
          {paidResult.paymentId && (
            <div className="flex justify-between gap-4">
              <span className="text-gray-500">Reference</span>
              <span className="font-mono text-xs text-gray-700 truncate">
                {paidResult.paymentId}
              </span>
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
          <button
            type="button"
            onClick={() => navigate("/my-appointments")}
            className="bg-primary text-gray-900 font-medium px-6 py-2.5 rounded-full cursor-pointer hover:opacity-95 transition"
          >
            View My Appointments
          </button>
          {paidResult.receiptUrl && (
            <a
              href={paidResult.receiptUrl}
              target="_blank"
              rel="noreferrer"
              className="border border-gray-300 text-gray-700 font-medium px-6 py-2.5 rounded-full hover:bg-gray-50 transition"
            >
              View Square Receipt
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto my-8">
      <button
        type="button"
        onClick={() => navigate("/my-appointments")}
        className="text-sm text-gray-600 hover:text-gray-900 mb-6 inline-flex items-center gap-1 cursor-pointer"
      >
        ← Back to My Appointments
      </button>

      <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
        {appointment && (
          <div className="md:col-span-2 bg-white border border-gray-200 rounded-2xl p-6 h-fit">
            <p className="text-xs uppercase tracking-wider text-gray-500 font-medium">
              Appointment Summary
            </p>

            <div className="flex items-center gap-4 mt-4">
              <img
                src={appointment.docData?.image}
                alt={appointment.docData?.name || "Doctor"}
                className="w-16 h-16 rounded-xl object-cover object-top bg-indigo-50"
              />
              <div>
                <p className="font-semibold text-gray-900">
                  {appointment.docData?.name}
                </p>
                <p className="text-sm text-gray-600">
                  {appointment.docData?.speciality}
                </p>
              </div>
            </div>

            <div className="mt-5 pt-5 border-t border-gray-100 space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Date</span>
                <span className="font-medium text-gray-900">
                  {formatSlotDate(appointment.slotDate)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Time</span>
                <span className="font-medium text-gray-900">
                  {appointment.slotTime}
                </span>
              </div>
              {appointment.docData?.address?.line1 && (
                <div>
                  <p className="text-gray-500">Clinic</p>
                  <p className="text-gray-800 mt-0.5">
                    {appointment.docData.address.line1}
                  </p>
                  <p className="text-gray-600">
                    {appointment.docData.address.line2}
                  </p>
                </div>
              )}
            </div>

            <div className="mt-5 pt-5 border-t border-gray-200 flex items-center justify-between">
              <span className="text-gray-700 font-medium">Total due</span>
              <span className="text-2xl font-semibold text-gray-900">
                {currencySymbol}
                {Number(appointment.amount || 0).toLocaleString()}
              </span>
            </div>

            {expiryMs !== null && (
              <div
                className={`mt-4 text-xs px-3 py-2 rounded-lg border ${
                  isExpired
                    ? "bg-red-50 border-red-200 text-red-700"
                    : "bg-amber-50 border-amber-200 text-amber-800"
                }`}
              >
                {isExpired
                  ? "This 15-minute slot hold has expired. Please book a fresh slot."
                  : `Slot reserved for ${formatCountdown(expiryMs)}`}
              </div>
            )}
          </div>
        )}

        <div className="md:col-span-3 bg-white border border-gray-200 rounded-2xl p-6 sm:p-8">
          <h1 className="text-xl font-semibold text-gray-900">
            Secure Card Checkout
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Enter your debit or credit card details to confirm your consultation.
          </p>

          {configError ? (
            <div className="mt-6 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl p-4">
              {configError}
            </div>
          ) : (
            <form onSubmit={handlePaySubmit} className="mt-6">
              <div
                id="square-card-container"
                ref={cardContainerRef}
                className="min-h-[96px]"
              />

              {!cardReady && (
                <p className="text-xs text-gray-500 mt-2">
                  Connecting to Square secure card fields...
                </p>
              )}

              <button
                type="submit"
                disabled={!cardReady || submitting || isExpired}
                className="w-full mt-6 bg-gray-900 text-white font-medium py-3.5 rounded-full hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
              >
                {submitting
                  ? "Processing payment..."
                  : `Pay ${currencySymbol}${Number(appointment?.amount || 0).toLocaleString()}`}
              </button>

              <p className="text-xs text-gray-500 text-center mt-4">
                Encrypted card processing powered by Square. Your card details
                never touch DocPort servers.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default Checkout;
