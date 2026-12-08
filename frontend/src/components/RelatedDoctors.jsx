import React, { useContext, useEffect, useState } from "react";
import { AppContext } from "../context/AppContext";
import { useNavigate } from "react-router-dom";

const RelatedDoctors = ({ speciality, docId }) => {
  const { doctors, currencySymbol } = useContext(AppContext);
  const navigate = useNavigate();
  const [relDoc, setRelDocs] = useState([]);

  useEffect(() => {
    if (doctors.length > 0 && speciality) {
      const target = speciality.trim().toLowerCase();
      const doctorsData = doctors.filter(
        (doc) =>
          String(doc.speciality || "").trim().toLowerCase() === target &&
          doc._id !== docId
      );
      setRelDocs(doctorsData);
    }
  }, [doctors, speciality, docId]);

  return (
    <div className="flex flex-col items-center gap-4 my-16 text-gray-900 md:mx-10">
      <h1 className="text-3xl font-medium">Related Doctors</h1>
      <p className="sm:w-1/3 text-center text-sm font-thin">
        Other available doctors in this speciality.
      </p>
      <div className="w-full grid grid-cols-auto gap-4 pt-5 gap-y-6 px-3 sm:px-0">
        {relDoc.slice(0, 5).map((item, index) => (
          <div
            onClick={() => {
              navigate(`/appointment/${item._id}`);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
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
      <button
        onClick={() => {
          navigate("/doctors");
          scrollTo(0, 0);
        }}
        className="bg-blue-50 text-gray-800 px-12 py-3 rounded-full mt-10 cursor-pointer"
      >
        View All Doctors
      </button>
    </div>
  );
};

export default RelatedDoctors;
