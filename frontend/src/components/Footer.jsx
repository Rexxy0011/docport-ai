import React from "react";
import { Link } from "react-router-dom";
import { assets } from "../assets/assets";

const Footer = () => {
  return (
    <div className="md:mx-10">
      <div className="flex flex-col sm:grid grid-cols-[3fr_1fr_1fr] gap-14 my-10 mt-40 text-sm">
        <div>
          <img className="mb-5 w-40" src={assets.logo} alt="DocPort" />
          <p className="w-full md:w-2/3 text-gray-600 leading-6">
            DocPort makes it simple to find trusted doctors and specialists in
            London, see clear appointment fees upfront, and book a visit online
            whenever you need care.
          </p>
        </div>

        <div>
          <p className="text-xl font-medium mb-5">COMPANY</p>
          <ul className="flex flex-col gap-2 text-gray-600">
            <li>
              <Link
                to="/"
                onClick={() => scrollTo(0, 0)}
                className="hover:text-black"
              >
                Home
              </Link>
            </li>
            <li>
              <Link
                to="/doctors"
                onClick={() => scrollTo(0, 0)}
                className="hover:text-black"
              >
                All Doctors
              </Link>
            </li>
            <li>
              <Link
                to="/about"
                onClick={() => scrollTo(0, 0)}
                className="hover:text-black"
              >
                About us
              </Link>
            </li>
            <li>
              <Link
                to="/contact"
                onClick={() => scrollTo(0, 0)}
                className="hover:text-black"
              >
                Contact us
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-xl font-medium mb-5">GET IN TOUCH</p>
          <ul className="flex flex-col gap-2 text-gray-600">
            <li>48 Harley Street, London W1G 9PU</li>
            <li>020 7946 0821</li>
            <li>hello@docport.co.uk</li>
          </ul>
        </div>
      </div>

      <div>
        <hr />
        <p className="text-sm text-gray-400 py-5 text-center">
          © 2026 DocPort Ltd. All rights reserved.
        </p>
      </div>
    </div>
  );
};

export default Footer;
