import React, { useEffect, useState } from "react";

const URGENCY_STYLES = {
  high: "bg-rose-50 text-rose-700 ring-rose-200",
  medium: "bg-amber-50 text-amber-700 ring-amber-200",
  low: "bg-emerald-50 text-emerald-700 ring-emerald-200",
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
    URGENCY_STYLES[urgencyKey] || "bg-slate-100 text-slate-600 ring-slate-200";
  const symptomsText = Array.isArray(summary.symptoms)
    ? summary.symptoms.filter(Boolean).join(", ")
    : "";
  const addressParts = [
    appointment.userData?.address?.line1,
    appointment.userData?.address?.line2,
  ].filter(Boolean);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="relative flex h-full w-full max-w-xl flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 px-6 py-5">
          <div className="flex items-center gap-3.5 min-w-0">
            <img
              className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-slate-100 bg-slate-100"
              src={appointment.userData?.image || "/default-user.png"}
              alt={appointment.userData?.name || "Patient"}
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-lg font-semibold text-slate-900">
                  {appointment.userData?.name || "Unknown Patient"}
                </h2>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
                    isVoice
                      ? "bg-violet-50 text-violet-700 ring-violet-200"
                      : "bg-slate-100 text-slate-600 ring-slate-200"
                  }`}
                >
                  {isVoice ? "Voice AI" : "Web booking"}
                </span>
              </div>
              <p className="mt-0.5 text-xs font-medium text-slate-500">
                {slotDateFormat(appointment.slotDate)} at {appointment.slotTime}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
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
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 text-sm text-slate-700">
          <section className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Patient & Booking Details
              </p>
              {appointment.cancelled ? (
                <span className="inline-flex items-center rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200">
                  Cancelled
                </span>
              ) : appointment.isCompleted ? (
                <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                  Completed
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700 ring-1 ring-inset ring-sky-200">
                  Upcoming
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <div className="rounded-xl bg-white p-3 border border-slate-200/60">
                <p className="text-[11px] font-medium text-slate-400">Email</p>
                <p className="mt-0.5 font-medium text-slate-800 break-all">
                  {appointment.userData?.email || "Not provided"}
                </p>
              </div>
              <div className="rounded-xl bg-white p-3 border border-slate-200/60">
                <p className="text-[11px] font-medium text-slate-400">Phone</p>
                <p className="mt-0.5 font-medium text-slate-800">
                  {appointment.userData?.phone &&
                  appointment.userData.phone !== "000000000"
                    ? appointment.userData.phone
                    : "Not provided"}
                </p>
              </div>
              <div className="rounded-xl bg-white p-3 border border-slate-200/60">
                <p className="text-[11px] font-medium text-slate-400">
                  Age / Gender
                </p>
                <p className="mt-0.5 font-medium text-slate-800">
                  {calculateAge(appointment.userData?.dob) || "-"} /{" "}
                  {appointment.userData?.gender || "Not specified"}
                </p>
              </div>
              <div className="rounded-xl bg-white p-3 border border-slate-200/60">
                <p className="text-[11px] font-medium text-slate-400">
                  Consultation Fee
                </p>
                <p className="mt-0.5 font-medium text-slate-800">
                  {currency}
                  {Number(appointment.amount || 0).toLocaleString()} (
                  {appointment.payment
                    ? "Paid online"
                    : appointment.paymentMethod === "online"
                      ? "Online pending"
                      : "Pay at clinic"}
                  )
                </p>
              </div>
              {showDoctor && (
                <div className="sm:col-span-2 rounded-xl bg-white p-3 border border-slate-200/60">
                  <p className="text-[11px] font-medium text-slate-400">
                    Assigned Clinician
                  </p>
                  <p className="mt-0.5 font-medium text-slate-800">
                    {appointment.docData?.name || "Unassigned"} (
                    {appointment.docData?.speciality || "General"})
                  </p>
                </div>
              )}
              {addressParts.length > 0 && (
                <div className="sm:col-span-2 rounded-xl bg-white p-3 border border-slate-200/60">
                  <p className="text-[11px] font-medium text-slate-400">
                    Patient Address
                  </p>
                  <p className="mt-0.5 font-medium text-slate-800">
                    {addressParts.join(", ")}
                  </p>
                </div>
              )}
              {appointment.conversationId && (
                <div className="sm:col-span-2 rounded-xl bg-white p-3 border border-slate-200/60">
                  <p className="text-[11px] font-medium text-slate-400">
                    Voice Conversation ID
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-600 break-all">
                    {appointment.conversationId}
                  </p>
                </div>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-violet-200/80 bg-violet-50/50 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                    <line x1="12" x2="12" y1="19" y2="22" />
                  </svg>
                </span>
                <p className="text-xs font-semibold uppercase tracking-wider text-violet-900">
                  AI Pre-Visit Brief
                </p>
              </div>
              {urgencyKey && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${urgencyClass}`}
                >
                  {urgencyKey} urgency
                </span>
              )}
            </div>

            {hasSummary ? (
              <div className="space-y-2.5 text-sm">
                <div className="rounded-xl bg-white/90 p-3 border border-violet-100">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Chief Complaint
                  </p>
                  <p className="mt-1 font-medium text-slate-900">
                    {summary.chiefComplaint || "Not specified"}
                  </p>
                </div>
                <div className="rounded-xl bg-white/90 p-3 border border-violet-100">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Symptoms & Duration
                  </p>
                  <p className="mt-1 text-slate-700">
                    {symptomsText || "None listed"}
                    {summary.duration ? ` (${summary.duration})` : ""}
                  </p>
                </div>
                <div className="rounded-xl bg-white/90 p-3 border border-violet-100">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Clinical Intake Notes
                  </p>
                  <p className="mt-1 text-slate-700">
                    {summary.notes || "No additional intake notes"}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                {isVoice
                  ? "Post-call AI summary has not been attached yet."
                  : "Booked online. No voice intake brief available."}
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Call Recording
              </p>
              {appointment.callRecordingUrl && (
                <a
                  href={appointment.callRecordingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-semibold text-sky-700 hover:text-sky-900 transition"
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
              <p className="text-xs text-slate-500">
                {isVoice
                  ? "Call recording is not attached yet."
                  : "No call recording for web bookings."}
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Call Transcript
              </p>
              {appointment.callTranscript && (
                <button
                  type="button"
                  onClick={() => setShowTranscript((prev) => !prev)}
                  className="text-xs font-semibold text-sky-700 hover:text-sky-900 transition"
                >
                  {showTranscript ? "Hide transcript" : "Show full transcript"}
                </button>
              )}
            </div>

            {appointment.callTranscript ? (
              showTranscript ? (
                <div className="max-h-64 overflow-y-auto rounded-xl bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700 whitespace-pre-wrap border border-slate-200/80">
                  {appointment.callTranscript}
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  Transcript available ({appointment.callTranscript.length}{" "}
                  characters). Select above to expand.
                </p>
              )
            ) : (
              <p className="text-xs text-slate-500">No transcript available.</p>
            )}
          </section>
        </div>

        {!appointment.cancelled &&
          !appointment.isCompleted &&
          (onCancel || onComplete) && (
            <div className="flex items-center justify-end gap-3 border-t border-slate-200/80 px-6 py-4 bg-slate-50/80">
              {onCancel && (
                <button
                  type="button"
                  onClick={() => onCancel(appointment._id)}
                  className="rounded-xl border border-rose-200 bg-white px-4 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                >
                  Cancel appointment
                </button>
              )}
              {onComplete && (
                <button
                  type="button"
                  onClick={() => onComplete(appointment._id)}
                  className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800"
                >
                  Mark completed
                </button>
              )}
            </div>
          )}
      </div>
    </div>
  );
};

export default AppointmentCallDrawer;
