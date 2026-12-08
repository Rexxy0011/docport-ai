import "dotenv/config";
import { getAuth, getDb, Timestamp } from "../config/firebaseAdmin.js";
import { COLLECTIONS } from "../utils/firestoreHelpers.js";

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "admin@docport.co.uk")
  .trim()
  .toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "Docport123";
const DEMO_DOCTOR_PASSWORD = process.env.DEMO_DOCTOR_PASSWORD || "Docport123";

const UK_DOCTORS = [
  {
    name: "Dr. Daniel Bennett",
    email: "daniel.bennett@docport.co.uk",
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
    name: "Dr. Hannah Whitfield",
    email: "hannah.whitfield@docport.co.uk",
    image: "/doctors/dr-hannah-whitfield.jpg",
    speciality: "General Practitioner",
    degree: "MBChB, MRCGP",
    experience: "7 Years",
    about:
      "London-based private GP specialising in family medicine, women's primary care, travel vaccinations, and long-term health plans with direct referrals to leading hospitals.",
    fees: 95,
    address: {
      line1: "14 Devonshire Street, Marylebone",
      line2: "London W1G 7AE",
    },
  },
  {
    name: "Dr. Claire Aldridge",
    email: "claire.aldridge@docport.co.uk",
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
    name: "Dr. Oliver Thornton",
    email: "oliver.thornton@docport.co.uk",
    image: "/doctors/dr-oliver-thornton.jpg",
    speciality: "Gynaecologist",
    degree: "BMBS, FRCOG",
    experience: "14 Years",
    about:
      "Senior Consultant Obstetrician and Gynaecologist practising in Fitzrovia with expertise in antenatal care, pelvic health, and diagnostic hysteroscopy.",
    fees: 240,
    address: {
      line1: "212 Great Portland Street, Fitzrovia",
      line2: "London W1W 5QN",
    },
  },
  {
    name: "Dr. Simone Baptiste",
    email: "simone.baptiste@docport.co.uk",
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
    name: "Dr. Callum Fraser",
    email: "callum.fraser@docport.co.uk",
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
    name: "Dr. James Holloway",
    email: "james.holloway@docport.co.uk",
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
    name: "Dr. Charlotte Pemberton",
    email: "charlotte.pemberton@docport.co.uk",
    image: "/doctors/dr-charlotte-pemberton.jpg",
    speciality: "Paediatrician",
    degree: "BM BCh, MRCPCH",
    experience: "8 Years",
    about:
      "Kensington-based Consultant Paediatrician dedicated to acute childhood illnesses, adolescent health, paediatric gastroenterology, and reassuring family care.",
    fees: 185,
    address: {
      line1: "19 Kensington High Street, Kensington",
      line2: "London W8 5NP",
    },
  },
  {
    name: "Dr. Alistair MacLeod",
    email: "alistair.macleod@docport.co.uk",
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
    name: "Dr. Naomi Mensah",
    email: "naomi.mensah@docport.co.uk",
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
    name: "Dr. Kwame Boateng",
    email: "kwame.boateng@docport.co.uk",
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
    name: "Dr. Eleanor Vance",
    email: "eleanor.vance@docport.co.uk",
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

const ensureAuthUser = async ({ email, password, displayName, role }) => {
  const auth = getAuth();
  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(email);
    await auth.updateUser(userRecord.uid, { displayName, password });
  } catch (err) {
    if (err?.code !== "auth/user-not-found") throw err;
    userRecord = await auth.createUser({ email, password, displayName });
  }

  await auth.setCustomUserClaims(userRecord.uid, { role });
  return userRecord;
};

const run = async () => {
  const db = getDb();
  const auth = getAuth();
  const now = Timestamp.now();

  const adminUser = await ensureAuthUser({
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
    displayName: "DocPort Admin",
    role: "admin",
  });
  console.log(`Admin ready: ${ADMIN_EMAIL} (uid: ${adminUser.uid})`);

  const activeEmails = new Set(
    UK_DOCTORS.map((d) => d.email.trim().toLowerCase())
  );
  const existingDoctors = await db.collection(COLLECTIONS.DOCTORS).get();
  for (const snap of existingDoctors.docs) {
    const email = String(snap.data()?.email || "").trim().toLowerCase();
    if (!activeEmails.has(email)) {
      await db.collection(COLLECTIONS.DOCTORS).doc(snap.id).delete();
      try {
        await auth.deleteUser(snap.id);
      } catch (err) {
        if (err?.code !== "auth/user-not-found") throw err;
      }
      console.log(`Removed replaced doctor: ${snap.data()?.name} <${email}>`);
    }
  }

  for (const docInfo of UK_DOCTORS) {
    const email = docInfo.email.trim().toLowerCase();
    const userRecord = await ensureAuthUser({
      email,
      password: DEMO_DOCTOR_PASSWORD,
      displayName: docInfo.name,
      role: "doctor",
    });

    const docRef = db.collection(COLLECTIONS.DOCTORS).doc(userRecord.uid);
    const existing = await docRef.get();

    await docRef.set(
      {
        name: docInfo.name,
        email,
        image: docInfo.image,
        speciality: docInfo.speciality,
        degree: docInfo.degree,
        experience: docInfo.experience,
        about: docInfo.about,
        available: existing.exists ? existing.data().available : true,
        fees: docInfo.fees,
        address: docInfo.address,
        date: existing.exists ? existing.data().date : Date.now(),
        slots_booked: existing.exists ? existing.data().slots_booked || {} : {},
        createdAt: existing.exists ? existing.data().createdAt || now : now,
        updatedAt: now,
      },
      { merge: true }
    );

    console.log(
      `Doctor ready: ${docInfo.name} <${email}> £${docInfo.fees} (uid: ${userRecord.uid})`
    );
  }

  console.log("\nSeed complete (12 doctors)!");
};

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
