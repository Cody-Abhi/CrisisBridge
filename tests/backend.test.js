// tests/backend.test.js
// Integration and security testing suite for CrisisBridge backend running against local emulators

import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { initializeApp } from 'firebase/app'
import { getAuth, connectAuthEmulator, createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth'
import { getFirestore, connectFirestoreEmulator, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore'
import { getDatabase, connectDatabaseEmulator, ref, get } from 'firebase/database'
import { getFunctions, connectFunctionsEmulator, httpsCallable } from 'firebase/functions'

const PROJECT_ID = 'demo-safestay'
const testConfig = {
  apiKey: 'mock-api-key-for-emulator-testing',
  authDomain: `${PROJECT_ID}.firebaseapp.com`,
  projectId: PROJECT_ID,
  storageBucket: `${PROJECT_ID}.firebasestorage.app`,
  messagingSenderId: '123456789',
  appId: '1:123456789:web:abcdef',
  databaseURL: `http://127.0.0.1:9000?ns=${PROJECT_ID}-default-rtdb`
}

// Initialize test client instances
const testApp = initializeApp(testConfig)
const auth = getAuth(testApp)
const db = getFirestore(testApp)
const rtdb = getDatabase(testApp)
const functions = getFunctions(testApp)

// Connect client instances to emulators
connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
connectFirestoreEmulator(db, '127.0.0.1', 8080)
connectDatabaseEmulator(rtdb, '127.0.0.1', 9000)
connectFunctionsEmulator(functions, '127.0.0.1', 5001)

// Helper to clear emulator states to guarantee test isolation
async function clearEmulators() {
  // Clear Firestore
  await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`, {
    method: 'DELETE'
  })
  // Clear RTDB
  await fetch(`http://127.0.0.1:9000/.json?ns=${PROJECT_ID}-default-rtdb`, {
    method: 'PUT',
    body: 'null'
  })
  // Clear Auth
  await fetch(`http://127.0.0.1:9099/emulator/v1/projects/${PROJECT_ID}/accounts`, {
    method: 'DELETE'
  })
}

// Helper to create a user and seed their Firestore profile directly (simulating client signup)
async function registerUser(email, password, name, role, profileData = {}) {
  const { user } = await createUserWithEmailAndPassword(auth, email, password)
  const profile = {
    uid: user.uid,
    name,
    email,
    phone: '1234567890',
    role,
    createdAt: new Date().toISOString()
  }

  if (role === 'guest') {
    profile.guestProfile = {
      isCurrentlyStaying: false,
      currentHotelCode: null,
      currentHotelName: null,
      currentRoomNumber: null,
      numberOfGuests: 1,
      stayHistory: []
    }
  } else if (role === 'staff') {
    profile.staffProfile = {
      hotelCode: profileData.hotelCode || '',
      hotelName: profileData.hotelName || 'Test Hotel',
      designation: profileData.designation || 'general',
      employeeId: 'EMP123',
      isApproved: false,
      isOnDuty: false,
      activeIncidents: []
    }
    // Mirror signup staff_request
    await setDoc(doc(db, 'staff_requests', user.uid), {
      staffId: user.uid,
      staffName: name,
      staffEmail: email,
      staffPhone: '1234567890',
      designation: profileData.designation || 'general',
      hotelCode: profileData.hotelCode || '',
      hotelName: profileData.hotelName || 'Test Hotel',
      requestedAt: new Date().toISOString(),
      status: 'pending'
    })
  } else if (role === 'admin') {
    profile.adminProfile = {
      hotelCode: null,
      hotelName: null,
      isHotelRegistered: false
    }
  }

  await setDoc(doc(db, 'users', user.uid), profile)
  return user.uid
}

describe('CrisisBridge Backend Test Suite', () => {
  beforeAll(async () => {
    // Set mock environment variables for functions locally
    process.env.GEMINI_API_KEY = 'mock-gemini-key'
  })

  beforeEach(async () => {
    await clearEmulators()
  })

  describe('E2E Incident Lifecycle', () => {
    it('should complete check-in, trigger SOS, assign staff, mark arrived, and resolve incident successfully', async () => {
      // 1. Create Admin & Register Hotel
      const adminUid = await registerUser('admin@hotel.com', 'password123', 'Admin Bob', 'admin')
      await signInWithEmailAndPassword(auth, 'admin@hotel.com', 'password123')
      const registerHotelFn = httpsCallable(functions, 'registerHotel')
      const hotelResult = await registerHotelFn({
        hotelName: 'Grand Hyatt',
        floors: '3',
        roomsPerFloor: '5'
      })
      const hotelCode = hotelResult.data.hotelCode
      expect(hotelCode).toBeDefined()
      expect(hotelCode.length).toBe(6)

      // 2. Create Guest & Check In
      const guestUid = await registerUser('guest@guest.com', 'password123', 'Guest Alice', 'guest')
      await signInWithEmailAndPassword(auth, 'guest@guest.com', 'password123')
      const checkInGuestFn = httpsCallable(functions, 'checkInGuest')
      await checkInGuestFn({
        hotelCode,
        roomNumber: '204',
        guestCount: '2'
      })

      // Verify check-in Firestore state
      const guestDoc = await getDoc(doc(db, 'users', guestUid))
      expect(guestDoc.data().guestProfile.isCurrentlyStaying).toBe(true)
      expect(guestDoc.data().guestProfile.currentRoomNumber).toBe('204')

      // 3. Create Staff & Approve Staff
      const staffUid = await registerUser('staff@staff.com', 'password123', 'Staff Charlie', 'staff', { hotelCode })
      
      // Admin approves staff
      await signInWithEmailAndPassword(auth, 'admin@hotel.com', 'password123')
      const approveStaffFn = httpsCallable(functions, 'approveStaff')
      await approveStaffFn({ staffId: staffUid })

      const staffDoc = await getDoc(doc(db, 'users', staffUid))
      expect(staffDoc.data().staffProfile.isApproved).toBe(true)

      // Put staff on duty
      await signInWithEmailAndPassword(auth, 'staff@staff.com', 'password123')
      await updateDoc(doc(db, 'users', staffUid), { 'staffProfile.isOnDuty': true })

      // 4. Guest Triggers SOS
      await signInWithEmailAndPassword(auth, 'guest@guest.com', 'password123')
      const triggerSOSFn = httpsCallable(functions, 'triggerSOS')
      const sosResult = await triggerSOSFn({ emergencyType: 'fire' })
      const incidentId = sosResult.data.incidentId
      expect(incidentId).toBeDefined()
      expect(sosResult.data.isDuplicate).toBe(false)

      // Verify active SOS in RTDB and Firestore
      const sosSnap = await get(ref(rtdb, `sos/${hotelCode}/204`))
      expect(sosSnap.exists()).toBe(true)
      expect(sosSnap.val().incidentId).toBe(incidentId)
      expect(sosSnap.val().status).toBe('active')

      const incidentSnap = await getDoc(doc(db, 'incidents', incidentId))
      expect(incidentSnap.exists()).toBe(true)
      expect(incidentSnap.data().status).toBe('active')
      expect(incidentSnap.data().timeline[0].event).toBe('TRIGGERED')

      // 5. Staff Accepts SOS
      await signInWithEmailAndPassword(auth, 'staff@staff.com', 'password123')
      const acceptIncidentFn = httpsCallable(functions, 'acceptIncident')
      await acceptIncidentFn({ incidentId })

      // Verify accepted state
      const sosSnapAfterAccept = await get(ref(rtdb, `sos/${hotelCode}/204`))
      expect(sosSnapAfterAccept.val().status).toBe('assigned')
      expect(sosSnapAfterAccept.val().assignedStaffId).toBe(staffUid)

      const incidentSnapAfterAccept = await getDoc(doc(db, 'incidents', incidentId))
      expect(incidentSnapAfterAccept.data().status).toBe('assigned')
      expect(incidentSnapAfterAccept.data().response.assignedStaffId).toBe(staffUid)
      expect(incidentSnapAfterAccept.data().timeline[1].event).toBe('STAFF_ACCEPTED')

      // 6. Staff Marks Arrived
      const markArrivedFn = httpsCallable(functions, 'markArrived')
      await markArrivedFn({ incidentId })

      // Verify arrival state
      const sosSnapAfterArrive = await get(ref(rtdb, `sos/${hotelCode}/204`))
      expect(sosSnapAfterArrive.val().status).toBe('arrived')

      const incidentSnapAfterArrive = await getDoc(doc(db, 'incidents', incidentId))
      expect(incidentSnapAfterArrive.data().status).toBe('arrived')
      expect(incidentSnapAfterArrive.data().timeline[2].event).toBe('STAFF_ARRIVED')

      // 7. Staff Resolves Incident
      const resolveIncidentFn = httpsCallable(functions, 'resolveIncident')
      await resolveIncidentFn({ incidentId, resolutionNotes: 'Fire put out safely.' })

      // Verify resolved state (RTDB node cleared, Firestore persistent)
      const sosSnapAfterResolve = await get(ref(rtdb, `sos/${hotelCode}/204`))
      expect(sosSnapAfterResolve.exists()).toBe(false) // Deleted from RTDB

      const incidentSnapAfterResolve = await getDoc(doc(db, 'incidents', incidentId))
      expect(incidentSnapAfterResolve.data().status).toBe('resolved')
      expect(incidentSnapAfterResolve.data().response.resolvedBy).toBe(staffUid)
      expect(incidentSnapAfterResolve.data().response.resolutionNotes).toBe('Fire put out safely.')
      expect(incidentSnapAfterResolve.data().timeline[3].event).toBe('RESOLVED')
    })
  })

  describe('Race Condition Acceptance Protection', () => {
    it('should assign only one responder when multiple staff attempt to accept simultaneously', async () => {
      // Setup Hotel
      const adminUid = await registerUser('admin@hotel.com', 'password123', 'Admin Bob', 'admin')
      await signInWithEmailAndPassword(auth, 'admin@hotel.com', 'password123')
      const registerHotelFn = httpsCallable(functions, 'registerHotel')
      const hotelResult = await registerHotelFn({ hotelName: 'Hyatt', floors: '2', roomsPerFloor: '5' })
      const hotelCode = hotelResult.data.hotelCode

      // Setup Guest & Check In
      const guestUid = await registerUser('guest@guest.com', 'password123', 'Guest Alice', 'guest')
      await signInWithEmailAndPassword(auth, 'guest@guest.com', 'password123')
      const checkInGuestFn = httpsCallable(functions, 'checkInGuest')
      await checkInGuestFn({ hotelCode, roomNumber: '102', guestCount: '1' })

      // Setup 2 Staff approved and on duty
      const staff1Uid = await registerUser('staff1@staff.com', 'password123', 'Staff One', 'staff', { hotelCode })
      const staff2Uid = await registerUser('staff2@staff.com', 'password123', 'Staff Two', 'staff', { hotelCode })
      
      await signInWithEmailAndPassword(auth, 'admin@hotel.com', 'password123')
      const approveStaffFn = httpsCallable(functions, 'approveStaff')
      await approveStaffFn({ staffId: staff1Uid })
      await approveStaffFn({ staffId: staff2Uid })

      // Put staff 1 on duty
      await signInWithEmailAndPassword(auth, 'staff1@staff.com', 'password123')
      await updateDoc(doc(db, 'users', staff1Uid), { 'staffProfile.isOnDuty': true })

      // Put staff 2 on duty
      await signInWithEmailAndPassword(auth, 'staff2@staff.com', 'password123')
      await updateDoc(doc(db, 'users', staff2Uid), { 'staffProfile.isOnDuty': true })

      // Trigger SOS
      await signInWithEmailAndPassword(auth, 'guest@guest.com', 'password123')
      const triggerSOSFn = httpsCallable(functions, 'triggerSOS')
      const sosResult = await triggerSOSFn({ emergencyType: 'medical' })
      const incidentId = sosResult.data.incidentId

      // Execute simultaneous calls to acceptIncident
      // We will perform them concurrently using Promise.allSettled
      const acceptIncident1 = async () => {
        await signInWithEmailAndPassword(auth, 'staff1@staff.com', 'password123')
        const fn = httpsCallable(functions, 'acceptIncident')
        return fn({ incidentId })
      }

      const acceptIncident2 = async () => {
        await signInWithEmailAndPassword(auth, 'staff2@staff.com', 'password123')
        const fn = httpsCallable(functions, 'acceptIncident')
        return fn({ incidentId })
      }

      const results = await Promise.allSettled([
        acceptIncident1(),
        acceptIncident2()
      ])

      const fulfilled = results.filter(r => r.status === 'fulfilled')
      const rejected = results.filter(r => r.status === 'rejected')

      // Exactly one staff member must succeed, the other must fail
      expect(fulfilled.length).toBe(1)
      expect(rejected.length).toBe(1)
      expect(rejected[0].reason.message).toContain('already been assigned')

      // Verify Firestore incident has exactly one responder
      const incidentSnap = await getDoc(doc(db, 'incidents', incidentId))
      const assignedId = incidentSnap.data().response.assignedStaffId
      expect([staff1Uid, staff2Uid]).toContain(assignedId)
    })
  })

  describe('Security and Isolation Controls', () => {
    it('should block users belonging to Hotel A from reading or writing Hotel B data', async () => {
      // 1. Setup Hotel A & Guest A
      const adminA = await registerUser('adminA@hotel.com', 'password123', 'Admin A', 'admin')
      await signInWithEmailAndPassword(auth, 'adminA@hotel.com', 'password123')
      const registerHotelFn = httpsCallable(functions, 'registerHotel')
      const hotelARes = await registerHotelFn({ hotelName: 'Hotel A', floors: '2', roomsPerFloor: '2' })
      const hotelACode = hotelARes.data.hotelCode

      const guestAUid = await registerUser('guestA@guest.com', 'password123', 'Guest A', 'guest')
      await signInWithEmailAndPassword(auth, 'guestA@guest.com', 'password123')
      const checkInGuestFn = httpsCallable(functions, 'checkInGuest')
      await checkInGuestFn({ hotelCode: hotelACode, roomNumber: '101', guestCount: '1' })

      // 2. Setup Hotel B & Guest B
      const adminB = await registerUser('adminB@hotel.com', 'password123', 'Admin B', 'admin')
      await signInWithEmailAndPassword(auth, 'adminB@hotel.com', 'password123')
      const hotelBRes = await registerHotelFn({ hotelName: 'Hotel B', floors: '2', roomsPerFloor: '2' })
      const hotelBCode = hotelBRes.data.hotelCode

      const guestBUid = await registerUser('guestB@guest.com', 'password123', 'Guest B', 'guest')
      await signInWithEmailAndPassword(auth, 'guestB@guest.com', 'password123')
      await checkInGuestFn({ hotelCode: hotelBCode, roomNumber: '101', guestCount: '1' })

      // 3. Guest A triggers SOS in Hotel A
      await signInWithEmailAndPassword(auth, 'guestA@guest.com', 'password123')
      const triggerSOSFn = httpsCallable(functions, 'triggerSOS')
      const sosResult = await triggerSOSFn({ emergencyType: 'security' })
      const incidentIdA = sosResult.data.incidentId

      // 4. Verify Guest B cannot read Guest A's incident document directly (blocked by Firestore rules)
      await signInWithEmailAndPassword(auth, 'guestB@guest.com', 'password123')
      await expect(getDoc(doc(db, 'incidents', incidentIdA))).rejects.toThrow()

      // 5. Verify Staff B from Hotel B cannot accept Incident A
      const staffBUid = await registerUser('staffB@hotel.com', 'password123', 'Staff B', 'staff', { hotelCode: hotelBCode })
      await signInWithEmailAndPassword(auth, 'adminB@hotel.com', 'password123')
      const approveStaffFn = httpsCallable(functions, 'approveStaff')
      await approveStaffFn({ staffId: staffBUid })

      await signInWithEmailAndPassword(auth, 'staffB@hotel.com', 'password123')
      await updateDoc(doc(db, 'users', staffBUid), { 'staffProfile.isOnDuty': true })
      
      const acceptIncidentFn = httpsCallable(functions, 'acceptIncident')
      await expect(acceptIncidentFn({ incidentId: incidentIdA })).rejects.toThrow('permission-denied')
    })
  })
})
