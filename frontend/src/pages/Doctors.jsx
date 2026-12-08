import React, { useContext, useEffect, useState } from "react";
import { AppContext } from "../context/AppContext";
import { useParams, useNavigate } from "react-router-dom";

const SPECIALITIES = [
  "General Practitioner",
  "Gynaecologist",
  "Dermatologist",
  "Paediatrician",
  "Neurologist",
  "Gastroenterologist",
];

const Doctors = () => {
  const { speciality } = useParams();
  const navigate = useNavigate();
  const { doctors, currencySymbol } = useContext(AppContext);
  const [filterDoc, setFilterDoc] = useState([]);
  const [showFilter, setShowFilter] = useState(false);

  useEffect(() => {
    if (speciality) {
      const target = decodeURIComponent(speciality).trim().toLowerCase();
      setFilterDoc(
        doctors.filter(
          (doc) => String(doc.speciality || "").trim().toLowerCase() === target
        )
      );
    } else {
      setFilterDoc(doctors);
    }
  }, [doctors, speciality]);

  const activeSpeciality = speciality
    ? decodeURIComponent(speciality).trim().toLowerCase()
    : "";

  return (
    <div>
      <p className="text-gray-600">
        Browse available doctors and specialists by area of care.
      </p>
      <div className="flex flex-col sm:flex-row items-start gap-5 mt-5">
        <button
          className={`py-1 px-3 border rounded text-sm transition-all sm:hidden ${showFilter ? "bg-primary text-white" : ""}`}
          onClick={() => setShowFilter((prev) => !prev)}
        >
          Filters
        </button>

        <div
          className={`flex-col gap-4 text-sm text-gray-600 ${showFilter ? "flex" : "hidden sm:flex"}`}
        >
          {SPECIALITIES.map((spec) => {
            const isActive = activeSpeciality === spec.toLowerCase();
            return (
              <p
                key={spec}
                onClick={() =>
                  isActive ? navigate("/doctors") : navigate(`/doctors/${spec}`)
                }
                className={`w-[94vw] sm:w-auto pl-3 py-1.5 pr-12 border border-gray-300 rounded transition-all cursor-pointer whitespace-nowrap ${
                  isActive ? "bg-indigo-100 text-black font-medium" : ""
                }`}
              >
                {spec}
              </p>
            );
          })}
        </div>

        <div className="w-full grid grid-cols-2 sm:grid-cols-auto gap-4 pt-5 sm:pt-0 gap-y-6 px-3 sm:px-0">
          {filterDoc.map((item, index) => (
            <div
              onClick={() => navigate(`/appointment/${item._id}`)}
              className="border border-blue-200 rounded-xl overflow-hidden cursor-pointer hover:translate-y-[-10px] transition-all duration-500 bg-white"
              key={item._id || index}
            >
              <img
                className="w-full aspect-square object-cover object-top bg-blue-50"
                src={item.image}
                alt={item.name}
              />
              <div className="p-4">
                <div
                  className={`flex items-center gap-2 text-sm ${item.available ? "text-green-500" : "text-gray-500"}`}
                >
                  <span
                    className={`w-2 h-2 ${item.available ? "bg-green-500" : "bg-gray-500"} rounded-full`}
                  ></span>
                  <span>{item.available ? "Available" : "Not Available"}</span>
                </div>
                <p className="font-medium mt-1">{item.name}</p>
                <p className="text-gray-500 text-sm">{item.speciality}</p>
                <p className="text-xs text-gray-600 font-medium mt-1.5">
                  {currencySymbol}
                  {Number(item.fees || 0).toLocaleString()}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Doctors;
