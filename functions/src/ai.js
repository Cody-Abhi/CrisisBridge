import { onCall, HttpsError } from 'firebase-functions/v2/https'
import admin from 'firebase-admin'

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1/models/gemini-1.5-flash:generateContent'

function getApiKey() {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    console.error('CRITICAL: GEMINI_API_KEY environment variable is not set.')
  }
  return apiKey
}

/**
 * Guest emergency chatbot proxy.
 * Checks caller check-in status, rate-limits requests, constructions prompt context,
 * calls Gemini, and returns result or falls back to pre-written instructions on error.
 */
export const generateSafetyGuidance = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'You must be logged in.')
  }

  const { uid } = request.auth
  const { incidentId, messages: history, userMessage } = request.data
  
  if (!incidentId || !userMessage) {
    throw new HttpsError('invalid-argument', 'Incident ID and user message are required.')
  }

  const db = admin.firestore()

  // 1. Verify caller has access to the incident
  const incidentRef = db.collection('incidents').doc(incidentId)
  const incidentSnap = await incidentRef.get()
  if (!incidentSnap.exists) {
    throw new HttpsError('not-found', 'Incident not found.')
  }
  const incident = incidentSnap.data()

  // Ensure they are the guest of the incident, or staff/admin of same hotel
  const guestId = incident.guest?.userId
  if (guestId !== uid) {
    // If not the guest, verify if staff or admin of same hotel
    const callerSnap = await db.collection('users').doc(uid).get()
    if (!callerSnap.exists) {
      throw new HttpsError('permission-denied', 'Access denied.')
    }
    const callerProfile = callerSnap.data()
    const callerHotel = callerProfile.role === 'staff'
      ? callerProfile.staffProfile?.hotelCode
      : callerProfile.adminProfile?.hotelCode

    if (callerHotel !== incident.hotelCode) {
      throw new HttpsError('permission-denied', 'You do not have access to this incident.')
    }
  }

  // 2. Per-incident Rate Limiting to prevent cost runs (Max 20 requests per incident)
  let rateLimited = false
  await db.runTransaction(async (transaction) => {
    const snap = await transaction.get(incidentRef)
    const data = snap.data()
    const currentCount = data.aiRequestCount || 0
    if (currentCount >= 20) {
      rateLimited = true
      return
    }
    transaction.update(incidentRef, { aiRequestCount: currentCount + 1 })
  })

  const fallbackMsg = 'Responders are already on the way. Please stay calm, keep your phone with you, and wait for staff arrival.'
  if (rateLimited) {
    console.warn(`Rate limit reached for incident ${incidentId}. Returning fallback safety advice.`)
    return fallbackMsg
  }

  // 3. Construct prompt with system instructions
  const systemPrompt = `You are a hotel safety assistant in Crisis Bridge, a real-time emergency response platform.
Give calm, clear, step-by-step safety instructions. Use simple language. Always reassure that help is coming.
ACTIVE EMERGENCY: Guest triggered a ${incident.emergencyType} alert in room ${incident.roomNumber}. Help dispatched.
Keep responses under 80 words. Never ask for personal information.`

  const apiKey = getApiKey()
  if (!apiKey) {
    return fallbackMsg // Degrade gracefully if key is missing
  }

  // Map history to Gemini format (Strict alternation user / model)
  const recentHistory = (history || []).slice(-10)
  const allMessages = [
    ...recentHistory.map(m => ({
      role: m.role === 'user' ? 'user' : 'model',
      text: m.text
    })),
    { role: 'user', text: userMessage }
  ]

  const contents = []
  allMessages.forEach(m => {
    if (contents.length === 0) {
      if (m.role === 'user') contents.push({ role: 'user', parts: [{ text: m.text }] })
    } else if (contents[contents.length - 1].role !== m.role) {
      contents.push({ role: m.role, parts: [{ text: m.text }] })
    }
  })

  if (contents.length > 0 && contents[contents.length - 1].role !== 'user') {
    contents.pop()
  }

  // Call Gemini REST API
  try {
    const response = await fetch(`${GEMINI_URL}?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: {
          role: 'system',
          parts: [{ text: systemPrompt }]
        },
        contents,
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 250,
          topP: 0.8,
          topK: 40
        },
        safetySettings: [
          { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
          { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
          { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
          { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' }
        ]
      })
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error('Gemini API request failed:', response.status, errorText)
      return fallbackMsg
    }

    const data = await response.json()
    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text
    return reply || 'I am specialized in safety guidance. How can I help you stay safe during this event?'
  } catch (err) {
    console.error('Error invoking Gemini:', err)
    return fallbackMsg
  }
})

/**
 * Helper to build live hotel context on the server securely
 */
async function buildServerContext(db, rtdb, hotelCode) {
  // 1. Fetch hotel config
  const hotelSnap = await db.collection('hotels').doc(hotelCode).get()
  if (!hotelSnap.exists) return 'Hotel configuration is not available.'
  const hotel = hotelSnap.data()

  // 2. Fetch active SOS from RTDB
  let activeSOS = {}
  try {
    const sosSnap = await rtdb.ref(`sos/${hotelCode}`).once('value')
    activeSOS = sosSnap.val() || {}
  } catch (err) {
    console.warn('Failed to read active SOS for context:', err)
  }

  // 3. Fetch staff list
  const staffSnap = await db.collection('users')
    .where('role', '==', 'staff')
    .where('staffProfile.hotelCode', '==', hotelCode)
    .get()
  const staffList = staffSnap.docs.map(d => ({ uid: d.id, ...d.data() }))

  // 4. Fetch pending requests count
  const pendingSnap = await db.collection('staff_requests')
    .where('hotelCode', '==', hotelCode)
    .where('status', '==', 'pending')
    .get()
  const pendingApprovalsCount = pendingSnap.size

  // 5. Fetch resolved incidents today to compute operations stats
  const todayStart = new Date()
  todayStart.setHours(0, 0, 0, 0)
  
  const incidentsSnap = await db.collection('incidents')
    .where('hotelCode', '==', hotelCode)
    .where('createdAt', '>=', admin.firestore.Timestamp.fromDate(todayStart))
    .get()
  
  const incidents = incidentsSnap.docs.map(d => d.data())
  const resolvedToday = incidents.filter(i => i.status === 'resolved')

  // Compute avg response time
  let avgResponseTime = 'N/A'
  const resolvedWithTimestamps = resolvedToday.filter(
    i => i.response?.acceptedAt && i.emergency?.triggeredAt
  )
  if (resolvedWithTimestamps.length > 0) {
    const sumMs = resolvedWithTimestamps.reduce((sum, i) => {
      const accepted = i.response.acceptedAt.toMillis ? i.response.acceptedAt.toMillis() : (i.response.acceptedAt || 0)
      const triggered = i.emergency.triggeredAt.toMillis ? i.emergency.triggeredAt.toMillis() : (i.emergency.triggeredAt || 0)
      return sum + Math.abs(accepted - triggered)
    }, 0)
    const avgSec = Math.floor((sumMs / resolvedWithTimestamps.length) / 1000)
    avgResponseTime = avgSec < 60 ? `${avgSec}s` : `${Math.floor(avgSec / 60)}m ${avgSec % 60}s`
  }

  // Formulate context blocks
  const nowStr = new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })

  const sosEntries = Object.values(activeSOS)
  const sosLines = sosEntries.length > 0
    ? sosEntries.map(s => {
        const ageSec = Math.floor((Date.now() - s.triggeredAt) / 1000)
        const ageMin = Math.floor(ageSec / 60)
        const ageStr = ageMin > 0 ? `${ageMin}m ${ageSec % 60}s ago` : `${ageSec}s ago`
        const assigned = s.assignedStaffName
          ? `Assigned to: ${s.assignedStaffName} (${s.assignedDesignation || s.assignedStaffName}), Status: ${s.status}`
          : 'UNASSIGNED — no staff has accepted yet'
        return `  • Room ${s.roomNumber} | Floor ${s.floor || '?'} | Type: ${s.emergencyType?.toUpperCase()} | Triggered ${ageStr} | ${assigned} | Guests in room: ${s.numberOfGuests || 1}`
      }).join('\n')
    : '  • None — hotel is calm'

  const onDutyStaff = staffList.filter(s => s.staffProfile?.isOnDuty)
  const offDutyStaff = staffList.filter(s => !s.staffProfile?.isOnDuty)

  const staffSummary = staffList.length === 0
    ? '  • No staff data available'
    : [
        ...onDutyStaff.map(s => {
          const p = s.staffProfile || {}
          const active = p.activeIncidents?.length > 0 ? `Handling: ${p.activeIncidents[0]}` : 'Free'
          return `  • [ON DUTY] ${s.name} | ${p.designation} | ${active}`
        }),
        ...offDutyStaff.map(s => `  • [Off Duty] ${s.name} | ${s.staffProfile?.designation || 'staff'}`),
      ].join('\n')

  const ops = `  • Incidents resolved today: ${resolvedToday.length}
  • Avg response time: ${avgResponseTime}
  • Pending staff approvals: ${pendingApprovalsCount}
  • Staff on duty: ${onDutyStaff.length} of ${staffList.length} total`

  return `
╔══════════════════════════════════════════════════╗
  HOTEL: ${hotel.hotelName}
  CODE:  ${hotel.hotelCode}
  TIME:  ${nowStr}
  SIZE:  ${hotel.hotelConfig?.totalFloors || '?'} floors | ${hotel.hotelConfig?.totalRooms || '?'} rooms
╚══════════════════════════════════════════════════╝

ACTIVE EMERGENCIES (${sosEntries.length}):
${sosLines}

STAFF STATUS (${staffList.length} total):
${staffSummary}

OPERATIONS TODAY:
${ops}
`.trim()
}

/**
 * Admin AI Operations Assistant proxy.
 * Checks admin profile, dynamically compiles hotel context, rate-limits,
 * calls Gemini, and returns response.
 */
export const callGeminiAdmin = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'You must be logged in.')
  }

  const { uid } = request.auth
  const { userMessage, messages: history } = request.data
  
  if (!userMessage) {
    throw new HttpsError('invalid-argument', 'User message is required.')
  }

  const db = admin.firestore()
  const rtdb = admin.database()

  // 1. Fetch user profile and verify admin role
  const adminSnap = await db.collection('users').doc(uid).get()
  if (!adminSnap.exists) {
    throw new HttpsError('not-found', 'Admin profile not found.')
  }
  const adminProfile = adminSnap.data()
  if (adminProfile.role !== 'admin') {
    throw new HttpsError('permission-denied', 'Only admins can call the operations AI assistant.')
  }

  const hotelCode = adminProfile.adminProfile?.hotelCode
  if (!hotelCode) {
    throw new HttpsError('failed-precondition', 'You must register a hotel first.')
  }

  // 2. Build live hotel context
  const context = await buildServerContext(db, rtdb, hotelCode)

  const systemPrompt = `You are an intelligent AI operations assistant embedded inside Crisis Bridge — a real-time hotel emergency management system.

Your role is to help the HOTEL ADMIN make fast, informed decisions about emergencies, staff, and operations.

RULES (follow strictly):
1. Be concise — maximum 80 words per reply
2. Always reference specific rooms, staff names, and time elapsed from the CONTEXT
3. If there are unassigned active emergencies, ALWAYS mention them even if not asked
4. Use plain text only — no markdown, no asterisks, no bullet dashes, no headers
5. Never say "I don't know" — use context to give your best specific answer
6. If the admin asks something outside hotel operations, politely redirect them
7. Speak with urgency and precision — lives may depend on your guidance

=== LIVE HOTEL CONTEXT ===
${context}
==========================`

  const apiKey = getApiKey()
  if (!apiKey) {
    throw new HttpsError('failed-precondition', 'Gemini API key is not configured.')
  }

  // Map history to Gemini format (Strict alternation user / model)
  const recentHistory = (history || []).slice(-10)
  const allMessages = [
    ...recentHistory.map(m => ({
      role: m.sender === 'admin' ? 'user' : 'model',
      text: m.text
    })),
    { role: 'user', text: userMessage }
  ]

  const contents = []
  allMessages.forEach(m => {
    if (contents.length === 0) {
      if (m.role === 'user') contents.push({ role: 'user', parts: [{ text: m.text }] })
    } else if (contents[contents.length - 1].role !== m.role) {
      contents.push({ role: m.role, parts: [{ text: m.text }] })
    }
  })

  if (contents.length > 0 && contents[contents.length - 1].role !== 'user') {
    contents.pop()
  }

  // Call Gemini REST API
  try {
    const response = await fetch(`${GEMINI_URL}?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: {
          role: 'system',
          parts: [{ text: systemPrompt }]
        },
        contents,
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 300,
          topP: 0.9,
          topK: 40
        },
        safetySettings: [
          { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
          { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
          { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
          { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' }
        ]
      })
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error('Gemini Admin AI request failed:', response.status, errorText)
      throw new HttpsError('internal', 'Failed to communicate with AI model.')
    }

    const data = await response.json()
    return (
      data.candidates?.[0]?.content?.parts?.[0]?.text ||
      'I could not generate a response. Your live data is still displaying — please try again.'
    )
  } catch (err) {
    console.error('Error invoking Gemini for Admin:', err)
    if (err instanceof HttpsError) throw err
    throw new HttpsError('internal', 'Internal error communicating with AI assistant.')
  }
})
