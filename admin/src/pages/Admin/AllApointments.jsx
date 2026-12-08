import React, { useContext, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import { AdminContext } from "../../context/AdminContext";
import { AppContext } from "../../context/AppContext";
import { assets } from "../../assets/assets";
import { db, serializeAppointmentSnap } from "../../config/firebase";
import AppointmentCallDrawer from "../../components/AppointmentCallDrawer";

const AllApointments = () => {
  const {
    aToken,
    appointments,
    setAppointments,
    getAllAppointments,
    cancelAppointment,
  } = useContext(AdminContext);
  const { calculateAge, slotDateFormat, currency } = useContext(AppContext);
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get("appointmentId") || "";

  useEffect(() => {
    if (!aToken) return;

    const q = query(collection(db, "appointments"), orderBy("date", "desc"));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setAppointments(snapshot.docs.map(serializeAppointmentSnap));
      },
      () => {
        getAllAppointments();
      }
    );

    return () => unsubscribe();
  }, [aToken, setAppointments, getAllAppointments]);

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
    <div className="w-full max-full max-w-6xl m-5">
      <p className="mb-3 text-lg font-medium">All Appointments</p>
      <div className="bg-white border rounded text-sm max-h-[80vh] overflow-y-scroll">
        <div className="hidden sm:grid grid-cols-[0.5fr_2.5fr_1fr_1fr_2.5fr_2.5fr_1fr_1fr] grid-flow-col py-3 px-6 border-b">
          <p>#</p>
          <p>Patient</p>
          <p>Channel</p>
          <p>Age</p>
          <p>Date & Time</p>
          <p>Doctor</p>
          <p>Fees</p>
          <p>Actions</p>
        </div>
        {appointments.map((item, index) => {
          const isVoice = item.bookedVia === "voice";
          const hasCallArtifacts = Boolean(
            item.callRecordingUrl || item.intakeSummary?.chiefComplaint
          );

          return (
            <div
              onClick={() => openDrawer(item._id)}
              className="flex flex-wrap justify-between max-sm:gap-2 sm:grid sm:grid-cols-[0.5fr_2.5fr_1fr_1fr_2.5fr_2.5fr_1fr_1fr] items-center text-gray-500 py-3 px-6 border-b hover:bg-gray-50 cursor-pointer"
              key={item._id || index}
            >
              <p className="max-sm:hidden">{index + 1}</p>

              <div className="flex items-center gap-2">
                <img
                  className="w-8 rounded-full"
                  src={item.userData?.image || "/default-user.png"}
                  alt="user"
                />
                <p>{item.userData?.name || "Unknown User"}</p>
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

              <p>{calculateAge(item.userData?.dob)}</p>
              <p>
                {slotDateFormat(item.slotDate)}, {item.slotTime}
              </p>
              <div className="flex items-center gap-2">
                <img
                  className="w-8 rounded-full bg-gray-200"
                  src={item.docData?.image}
                  alt="doctor"
                />
                <p>{item.docData?.name}</p>
              </div>
              <p>
                {currency}
                {Number(item.amount).toLocaleString()}
              </p>
              <div onClick={(e) => e.stopPropagation()}>
                {item.cancelled ? (
                  <p className="text-red-400 text-xs font-medium">Cancelled</p>
                ) : item.isCompleted ? (
                  <p className="text-green-500 text-xs font-medium">
                    Completed
                  </p>
                ) : (
                  <img
                    onClick={() => cancelAppointment(item._id)}
                    src={assets.cancel_icon}
                    alt="cancel"
                    className="w-10 cursor-pointer"
                  />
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
        showDoctor
      />
    </div>
  );
};

export default AllApointments;
