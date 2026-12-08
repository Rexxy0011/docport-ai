import React, { useContext, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AdminContext } from "../../context/AdminContext";
import { AppContext } from "../../context/AppContext";

const SPECIALITIES = [
  "All",
  "General Practitioner",
  "Gynaecologist",
  "Dermatologist",
  "Paediatrician",
  "Neurologist",
  "Gastroenterologist",
];

const DoctorsList = () => {
  const { doctors, aToken, getAllDoctors, changeAvailability } =
    useContext(AdminContext);
  const { currency } = useContext(AppContext);
  const navigate = useNavigate();

  const [selectedSpeciality, setSelectedSpeciality] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (aToken) {
      getAllDoctors();
    }
  }, [aToken, getAllDoctors]);

  const filteredDoctors = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return doctors.filter((doc) => {
      if (
        selectedSpeciality !== "All" &&
        doc.speciality !== selectedSpeciality
      ) {
        return false;
      }
      if (!needle) return true;
      const name = String(doc.name || "").toLowerCase();
      const speciality = String(doc.speciality || "").toLowerCase();
      const address = String(doc.address?.line1 || "").toLowerCase();
      return (
        name.includes(needle) ||
        speciality.includes(needle) ||
        address.includes(needle)
      );
    });
  }, [doctors, selectedSpeciality, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
            Medical Directory
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            Clinicians
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage clinician availability across online booking and AI voice reception.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-64">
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
              placeholder="Search clinicians..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          </div>

          <button
            type="button"
            onClick={() => navigate("/add-doctor")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800"
          >
            <span>Add clinician</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {SPECIALITIES.map((spec) => (
            <button
              key={spec}
              type="button"
              onClick={() => setSelectedSpeciality(spec)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                selectedSpeciality === spec
                  ? "bg-slate-900 text-white shadow-xs"
                  : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
              }`}
            >
              {spec}
            </button>
          ))}
        </div>

        <p className="text-xs font-medium text-slate-500">
          {filteredDoctors.length} of {doctors.length} clinicians
        </p>
      </div>

      {filteredDoctors.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white px-6 py-16 text-center">
          <p className="text-sm font-semibold text-slate-700">
            No clinicians match this filter
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Clear your search or choose another speciality.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredDoctors.map((item, index) => (
            <div
              key={item._id || index}
              className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-slate-300 hover:shadow-md"
            >
              <div className="relative bg-gradient-to-b from-[#a2ccda]/25 to-slate-100/60 overflow-hidden">
                <img
                  className="w-full aspect-[4/4.2] object-cover object-top transition duration-500 group-hover:scale-[1.03]"
                  src={item.image}
                  alt={item.name}
                />
                <span
                  className={`absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md ring-1 ring-inset ${
                    item.available
                      ? "bg-white/90 text-emerald-700 ring-emerald-200"
                      : "bg-white/90 text-slate-600 ring-slate-200"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      item.available ? "bg-emerald-500" : "bg-slate-400"
                    }`}
                  />
                  {item.available ? "Available" : "Paused"}
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 leading-snug">
                    {item.name}
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-sky-700">
                    {item.speciality}
                  </p>
                  {item.address?.line1 && (
                    <p className="mt-2 truncate text-xs text-slate-500">
                      {item.address.line1}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <p className="text-sm font-semibold text-slate-900">
                    {currency}
                    {Number(item.fees || 0).toLocaleString()}
                    <span className="ml-1 text-[11px] font-normal text-slate-400">
                      / visit
                    </span>
                  </p>

                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(item.available)}
                      aria-label={`Toggle availability for ${item.name}`}
                      onClick={() => changeAvailability(item._id)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
                        item.available ? "bg-emerald-500" : "bg-slate-300"
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition ${
                          item.available ? "translate-x-6" : "translate-x-1"
                        }`}
                      />
                    </button>
                  </label>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default DoctorsList;
