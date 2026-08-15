// src/services/sosService.js
// Front-end service wrappers that invoke secure Cloud Functions for SOS lifecycle operations

import { httpsCallable } from 'firebase/functions'
import { functions } from '../firebase/config'

/**
 * Trigger a new SOS emergency.
 * Calls the secure triggerSOS Cloud Function which validates the guest stay, room, 
 * creates the incident records in Firestore and RTDB, and broadcasts the alert.
 * 
 * @param {User} currentUser - Firebase Auth user (unused, kept for contract compatibility)
 * @param {Object} userProfile - Firestore user document (unused, kept for contract compatibility)
 * @param {'fire'|'medical'|'security'|'common'} emergencyType
 * @returns {Promise<{incidentId, status, isDuplicate}>}
 */
export async function triggerSOS(currentUser, userProfile, emergencyType = 'common') {
  const triggerSOSFn = httpsCallable(functions, 'triggerSOS')
  const result = await triggerSOSFn({ emergencyType })
  return result.data
}

/**
 * Guest cancels/resolves their own active SOS.
 * Calls the secure resolveIncident Cloud Function.
 * 
 * @param {string} hotelCode - (unused, kept for contract compatibility)
 * @param {string} roomNumber - (unused, kept for contract compatibility)
 * @param {string} incidentId - The incident to resolve
 * @param {string} guestUid - (unused, kept for contract compatibility)
 */
export async function resolveSOSFromGuest(hotelCode, roomNumber, incidentId, guestUid) {
  if (!incidentId) return
  const resolveIncidentFn = httpsCallable(functions, 'resolveIncident')
  await resolveIncidentFn({
    incidentId,
    resolutionNotes: 'Cancelled by guest from the dashboard.'
  })
}
