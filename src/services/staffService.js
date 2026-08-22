// src/services/staffService.js
// Staff presence listeners and admin staff-management functions using Cloud Functions

import { listenStaffPresence } from '../firebase/realtime'
import { getFunctions, httpsCallable } from 'firebase/functions'

/**
 * Subscribe to all staff presence for a hotel.
 * Returns an unsubscribe fn.
 * callback receives { [staffId]: { isOnline, isOnDuty, designation, name, lastSeen } }
 */
export const subscribeToStaffPresence = (hotelCode, callback) =>
  listenStaffPresence(hotelCode, callback)

/**
 * Approve a pending staff member.
 * Calls cloud function.
 */
export const approveStaff = async (staffId) => {
  const functions = getFunctions()
  const approveStaffFn = httpsCallable(functions, 'approveStaff')
  await approveStaffFn({ staffId })
}

/**
 * Reject a pending staff request.
 * Calls cloud function.
 */
export const rejectStaff = async (staffId) => {
  const functions = getFunctions()
  const rejectStaffFn = httpsCallable(functions, 'rejectStaff')
  await rejectStaffFn({ staffId })
}

/**
 * Revoke approved staff access.
 * Calls cloud function.
 */
export const revokeStaff = async (staffId) => {
  const functions = getFunctions()
  const revokeStaffFn = httpsCallable(functions, 'revokeStaff')
  await revokeStaffFn({ staffId })
}
