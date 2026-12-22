import React, { useContext, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { AdminContext } from "../../context/AdminContext";
import { AppContext } from "../../context/AppContext";

const Dashboard = () => {
  const { aToken, getDashData, cancelAppointment, dashData } =
    useContext(AdminContext);

  const { slotDateFormat, currency } = useContext(AppContext);
  const navigate = useNavigate();

  useEffect(() => {
    if (aToken) getDashData();
  }, [aToken, getDashData]);

  const handleCancel = async (event, id) => {
    event.stopPropagation();
    const ok = await cancelAppointment(id);
    if (ok) {
      getDashData();
    }
  };

  if (!dashData) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-56 rounded-lg bg-slate-200/80" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="h-28 rounded-2xl bg-white border border-slate-200/80" />
          <div className="h-28 rounded-2xl bg-white border border-slate-200/80" />
          <div className="h-28 rounded-2xl bg-white border border-slate-200/80" />
        </div>
        <div className="h-72 rounded-2xl bg-white border border-slate-200/80" />
      </div>
    );
  }

  const latest = Array.isArray(dashData.latestAppointments)
    ? dashData.latestAppointments
    : [];

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
            Admin Console
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            Clinic Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Monitor clinicians, live bookings, and patient activity across DocPort.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => navigate("/add-doctor")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
          >
            <span>Add clinician</span>
          </button>
          <button
            type="button"
            onClick={() => navigate("/all-appointments")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800"
          >
            <span>All appointments</span>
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
              <path d="M5 12h14" />
              <path d="m12 5 7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => navigate("/doctor-list")}
          className="text-left rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-slate-300"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Clinicians
            </p>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6 6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3" />
                <path d="M8 15v1a6 6 0 0 0 6 6 6 6 0 0 0 6-6v-4" />
                <circle cx="20" cy="10" r="2" />
              </svg>
            </span>
          </div>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900">
            {Number(dashData.doctors || 0).toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Active London specialists
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate("/all-appointments")}
          className="text-left rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-slate-300"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Appointments
            </p>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M8 2v4" />
                <path d="M16 2v4" />
                <rect width="18" height="18" x="3" y="4" rx="2" />
                <path d="M3 10h18" />
              </svg>
            </span>
          </div>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900">
            {Number(dashData.appointment || 0).toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Web and AI voice consultations
          </p>
        </button>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Patients
            </p>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </span>
          </div>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900">
            {Number(dashData.patients || 0).toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Registered clinic accounts
          </p>
        </div>
      </div>

      <section className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Latest Bookings
            </h2>
            <p className="text-xs text-slate-500">
              Click any booking to open patient details and AI voice call records.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
            {latest.length} recent
          </span>
        </div>

        {latest.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-700">
              No appointments recorded yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Bookings made online or via the AI voice receptionist will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {latest.map((item, index) => {
              const isVoice = item.bookedVia === "voice";
              return (
                <div
                  key={item._id || index}
                  onClick={() =>
                    navigate(`/all-appointments?appointmentId=${item._id}`)
                  }
                  className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 transition hover:bg-slate-50/80 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <img
                      src={item.docData?.image}
                      alt={item.docData?.name || "Clinician"}
                      className="h-11 w-11 shrink-0 rounded-full object-cover object-top ring-2 ring-slate-100 bg-slate-100"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {item.docData?.name || "Clinician"}
                        </p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${
                            isVoice
                              ? "bg-violet-50 text-violet-700 ring-violet-200"
                              : "bg-slate-100 text-slate-600 ring-slate-200"
                          }`}
                        >
                          {isVoice ? "Voice AI" : "Web"}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Patient: {item.userData?.name || "Unknown"}
                        <span className="mx-1.5 text-slate-300">|</span>
                        {slotDateFormat(item.slotDate)} at {item.slotTime}
                        <span className="mx-1.5 text-slate-300">|</span>
                        {currency}
                        {Number(item.amount || 0).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <div>
                    {item.cancelled ? (
                      <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200">
                        Cancelled
                      </span>
                    ) : item.isCompleted ? (
                      <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                        Completed
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => handleCancel(e, item._id)}
                        className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export default Dashboard;
