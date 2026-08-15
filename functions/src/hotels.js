import { onCall, HttpsError } from 'firebase-functions/v2/https'
import admin from 'firebase-admin'

function generateHotelCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += alphabet.charAt(Math.floor(Math.random() * alphabet.length))
  }
  return code
}

/**
 * Register a new hotel (Admin only)
 */
export const registerHotel = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'You must be logged in to register a hotel.')
  }

  const { uid } = request.auth
  const db = admin.firestore()

  // Fetch caller's profile to verify they are an admin
  const userSnap = await db.collection('users').doc(uid).get()
  if (!userSnap.exists) {
    throw new HttpsError('not-found', 'User profile not found.')
  }
  const userProfile = userSnap.data()
  if (userProfile.role !== 'admin') {
    throw new HttpsError('permission-denied', 'Only admins can register hotels.')
  }

  const formData = request.data
  if (!formData.hotelName) {
    throw new HttpsError('invalid-argument', 'Hotel name is required.')
  }

  // Generate unique hotel code and room configuration
  let code = generateHotelCode()
  let docRef = db.collection('hotels').doc(code)
  let docSnap = await docRef.get()

  // Ensure uniqueness
  let attempts = 0
  while (docSnap.exists && attempts < 10) {
    code = generateHotelCode()
    docRef = db.collection('hotels').doc(code)
    docSnap = await docRef.get()
    attempts++
  }

  const floors = parseInt(formData.floors || '1')
  const roomsPerFloor = parseInt(formData.roomsPerFloor || '10')
  const rooms = []
  const floorLayout = {}

  for (let f = 1; f <= floors; f++) {
    floorLayout[f] = []
    for (let r = 1; r <= roomsPerFloor; r++) {
      const roomNum = `${f}${String(r).padStart(2, '0')}`
      rooms.push(roomNum)
      floorLayout[f].push(roomNum)
    }
  }

  const hotelDoc = {
    hotelCode: code,
    hotelName: formData.hotelName,
    adminId: uid,
    adminName: userProfile.name,
    adminEmail: userProfile.email,
    address: {
      street: formData.street || '',
      city: formData.city || '',
      state: formData.state || '',
      pincode: formData.pincode || '',
    },
    contact: {
      phone: formData.phone || '',
      email: formData.email || '',
      emergencyPhone: formData.emergencyContact || '',
    },
    hotelConfig: {
      totalFloors: floors,
      totalRooms: rooms.length,
      roomNumbers: rooms,
      roomsPerFloor: roomsPerFloor,
      floorLayout: floorLayout,
    },
    emergencyNumbers: {
      fire: formData.fireNumber || '101',
      ambulance: formData.ambulanceNumber || '108',
      police: formData.policeNumber || '100',
      security: formData.securityNumber || '',
    },
    staffCategories: {
      fire_safety: !!formData.hasFireSafety,
      medical: !!formData.hasMedical,
      security: !!formData.hasSecurity,
      general: !!formData.hasGeneral,
    },
    registeredAt: admin.firestore.FieldValue.serverTimestamp(),
    isActive: true,
  }

  // Transactionally write hotel and update admin's user doc
  await db.runTransaction(async (transaction) => {
    transaction.set(db.collection('hotels').doc(code), hotelDoc)
    transaction.update(db.collection('users').doc(uid), {
      'adminProfile.hotelCode': code,
      'adminProfile.hotelName': formData.hotelName,
      'adminProfile.isHotelRegistered': true,
    })
  })

  return { hotelCode: code }
})

/**
 * Check a guest into a hotel
 */
export const checkInGuest = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'You must be logged in to check in.')
  }

  const { uid } = request.auth
  const { hotelCode, roomNumber, guestCount } = request.data
  
  if (!hotelCode || !roomNumber) {
    throw new HttpsError('invalid-argument', 'Hotel code and room number are required.')
  }

  const db = admin.firestore()
  const userDocRef = db.collection('users').doc(uid)
  const userSnap = await userDocRef.get()

  if (!userSnap.exists) {
    throw new HttpsError('not-found', 'User profile not found.')
  }
  const userProfile = userSnap.data()
  if (userProfile.role !== 'guest') {
    throw new HttpsError('permission-denied', 'Only guests can check in.')
  }

  // Validate hotel code exists
  const hotelRef = db.collection('hotels').doc(hotelCode.toUpperCase())
  const hotelSnap = await hotelRef.get()
  if (!hotelSnap.exists) {
    throw new HttpsError('not-found', 'Hotel code not found. Please double-check with the front desk.')
  }

  const hotelData = hotelSnap.data()
  const roomNumbers = hotelData.hotelConfig?.roomNumbers || []
  
  // Validate room number exists in hotel configuration
  if (!roomNumbers.includes(String(roomNumber))) {
    throw new HttpsError('invalid-argument', `Room number ${roomNumber} does not exist in this hotel.`)
  }

  // Update guest profilestay history
  const stayRecord = {
    hotelCode: hotelCode.toUpperCase(),
    hotelName: hotelData.hotelName,
    roomNumber: String(roomNumber),
    checkInDate: admin.firestore.Timestamp.now(),
    checkOutDate: null,
    incidentIds: []
  }

  await userDocRef.update({
    'guestProfile.isCurrentlyStaying': true,
    'guestProfile.currentHotelCode': hotelCode.toUpperCase(),
    'guestProfile.currentHotelName': hotelData.hotelName,
    'guestProfile.currentRoomNumber': String(roomNumber),
    'guestProfile.numberOfGuests': parseInt(guestCount || '1'),
    'guestProfile.checkInDate': admin.firestore.FieldValue.serverTimestamp(),
    'guestProfile.checkOutDate': null,
    'guestProfile.stayHistory': admin.firestore.FieldValue.arrayUnion(stayRecord)
  })

  return { success: true }
})

/**
 * Check a guest out
 */
export const checkOutGuest = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'You must be logged in to check out.')
  }

  const { uid } = request.auth
  const db = admin.firestore()
  const userDocRef = db.collection('users').doc(uid)
  const userSnap = await userDocRef.get()

  if (!userSnap.exists) {
    throw new HttpsError('not-found', 'User profile not found.')
  }
  const userProfile = userSnap.data()
  if (userProfile.role !== 'guest') {
    throw new HttpsError('permission-denied', 'Only guests can check out.')
  }

  const currentStay = userProfile.guestProfile || {}
  if (!currentStay.isCurrentlyStaying) {
    throw new HttpsError('failed-precondition', 'You are not currently checked into any hotel.')
  }

  // Find the last stay record in stayHistory and add checkOutDate
  let stayHistory = currentStay.stayHistory || []
  if (stayHistory.length > 0) {
    const lastIndex = stayHistory.length - 1
    if (stayHistory[lastIndex].checkOutDate === null) {
      stayHistory[lastIndex].checkOutDate = admin.firestore.Timestamp.now()
    }
  }

  await userDocRef.update({
    'guestProfile.isCurrentlyStaying': false,
    'guestProfile.currentHotelCode': null,
    'guestProfile.currentHotelName': null,
    'guestProfile.currentRoomNumber': null,
    'guestProfile.checkOutDate': admin.firestore.FieldValue.serverTimestamp(),
    'guestProfile.stayHistory': stayHistory
  })

  return { success: true }
})
