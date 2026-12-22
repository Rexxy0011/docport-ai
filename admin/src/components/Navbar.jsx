import React, { useContext } from "react";
import { assets } from "../assets/assets";
import { AdminContext } from "../context/AdminContext";
import { useNavigate } from "react-router-dom";
import { DoctorContext } from "../context/DoctorContext";

const Navbar = () => {
  const { aToken, isDemoAdmin, logoutAdmin } = useContext(AdminContext);
  const { dToken, isDemoDoctor, profileData, logoutDoctor } =
    useContext(DoctorContext);
  const navigate = useNavigate();

  const homePath = aToken ? "/admin-dashboard" : "/doctor-dashboard";
  const isDemoSession = Boolean(
    (aToken && isDemoAdmin) || (dToken && isDemoDoctor)
  );

  const logout = async () => {
    if (aToken) await logoutAdmin();
    if (dToken) await logoutDoctor();
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="flex h-full items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(homePath)}
            className="flex items-center gap-2 focus:outline-none"
          >
            <img
              className="h-8 w-auto object-contain"
              src={assets.admin_logo}
              alt="DocPort"
            />
          </button>

          <span className="hidden h-5 w-px bg-slate-200 sm:inline-block" />

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${
              aToken
                ? "bg-slate-900 text-white ring-slate-900"
                : "bg-sky-50 text-sky-800 ring-sky-200"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                aToken ? "bg-[#a2ccda]" : "bg-sky-500"
              }`}
            />
            {aToken ? "Admin Console" : "Clinician Portal"}
          </span>

          {isDemoSession && (
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              Read-Only Demo
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {dToken && profileData?.name && (
            <div className="hidden md:flex items-center gap-2.5 rounded-full border border-slate-200/80 bg-slate-50 py-1 pl-1.5 pr-3">
              {profileData.image ? (
                <img
                  src={profileData.image}
                  alt={profileData.name}
                  className="h-7 w-7 rounded-full object-cover object-top bg-slate-200"
                />
              ) : (
                <div className="h-7 w-7 rounded-full bg-slate-200" />
              )}
              <div className="text-left leading-tight">
                <p className="text-xs font-semibold text-slate-800">
                  {profileData.name}
                </p>
                {profileData.speciality && (
                  <p className="text-[11px] text-slate-500">
                    {profileData.speciality}
                  </p>
                )}
              </div>
            </div>
          )}

          <a
            href="https://docport-ai-web.vercel.app"
            target="_blank"
            rel="noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
          >
            <span>Patient Site</span>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M15 3h6v6" />
              <path d="M10 14 21 3" />
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
            </svg>
          </a>

          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-1.5 text-xs font-medium text-white shadow-xs transition hover:bg-slate-800"
          >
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
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" x2="9" y1="12" y2="12" />
            </svg>
            <span>Sign out</span>
          </button>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
