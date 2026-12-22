import React, { useContext, useEffect, useState } from "react";
import { DoctorContext } from "../../context/DoctorContext";
import { AppContext } from "../../context/AppContext";
import { toast } from "react-hot-toast";
import {
  doctorApi,
  isDemoReadOnlyError,
  notifyApiError,
} from "../../utils/apiClient";

const DoctorProfile = () => {
  const { dToken, isDemoDoctor, profileData, getProfileData, setProfileData } =
    useContext(DoctorContext);

  const { currency } = useContext(AppContext);

  const [isEdit, setIsEdit] = useState(false);
  const [saving, setSaving] = useState(false);

  const updateProfile = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const updateData = {
        address: {
          line1: profileData.address?.line1 || "",
          line2: profileData.address?.line2 || "",
        },
        fees: Number(profileData.fees || 0),
        available: Boolean(profileData.available),
      };
      const { data } = await doctorApi.post(
        "/api/doctor/update-profile",
        updateData
      );
      if (data.success) {
        toast.success(data.message);
        setIsEdit(false);
        getProfileData();
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      notifyApiError(error);
      if (isDemoReadOnlyError(error)) {
        setIsEdit(false);
        getProfileData();
      }
    } finally {
      setSaving(false);
    }
  };

  const cancelEdit = () => {
    setIsEdit(false);
    getProfileData();
  };

  useEffect(() => {
    if (dToken) {
      getProfileData();
    }
  }, [dToken, getProfileData]);

  if (!profileData) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-48 rounded-lg bg-slate-200/80" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="h-80 rounded-2xl bg-white border border-slate-200/80" />
          <div className="lg:col-span-2 h-80 rounded-2xl bg-white border border-slate-200/80" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
            Clinician Settings
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            My Profile
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your clinic address, consultation fee, and booking availability.
          </p>
          {isDemoDoctor && isEdit && (
            <p className="mt-1.5 text-xs font-medium text-amber-700">
              Read-only demo session: saving profile edits is disabled.
            </p>
          )}
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          {isEdit ? (
            <>
              <button
                type="button"
                onClick={cancelEdit}
                disabled={saving}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={updateProfile}
                disabled={saving}
                className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save changes"}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setIsEdit(true)}
              className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800"
            >
              Edit profile
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="bg-gradient-to-b from-[#a2ccda]/30 to-slate-100/60 p-4 pb-0">
            <img
              className="w-full aspect-[4/4.2] rounded-t-xl object-cover object-top"
              src={profileData.image}
              alt={profileData.name || "Clinician portrait"}
            />
          </div>
          <div className="p-5 space-y-3">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">
                {profileData.name}
              </h2>
              <p className="text-sm font-medium text-sky-700">
                {profileData.speciality}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {profileData.degree && (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                  {profileData.degree}
                </span>
              )}
              {profileData.experience && (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                  {profileData.experience}
                </span>
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Booking status
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
                  profileData.available
                    ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                    : "bg-slate-100 text-slate-600 ring-slate-200"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    profileData.available ? "bg-emerald-500" : "bg-slate-400"
                  }`}
                />
                {profileData.available ? "Available" : "Unavailable"}
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-6">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Clinical Biography
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {profileData.about || "No biography added yet."}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t border-slate-100">
            <div>
              <label
                htmlFor="doctor-fees"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-400"
              >
                Consultation Fee ({currency})
              </label>
              {isEdit ? (
                <div className="relative mt-2">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-500">
                    {currency}
                  </span>
                  <input
                    id="doctor-fees"
                    type="number"
                    min="0"
                    value={profileData.fees ?? ""}
                    onChange={(e) =>
                      setProfileData((prev) => ({
                        ...prev,
                        fees: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-8 pr-3.5 text-sm font-semibold text-slate-900 transition focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                  />
                </div>
              ) : (
                <p className="mt-2 text-2xl font-semibold text-slate-900">
                  {currency}
                  {Number(profileData.fees || 0).toLocaleString()}
                </p>
              )}
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Online & Voice Availability
              </p>
              <div className="mt-2.5 flex items-center gap-3">
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(profileData.available)}
                  disabled={!isEdit}
                  onClick={() =>
                    setProfileData((prev) => ({
                      ...prev,
                      available: !prev.available,
                    }))
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
                    profileData.available ? "bg-emerald-500" : "bg-slate-300"
                  } ${!isEdit ? "opacity-70 cursor-not-allowed" : "cursor-pointer"}`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition ${
                      profileData.available ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
                <span className="text-sm font-medium text-slate-700">
                  {profileData.available
                    ? "Accepting new bookings"
                    : "Paused for new bookings"}
                </span>
              </div>
              {!isEdit && (
                <p className="mt-1.5 text-xs text-slate-400">
                  Select Edit profile to update availability.
                </p>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Clinic Address
            </p>
            {isEdit ? (
              <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Street address"
                  value={profileData.address?.line1 || ""}
                  onChange={(e) =>
                    setProfileData((prev) => ({
                      ...prev,
                      address: {
                        ...(prev.address || {}),
                        line1: e.target.value,
                      },
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                />
                <input
                  type="text"
                  placeholder="City & postcode"
                  value={profileData.address?.line2 || ""}
                  onChange={(e) =>
                    setProfileData((prev) => ({
                      ...prev,
                      address: {
                        ...(prev.address || {}),
                        line2: e.target.value,
                      },
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                />
              </div>
            ) : (
              <div className="mt-2 rounded-xl border border-slate-200/70 bg-slate-50/70 px-4 py-3 text-sm text-slate-700">
                <p className="font-medium text-slate-900">
                  {profileData.address?.line1 || "No address line 1"}
                </p>
                {profileData.address?.line2 && (
                  <p className="text-slate-500">{profileData.address.line2}</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DoctorProfile;
