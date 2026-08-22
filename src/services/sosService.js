// src/services/sosService.js
// Front-end service wrappers that call Cloud Functions to trigger and resolve SOS incidents

import { getFunctions, httpsCallable } from 'firebase/functions'

/**
 * Trigger a new SOS emergency using Cloud Functions.
 * 
 * @param {User} currentUser - Firebase Auth user (unused, backend uses auth context)
 * @param {Object} userProfile - Firestore user document (unused, backend fetches it)
 * @param {'fire'|'medical'|'security'|'common'} emergencyType
 * @returns {Promise<{incidentId, status, isDuplicate}>}
 */
export async function triggerSOS(currentUser, userProfile, emergencyType = 'common') {
  const functions = getFunctions()
  const triggerSOSFn = httpsCallable(functions, 'triggerSOS')
  
  const result = await triggerSOSFn({ emergencyType })
  return result.data
}

/**
 * Guest cancels/resolves their own active SOS using Cloud Functions.
 * 
 * @param {string} hotelCode
 * @param {string} roomNumber
 * @param {string} incidentId
 * @param {string} guestUid
 */
export async function resolveSOSFromGuest(hotelCode, roomNumber, incidentId, guestUid) {
  if (!incidentId) return

  const functions = getFunctions()
  const resolveSOSFn = httpsCallable(functions, 'resolveSOSFromGuest')

  await resolveSOSFn({ incidentId })
}
