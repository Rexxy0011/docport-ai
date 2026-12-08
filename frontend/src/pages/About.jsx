import React from "react";
import { assets } from "../assets/assets";

const About = () => {
  return (
    <div className="px-4 md:px-8 lg:px-16">
      <div className="text-center text-2xl pt-10 text-gray-500">
        <p>
          ABOUT <span className="text-gray-700 font-semibold">US</span>
        </p>
      </div>

      <div className="my-12 flex flex-col md:flex-row gap-12 md:gap-16 items-center">
        <img
          className="w-full md:max-w-[380px] rounded-xl shadow-lg"
          src={assets.nurse2}
          alt="DocPort clinic care"
        />

        <div className="flex flex-col justify-center gap-6 md:w-2/4 text-[15px] text-gray-600 leading-relaxed">
          <p className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
            Based on Harley Street in London, DocPort makes finding and booking
            a private doctor straightforward. Whether you need a routine checkup
            or a specialist consultation, you can see real availability and book
            in a few clicks.
          </p>

          <p className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
            Every doctor on our platform is fully qualified and experienced in
            their field, practising from trusted clinics across London. We show
            consultation fees clearly upfront so there are never any surprises.
          </p>

          <div className="mt-4">
            <b className="text-gray-800 text-lg">Our Vision</b>
            <p className="mt-2 bg-white p-4 rounded-xl shadow-sm border border-gray-100">
              Getting good medical care should not mean waiting weeks or making
              endless phone calls. We bring together attentive doctors, clear
              booking, and helpful reminders so you can focus on feeling better.
            </p>
          </div>
        </div>
      </div>

      <div className="text-xl my-10 text-gray-700 text-center md:text-left">
        <p>
          WHY <span className="font-semibold">CHOOSE US</span>
        </p>
      </div>

      <div className="flex flex-col md:flex-row gap-6 mb-20">
        <div className="border border-gray-200 px-10 md:px-12 py-10 rounded-xl shadow-sm flex flex-col gap-4 text-[15px] text-gray-600 hover:bg-primary hover:text-white hover:shadow-lg transition-all duration-300 cursor-pointer">
          <h3 className="text-lg font-semibold">Same-Day Appointments</h3>
          <p className="leading-relaxed">
            Find open slots across Marylebone, Chelsea, Kensington, Fitzrovia,
            Bloomsbury, and Canary Wharf without long waits.
          </p>
        </div>

        <div className="border border-gray-200 px-10 md:px-12 py-10 rounded-xl shadow-sm flex flex-col gap-4 text-[15px] text-gray-600 hover:bg-primary hover:text-white hover:shadow-lg transition-all duration-300 cursor-pointer">
          <h3 className="text-lg font-semibold">Clear Upfront Fees</h3>
          <p className="leading-relaxed">
            See exact consultation fees before you book, with the choice to pay
            online ahead of time or at the clinic reception.
          </p>
        </div>

        <div className="border border-gray-200 px-10 md:px-12 py-10 rounded-xl shadow-sm flex flex-col gap-4 text-[15px] text-gray-600 hover:bg-primary hover:text-white hover:shadow-lg transition-all duration-300 cursor-pointer">
          <h3 className="text-lg font-semibold">Personalised Care</h3>
          <p className="leading-relaxed">
            Choose a doctor who fits your needs, manage your visits in one
            place, and arrive knowing your doctor is prepared for your visit.
          </p>
        </div>
      </div>
    </div>
  );
};

export default About;
