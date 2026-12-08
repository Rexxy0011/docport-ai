import { createContext } from "react";

export const AppContext = createContext();

const currency = "£";

const MONTHS = [
  "",
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const AppContextProvider = (props) => {
  const calculateAge = (dob) => {
    if (!dob || dob === "Not Selected") return "—";
    const birthDate = new Date(dob);
    if (Number.isNaN(birthDate.getTime())) return "—";
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (
      monthDiff < 0 ||
      (monthDiff === 0 && today.getDate() < birthDate.getDate())
    ) {
      age -= 1;
    }
    return age >= 0 ? age : "—";
  };

  const slotDateFormat = (slotDate) => {
    if (!slotDate) return "";
    const dateArray = String(slotDate).split("-");
    if (dateArray.length !== 3) return slotDate;
    return `${dateArray[2]} ${MONTHS[Number(dateArray[1])] || dateArray[1]} ${dateArray[0]}`;
  };

  const value = {
    calculateAge,
    slotDateFormat,
    currency,
  };

  return (
    <AppContext.Provider value={value}>{props.children}</AppContext.Provider>
  );
};

export default AppContextProvider;
