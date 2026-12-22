import React, { useContext, useState } from "react";
import { toast } from "react-hot-toast";
import { AdminContext } from "../../context/AdminContext";
import { adminApi, notifyApiError } from "../../utils/apiClient";

const AddDoctor = () => {
  const { isDemoAdmin } = useContext(AdminContext);
  const [docImg, setDocImg] = useState(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [experience, setExperience] = useState("5 Years");
  const [fees, setFees] = useState("");
  const [about, setAbout] = useState("");
  const [speciality, setSpeciality] = useState("General Practitioner");
  const [address1, setAddress1] = useState("");
  const [address2, setAddress2] = useState("");
  const [degree, setDegree] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const onSubmitHandler = async (event) => {
    event.preventDefault();
    if (submitting) return;

    if (!docImg && !isDemoAdmin) {
      return toast.error("Please upload a clinician portrait.");
    }

    setSubmitting(true);
    try {
      const formData = new FormData();

      if (docImg) {
        formData.append("image", docImg);
      }
      formData.append("name", name);
      formData.append("email", email);
      formData.append("password", password);
      formData.append("experience", experience);
      formData.append("fees", Number(fees));
      formData.append("about", about);
      formData.append("speciality", speciality);
      formData.append("degree", degree);
      formData.append(
        "address",
        JSON.stringify({ line1: address1, line2: address2 })
      );

      const { data } = await adminApi.post("/api/admin/add-doctor", formData);

      if (data.success) {
        toast.success(data.message);
        setDocImg(null);
        setName("");
        setPassword("");
        setEmail("");
        setAddress1("");
        setAddress2("");
        setDegree("");
        setFees("");
        setAbout("");
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      notifyApiError(error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={onSubmitHandler} className="space-y-6 max-w-4xl">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
          Clinician Onboarding
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
          Add Clinician
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Create a new London clinician profile and enable immediate online and AI voice booking.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-7">
        <div className="flex flex-wrap items-center gap-5 pb-6 border-b border-slate-100">
          <label
            htmlFor="doc-img"
            className="group relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 cursor-pointer transition hover:border-slate-400"
          >
            {docImg ? (
              <img
                className="h-full w-full object-cover object-top"
                src={URL.createObjectURL(docImg)}
                alt="Clinician preview"
              />
            ) : (
              <div className="flex flex-col items-center gap-1 text-slate-400 group-hover:text-slate-600">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" x2="12" y1="3" y2="15" />
                </svg>
                <span className="text-[11px] font-medium">Portrait</span>
              </div>
            )}
          </label>
          <input
            onChange={(e) => setDocImg(e.target.files?.[0] || null)}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            id="doc-img"
            hidden
          />

          <div className="space-y-1">
            <p className="text-sm font-semibold text-slate-900">
              Clinician Portrait
            </p>
            <p className="text-xs text-slate-500">
              {docImg
                ? docImg.name
                : "Upload a clean headshot in JPG, PNG, or WebP format."}
            </p>
            <label
              htmlFor="doc-img"
              className="mt-2 inline-flex items-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
            >
              {docImg ? "Change photo" : "Choose photo"}
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Full Name
              </label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                type="text"
                placeholder="Dr. Full Name"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Clinic Email
              </label>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                type="email"
                placeholder="doctor@docport.co.uk"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Portal Password
              </label>
              <div className="relative">
                <input
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 pr-11 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                  type={showPassword ? "text" : "password"}
                  placeholder="Minimum 8 characters"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Experience
                </label>
                <select
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 transition focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                >
                  {Array.from({ length: 20 }, (_, i) => (
                    <option
                      key={i}
                      value={`${i + 1} ${i + 1 === 1 ? "Year" : "Years"}`}
                    >
                      {i + 1} {i + 1 === 1 ? "Year" : "Years"}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Consultation Fee (£)
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                    £
                  </span>
                  <input
                    value={fees}
                    onChange={(e) => setFees(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-8 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                    type="number"
                    min="0"
                    placeholder="120"
                    required
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Speciality
              </label>
              <select
                value={speciality}
                onChange={(e) => setSpeciality(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              >
                <option value="General Practitioner">
                  General Practitioner
                </option>
                <option value="Gynaecologist">Gynaecologist</option>
                <option value="Dermatologist">Dermatologist</option>
                <option value="Paediatrician">Paediatrician</option>
                <option value="Neurologist">Neurologist</option>
                <option value="Gastroenterologist">Gastroenterologist</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Qualifications
              </label>
              <input
                value={degree}
                onChange={(e) => setDegree(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                type="text"
                placeholder="e.g. MBBS, MRCGP"
                required
              />
            </div>

            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-slate-700">
                Clinic Address
              </label>
              <input
                value={address1}
                onChange={(e) => setAddress1(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                type="text"
                placeholder="e.g. 48 Harley Street, Marylebone"
                required
              />
              <input
                value={address2}
                onChange={(e) => setAddress2(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                type="text"
                placeholder="e.g. London W1G 9PU"
                required
              />
            </div>
          </div>
        </div>

        <div className="pt-2">
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Clinical Biography
          </label>
          <textarea
            value={about}
            onChange={(e) => setAbout(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            rows={4}
            placeholder="Clinical background, sub-specialities, and areas of focus..."
            required
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
          {isDemoAdmin ? (
            <p className="text-xs font-medium text-amber-700">
              Read-only demo session: creating new clinicians and uploading photos is disabled.
            </p>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-60"
          >
            {submitting ? "Adding clinician..." : "Add clinician"}
          </button>
        </div>
      </div>
    </form>
  );
};

export default AddDoctor;
