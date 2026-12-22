import React, { useContext } from "react";
import Login from "./pages/Login";
import { AdminContext } from "./context/AdminContext";
import Navbar from "./components/Navbar";
import Sidebar from "./components/Sidebar";
import { Navigate, Route, Routes } from "react-router-dom";
import Dashboard from "./pages/Admin/Dashboard";
import AllApointments from "./pages/Admin/AllApointments";
import AddDoctor from "./pages/Admin/AddDoctor";
import DoctorsList from "./pages/Admin/DoctorsList";
import { DoctorContext } from "./context/DoctorContext";
import { Toaster } from "react-hot-toast";
import DoctorDashboard from "./pages/Doctor/DoctorDashboard";
import DoctorAppointment from "./pages/Doctor/DoctorAppointment";
import DoctorProfile from "./pages/Doctor/DoctorProfile";

const App = () => {
  const {
    aToken,
    isDemoAdmin,
    authLoading: adminAuthLoading,
  } = useContext(AdminContext);
  const {
    dToken,
    isDemoDoctor,
    authLoading: doctorAuthLoading,
  } = useContext(DoctorContext);

  if (adminAuthLoading || doctorAuthLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-slate-50 text-slate-500 text-sm">
        <div className="h-8 w-8 rounded-full border-2 border-slate-200 border-t-slate-900 animate-spin" />
        <p>Loading clinic portal...</p>
      </div>
    );
  }

  if (!aToken && !dToken) {
    return (
      <>
        <Login />
        <Toaster
          position="top-center"
          toastOptions={{
            className:
              "!rounded-xl !bg-slate-900 !text-white !text-sm !shadow-lg",
          }}
        />
      </>
    );
  }

  const homeRedirect = aToken ? "/admin-dashboard" : "/doctor-dashboard";

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Toaster
        position="top-center"
        toastOptions={{
          className: "!rounded-xl !bg-slate-900 !text-white !text-sm !shadow-lg",
        }}
      />
      <Navbar />

      {((aToken && isDemoAdmin) || (dToken && isDemoDoctor)) && (
        <div
          role="status"
          className="border-b border-amber-200/80 bg-amber-50/90 px-4 py-2.5 text-center text-xs sm:text-sm font-medium text-amber-900"
        >
          <span className="inline-flex items-center justify-center gap-2">
            <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />
            <span>
              {aToken && isDemoAdmin
                ? "Demo Admin Mode (Read-Only) — Explore all dashboards and data freely. Edits, uploads, and deletions are disabled."
                : "Demo Clinician Mode (Read-Only) — Explore the clinician dashboard, appointments, and AI call briefs freely. Edits and cancellations are disabled."}
            </span>
          </span>
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        <Sidebar />
        <main className="flex-1 min-w-0 px-4 py-6 sm:px-6 lg:px-10 lg:py-8 overflow-x-hidden">
          <div className="mx-auto w-full max-w-6xl">
            <Routes>
              <Route path="/" element={<Navigate to={homeRedirect} replace />} />

              {aToken && (
                <>
                  <Route path="/admin-dashboard" element={<Dashboard />} />
                  <Route
                    path="/all-appointments"
                    element={<AllApointments />}
                  />
                  <Route path="/add-doctor" element={<AddDoctor />} />
                  <Route path="/doctor-list" element={<DoctorsList />} />
                </>
              )}

              {dToken && (
                <>
                  <Route
                    path="/doctor-dashboard"
                    element={<DoctorDashboard />}
                  />
                  <Route
                    path="/doctor-appointments"
                    element={<DoctorAppointment />}
                  />
                  <Route path="/doctor-profile" element={<DoctorProfile />} />
                </>
              )}

              <Route path="*" element={<Navigate to={homeRedirect} replace />} />
            </Routes>
          </div>
        </main>
      </div>
    </div>
  );
};

export default App;
