// src/services/sosService.js
// Front-end service wrappers that perform direct client-side writes to Firestore and RTDB

import { db, rtdb } from '../firebase/config'
import { doc, setDoc, updateDoc, serverTimestamp, arrayUnion, collection } from 'firebase/firestore'
import { ref, set, remove, push } from 'firebase/database'

/**
 * Trigger a new SOS emergency directly from the client.
 * 
 * @param {User} currentUser - Firebase Auth user
 * @param {Object} userProfile - Firestore user document
 * @param {'fire'|'medical'|'security'|'common'} emergencyType
 * @returns {Promise<{incidentId, status, isDuplicate}>}
 */
export async function triggerSOS(currentUser, userProfile, emergencyType = 'common') {
  const hotelCode = userProfile.guestProfile.currentHotelCode
  const roomNumber = userProfile.guestProfile.currentRoomNumber
  
  if (!hotelCode || !roomNumber) {
    throw new Error('No active hotel stay found to trigger SOS.')
  }

  // 1. Generate a new incident document ID in Firestore
  const incidentRef = doc(collection(db, 'incidents'))
  const incidentId = incidentRef.id

  const timestamp = Date.now()

  // 2. Write to Firestore (System of Record)
  const incidentDoc = {
    incidentId,
    hotelCode,
    roomNumber,
    guestId: currentUser.uid,
    guestName: userProfile.name,
    type: emergencyType,
    status: 'active',
    triggeredAt: serverTimestamp(),
    response: {
      assignedStaffId: null,
      assignedStaffName: null,
      acceptedAt: null,
      arrivedAt: null,
      resolvedAt: null,
      resolutionNotes: null
    },
    timeline: [
      {
        event: 'TRIGGERED',
        timestamp,
        actor: currentUser.uid,
        actorName: userProfile.name
      }
    ]
  }

  await setDoc(incidentRef, incidentDoc)

  // 3. Write to RTDB (System of Action)
  const sosRef = ref(rtdb, `sos/${hotelCode}/${roomNumber}`)
  await set(sosRef, {
    incidentId,
    roomNumber,
    guestId: currentUser.uid,
    guestName: userProfile.name,
    type: emergencyType,
    status: 'active',
    triggeredAt: timestamp
  })

  // Write active incident mapping to RTDB to satisfy security rules
  const activeIncidentRef = ref(rtdb, `active_incidents/${incidentId}`)
  await set(activeIncidentRef, {
    hotelCode,
    roomNumber,
    guestId: currentUser.uid,
    status: 'active'
  })

  // Create initial chat system message
  const chatRef = ref(rtdb, `chats/${incidentId}`)
  const sysMsg = push(chatRef)
  await set(sysMsg, {
    messageId: sysMsg.key,
    type: 'system_message',
    message: `Emergency triggered: ${emergencyType.toUpperCase()}. Staff have been notified.`,
    timestamp
  })

  return { incidentId, status: 'active', isDuplicate: false }
}

/**
 * Guest cancels/resolves their own active SOS directly from the client.
 * 
 * @param {string} hotelCode
 * @param {string} roomNumber
 * @param {string} incidentId
 * @param {string} guestUid
 */
export async function resolveSOSFromGuest(hotelCode, roomNumber, incidentId, guestUid) {
  if (!incidentId) return

  const timestamp = Date.now()

  // 1. Update Firestore status to resolved
  const incidentRef = doc(db, 'incidents', incidentId)
  await updateDoc(incidentRef, {
    status: 'resolved',
    'response.resolvedAt': serverTimestamp(),
    'response.resolvedBy': guestUid,
    'response.resolutionNotes': 'Cancelled by guest from the dashboard.',
    timeline: arrayUnion({
      event: 'RESOLVED',
      timestamp,
      actor: guestUid,
      actorName: 'Guest (Self-Resolved)'
    })
  })

  // 2. Clean up RTDB live nodes
  await remove(ref(rtdb, `sos/${hotelCode}/${roomNumber}`))
  await remove(ref(rtdb, `active_incidents/${incidentId}`))

  // Post resolution message to chat
  const chatRef = ref(rtdb, `chats/${incidentId}`)
  const msg = push(chatRef)
  await set(msg, {
    messageId: msg.key,
    type: 'system_message',
    message: 'Emergency resolved/cancelled by the guest.',
    timestamp
  })
}
