import { onDocumentWritten } from 'firebase-functions/v2/firestore'
import admin from 'firebase-admin'

/**
 * Triggered whenever a document under /users/{userId} is written.
 * Syncs the critical role, hotelCode, name, and approval status to RTDB.
 * This allows RTDB security rules to perform role and hotel isolation checks.
 */
export const onUserProfileWrite = onDocumentWritten('users/{userId}', async (event) => {
  const userId = event.params.userId
  const rtdb = admin.database()

  // If document was deleted, remove it from RTDB users tree
  if (!event.data || !event.data.after.exists()) {
    await rtdb.ref(`users/${userId}`).remove()
    return
  }

  const data = event.data.after.data()
  let hotelCode = null
  let isApproved = false
  let roomNumber = null

  if (data.role === 'guest' && data.guestProfile) {
    hotelCode = data.guestProfile.currentHotelCode || null
    roomNumber = data.guestProfile.currentRoomNumber || null
  } else if (data.role === 'staff' && data.staffProfile) {
    hotelCode = data.staffProfile.hotelCode || null
    isApproved = data.staffProfile.isApproved || false
  } else if (data.role === 'admin' && data.adminProfile) {
    hotelCode = data.adminProfile.hotelCode || null
  }

  // Set normalized representation in RTDB users tree
  await rtdb.ref(`users/${userId}`).set({
    role: data.role || null,
    hotelCode: hotelCode ? hotelCode.toUpperCase() : null,
    isApproved: isApproved,
    roomNumber: roomNumber ? String(roomNumber) : null,
    name: data.name || null,
  })
})
