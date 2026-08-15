// src/services/staffService.js
// Staff presence listeners and admin staff-management functions using direct Firestore client writes

import { listenStaffPresence } from '../firebase/realtime'
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore'
import { db, auth } from '../firebase/config'

/**
 * Subscribe to all staff presence for a hotel.
 * Returns an unsubscribe fn.
 * callback receives { [staffId]: { isOnline, isOnDuty, designation, name, lastSeen } }
 */
export const subscribeToStaffPresence = (hotelCode, callback) =>
  listenStaffPresence(hotelCode, callback)

/**
 * Approve a pending staff member.
 * Direct Firestore update.
 */
export const approveStaff = async (staffId) => {
  const staffDocRef = doc(db, 'users', staffId)
  await updateDoc(staffDocRef, {
    'staffProfile.isApproved': true,
    'staffProfile.approvedBy': auth.currentUser.uid,
    'staffProfile.approvedAt': serverTimestamp(),
  })
  await updateDoc(doc(db, 'staff_requests', staffId), {
    status: 'approved',
    approvedBy: auth.currentUser.uid,
    approvedAt: serverTimestamp(),
  })
}

/**
 * Reject a pending staff request.
 * Direct Firestore update.
 */
export const rejectStaff = async (staffId) => {
  const staffDocRef = doc(db, 'users', staffId)
  await updateDoc(staffDocRef, {
    'staffProfile.isApproved': false,
    'staffProfile.approvedBy': null,
    'staffProfile.approvedAt': null,
    'staffProfile.rejectedAt': serverTimestamp(),
  })
  await updateDoc(doc(db, 'staff_requests', staffId), {
    status: 'rejected',
    rejectedBy: auth.currentUser.uid,
    rejectedAt: serverTimestamp(),
  })
}

/**
 * Revoke approved staff access.
 * Direct Firestore update.
 */
export const revokeStaff = async (staffId) => {
  await updateDoc(doc(db, 'users', staffId), {
    'staffProfile.isApproved': false,
    'staffProfile.revokedAt': serverTimestamp(),
  })
  await updateDoc(doc(db, 'staff_requests', staffId), {
    status: 'revoked',
    revokedAt: serverTimestamp(),
  })
}
