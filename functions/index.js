// functions/index.js
import admin from 'firebase-admin'

// Initialize the Firebase Admin SDK once for the entire functions runtime
admin.initializeApp()

// Export triggers and callables
export { onUserProfileWrite } from './src/auth.js'
export { registerHotel, checkInGuest, checkOutGuest } from './src/hotels.js'
export { approveStaff, rejectStaff, revokeStaff } from './src/staff.js'
export { triggerSOS, acceptIncident, markArrived, resolveIncident } from './src/incidents.js'
export { generateSafetyGuidance, callGeminiAdmin } from './src/ai.js'
