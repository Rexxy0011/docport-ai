import React, { useEffect, useState } from "react";

const URGENCY_STYLES = {
  high: "bg-red-100 text-red-700 border-red-200",
  medium: "bg-amber-100 text-amber-700 border-amber-200",
  low: "bg-emerald-100 text-emerald-700 border-emerald-200",
};

const AppointmentCallDrawer = ({
  appointment,
  onClose,
  slotDateFormat,
  calculateAge,
  currency,
  onCancel,
  onComplete,
  showDoctor = false,
}) => {
  const [showTranscript, setShowTranscript] = useState(false);

  useEffect(() => {
    setShowTranscript(false);
  }, [appointment?._id]);

  useEffect(() => {
    if (!appointment) return;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [appointment, onClose]);

  if (!appointment) return null;

  const isVoice = appointment.bookedVia === "voice";
  const summary = appointment.intakeSummary || {};
  const hasSummary = Boolean(
    summary.chiefComplaint ||
      (Array.isArray(summary.symptoms) && summary.symptoms.length > 0) ||
      summary.duration ||
      summary.notes
  );
  const urgencyKey = String(summary.urgency || "").toLowerCase();
  const urgencyClass =
    URGENCY_STYLES[urgencyKey] || "bg-gray-100 text-gray-600 border-gray-200";
  const symptomsText = Array.isArray(summary.symptoms)
    ? summary.symptoms.filter(Boolean).join(", ")
    : "";
  const addressParts = [
    appointment.userData?.address?.line1,
    appointment.userData?.address?.line2,
  ].filter(Boolean);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
      onClick={onClose}
    >
      <div
        className="relative flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b px-6 py-4">
          <div className="flex items-center gap-3">
            <img
              className="h-12 w-12 rounded-full object-cover bg-gray-100"
              src={appointment.userData?.image || "/default-user.png"}
              alt={appointment.userData?.name || "Patient"}
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold text-gray-800">
                  {appointment.userData?.name || "Unknown Patient"}
                </h2>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                    isVoice
                      ? "border-violet-200 bg-violet-100 text-violet-700"
                      : "border-gray-200 bg-gray-100 text-gray-600"
                  }`}
                >
                  {isVoice ? "Voice AI" : "Web"}
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                {slotDateFormat(appointment.slotDate)} at {appointment.slotTime}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 cursor-pointer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6 text-sm text-gray-700">
          <section className="rounded-lg border border-gray-200 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                Patient & Booking Details
              </p>
              {appointment.cancelled ? (
                <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-600">
                  Cancelled
                </span>
              ) : appointment.isCompleted ? (
                <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-600">
                  Completed
                </span>
              ) : (
                <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-600">
                  Upcoming
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-1 text-xs">
              <div>
                <p className="text-gray-400">Email</p>
                <p className="font-medium text-gray-700 break-all">
                  {appointment.userData?.email || "—"}
                </p>
              </div>
              <div>
                <p className="text-gray-400">Phone</p>
                <p className="font-medium text-gray-700">
                  {appointment.userData?.phone &&
                  appointment.userData.phone !== "000000000"
                    ? appointment.userData.phone
                    : "—"}
                </p>
              </div>
              <div>
                <p className="text-gray-400">Age / Gender</p>
                <p className="font-medium text-gray-700">
                  {calculateAge(appointment.userData?.dob) || "—"} /{" "}
                  {appointment.userData?.gender || "—"}
                </p>
              </div>
              <div>
                <p className="text-gray-400">Fee & Payment</p>
                <p className="font-medium text-gray-700">
                  {currency}
                  {Number(appointment.amount || 0).toLocaleString()} (
                  {appointment.payment
                    ? "Paid Online"
                    : appointment.paymentMethod === "online"
                      ? "Online Pending"
                      : "Cash at Visit"}
                  )
                </p>
              </div>
              {showDoctor && (
                <div className="col-span-2">
                  <p className="text-gray-400">Assigned Doctor</p>
                  <p className="font-medium text-gray-700">
                    {appointment.docData?.name || "—"} (
                    {appointment.docData?.speciality || "—"})
                  </p>
                </div>
              )}
              {addressParts.length > 0 && (
                <div className="col-span-2">
                  <p className="text-gray-400">Address</p>
                  <p className="font-medium text-gray-700">
                    {addressParts.join(", ")}
                  </p>
                </div>
              )}
              {appointment.conversationId && (
                <div className="col-span-2">
                  <p className="text-gray-400">Voice Conversation ID</p>
                  <p className="font-mono text-[11px] text-gray-600 break-all">
                    {appointment.conversationId}
                  </p>
                </div>
              )}
            </div>
          </section>

          <section className="rounded-lg border border-indigo-100 bg-indigo-50/40 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
                AI Pre-Visit Brief
              </p>
              {urgencyKey && (
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${urgencyClass}`}
                >
                  {urgencyKey} urgency
                </span>
              )}
            </div>

            {hasSummary ? (
              <ul className="list-disc pl-5 space-y-2 text-sm text-gray-700">
                <li>
                  <span className="font-medium text-gray-900">
                    Chief Complaint:{" "}
                  </span>
                  {summary.chiefComplaint || "Not specified"}
                </li>
                <li>
                  <span className="font-medium text-gray-900">
                    Symptoms & Duration:{" "}
                  </span>
                  {symptomsText || "None listed"}
                  {summary.duration ? ` (${summary.duration})` : ""}
                </li>
                <li>
                  <span className="font-medium text-gray-900">Notes: </span>
                  {summary.notes || "No additional intake notes"}
                </li>
              </ul>
            ) : (
              <p className="text-xs text-gray-500">
                {isVoice
                  ? "Post-call AI summary has not been attached yet."
                  : "Booked online. No voice call summary available."}
              </p>
            )}
          </section>

          <section className="rounded-lg border border-gray-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                Call Recording
              </p>
              {appointment.callRecordingUrl && (
                <a
                  href={appointment.callRecordingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-medium text-primary underline"
                >
                  Open audio
                </a>
              )}
            </div>

            {appointment.callRecordingUrl ? (
              <audio
                controls
                preload="metadata"
                className="w-full"
                src={appointment.callRecordingUrl}
              />
            ) : (
              <p className="text-xs text-gray-500">
                {isVoice
                  ? "Call recording is not attached yet."
                  : "No call recording for web bookings."}
              </p>
            )}
          </section>

          <section className="rounded-lg border border-gray-200 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                Call Transcript
              </p>
              {appointment.callTranscript && (
                <button
                  type="button"
                  onClick={() => setShowTranscript((prev) => !prev)}
                  className="text-xs font-medium text-primary underline cursor-pointer"
                >
                  {showTranscript ? "Hide Transcript" : "Show Full Transcript"}
                </button>
              )}
            </div>

            {appointment.callTranscript ? (
              showTranscript ? (
                <div className="max-h-64 overflow-y-auto rounded bg-gray-50 p-3 text-xs leading-relaxed text-gray-700 whitespace-pre-wrap border border-gray-100">
                  {appointment.callTranscript}
                </div>
              ) : (
                <p className="text-xs text-gray-500">
                  Transcript available ({appointment.callTranscript.length}{" "}
                  chars). Click above to expand.
                </p>
              )
            ) : (
              <p className="text-xs text-gray-500">No transcript available.</p>
            )}
          </section>
        </div>

        {!appointment.cancelled &&
          !appointment.isCompleted &&
          (onCancel || onComplete) && (
            <div className="flex items-center justify-end gap-3 border-t px-6 py-4 bg-gray-50">
              {onCancel && (
                <button
                  type="button"
                  onClick={() => onCancel(appointment._id)}
                  className="rounded-full border border-red-300 px-5 py-2 text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
                >
                  Cancel Appointment
                </button>
              )}
              {onComplete && (
                <button
                  type="button"
                  onClick={() => onComplete(appointment._id)}
                  className="rounded-full bg-primary px-5 py-2 text-xs font-medium text-white hover:opacity-90 cursor-pointer"
                >
                  Mark Completed
                </button>
              )}
            </div>
          )}
      </div>
    </div>
  );
};

export default AppointmentCallDrawer;
