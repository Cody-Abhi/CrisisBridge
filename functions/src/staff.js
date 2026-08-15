import { onCall, HttpsError } from 'firebase-functions/v2/https'
import admin from 'firebase-admin'

/**
 * Helper to verify caller is admin of the same hotel as the request
 */
async function verifyAdminForRequest(request, staffUid) {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'You must be logged in.')
  }

  const adminUid = request.auth.uid
  const db = admin.firestore()

  // Fetch admin profile
  const adminSnap = await db.collection('users').doc(adminUid).get()
  if (!adminSnap.exists) {
    throw new HttpsError('not-found', 'Admin profile not found.')
  }
  const adminProfile = adminSnap.data()
  if (adminProfile.role !== 'admin') {
    throw new HttpsError('permission-denied', 'Only admins can perform this action.')
  }

  const adminHotel = adminProfile.adminProfile?.hotelCode
  if (!adminHotel) {
    throw new HttpsError('failed-precondition', 'Admin does not belong to any hotel.')
  }

  // Fetch staff request
  const requestSnap = await db.collection('staff_requests').doc(staffUid).get()
  if (!requestSnap.exists) {
    throw new HttpsError('not-found', 'Staff request not found.')
  }
  const staffRequest = requestSnap.data()

  // Enforce hotel isolation
  if (staffRequest.hotelCode !== adminHotel) {
    throw new HttpsError('permission-denied', 'You are not authorized to manage staff requests for this hotel.')
  }

  return { adminUid, adminHotel, staffRequest }
}

/**
 * Approve a pending staff member (Admin only)
 */
export const approveStaff = onCall(async (request) => {
  const { staffId } = request.data
  if (!staffId) {
    throw new HttpsError('invalid-argument', 'Staff ID is required.')
  }

  const { adminUid } = await verifyAdminForRequest(request, staffId)
  const db = admin.firestore()

  const staffUserRef = db.collection('users').doc(staffId)
  const staffUserSnap = await staffUserRef.get()
  if (!staffUserSnap.exists) {
    throw new HttpsError('not-found', 'Staff user profile not found.')
  }

  await db.runTransaction(async (transaction) => {
    transaction.update(staffUserRef, {
      'staffProfile.isApproved': true,
      'staffProfile.approvedBy': adminUid,
      'staffProfile.approvedAt': admin.firestore.FieldValue.serverTimestamp(),
    })
    transaction.update(db.collection('staff_requests').doc(staffId), {
      status: 'approved',
      approvedBy: adminUid,
      approvedAt: admin.firestore.FieldValue.serverTimestamp(),
    })
  })

  return { success: true }
})

/**
 * Reject a pending staff request (Admin only)
 */
export const rejectStaff = onCall(async (request) => {
  const { staffId } = request.data
  if (!staffId) {
    throw new HttpsError('invalid-argument', 'Staff ID is required.')
  }

  const { adminUid } = await verifyAdminForRequest(request, staffId)
  const db = admin.firestore()

  const staffUserRef = db.collection('users').doc(staffId)
  const staffUserSnap = await staffUserRef.get()
  if (!staffUserSnap.exists) {
    throw new HttpsError('not-found', 'Staff user profile not found.')
  }

  await db.runTransaction(async (transaction) => {
    transaction.update(staffUserRef, {
      'staffProfile.isApproved': false,
      'staffProfile.approvedBy': null,
      'staffProfile.approvedAt': null,
      'staffProfile.rejectedAt': admin.firestore.FieldValue.serverTimestamp(),
    })
    transaction.update(db.collection('staff_requests').doc(staffId), {
      status: 'rejected',
      rejectedBy: adminUid,
      rejectedAt: admin.firestore.FieldValue.serverTimestamp(),
    })
  })

  return { success: true }
})

/**
 * Revoke staff member access (Admin only)
 */
export const revokeStaff = onCall(async (request) => {
  const { staffId } = request.data
  if (!staffId) {
    throw new HttpsError('invalid-argument', 'Staff ID is required.')
  }

  const { adminUid } = await verifyAdminForRequest(request, staffId)
  const db = admin.firestore()

  const staffUserRef = db.collection('users').doc(staffId)
  const staffUserSnap = await staffUserRef.get()
  if (!staffUserSnap.exists) {
    throw new HttpsError('not-found', 'Staff user profile not found.')
  }

  await db.runTransaction(async (transaction) => {
    transaction.update(staffUserRef, {
      'staffProfile.isApproved': false,
      'staffProfile.revokedAt': admin.firestore.FieldValue.serverTimestamp(),
    })
    transaction.update(db.collection('staff_requests').doc(staffId), {
      status: 'revoked',
      revokedAt: admin.firestore.FieldValue.serverTimestamp(),
    })
  })

  return { success: true }
})
