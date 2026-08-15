import { onCall, HttpsError } from 'firebase-functions/v2/https'
import admin from 'firebase-admin'

function buildIncidentId(roomNumber, emergencyType) {
  const timestamp = Date.now()
  const randomSuffix = Math.floor(1000 + Math.random() * 9000)
  return `inc_${timestamp}_${roomNumber}_${emergencyType}_${randomSuffix}`
}

function floorFromRoom(roomStr) {
  const clean = roomStr.trim()
  if (!clean) return '1'
  return clean.length >= 3 ? clean.substring(0, clean.length - 2) : '1'
}

/**
 * Trigger SOS (Guest only)
 */
export const triggerSOS = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'You must be logged in to trigger SOS.')
  }

  const { uid } = request.auth
  const { emergencyType } = request.data
  
  const validTypes = ['fire', 'medical', 'security', 'common']
  const type = (emergencyType || 'common').toLowerCase()
  if (!validTypes.includes(type)) {
    throw new HttpsError('invalid-argument', 'Invalid emergency type.')
  }

  const db = admin.firestore()
  const rtdb = admin.database()

  // 1. Fetch user profile and validate active stay
  const userSnap = await db.collection('users').doc(uid).get()
  if (!userSnap.exists) {
    throw new HttpsError('not-found', 'User profile not found.')
  }
  const userProfile = userSnap.data()
  if (userProfile.role !== 'guest') {
    throw new HttpsError('permission-denied', 'Only guests can trigger SOS.')
  }

  const guestProfile = userProfile.guestProfile || {}
  if (!guestProfile.isCurrentlyStaying || !guestProfile.currentHotelCode || !guestProfile.currentRoomNumber) {
    throw new HttpsError('failed-precondition', 'You must be checked in with active stay to trigger SOS.')
  }

  const hotelCode = guestProfile.currentHotelCode.toUpperCase()
  const roomNumber = String(guestProfile.currentRoomNumber)
  const floor = floorFromRoom(roomNumber)
  const guestName = userProfile.name || 'Guest'
  const guestPhone = userProfile.phone || 'N/A'
  const numberOfGuests = guestProfile.numberOfGuests || 1

  // 2. Check for duplicate active SOS (Rapid click protection)
  const activeIncidentsSnap = await db.collection('incidents')
    .where('hotelCode', '==', hotelCode)
    .where('roomNumber', '==', roomNumber)
    .where('status', 'in', ['active', 'assigned', 'arrived'])
    .limit(1)
    .get()

  if (!activeIncidentsSnap.empty) {
    const existingIncident = activeIncidentsSnap.docs[0].data()
    return {
      incidentId: existingIncident.incidentId,
      status: existingIncident.status,
      isDuplicate: true,
      message: 'An active incident already exists for your room.'
    }
  }

  // 3. Generate Incident ID and payloads
  const incidentId = buildIncidentId(roomNumber, type)
  const triggeredAt = Date.now()

  const realtimePayload = {
    incidentId,
    hotelCode,
    roomNumber,
    floor,
    guestId: uid,
    guestName,
    guestPhone,
    numberOfGuests,
    emergencyType: type,
    triggeredAt,
    timestamp: triggeredAt,
    status: 'active',
    assignedStaffId: null,
    assignedStaffName: null,
    assignedDesignation: null,
    acceptedAt: null,
    arrivedAt: null,
  }

  const incidentPayload = {
    incidentId,
    hotelCode,
    roomNumber,
    floor,
    guestName,
    guestPhone,
    emergencyType: type,
    type: type.toUpperCase(),
    triggeredAt,
    guest: {
      userId: uid,
      name: guestName,
      phone: guestPhone,
      roomNumber,
      floor,
      numberOfGuests,
    },
    emergency: {
      type,
      triggeredAt,
    },
    response: {
      assignedStaffId: null,
      assignedStaffName: null,
      acceptedAt: null,
      arrivedAt: null,
      resolvedAt: null,
      resolvedBy: null,
      resolutionNotes: '',
    },
    status: 'active',
    timeline: [
      {
        event: 'TRIGGERED',
        timestamp: triggeredAt,
        actor: uid,
        actorName: guestName,
        source: 'manual',
      },
    ],
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  }

  // Write atomically
  await db.runTransaction(async (transaction) => {
    transaction.set(db.collection('incidents').doc(incidentId), incidentPayload)
  })

  // Write RTDB nodes
  await Promise.all([
    rtdb.ref(`sos/${hotelCode}/${roomNumber}`).set(realtimePayload),
    rtdb.ref(`active_incidents/${incidentId}`).set({
      hotelCode,
      roomNumber,
      guestId: uid,
      assignedStaffId: null
    })
  ])

  // Post system message
  try {
    const sysMsgRef = rtdb.ref(`chats/${incidentId}`).push()
    await sysMsgRef.set({
      messageId: sysMsgRef.key,
      type: 'system_message',
      message: `Guest triggered a ${type} SOS from Room ${roomNumber}.`,
      timestamp: Date.now()
    })
  } catch (err) {
    console.warn('Failed to post initial system message:', err)
  }

  return { incidentId, status: 'active', isDuplicate: false }
})

/**
 * Accept Incident (Staff only) - Transactional Race-Condition Protection
 */
export const acceptIncident = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'You must be logged in.')
  }

  const staffUid = request.auth.uid
  const { incidentId } = request.data
  if (!incidentId) {
    throw new HttpsError('invalid-argument', 'Incident ID is required.')
  }

  const db = admin.firestore()
  const rtdb = admin.database()

  // 1. Fetch staff profile and validate roles
  const staffSnap = await db.collection('users').doc(staffUid).get()
  if (!staffSnap.exists) {
    throw new HttpsError('not-found', 'Staff profile not found.')
  }
  const staffProfile = staffSnap.data()
  if (staffProfile.role !== 'staff') {
    throw new HttpsError('permission-denied', 'Only staff members can accept incidents.')
  }

  const staffDetails = staffProfile.staffProfile || {}
  if (!staffDetails.isApproved) {
    throw new HttpsError('permission-denied', 'Your staff account has not been approved by an admin yet.')
  }
  if (!staffDetails.isOnDuty) {
    throw new HttpsError('failed-precondition', 'You must toggle On Duty status before accepting incidents.')
  }

  const hotelCode = staffDetails.hotelCode
  const staffName = staffProfile.name || 'Staff'
  const designation = staffDetails.designation || 'general'

  // 2. Transaction to assign incident atomically (prevents Staff B from overwriting Staff A)
  const incidentRef = db.collection('incidents').doc(incidentId)
  
  await db.runTransaction(async (transaction) => {
    const incidentSnap = await transaction.get(incidentRef)
    if (!incidentSnap.exists) {
      throw new HttpsError('not-found', 'Incident not found.')
    }
    
    const incident = incidentSnap.data()
    if (incident.status !== 'active' || incident.response?.assignedStaffId) {
      throw new HttpsError('failed-precondition', 'This incident has already been assigned to another responder.')
    }

    // Verify hotel match
    if (incident.hotelCode !== hotelCode) {
      throw new HttpsError('permission-denied', 'You cannot accept incidents for other hotels.')
    }

    // Perform updates
    transaction.update(incidentRef, {
      status: 'assigned',
      'response.assignedStaffId': staffUid,
      'response.assignedStaffName': staffName,
      'response.acceptedAt': admin.firestore.FieldValue.serverTimestamp(),
      timeline: admin.firestore.FieldValue.arrayUnion({
        event: 'STAFF_ACCEPTED',
        timestamp: Date.now(),
        actor: staffUid,
        actorName: staffName,
      })
    })

    // Add to staff activeIncidents
    transaction.update(db.collection('users').doc(staffUid), {
      'staffProfile.activeIncidents': admin.firestore.FieldValue.arrayUnion(incidentId)
    })
  })

  // 3. Update RTDB values
  const incidentSnap = await incidentRef.get()
  const incident = incidentSnap.data()
  const roomNumber = incident.roomNumber

  await Promise.all([
    // Update active SOS node
    rtdb.ref(`sos/${hotelCode}/${roomNumber}`).update({
      status: 'assigned',
      assignedStaffId: staffUid,
      assignedStaffName: staffName,
      assignedDesignation: designation,
      acceptedAt: Date.now()
    }),
    // Update active incident mapping
    rtdb.ref(`active_incidents/${incidentId}`).update({
      assignedStaffId: staffUid
    }),
    // Set presence currentIncident
    rtdb.ref(`staff_presence/${hotelCode}/${staffUid}`).update({
      currentIncident: incidentId
    })
  ])

  // Post system message
  try {
    const sysMsgRef = rtdb.ref(`chats/${incidentId}`).push()
    await sysMsgRef.set({
      messageId: sysMsgRef.key,
      type: 'system_message',
      message: `${staffName} has accepted this emergency and is on the way.`,
      timestamp: Date.now()
    })
  } catch (err) {
    console.warn('Failed to post accept system message:', err)
  }

  return { success: true }
})

/**
 * Mark Arrived (Staff only)
 */
export const markArrived = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'You must be logged in.')
  }

  const staffUid = request.auth.uid
  const { incidentId } = request.data
  if (!incidentId) {
    throw new HttpsError('invalid-argument', 'Incident ID is required.')
  }

  const db = admin.firestore()
  const rtdb = admin.database()

  const incidentRef = db.collection('incidents').doc(incidentId)
  const incidentSnap = await incidentRef.get()
  if (!incidentSnap.exists) {
    throw new HttpsError('not-found', 'Incident not found.')
  }
  const incident = incidentSnap.data()

  // Validate that caller is the assigned responder
  if (incident.response?.assignedStaffId !== staffUid) {
    throw new HttpsError('permission-denied', 'You are not the assigned responder for this incident.')
  }

  if (incident.status !== 'assigned') {
    throw new HttpsError('failed-precondition', `Invalid incident state: ${incident.status}`)
  }

  const staffName = incident.response.assignedStaffName || 'Staff'

  // Update Firestore
  await incidentRef.update({
    status: 'arrived',
    'response.arrivedAt': admin.firestore.FieldValue.serverTimestamp(),
    timeline: admin.firestore.FieldValue.arrayUnion({
      event: 'STAFF_ARRIVED',
      timestamp: Date.now(),
      actor: staffUid,
      actorName: staffName
    })
  })

  // Update RTDB active node
  await rtdb.ref(`sos/${incident.hotelCode}/${incident.roomNumber}`).update({
    status: 'arrived',
    arrivedAt: Date.now()
  })

  // Post system message
  try {
    const sysMsgRef = rtdb.ref(`chats/${incidentId}`).push()
    await sysMsgRef.set({
      messageId: sysMsgRef.key,
      type: 'system_message',
      message: `${staffName} has arrived at Room ${incident.roomNumber}.`,
      timestamp: Date.now()
    })
  } catch (err) {
    console.warn('Failed to post arrival system message:', err)
  }

  return { success: true }
})

/**
 * Resolve Incident (Staff or Admin, or Guest self-cancel)
 */
export const resolveIncident = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'You must be logged in.')
  }

  const callerUid = request.auth.uid
  const { incidentId, resolutionNotes } = request.data
  if (!incidentId) {
    throw new HttpsError('invalid-argument', 'Incident ID is required.')
  }

  const db = admin.firestore()
  const rtdb = admin.database()

  const incidentRef = db.collection('incidents').doc(incidentId)
  const incidentSnap = await incidentRef.get()
  if (!incidentSnap.exists) {
    throw new HttpsError('not-found', 'Incident not found.')
  }
  const incident = incidentSnap.data()

  if (incident.status === 'resolved') {
    throw new HttpsError('failed-precondition', 'Incident is already resolved.')
  }

  // Fetch caller details to verify permissions
  const callerSnap = await db.collection('users').doc(callerUid).get()
  if (!callerSnap.exists) {
    throw new HttpsError('not-found', 'Caller user profile not found.')
  }
  const callerProfile = callerSnap.data()

  let eventType = 'RESOLVED'
  let note = resolutionNotes || ''

  // Permission logic
  if (callerProfile.role === 'admin') {
    // Admin belongs to hotel
    if (callerProfile.adminProfile?.hotelCode !== incident.hotelCode) {
      throw new HttpsError('permission-denied', 'You cannot resolve incidents for other hotels.')
    }
    eventType = 'ADMIN_RESOLVED'
    if (!note) note = 'Resolved from the admin dashboard.'
  } else if (callerProfile.role === 'guest') {
    // Guest must be the one who triggered it
    if (incident.guest?.userId !== callerUid) {
      throw new HttpsError('permission-denied', 'You can only cancel your own emergency incidents.')
    }
    eventType = 'GUEST_CANCELLED'
    if (!note) note = 'Cancelled by guest from the dashboard.'
  } else if (callerProfile.role === 'staff') {
    // Staff must be the assigned responder
    if (incident.response?.assignedStaffId !== callerUid) {
      throw new HttpsError('permission-denied', 'You must be the assigned staff member to resolve this incident.')
    }
    if (!note) note = 'Resolved by staff.'
  } else {
    throw new HttpsError('permission-denied', 'Role not permitted to resolve incidents.')
  }

  const callerName = callerProfile.name || 'User'
  const assignedStaffId = incident.response?.assignedStaffId

  // 1. Update Firestore Incident
  await incidentRef.update({
    status: 'resolved',
    'response.resolvedAt': admin.firestore.FieldValue.serverTimestamp(),
    'response.resolvedBy': callerUid,
    'response.resolutionNotes': note,
    timeline: admin.firestore.FieldValue.arrayUnion({
      event: eventType,
      timestamp: Date.now(),
      actor: callerUid,
      actorName: callerName,
      note
    })
  })

  // 2. Clean up staff active incident if assigned
  if (assignedStaffId) {
    await db.collection('users').doc(assignedStaffId).update({
      'staffProfile.activeIncidents': admin.firestore.FieldValue.arrayRemove(incidentId)
    })
    
    // Clear RTDB presence currentIncident
    await rtdb.ref(`staff_presence/${incident.hotelCode}/${assignedStaffId}`).update({
      currentIncident: null
    })
  }

  // 3. Clear RTDB nodes
  await Promise.all([
    rtdb.ref(`sos/${incident.hotelCode}/${incident.roomNumber}`).remove(),
    rtdb.ref(`active_incidents/${incidentId}`).remove()
  ])

  // Post system message
  try {
    const sysMsgRef = rtdb.ref(`chats/${incidentId}`).push()
    await sysMsgRef.set({
      messageId: sysMsgRef.key,
      type: 'system_message',
      message: `Emergency resolved by ${callerName}. ${note}`,
      timestamp: Date.now()
    })
  } catch (err) {
    console.warn('Failed to post resolve system message:', err)
  }

  return { success: true }
})
