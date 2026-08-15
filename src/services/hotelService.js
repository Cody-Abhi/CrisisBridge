// src/services/hotelService.js
// Hotel configuration checks and guest stay management (check-in/check-out) using direct Firestore client writes

import { doc, getDoc, updateDoc, serverTimestamp, arrayUnion } from 'firebase/firestore'
import { db } from '../firebase/config'

/**
 * Validate that a hotel code exists in Firestore.
 * Returns { valid: true, hotelData } or { valid: false, error }
 */
export const validateHotelCode = async (hotelCode) => {
  try {
    const snap = await getDoc(doc(db, 'hotels', hotelCode.toUpperCase()))
    if (!snap.exists()) {
      return { valid: false, error: 'Hotel code not found. Please double-check with your front desk.' }
    }
    return { valid: true, hotelData: snap.data() }
  } catch (err) {
    return { valid: false, error: 'Network error. Please try again.' }
  }
}

/**
 * Register a guest as currently staying.
 * Direct Firestore update.
 */
export const checkInGuest = async (uid, { hotelCode, hotelName, roomNumber, guestCount }) => {
  const userRef = doc(db, 'users', uid)
  await updateDoc(userRef, {
    'guestProfile.isCurrentlyStaying': true,
    'guestProfile.currentHotelCode': hotelCode.toUpperCase(),
    'guestProfile.currentHotelName': hotelName,
    'guestProfile.currentRoomNumber': roomNumber,
    'guestProfile.numberOfGuests': parseInt(guestCount),
    'guestProfile.checkInTime': serverTimestamp()
  })
}

/**
 * Check the guest out.
 * Direct Firestore update.
 */
export const checkOutGuest = async (uid) => {
  const userRef = doc(db, 'users', uid)
  const userSnap = await getDoc(userRef)
  if (userSnap.exists()) {
    const data = userSnap.data()
    const gp = data.guestProfile || {}
    const currentStay = {
      hotelCode: gp.currentHotelCode || '',
      hotelName: gp.currentHotelName || '',
      roomNumber: gp.currentRoomNumber || '',
      checkInTime: gp.checkInTime || null,
      checkOutTime: serverTimestamp()
    }
    await updateDoc(userRef, {
      'guestProfile.isCurrentlyStaying': false,
      'guestProfile.currentHotelCode': null,
      'guestProfile.currentHotelName': null,
      'guestProfile.currentRoomNumber': null,
      'guestProfile.stayHistory': arrayUnion(currentStay)
    })
  }
}
