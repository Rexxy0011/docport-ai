import React, { useContext } from "react";
import { AdminContext } from "../context/AdminContext";
import { NavLink } from "react-router-dom";
import { DoctorContext } from "../context/DoctorContext";

const IconOverview = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect width="7" height="9" x="3" y="3" rx="1.5" />
    <rect width="7" height="5" x="14" y="3" rx="1.5" />
    <rect width="7" height="9" x="14" y="12" rx="1.5" />
    <rect width="7" height="5" x="3" y="16" rx="1.5" />
  </svg>
);

const IconCalendar = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M8 2v4" />
    <path d="M16 2v4" />
    <rect width="18" height="18" x="3" y="4" rx="2" />
    <path d="M3 10h18" />
    <path d="M8 14h.01" />
    <path d="M12 14h.01" />
    <path d="M16 14h.01" />
    <path d="M8 18h.01" />
    <path d="M12 18h.01" />
  </svg>
);

const IconUserPlus = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <line x1="19" x2="19" y1="8" y2="14" />
    <line x1="22" x2="16" y1="11" y2="11" />
  </svg>
);

const IconUsers = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

const IconProfile = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="12" cy="8" r="4" />
    <path d="M20 21a8 8 0 0 0-16 0" />
  </svg>
);

const ADMIN_LINKS = [
  { to: "/admin-dashboard", label: "Overview", Icon: IconOverview },
  { to: "/all-appointments", label: "Appointments", Icon: IconCalendar },
  { to: "/doctor-list", label: "Clinicians", Icon: IconUsers },
  { to: "/add-doctor", label: "Add Clinician", Icon: IconUserPlus },
];

const DOCTOR_LINKS = [
  { to: "/doctor-dashboard", label: "Overview", Icon: IconOverview },
  { to: "/doctor-appointments", label: "Appointments", Icon: IconCalendar },
  { to: "/doctor-profile", label: "My Profile", Icon: IconProfile },
];

const Sidebar = () => {
  const { aToken } = useContext(AdminContext);
  const { dToken } = useContext(DoctorContext);

  const links = aToken ? ADMIN_LINKS : dToken ? DOCTOR_LINKS : [];

  return (
    <aside className="sticky top-16 h-[calc(100vh-4rem)] w-16 md:w-64 shrink-0 border-r border-slate-200/80 bg-white flex flex-col justify-between py-5 px-2.5 md:px-4">
      <div>
        <p className="hidden md:block px-3 pb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          {aToken ? "Clinic Management" : "Clinical Workspace"}
        </p>
        <nav className="flex flex-col gap-1">
          {links.map((item) => {
            const NavIcon = item.Icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={item.label}
                className={({ isActive }) =>
                  `group flex items-center justify-center md:justify-start gap-3 rounded-xl px-2.5 md:px-3.5 py-2.5 text-sm font-medium transition-all ${
                    isActive
                      ? "bg-slate-900 text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`
                }
              >
                <span className="shrink-0">
                  <NavIcon />
                </span>
                <span className="hidden md:block truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="hidden md:block rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <p className="text-xs font-semibold text-slate-800">
            London Private Clinic
          </p>
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
          Live booking sync active across web and AI voice reception.
        </p>
      </div>
    </aside>
  );
};

export default Sidebar;
