// src/services/hotelService.js
// Hotel configuration checks and guest stay management (check-in/check-out)

import { doc, getDoc } from 'firebase/firestore'
import { db, functions } from '../firebase/config'
import { httpsCallable } from 'firebase/functions'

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
 * Invokes the secure checkInGuest Cloud Function to validate the hotel and room.
 */
export const checkInGuest = async (uid, { hotelCode, hotelName, roomNumber, guestCount }) => {
  const checkInGuestFn = httpsCallable(functions, 'checkInGuest')
  await checkInGuestFn({
    hotelCode,
    roomNumber,
    guestCount
  })
}

/**
 * Check the guest out.
 * Invokes the secure checkOutGuest Cloud Function to finalize stay history.
 */
export const checkOutGuest = async (uid) => {
  const checkOutGuestFn = httpsCallable(functions, 'checkOutGuest')
  await checkOutGuestFn()
}
