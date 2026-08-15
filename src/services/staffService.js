// src/services/staffService.js
// Staff presence listeners and admin staff-management functions

import { listenStaffPresence } from '../firebase/realtime'
import { httpsCallable } from 'firebase/functions'
import { functions } from '../firebase/config'

/**
 * Subscribe to all staff presence for a hotel.
 * Returns an unsubscribe fn.
 * callback receives { [staffId]: { isOnline, isOnDuty, designation, name, lastSeen } }
 */
export const subscribeToStaffPresence = (hotelCode, callback) =>
  listenStaffPresence(hotelCode, callback)

/**
 * Approve a pending staff member.
 * Invokes the secure approveStaff Cloud Function.
 */
export const approveStaff = async (staffId) => {
  const approveStaffFn = httpsCallable(functions, 'approveStaff')
  await approveStaffFn({ staffId })
}

/**
 * Reject a pending staff request.
 * Invokes the secure rejectStaff Cloud Function.
 */
export const rejectStaff = async (staffId) => {
  const rejectStaffFn = httpsCallable(functions, 'rejectStaff')
  await rejectStaffFn({ staffId })
}

/**
 * Revoke approved staff access.
 * Invokes the secure revokeStaff Cloud Function.
 */
export const revokeStaff = async (staffId) => {
  const revokeStaffFn = httpsCallable(functions, 'revokeStaff')
  await revokeStaffFn({ staffId })
}
