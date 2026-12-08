import React, { useContext, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { DoctorContext } from "../../context/DoctorContext";
import { AppContext } from "../../context/AppContext";
import { assets } from "../../assets/assets";
import { auth, db, serializeAppointmentSnap } from "../../config/firebase";
import AppointmentCallDrawer from "../../components/AppointmentCallDrawer";

const DoctorAppointment = () => {
  const {
    dToken,
    doctorUid,
    appointments,
    setAppointments,
    getAppointments,
    completeAppointment,
    cancelAppointment,
  } = useContext(DoctorContext);

  const { calculateAge, slotDateFormat, currency } = useContext(AppContext);
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get("appointmentId") || "";

  useEffect(() => {
    const activeDocUid = doctorUid || auth.currentUser?.uid;
    if (!dToken || !activeDocUid) return;

    const q = query(
      collection(db, "appointments"),
      where("docId", "==", activeDocUid),
      orderBy("date", "desc")
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setAppointments(snapshot.docs.map(serializeAppointmentSnap));
      },
      () => {
        getAppointments();
      }
    );

    return () => unsubscribe();
  }, [dToken, doctorUid, setAppointments, getAppointments]);

  const selectedAppointment = selectedId
    ? appointments.find((item) => item._id === selectedId) || null
    : null;

  const openDrawer = (appointmentId) => {
    setSearchParams({ appointmentId });
  };

  const closeDrawer = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("appointmentId");
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="w-full max-w-6xl m-5">
      <p className="mb-3 text-lg font-medium">All Appointments</p>

      <div className="bg-white border rounded text-sm max-h-[80vh] min-h-[50vh] overflow-y-scroll">
        <div className="max-sm:hidden grid grid-cols-[0.5fr_2fr_1fr_1fr_1fr_2.5fr_1fr_1.2fr] gap-1 py-3 px-6 border-b">
          <p>#</p>
          <p>Patient</p>
          <p>Channel</p>
          <p>Payment</p>
          <p>Age</p>
          <p>Date</p>
          <p>Fees</p>
          <p>Action</p>
        </div>

        {appointments.map((item, index) => {
          const isVoice = item.bookedVia === "voice";
          const hasCallArtifacts = Boolean(
            item.callRecordingUrl || item.intakeSummary?.chiefComplaint
          );

          return (
            <div
              key={item._id || index}
              onClick={() => openDrawer(item._id)}
              className="flex flex-wrap justify-between max-sm:gap-5 max-sm:text-base sm:grid grid-cols-[0.5fr_2fr_1fr_1fr_1fr_2.5fr_1fr_1.2fr] gap-1 items-center text-gray-500 py-3 px-6 border-b hover:bg-gray-50 cursor-pointer"
            >
              <p className="max-sm:hidden">{index + 1}</p>

              <div className="flex items-center gap-2">
                <img
                  className="w-8 rounded-full"
                  src={item.userData?.image}
                  alt=""
                />
                <p>{item.userData?.name || "Unknown Patient"}</p>
              </div>

              <div className="flex items-center gap-1.5">
                <span
                  className={`text-xs px-2 py-0.5 rounded-full border ${
                    isVoice
                      ? "bg-violet-100 text-violet-700 border-violet-200 font-medium"
                      : "bg-gray-100 text-gray-600 border-gray-200"
                  }`}
                >
                  {isVoice ? "Voice AI" : "Web"}
                </span>
                {hasCallArtifacts && (
                  <span
                    title="Call recording or AI brief attached"
                    className="h-2 w-2 rounded-full bg-indigo-500 inline-block"
                  />
                )}
              </div>

              <div>
                <p className="text-xs inline border border-primary px-2 rounded-full">
                  {item.payment ? "ONLINE" : "CASH"}
                </p>
              </div>

              <p className="max-sm:hidden">{calculateAge(item.userData?.dob)}</p>

              <p>
                {slotDateFormat(item.slotDate)}, {item.slotTime}
              </p>

              <p>
                {currency}
                {Number(item.amount).toLocaleString()}
              </p>

              <div
                className="flex items-center gap-1"
                onClick={(e) => e.stopPropagation()}
              >
                {item.cancelled ? (
                  <p className="text-red-500 font-semibold text-xs bg-red-100 px-3 py-1 rounded-full">
                    Cancelled
                  </p>
                ) : item.isCompleted ? (
                  <p className="text-green-600 font-semibold text-xs bg-green-100 px-3 py-1 rounded-full">
                    Completed
                  </p>
                ) : (
                  <div className="flex">
                    <img
                      onClick={() => cancelAppointment(item._id)}
                      className="w-10 cursor-pointer"
                      src={assets.cancel_icon}
                      alt=""
                    />
                    <img
                      onClick={() => completeAppointment(item._id)}
                      className="w-10 cursor-pointer"
                      src={assets.tick_icon}
                      alt=""
                    />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <AppointmentCallDrawer
        appointment={selectedAppointment}
        onClose={closeDrawer}
        slotDateFormat={slotDateFormat}
        calculateAge={calculateAge}
        currency={currency}
        onCancel={cancelAppointment}
        onComplete={completeAppointment}
      />
    </div>
  );
};

export default DoctorAppointment;
