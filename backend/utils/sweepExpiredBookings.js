import { getDb, Timestamp } from "../config/firebaseAdmin.js";
import {
  COLLECTIONS,
  buildSlotLockId,
  toMillis,
} from "./firestoreHelpers.js";

// Marks expired online-pending appointments as cancelled and releases
// their slots + slotLocks atomically. Lazy cleanup — called from
// bookAppointment and doctorList. Safe to run in serverless.
const sweepExpiredOnlineBookings = async ({ docId } = {}) => {
  const db = getDb();
  const now = Timestamp.now();

  // Matches the 4-field composite index in firestore.indexes.json:
  // paymentMethod ASC, payment ASC, cancelled ASC, paymentExpiresAt ASC
  const snap = await db
    .collection(COLLECTIONS.APPOINTMENTS)
    .where("paymentMethod", "==", "online")
    .where("payment", "==", false)
    .where("cancelled", "==", false)
    .where("paymentExpiresAt", "<", now)
    .get();

  if (snap.empty) return 0;

  const candidates = docId
    ? snap.docs.filter((d) => d.data().docId === docId)
    : snap.docs;

  if (candidates.length === 0) return 0;

  let swept = 0;

  for (const docSnap of candidates) {
    const didSweep = await db.runTransaction(async (tx) => {
      const apptRef = db.collection(COLLECTIONS.APPOINTMENTS).doc(docSnap.id);
      const freshAppt = await tx.get(apptRef);
      if (!freshAppt.exists) return false;

      const appt = freshAppt.data();
      const expiresMs = toMillis(appt.paymentExpiresAt);
      if (
        appt.cancelled ||
        appt.payment ||
        appt.paymentMethod !== "online" ||
        expiresMs === null ||
        expiresMs >= Date.now()
      ) {
        return false;
      }

      const doctorRef = db.collection(COLLECTIONS.DOCTORS).doc(appt.docId);
      const lockRef = db
        .collection(COLLECTIONS.SLOT_LOCKS)
        .doc(buildSlotLockId(appt.docId, appt.slotDate, appt.slotTime));

      const [doctorSnap, lockSnap] = await Promise.all([
        tx.get(doctorRef),
        tx.get(lockRef),
      ]);

      tx.update(apptRef, {
        cancelled: true,
        updatedAt: Timestamp.now(),
      });

      if (doctorSnap.exists) {
        const doctorData = doctorSnap.data() || {};
        const slotsBooked = { ...(doctorData.slots_booked || {}) };
        if (Array.isArray(slotsBooked[appt.slotDate])) {
          slotsBooked[appt.slotDate] = slotsBooked[appt.slotDate].filter(
            (t) => t !== appt.slotTime
          );
          tx.update(doctorRef, { slots_booked: slotsBooked });
        }
      }

      if (lockSnap.exists) {
        const lockData = lockSnap.data() || {};
        if (!lockData.appointmentId || lockData.appointmentId === docSnap.id) {
          tx.delete(lockRef);
        }
      }

      return true;
    });

    if (didSweep) swept += 1;
  }

  return swept;
};

export default sweepExpiredOnlineBookings;
