import appointment_img from "./appointment_img.png";
import header_img from "./header_img.png";
import group_profiles from "./group_profiles.png";
import profile_pic from "./profile_pic.png";
import contact_image from "./contact_image.png";
import about_image from "./about_image.png";
import logo from "./logo.svg";
import nurse1 from "./nurse1.jpeg";
import nurse4 from "./nurse4.jpeg";
import dropdown_icon from "./dropdown_icon.svg";
import menu_icon from "./menu_icon.svg";
import cross_icon from "./cross_icon.png";
import chats_icon from "./chats_icon.svg";
import verified_icon from "./verified_icon.svg";
import arrow_icon from "./arrow_icon.svg";
import info_icon from "./info_icon.svg";
import upload_icon from "./upload_icon.png";
import stripe_logo from "./stripe_logo.png";
import razorpay_logo from "./razorpay_logo.png";
import nurse2 from "./nurse2.jpeg";
import nurse from "./nurse.jpeg";
import doci from "./doci.jpeg";
import Dermatologist from "./Dermatologist.svg";
import Gastroenterologist from "./Gastroenterologist.svg";
import General_physician from "./General_physician.svg";
import Gynecologist from "./Gynecologist.svg";
import Neurologist from "./Neurologist.svg";
import Pediatricians from "./Pediatricians.svg";
import banner1 from "./banner1.jpeg";
import heroDoctor from "./hero_doctor.png";

export const assets = {
  appointment_img,
  header_img,
  group_profiles,
  logo,
  chats_icon,
  verified_icon,
  info_icon,
  profile_pic,
  arrow_icon,
  contact_image,
  about_image,
  menu_icon,
  cross_icon,
  dropdown_icon,
  upload_icon,
  stripe_logo,
  razorpay_logo,
  doci,
  nurse,
  nurse1,
  nurse2,
  nurse4,
  banner1,
  heroDoctor,
};

export const specialityData = [
  {
    speciality: "General Practitioner",
    image: General_physician,
  },
  {
    speciality: "Gynaecologist",
    image: Gynecologist,
  },
  {
    speciality: "Dermatologist",
    image: Dermatologist,
  },
  {
    speciality: "Paediatrician",
    image: Pediatricians,
  },
  {
    speciality: "Neurologist",
    image: Neurologist,
  },
  {
    speciality: "Gastroenterologist",
    image: Gastroenterologist,
  },
];

export const doctors = [
  {
    _id: "doc1",
    name: "Dr. Daniel Bennett",
    image: "/doctors/dr-daniel-bennett.jpg",
    speciality: "General Practitioner",
    degree: "MBBS, MRCGP",
    experience: "9 Years",
    about:
      "Experienced family doctor based on Harley Street with a focus on preventative health checks, ongoing care for chronic conditions, and same-day consultations.",
    fees: 110,
    address: {
      line1: "48 Harley Street, Marylebone",
      line2: "London W1G 9PU",
    },
  },
  {
    _id: "doc2",
    name: "Dr. Hannah Whitfield",
    image: "/doctors/dr-hannah-whitfield.jpg",
    speciality: "General Practitioner",
    degree: "MBChB, MRCGP",
    experience: "7 Years",
    about:
      "London-based private GP specialising in family medicine, women's primary care, travel vaccinations, and holistic long-term health plans with direct referrals to leading London hospitals.",
    fees: 95,
    address: {
      line1: "14 Devonshire Street, Marylebone",
      line2: "London W1G 7AE",
    },
  },
  {
    _id: "doc3",
    name: "Dr. Claire Aldridge",
    image: "/doctors/dr-claire-aldridge.jpg",
    speciality: "Gynaecologist",
    degree: "MBBS, MRCOG",
    experience: "11 Years",
    about:
      "Consultant Gynaecologist in Central London focusing on fibroid management, endometriosis, fertility assessments, menopause care, and minimally invasive procedures.",
    fees: 220,
    address: {
      line1: "108 Harley Street, Marylebone",
      line2: "London W1G 7ET",
    },
  },
  {
    _id: "doc4",
    name: "Dr. Oliver Thornton",
    image: "/doctors/dr-oliver-thornton.jpg",
    speciality: "Gynaecologist",
    degree: "BMBS, FRCOG",
    experience: "14 Years",
    about:
      "Senior Consultant Obstetrician and Gynaecologist practising in Fitzrovia with expertise in high-risk antenatal care, pelvic health, and diagnostic hysteroscopy.",
    fees: 240,
    address: {
      line1: "212 Great Portland Street, Fitzrovia",
      line2: "London W1W 5QN",
    },
  },
  {
    _id: "doc5",
    name: "Dr. Simone Baptiste",
    image: "/doctors/dr-simone-baptiste.jpg",
    speciality: "Dermatologist",
    degree: "MBBS, MRCP (Derm)",
    experience: "8 Years",
    about:
      "Consultant Dermatologist in Chelsea specialising in medical dermatology for all skin tones, eczema, acne, hyperpigmentation, and comprehensive mole mapping.",
    fees: 210,
    address: {
      line1: "76 Sloane Street, Chelsea",
      line2: "London SW1X 9SF",
    },
  },
  {
    _id: "doc6",
    name: "Dr. Callum Fraser",
    image: "/doctors/dr-callum-fraser.jpg",
    speciality: "Dermatologist",
    degree: "MBChB, MRCP (Derm)",
    experience: "10 Years",
    about:
      "Consultant Dermatologist in the City of London with specialist training in skin cancer screening, psoriasis biologics, rosacea, and minor dermatological surgery.",
    fees: 225,
    address: {
      line1: "31 Old Broad Street, City of London",
      line2: "London EC2N 1HT",
    },
  },
  {
    _id: "doc7",
    name: "Dr. James Holloway",
    image: "/doctors/dr-james-holloway.jpg",
    speciality: "Paediatrician",
    degree: "MBBS, MRCPCH",
    experience: "12 Years",
    about:
      "Consultant Paediatrician on Portland Place providing newborn checks, childhood allergy and asthma care, developmental reviews, and childhood immunisations.",
    fees: 195,
    address: {
      line1: "84 Portland Place, Marylebone",
      line2: "London W1B 1NY",
    },
  },
  {
    _id: "doc8",
    name: "Dr. Charlotte Pemberton",
    image: "/doctors/dr-charlotte-pemberton.jpg",
    speciality: "Paediatrician",
    degree: "BM BCh, MRCPCH",
    experience: "8 Years",
    about:
      "Kensington-based Consultant Paediatrician dedicated to acute childhood illnesses, adolescent health, paediatric gastroenterology, and reassuring family-centred care.",
    fees: 185,
    address: {
      line1: "19 Kensington High Street, Kensington",
      line2: "London W8 5NP",
    },
  },
  {
    _id: "doc9",
    name: "Dr. Alistair MacLeod",
    image: "/doctors/dr-alistair-macleod.jpg",
    speciality: "Neurologist",
    degree: "MBChB, FRCP (Neuro)",
    experience: "15 Years",
    about:
      "Senior Consultant Neurologist near Queen Square specialising in complex migraines, epilepsy, peripheral neuropathy, and memory disorder diagnostics.",
    fees: 260,
    address: {
      line1: "23 Queen Square, Bloomsbury",
      line2: "London WC1N 3BG",
    },
  },
  {
    _id: "doc10",
    name: "Dr. Naomi Mensah",
    image: "/doctors/dr-naomi-mensah.jpg",
    speciality: "Neurologist",
    degree: "MBBS, MRCP (Neuro)",
    experience: "10 Years",
    about:
      "Harley Street Consultant Neurologist with subspecialty expertise in headache disorders, multiple sclerosis, movement disorders, and neuro-rehabilitation.",
    fees: 250,
    address: {
      line1: "92 Harley Street, Marylebone",
      line2: "London W1G 7HU",
    },
  },
  {
    _id: "doc11",
    name: "Dr. Kwame Boateng",
    image: "/doctors/dr-kwame-boateng.jpg",
    speciality: "Gastroenterologist",
    degree: "MBBS, MRCP (Gastro)",
    experience: "11 Years",
    about:
      "Consultant Gastroenterologist in Canary Wharf focusing on IBS, inflammatory bowel disease, reflux, liver health, and diagnostic endoscopy.",
    fees: 235,
    address: {
      line1: "15 Westferry Circus, Canary Wharf",
      line2: "London E14 4HD",
    },
  },
  {
    _id: "doc12",
    name: "Dr. Eleanor Vance",
    image: "/doctors/dr-eleanor-vance.jpg",
    speciality: "Gastroenterologist",
    degree: "MBBS, FRCP (Gastro)",
    experience: "13 Years",
    about:
      "Marylebone Consultant Gastroenterologist specialising in coeliac disease, functional gut disorders, hepatology, and bowel cancer screening.",
    fees: 245,
    address: {
      line1: "65 Welbeck Street, Marylebone",
      line2: "London W1G 9XA",
    },
  },
];
