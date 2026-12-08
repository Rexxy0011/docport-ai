import React from "react";
import { assets } from "../assets/assets";

const Contact = () => {
  return (
    <div>
      <div className="text-center text-2xl pt-10 text-gray-500">
        <p>
          CONTACT <span className="text-gray-700 font-semibold">US</span>
        </p>
      </div>

      <div className="my-10 flex flex-col justify-center md:flex-row gap-10 mb-28 text-sm">
        <img
          className="w-full md:max-w-[360px] rounded-xl object-cover"
          src={assets.contact_image}
          alt="DocPort clinic"
        />

        <div className="flex flex-col justify-center items-start gap-6">
          <p className="font-semibold text-lg text-gray-600">OUR OFFICE</p>
          <p className="text-gray-500 leading-6">
            48 Harley Street, Marylebone
            <br />
            London W1G 9PU
          </p>
          <p className="text-gray-500 leading-6">
            Tel: 020 7946 0821
            <br />
            Email: hello@docport.co.uk
            <br />
            Hours: Mon to Sun, 8:00 am to 9:00 pm
          </p>
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5 max-w-md">
            In a medical emergency, please call 999 or contact NHS 111.
          </p>
          <p className="font-semibold text-lg text-gray-600">
            CAREERS AT DOCPORT
          </p>
          <p className="text-gray-500">
            Learn more about our team and current openings in London.
          </p>
          <a
            href="mailto:careers@docport.co.uk?subject=Careers%20at%20DocPort"
            className="border border-black px-8 py-4 text-sm hover:bg-black hover:text-white transition-all duration-500 inline-block"
          >
            Explore jobs
          </a>
        </div>
      </div>
    </div>
  );
};

export default Contact;
