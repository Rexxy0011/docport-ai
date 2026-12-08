import React, { useContext, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import { AdminContext } from "../../context/AdminContext";
import { AppContext } from "../../context/AppContext";
import { db, serializeAppointmentSnap } from "../../config/firebase";
import AppointmentCallDrawer from "../../components/AppointmentCallDrawer";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "upcoming", label: "Upcoming" },
  { id: "voice", label: "Voice AI" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
];

const AllApointments = () => {
  const {
    aToken,
    appointments,
    setAppointments,
    getAllAppointments,
    cancelAppointment,
  } = useContext(AdminContext);
  const { calculateAge, slotDateFormat, currency } = useContext(AppContext);
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeFilter, setActiveFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const selectedId = searchParams.get("appointmentId") || "";

  useEffect(() => {
    if (!aToken) return;

    const q = query(collection(db, "appointments"), orderBy("date", "desc"));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setAppointments(snapshot.docs.map(serializeAppointmentSnap));
      },
      () => {
        getAllAppointments();
      }
    );

    return () => unsubscribe();
  }, [aToken, setAppointments, getAllAppointments]);

  const filteredAppointments = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return appointments.filter((item) => {
      if (activeFilter === "upcoming" && (item.cancelled || item.isCompleted)) {
        return false;
      }
      if (activeFilter === "voice" && item.bookedVia !== "voice") {
        return false;
      }
      if (activeFilter === "completed" && !item.isCompleted) {
        return false;
      }
      if (activeFilter === "cancelled" && !item.cancelled) {
        return false;
      }
      if (!needle) return true;
      const patientName = String(item.userData?.name || "").toLowerCase();
      const doctorName = String(item.docData?.name || "").toLowerCase();
      const speciality = String(item.docData?.speciality || "").toLowerCase();
      return (
        patientName.includes(needle) ||
        doctorName.includes(needle) ||
        speciality.includes(needle)
      );
    });
  }, [appointments, activeFilter, searchQuery]);

  const selectedAppointment = selectedId
    ? appointments.find((item) => item._id === selectedId) || null
    : null;

  const openDrawer = (appointmentId) => {
    setSearchParams({ appointmentId });
  };

  const closeDrawer = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("appointmentId");
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Live Clinic Feed
            </p>
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            All Appointments
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Review consultations across all London clinicians and inspect AI voice intake briefs.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search patient or clinician..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-200/60 p-1">
          {FILTERS.map((filter) => (
            <button
              key={filter.id}
              type="button"
              onClick={() => setActiveFilter(filter.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeFilter === filter.id
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>

        <p className="text-xs font-medium text-slate-500">
          Showing {filteredAppointments.length} of {appointments.length} bookings
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="hidden lg:grid grid-cols-[2fr_1.1fr_0.5fr_1.7fr_2fr_0.8fr_1.1fr] gap-4 border-b border-slate-200/80 bg-slate-50/80 px-6 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          <p>Patient</p>
          <p>Channel</p>
          <p>Age</p>
          <p>Date & Time</p>
          <p>Clinician</p>
          <p>Fee</p>
          <p className="text-right">Status</p>
        </div>

        {filteredAppointments.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm font-semibold text-slate-700">
              No matching appointments
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Try adjusting your search query or selected filter.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredAppointments.map((item, index) => {
              const isVoice = item.bookedVia === "voice";
              const hasCallArtifacts = Boolean(
                item.callRecordingUrl || item.intakeSummary?.chiefComplaint
              );

              return (
                <div
                  key={item._id || index}
                  onClick={() => openDrawer(item._id)}
                  className="flex flex-col lg:grid lg:grid-cols-[2fr_1.1fr_0.5fr_1.7fr_2fr_0.8fr_1.1fr] gap-3 lg:gap-4 lg:items-center px-6 py-4 text-sm transition hover:bg-slate-50/80 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-slate-100 bg-slate-100"
                      src={item.userData?.image || "/default-user.png"}
                      alt={item.userData?.name || "Patient"}
                    />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">
                        {item.userData?.name || "Unknown Patient"}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {item.payment ? "Paid online" : "Pay at clinic"}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
                        isVoice
                          ? "bg-violet-50 text-violet-700 ring-violet-200"
                          : "bg-slate-100 text-slate-600 ring-slate-200"
                      }`}
                    >
                      {isVoice ? "Voice AI" : "Web"}
                    </span>
                    {hasCallArtifacts && (
                      <span
                        title="Call recording or AI brief attached"
                        className="inline-flex items-center rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200"
                      >
                        Brief
                      </span>
                    )}
                  </div>

                  <p className="hidden lg:block text-slate-600">
                    {calculateAge(item.userData?.dob)}
                  </p>

                  <div className="text-slate-700">
                    <p className="font-medium">
                      {slotDateFormat(item.slotDate)}
                    </p>
                    <p className="text-xs text-slate-500">{item.slotTime}</p>
                  </div>

                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      className="h-9 w-9 shrink-0 rounded-full object-cover object-top ring-2 ring-slate-100 bg-slate-100"
                      src={item.docData?.image}
                      alt={item.docData?.name || "Clinician"}
                    />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-800">
                        {item.docData?.name || "Clinician"}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {item.docData?.speciality || ""}
                      </p>
                    </div>
                  </div>

                  <p className="font-semibold text-slate-900">
                    {currency}
                    {Number(item.amount || 0).toLocaleString()}
                  </p>

                  <div
                    className="flex items-center lg:justify-end"
                    onClick={(e) => e.stopPropagation()}
                  >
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
                        onClick={() => cancelAppointment(item._id)}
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
      </div>

      <AppointmentCallDrawer
        appointment={selectedAppointment}
        onClose={closeDrawer}
        slotDateFormat={slotDateFormat}
        calculateAge={calculateAge}
        currency={currency}
        onCancel={cancelAppointment}
        showDoctor
      />
    </div>
  );
};

export default AllApointments;
