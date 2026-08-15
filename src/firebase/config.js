import { initializeApp }    from 'firebase/app'
import { getAuth, connectAuthEmulator }          from 'firebase/auth'
import { getFirestore, connectFirestoreEmulator }     from 'firebase/firestore'
import { getDatabase, connectDatabaseEmulator }      from 'firebase/database'
import { getAnalytics }     from 'firebase/analytics'
import { getFunctions, connectFunctionsEmulator }   from 'firebase/functions'

const firebaseConfig = {
  apiKey:            import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain:        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL:       import.meta.env.VITE_FIREBASE_DATABASE_URL,
  projectId:         import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket:     import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId:             import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId:     import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
}

const app = initializeApp(firebaseConfig)

// Analytics (only in browser environment)
let analytics = null
if (typeof window !== 'undefined') {
  analytics = getAnalytics(app)
}

const auth      = getAuth(app)
const db        = getFirestore(app)
const rtdb      = getDatabase(app)
const functions = getFunctions(app)

// Connect to local emulators in development mode if VITE_USE_EMULATORS is set to true
if (import.meta.env.VITE_USE_EMULATORS === 'true') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
  connectDatabaseEmulator(rtdb, '127.0.0.1', 9000)
  connectFunctionsEmulator(functions, '127.0.0.1', 5001)
}

export { analytics, auth, db, rtdb, functions }
export default app
