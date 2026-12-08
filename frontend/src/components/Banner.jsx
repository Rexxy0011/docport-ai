import React from "react";
import { assets } from "../assets/assets";
import { useNavigate } from "react-router-dom";

const Banner = () => {
  const navigate = useNavigate();

  return (
    <div className="flex flex-col sm:flex-row bg-primary rounded-lg px-6 sm:px-10 md:px-14 lg:px-12 my-20 md:mx-10 overflow-hidden">
      <div className="flex-1 py-8 sm:py-10 md:py-16 lg:py-24 lg:pl-5">
        <div className="text-xl sm:text-2xl md:text-3xl lg:text-5xl font-semibold text-gray-800">
          <p>Need to see a doctor soon?</p>
          <p className="mt-4">Book your visit in minutes.</p>
        </div>
        <button
          onClick={() => {
            navigate("/login");
            scrollTo(0, 0);
          }}
          className="bg-white text-sm sm:text-base text-gray-600 px-8 py-3 rounded-full mt-6 hover:scale-105 transition-all cursor-pointer"
        >
          Create account
        </button>
      </div>

      <div className="w-full sm:w-2/5 md:w-1/2 lg:w-[370px] relative flex justify-center sm:justify-end items-end">
        <img
          className="w-64 sm:w-full sm:absolute bottom-0 right-0 max-w-md object-contain"
          src={assets.banner1}
          alt="DocPort appointments"
        />
      </div>
    </div>
  );
};

export default Banner;
