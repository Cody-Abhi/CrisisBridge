const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { getDatabase } = require("firebase-admin/database");
const admin = require("firebase-admin");

admin.initializeApp();

const db = getFirestore();
const rtdb = getDatabase();

exports.ping = onCall((request) => {
  return { status: "ok" };
});

exports.registerHotel = onCall(async (request) => {
  const { auth, data } = request;
  if (!auth) {
    throw new HttpsError("unauthenticated", "User must be authenticated.");
  }
  const uid = auth.uid;
  const userDocRef = db.collection("users").doc(uid);
  const userDoc = await userDocRef.get();

  if (!userDoc.exists || userDoc.data().role !== 'admin') {
    throw new HttpsError("permission-denied", "Only admins can register hotels.");
  }

  if (userDoc.data().adminProfile?.isHotelRegistered) {
    throw new HttpsError("failed-precondition", "Admin has already registered a hotel.");
  }

  const { hotelCode, hotelName, hotelConfig, emergencyContacts, address, contact, staffCategories } = data;
  if (!hotelCode || !hotelName) {
    throw new HttpsError("invalid-argument", "Missing required hotel information.");
  }

  const hotelRef = db.collection("hotels").doc(hotelCode);
  const hotelSnap = await hotelRef.get();
  if (hotelSnap.exists) {
    throw new HttpsError("already-exists", "Hotel code already exists.");
  }

  const hotelData = {
    hotelCode,
    hotelName,
    adminId: uid,
    adminName: userDoc.data().name,
    adminEmail: userDoc.data().email,
    address: address || {},
    contact: contact || {},
    hotelConfig: hotelConfig || {},
    emergencyNumbers: emergencyContacts || {},
    staffCategories: staffCategories || {},
    registeredAt: FieldValue.serverTimestamp(),
    isActive: true,
  };

  const batch = db.batch();
  batch.set(hotelRef, hotelData);
  batch.update(userDocRef, {
    "adminProfile.hotelCode": hotelCode,
    "adminProfile.hotelName": hotelName,
    "adminProfile.isHotelRegistered": true,
  });

  await batch.commit();

  return { success: true };
});

async function checkAdmin(auth, targetHotelCode) {
  if (!auth) throw new HttpsError("unauthenticated", "User must be authenticated.");
  const uid = auth.uid;
  const userDoc = await db.collection("users").doc(uid).get();
  if (!userDoc.exists || userDoc.data().role !== "admin") {
    throw new HttpsError("permission-denied", "Only admins can perform this action.");
  }
  if (userDoc.data().adminProfile.hotelCode !== targetHotelCode) {
    throw new HttpsError("permission-denied", "Admin does not manage this hotel.");
  }
  return uid;
}

exports.approveStaff = onCall(async (request) => {
  const { auth, data } = request;
  const { staffId } = data;
  if (!staffId) throw new HttpsError("invalid-argument", "Missing staffId.");

  const staffReqRef = db.collection("staff_requests").doc(staffId);
  const staffReqDoc = await staffReqRef.get();
  if (!staffReqDoc.exists) throw new HttpsError("not-found", "Staff request not found.");

  const hotelCode = staffReqDoc.data().hotelCode;
  const adminId = await checkAdmin(auth, hotelCode);

  const batch = db.batch();
  batch.update(db.collection("users").doc(staffId), {
    "staffProfile.isApproved": true,
    "staffProfile.approvedBy": adminId,
    "staffProfile.approvedAt": FieldValue.serverTimestamp(),
  });
  batch.update(staffReqRef, {
    status: "approved",
    approvedBy: adminId,
    approvedAt: FieldValue.serverTimestamp(),
  });
  await batch.commit();
  return { success: true };
});

exports.rejectStaff = onCall(async (request) => {
  const { auth, data } = request;
  const { staffId } = data;
  if (!staffId) throw new HttpsError("invalid-argument", "Missing staffId.");

  const staffReqRef = db.collection("staff_requests").doc(staffId);
  const staffReqDoc = await staffReqRef.get();
  if (!staffReqDoc.exists) throw new HttpsError("not-found", "Staff request not found.");

  const hotelCode = staffReqDoc.data().hotelCode;
  const adminId = await checkAdmin(auth, hotelCode);

  const batch = db.batch();
  batch.update(db.collection("users").doc(staffId), {
    "staffProfile.isApproved": false,
    "staffProfile.approvedBy": null,
    "staffProfile.approvedAt": null,
    "staffProfile.rejectedAt": FieldValue.serverTimestamp(),
  });
  batch.update(staffReqRef, {
    status: "rejected",
    rejectedBy: adminId,
    rejectedAt: FieldValue.serverTimestamp(),
  });
  await batch.commit();
  return { success: true };
});

exports.revokeStaff = onCall(async (request) => {
  const { auth, data } = request;
  const { staffId } = data;
  if (!staffId) throw new HttpsError("invalid-argument", "Missing staffId.");

  const staffReqRef = db.collection("staff_requests").doc(staffId);
  const staffReqDoc = await staffReqRef.get();
  if (!staffReqDoc.exists) throw new HttpsError("not-found", "Staff request not found.");

  const hotelCode = staffReqDoc.data().hotelCode;
  await checkAdmin(auth, hotelCode);

  const batch = db.batch();
  batch.update(db.collection("users").doc(staffId), {
    "staffProfile.isApproved": false,
    "staffProfile.revokedAt": FieldValue.serverTimestamp(),
  });
  batch.update(staffReqRef, {
    status: "revoked",
    revokedAt: FieldValue.serverTimestamp(),
  });
  await batch.commit();
  return { success: true };
});

exports.triggerSOS = onCall(async (request) => {
  const { auth, data } = request;
  if (!auth) throw new HttpsError("unauthenticated", "User must be authenticated.");

  const { emergencyType = 'common' } = data;
  const uid = auth.uid;

  const userDoc = await db.collection("users").doc(uid).get();
  if (!userDoc.exists) throw new HttpsError("not-found", "User profile not found.");

  const userProfile = userDoc.data();
  const hotelCode = userProfile.guestProfile?.currentHotelCode;
  const roomNumber = userProfile.guestProfile?.currentRoomNumber;
  const guestName = userProfile.name;

  if (!hotelCode || !roomNumber) {
    throw new HttpsError("failed-precondition", "No active hotel stay found to trigger SOS.");
  }

  const timestamp = Date.now();
  const incidentRef = db.collection("incidents").doc();
  const incidentId = incidentRef.id;

  const incidentDocData = {
    incidentId,
    hotelCode,
    roomNumber,
    guestId: uid,
    guestName,
    type: emergencyType,
    status: 'active',
    triggeredAt: FieldValue.serverTimestamp(),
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
        actor: uid,
        actorName: guestName
      }
    ]
  };

  await incidentRef.set(incidentDocData);

  const sosRef = rtdb.ref(`sos/${hotelCode}/${roomNumber}`);
  await sosRef.set({
    incidentId,
    roomNumber,
    guestId: uid,
    guestName,
    type: emergencyType,
    status: 'active',
    triggeredAt: timestamp
  });

  const activeIncidentRef = rtdb.ref(`active_incidents/${incidentId}`);
  await activeIncidentRef.set({
    hotelCode,
    roomNumber,
    guestId: uid,
    status: 'active'
  });

  const chatRef = rtdb.ref(`chats/${incidentId}`);
  const sysMsgRef = chatRef.push();
  await sysMsgRef.set({
    messageId: sysMsgRef.key,
    type: 'system_message',
    message: `Emergency triggered: ${emergencyType.toUpperCase()}. Staff have been notified.`,
    timestamp
  });

  return { incidentId, status: 'active', isDuplicate: false };
});

exports.resolveSOSFromGuest = onCall(async (request) => {
  const { auth, data } = request;
  if (!auth) throw new HttpsError("unauthenticated", "User must be authenticated.");

  const { incidentId } = data;
  if (!incidentId) throw new HttpsError("invalid-argument", "Missing incidentId.");

  const uid = auth.uid;

  const incidentRef = db.collection("incidents").doc(incidentId);
  const incidentDoc = await incidentRef.get();

  if (!incidentDoc.exists) throw new HttpsError("not-found", "Incident not found.");
  if (incidentDoc.data().guestId !== uid) {
    throw new HttpsError("permission-denied", "Only the guest who triggered the SOS can resolve it.");
  }

  const { hotelCode, roomNumber } = incidentDoc.data();
  const timestamp = Date.now();

  await incidentRef.update({
    status: 'resolved',
    'response.resolvedAt': FieldValue.serverTimestamp(),
    'response.resolvedBy': uid,
    'response.resolutionNotes': 'Cancelled by guest from the dashboard.',
    timeline: FieldValue.arrayUnion({
      event: 'RESOLVED',
      timestamp,
      actor: uid,
      actorName: 'Guest (Self-Resolved)'
    })
  });

  await rtdb.ref(`sos/${hotelCode}/${roomNumber}`).remove();
  await rtdb.ref(`active_incidents/${incidentId}`).remove();

  const chatRef = rtdb.ref(`chats/${incidentId}`);
  const sysMsgRef = chatRef.push();
  await sysMsgRef.set({
    messageId: sysMsgRef.key,
    type: 'system_message',
    message: 'Emergency resolved/cancelled by the guest.',
    timestamp
  });

  return { success: true };
});

async function checkStaffOrAdmin(auth, targetHotelCode) {
  if (!auth) throw new HttpsError("unauthenticated", "User must be authenticated.");
  const uid = auth.uid;
  const userDoc = await db.collection("users").doc(uid).get();
  if (!userDoc.exists) throw new HttpsError("not-found", "User not found.");

  const userData = userDoc.data();
  if (userData.role === 'admin' && userData.adminProfile.hotelCode === targetHotelCode) {
    return { uid, name: userData.name, role: 'admin', designation: 'admin' };
  }
  if (userData.role === 'staff' && userData.staffProfile.hotelCode === targetHotelCode) {
    return { uid, name: userData.name, role: 'staff', designation: userData.staffProfile.designation };
  }
  throw new HttpsError("permission-denied", "User does not have permission for this hotel.");
}

exports.acceptSOS = onCall(async (request) => {
  const { auth, data } = request;
  const { incidentId } = data;
  if (!incidentId) throw new HttpsError("invalid-argument", "Missing incidentId.");

  const incidentRef = db.collection("incidents").doc(incidentId);
  const incidentDoc = await incidentRef.get();
  if (!incidentDoc.exists) throw new HttpsError("not-found", "Incident not found.");

  const hotelCode = incidentDoc.data().hotelCode;
  const user = await checkStaffOrAdmin(auth, hotelCode);

  const timestamp = Date.now();

  const batch = db.batch();
  batch.update(incidentRef, {
    'status': 'assigned',
    'response.assignedStaffId': user.uid,
    'response.assignedStaffName': user.name,
    'response.acceptedAt': FieldValue.serverTimestamp(),
    timeline: FieldValue.arrayUnion({
      event: 'STAFF_ACCEPTED',
      timestamp,
      actor: user.uid,
      actorName: user.name
    })
  });

  batch.update(db.collection("users").doc(user.uid), {
    'staffProfile.activeIncidents': FieldValue.arrayUnion(incidentId)
  });

  await rtdb.ref(`sos/${hotelCode}/${incidentDoc.data().roomNumber}`).update({
    status: 'assigned',
    assignedStaffId: user.uid,
    assignedStaffName: user.name,
    assignedDesignation: user.designation,
    acceptedAt: timestamp,
  });

  const chatRef = rtdb.ref(`chats/${incidentId}`);
  const sysMsgRef = chatRef.push();
  await sysMsgRef.set({
    messageId: sysMsgRef.key,
    type: 'system_message',
    message: `${user.name} has accepted the emergency and is responding.`,
    timestamp
  });

  await batch.commit();
  return { success: true };
});

exports.arriveSOS = onCall(async (request) => {
  const { auth, data } = request;
  const { incidentId } = data;
  if (!incidentId) throw new HttpsError("invalid-argument", "Missing incidentId.");

  const incidentRef = db.collection("incidents").doc(incidentId);
  const incidentDoc = await incidentRef.get();
  if (!incidentDoc.exists) throw new HttpsError("not-found", "Incident not found.");

  const hotelCode = incidentDoc.data().hotelCode;
  const user = await checkStaffOrAdmin(auth, hotelCode);

  const timestamp = Date.now();

  await incidentRef.update({
    'status': 'arrived',
    'response.arrivedAt': FieldValue.serverTimestamp(),
    timeline: FieldValue.arrayUnion({
      event: 'STAFF_ARRIVED',
      timestamp,
      actor: user.uid,
      actorName: user.name
    })
  });

  await rtdb.ref(`sos/${hotelCode}/${incidentDoc.data().roomNumber}`).update({
    status: 'arrived',
    arrivedAt: timestamp,
  });

  const chatRef = rtdb.ref(`chats/${incidentId}`);
  const sysMsgRef = chatRef.push();
  await sysMsgRef.set({
    messageId: sysMsgRef.key,
    type: 'system_message',
    message: `${user.name} has arrived at the location.`,
    timestamp
  });

  return { success: true };
});

exports.resolveSOSByStaff = onCall(async (request) => {
  const { auth, data } = request;
  const { incidentId, notes } = data;
  if (!incidentId) throw new HttpsError("invalid-argument", "Missing incidentId.");

  const incidentRef = db.collection("incidents").doc(incidentId);
  const incidentDoc = await incidentRef.get();
  if (!incidentDoc.exists) throw new HttpsError("not-found", "Incident not found.");

  const hotelCode = incidentDoc.data().hotelCode;
  const user = await checkStaffOrAdmin(auth, hotelCode);

  const timestamp = Date.now();

  const batch = db.batch();
  batch.update(incidentRef, {
    'status': 'resolved',
    'response.resolvedAt': FieldValue.serverTimestamp(),
    'response.resolutionNotes': notes || 'Resolved by responder.',
    timeline: FieldValue.arrayUnion({
      event: 'RESOLVED',
      timestamp,
      actor: user.uid,
      actorName: user.name,
      note: notes || 'Resolved by responder.'
    })
  });

  batch.update(db.collection("users").doc(user.uid), {
    'staffProfile.activeIncidents': FieldValue.arrayRemove(incidentId)
  });

  await rtdb.ref(`sos/${hotelCode}/${incidentDoc.data().roomNumber}`).remove();

  const chatRef = rtdb.ref(`chats/${incidentId}`);
  const sysMsgRef = chatRef.push();
  await sysMsgRef.set({
    messageId: sysMsgRef.key,
    type: 'system_message',
    message: `Emergency resolved by ${user.name}. ${notes || ''}`,
    timestamp
  });

  await batch.commit();
  return { success: true };
});

exports.resolveSOSByAdmin = onCall(async (request) => {
  const { auth, data } = request;
  const { incidentId, roomKey, roomNumber, resolutionNote } = data;
  if (!incidentId) throw new HttpsError("invalid-argument", "Missing incidentId.");

  const incidentRef = db.collection("incidents").doc(incidentId);
  const incidentDoc = await incidentRef.get();

  let hotelCode;
  let adminId;
  let adminName;

  if (incidentDoc.exists) {
    hotelCode = incidentDoc.data().hotelCode;
    adminId = await checkAdmin(auth, hotelCode);

    const userDoc = await db.collection("users").doc(adminId).get();
    adminName = userDoc.data().name || 'Admin';

    const timestamp = Date.now();

    await incidentRef.update({
      status: 'resolved',
      resolvedAt: FieldValue.serverTimestamp(),
      resolvedBy: adminId,
      resolutionNotes: resolutionNote || 'Resolved from the admin dashboard.',
      'response.resolvedAt': FieldValue.serverTimestamp(),
      'response.resolvedBy': adminId,
      'response.resolvedByName': adminName,
      'response.resolutionNotes': resolutionNote || 'Resolved from the admin dashboard.',
      timeline: FieldValue.arrayUnion({
        event: 'ADMIN_RESOLVED',
        timestamp,
        actor: adminId,
        actorName: adminName,
        note: resolutionNote || 'Resolved from the admin dashboard.',
      }),
    });

    const chatRef = rtdb.ref(`chats/${incidentId}`);
    const sysMsgRef = chatRef.push();
    await sysMsgRef.set({
      messageId: sysMsgRef.key,
      type: 'system_message',
      message: `Emergency resolved by ${adminName}. ${resolutionNote || 'Resolved from the admin dashboard.'}`,
      timestamp
    });
  } else {
    const userDoc = await db.collection("users").doc(auth.uid).get();
    hotelCode = userDoc.data().adminProfile.hotelCode;
  }

  const room = roomKey || roomNumber || incidentDoc.data()?.roomNumber;
  if (room) {
    await rtdb.ref(`sos/${hotelCode}/${room}`).remove();
  }

  return { success: true };
});
