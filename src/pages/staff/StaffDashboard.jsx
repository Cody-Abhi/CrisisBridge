import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { db, rtdb } from '../../firebase/config'
import { doc, getDoc, updateDoc, serverTimestamp, arrayUnion, arrayRemove, collection, query, where, getDocs } from 'firebase/firestore'
import { ref, set, onValue, off, update, push, remove, onDisconnect } from 'firebase/database'
import { getEmergency } from '../../utils/emergencyHelpers'
import { timeAgo } from '../../utils/timeHelpers'
import StaffSidebar from '../../components/staff/StaffSidebar'
import SOSPopup from '../../components/staff/SOSPopup'
import ChatWindow from '../../components/chat/ChatWindow'
import Header from '../../components/layout/Header'
import { useTheme } from '../../contexts/ThemeContext'
import toast from 'react-hot-toast'

export default function StaffDashboard() {
  const { currentUser, userProfile } = useAuth()
  const navigate = useNavigate()
  const { darkMode } = useTheme()

  const [hotel, setHotel] = useState(null)
  const [activeSOS, setActiveSOS] = useState({})
  const [myIncident, setMyIncident] = useState(null)
  const [newSOSAlert, setNewSOSAlert] = useState(null)
  const [isOnDuty, setIsOnDuty] = useState(false)
  const [activeTab, setActiveTab] = useState('grid')
  const [clock, setClock] = useState('')
  const [assignmentStep, setAssignmentStep] = useState(1)
  const [showResolveForm, setShowResolveForm] = useState(false)
  const [resolveNotes, setResolveNotes] = useState('')
  const [triggeredSeconds, setTriggeredSeconds] = useState(0)
  const [incidentHistory, setIncidentHistory] = useState([])
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const isOnDutyRef = useRef(isOnDuty)
  isOnDutyRef.current = isOnDuty

  useEffect(() => {
    const tick = () => setClock(new Date().toLocaleTimeString('en-GB', { hour12: false }))
    tick(); const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (myIncident && assignmentStep < 3) {
      const id = setInterval(() => setTriggeredSeconds(s => s + 1), 1000)
      return () => clearInterval(id)
    }
  }, [myIncident, assignmentStep])

  const isSOSForMe = useCallback((emergencyType, designation) => {
    if (emergencyType === 'common') return true
    if (emergencyType === 'fire' && designation === 'fire_safety') return true
    if (emergencyType === 'medical' && designation === 'medical') return true
    if (emergencyType === 'security' && designation === 'security') return true
    return false
  }, [])

  useEffect(() => {
    if (!userProfile?.staffProfile || !currentUser) return
    const { hotelCode, designation, isOnDuty: savedDuty } = userProfile.staffProfile
    setIsOnDuty(savedDuty || false)

    const fetchHotel = async () => {
      try {
        const snap = await getDoc(doc(db, 'hotels', hotelCode))
        if (snap.exists()) setHotel(snap.data())
      } catch (err) { console.error('Hotel fetch error:', err) }
    }
    fetchHotel()

    const presenceRef = ref(rtdb, `staff_presence/${hotelCode}/${currentUser.uid}`)
    set(presenceRef, {
      staffId: currentUser.uid,
      name: userProfile.name,
      designation,
      isOnline: true,
      isOnDuty: savedDuty || false,
      lastSeen: Date.now(),
      currentIncident: null,
    })
    onDisconnect(presenceRef).update({ isOnline: false, lastSeen: Date.now() })

    const sosRef = ref(rtdb, `sos/${hotelCode}`)
    onValue(sosRef, (snapshot) => {
      const data = snapshot.val() || {}
      setActiveSOS(data)

      Object.values(data).forEach(sos => {
        if (
          sos.status === 'active' &&
          !sos.assignedStaffId &&
          isSOSForMe(sos.emergencyType, designation) &&
          isOnDutyRef.current
        ) {
          setNewSOSAlert(prev => {
            if (prev?.roomNumber === sos.roomNumber) return prev
            return sos
          })
        }
      })

      const mine = Object.values(data).find(s => s.assignedStaffId === currentUser.uid)
      if (mine) {
        setMyIncident(mine)
        setAssignmentStep(mine.status === 'arrived' ? 2 : 1)
      } else {
        setMyIncident(prev => {
          if (prev) setAssignmentStep(3)
          return null
        })
      }
    })

    const fetchHistory = async () => {
      try {
        const q = query(collection(db, 'incidents'), where('response.resolvedBy', '==', currentUser.uid))
        const snap = await getDocs(q)
        setIncidentHistory(snap.docs.map(d => ({ id: d.id, ...d.data() })))
      } catch (err) { console.warn('History fetch error:', err) }
    }
    fetchHistory()

    return () => off(sosRef)
  }, [userProfile, currentUser, isSOSForMe])

  const toggleDuty = async (newDutyState) => {
    if (!userProfile?.staffProfile) return
    const hotelCode = userProfile.staffProfile.hotelCode
    setIsOnDuty(newDutyState)
    try {
      const presenceRef = ref(rtdb, `staff_presence/${hotelCode}/${currentUser.uid}`)
      await update(presenceRef, { isOnDuty: newDutyState })
      await updateDoc(doc(db, 'users', currentUser.uid), { 'staffProfile.isOnDuty': newDutyState })
      toast.success(newDutyState ? 'You are now On Duty' : 'You are now Off Duty')
    } catch (err) { toast.error('Failed to update duty status') }
  }

  const acceptSOS = async (sosData) => {
    const hotelCode = userProfile.staffProfile.hotelCode
    setNewSOSAlert(null)
    try {
      const sosRef = ref(rtdb, `sos/${hotelCode}/${sosData.roomNumber}`)
      await update(sosRef, {
        status: 'assigned',
        assignedStaffId: currentUser.uid,
        assignedStaffName: userProfile.name,
        assignedDesignation: userProfile.staffProfile.designation,
        acceptedAt: Date.now(),
      })
      if (sosData.incidentId) {
        await updateDoc(doc(db, 'incidents', sosData.incidentId), {
          'response.assignedStaffId': currentUser.uid,
          'response.assignedStaffName': userProfile.name,
          'response.acceptedAt': serverTimestamp(),
          status: 'assigned',
          timeline: arrayUnion({
            event: 'STAFF_ACCEPTED',
            timestamp: Date.now(),
            actor: currentUser.uid,
            actorName: userProfile.name,
          }),
        })
        await updateDoc(doc(db, 'users', currentUser.uid), { 'staffProfile.activeIncidents': arrayUnion(sosData.incidentId) })
        const presenceRef = ref(rtdb, `staff_presence/${hotelCode}/${currentUser.uid}`)
        await update(presenceRef, { currentIncident: sosData.incidentId })

        const chatRef = ref(rtdb, `chats/${sosData.incidentId}`)
        const sysMsg = push(chatRef)
        await set(sysMsg, {
          messageId: sysMsg.key,
          type: 'system_message',
          message: `${userProfile.name} has accepted this emergency and is on the way.`,
          timestamp: Date.now(),
        })
      }
      setMyIncident({ ...sosData, status: 'assigned' })
      setAssignmentStep(1)
      setTriggeredSeconds(0)
      setActiveTab('incident')
      toast.success(`Responding to Room ${sosData.roomNumber}`)
    } catch (err) {
      console.error('Accept SOS error:', err)
      toast.error('Failed to accept. Try again.')
    }
  }

  const markArrived = async () => {
    if (!myIncident) return
    const hotelCode = userProfile.staffProfile.hotelCode
    try {
      const sosRef = ref(rtdb, `sos/${hotelCode}/${myIncident.roomNumber}`)
      await update(sosRef, { status: 'arrived', arrivedAt: Date.now() })
      if (myIncident.incidentId) {
        await updateDoc(doc(db, 'incidents', myIncident.incidentId), {
          'response.arrivedAt': serverTimestamp(),
          timeline: arrayUnion({ event: 'STAFF_ARRIVED', timestamp: Date.now(), actor: currentUser.uid }),
        })
        const chatRef = ref(rtdb, `chats/${myIncident.incidentId}`)
        const msg = push(chatRef)
        await set(msg, {
          messageId: msg.key,
          type: 'system_message',
          message: `${userProfile.name} has arrived at Room ${myIncident.roomNumber}.`,
          timestamp: Date.now(),
        })
      }
      setAssignmentStep(2)
      toast.success('Marked as arrived. Guest has been notified.')
    } catch (err) { toast.error('Failed to mark arrived') }
  }

  const resolveIncident = async () => {
    if (!myIncident || !resolveNotes.trim()) return
    const hotelCode = userProfile.staffProfile.hotelCode
    try {
      const sosRef = ref(rtdb, `sos/${hotelCode}/${myIncident.roomNumber}`)
      await remove(sosRef)
      if (myIncident.incidentId) {
        await updateDoc(doc(db, 'incidents', myIncident.incidentId), {
          'response.resolvedAt': serverTimestamp(),
          'response.resolutionNotes': resolveNotes,
          'response.resolvedBy': currentUser.uid,
          status: 'resolved',
          timeline: arrayUnion({ event: 'RESOLVED', timestamp: Date.now(), actor: currentUser.uid }),
        })
        await updateDoc(doc(db, 'users', currentUser.uid), { 'staffProfile.activeIncidents': arrayRemove(myIncident.incidentId) })
        const presenceRef = ref(rtdb, `staff_presence/${hotelCode}/${currentUser.uid}`)
        await update(presenceRef, { currentIncident: null })
        const chatRef = ref(rtdb, `chats/${myIncident.incidentId}`)
        const msg = push(chatRef)
        await set(msg, {
          messageId: msg.key,
          type: 'system_message',
          message: `Emergency resolved by ${userProfile.name}. ${resolveNotes}`,
          timestamp: Date.now(),
        })
      }
      setAssignmentStep(3)
      setShowResolveForm(false)
      toast.success('Emergency resolved and recorded!')
    } catch (err) {
      console.error('Resolve error:', err)
      toast.error('Failed to resolve. Try again.')
    }
  }

  const formatTriggeredTime = (secs) => {
    const m = Math.floor(secs / 60)
    const s = secs % 60
    return `${m}m ${s.toString().padStart(2, '0')}s ago`
  }

  const floorLayout = hotel?.hotelConfig?.floorLayout || {};
  const floors = Object.entries(floorLayout).map(([floor, rooms]) => ({ floor, rooms })).sort((a, b) => Number(a.floor) - Number(b.floor));

  const getRoomType = (room) => {
    const key = String(room)
    if (activeSOS[key]) return activeSOS[key].emergencyType || 'normal'
    return 'normal'
  }

  const getTooltip = (room) => {
    const key = String(room)
    const sos = activeSOS[key]
    if (sos) {
      const minutesAgo = sos.triggeredAt ? Math.floor((Date.now() - sos.triggeredAt) / 60000) : '?'
      return `Room ${room} — ${(sos.emergencyType || 'SOS').toUpperCase()} — ${minutesAgo}m ago`
    }
    return `Room ${room} — Available`
  }

  return (
    <div className={`flex min-h-screen transition-colors duration-300 ${darkMode ? 'dark bg-[#060e20] text-white' : 'bg-slate-50 text-slate-800'}`}>
      <StaffSidebar
        isOnDuty={isOnDuty}
        onToggleDuty={toggleDuty}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        mobileOpen={sidebarOpen}
        onMobileClose={() => setSidebarOpen(false)}
      />

      <main className="flex-1 flex flex-col min-h-screen md:h-screen overflow-hidden min-w-0">
        <Header
          title={{
            grid: 'Room Grid',
            incident: 'My Assignment',
            chat: 'Incident Chat',
            group: 'Staff Channel',
            history: 'My History'
          }[activeTab]}
          subtitle={`${clock} • ${userProfile?.staffProfile?.hotelName || 'CrisisBridge'}`}
          onMenuClick={() => setSidebarOpen(true)}
        />

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-4xl mx-auto">
            <div className="tab-content" key={activeTab}>
              {activeTab === 'grid' && (
                <RoomGridTab floors={floors} activeSOS={activeSOS} getRoomType={getRoomType} getTooltip={getTooltip} darkMode={darkMode} />
              )}
              {activeTab === 'incident' && (
                <MyAssignmentTab
                  myIncident={myIncident}
                  step={assignmentStep}
                  triggeredSeconds={triggeredSeconds}
                  formatTime={formatTriggeredTime}
                  onMarkArrived={markArrived}
                  showResolveForm={showResolveForm}
                  setShowResolveForm={setShowResolveForm}
                  resolveNotes={resolveNotes}
                  setResolveNotes={setResolveNotes}
                  onResolve={resolveIncident}
                  darkMode={darkMode}
                />
              )}
              {activeTab === 'chat' && myIncident?.incidentId && (
                <ChatWindow
                  channelId={myIncident.incidentId}
                  currentUser={currentUser}
                  userProfile={userProfile}
                  title={`INCIDENT CHANNEL — ROOM ${myIncident.roomNumber} 🔥`}
                  isReadOnly={false}
                />
              )}
              {activeTab === 'chat' && !myIncident?.incidentId && (
                <div className="h-[60vh] flex flex-col items-center justify-center text-slate-500">
                  <span className="material-symbols-outlined text-6xl mb-4 opacity-20">forum</span>
                  <h3 className="text-xl font-bold mb-2">NO ACTIVE INCIDENT</h3>
                  <p>Accept an emergency to join the incident chat</p>
                </div>
              )}
              {activeTab === 'group' && (
                <ChatWindow
                  channelId={`staff_${userProfile?.staffProfile?.hotelCode}`}
                  currentUser={currentUser}
                  userProfile={userProfile}
                  title={`STAFF CHANNEL — ${userProfile?.staffProfile?.hotelName || 'HOTEL'} 📡`}
                  isReadOnly={false}
                />
              )}
              {activeTab === 'history' && (
                <IncidentHistoryTab history={incidentHistory} darkMode={darkMode} />
              )}
            </div>
          </div>
        </div>
      </main>

      {newSOSAlert && isOnDuty && (
        <SOSPopup
          sosData={newSOSAlert}
          onAccept={acceptSOS}
          onDecline={() => setNewSOSAlert(null)}
        />
      )}
    </div>
  )
}

function RoomGridTab({ floors, activeSOS, getRoomType, getTooltip, darkMode }) {
  const [hover, setHover] = useState(null)

  if (!floors.length) {
    return (
      <div className="animate-pulse">
        <div className="mb-8">
          <h2 className="text-2xl font-black tracking-tight mb-2">LIVE HOTEL GRID</h2>
          <span className="text-slate-500 font-medium">Loading hotel layout...</span>
        </div>
        <div className={`h-64 flex flex-col items-center justify-center rounded-3xl border-2 border-dashed ${darkMode ? 'bg-white/[0.02] border-white/10' : 'bg-slate-100 border-slate-200'}`}>
          <div className="text-4xl mb-4">🏨</div>
          <h3 className="font-bold">LOADING HOTEL DATA</h3>
          <p className="text-sm text-slate-500">Fetching room configuration...</p>
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-2xl font-black tracking-tight mb-1">LIVE HOTEL GRID</h2>
          <span className="text-slate-500 text-xs font-bold uppercase tracking-widest">Real-time room occupancy states</span>
        </div>
        <div className="px-4 py-1.5 bg-emerald-500/15 text-emerald-400 rounded-full text-xs font-bold border border-emerald-500/20 flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
          Live Monitoring
        </div>
      </div>

      <div className="space-y-10">
        {floors.map((f) => (
          <div className="floor-section" key={f.floor}>
            <div className="flex items-center gap-4 mb-5">
              <span className="text-xs font-black text-slate-500 tracking-[0.2em] uppercase">
                FLOOR {f.floor}
              </span>
              <div className={`flex-1 h-px ${darkMode ? 'bg-white/5' : 'bg-slate-200'}`} />
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">
              {(f.rooms || []).map((room) => {
                const type = getRoomType(room)
                const isSOS = type !== 'normal'

                return (
                  <div
                    key={room}
                    className={[
                      'relative aspect-square rounded-2xl flex flex-col items-center justify-center text-sm font-bold transition-all duration-200 cursor-pointer select-none',
                      type === 'normal'
                        ? darkMode ? 'bg-white/[0.02] border border-white/5 text-slate-500 hover:scale-105 hover:bg-white/[0.04]' : 'bg-slate-100 border border-slate-200 text-slate-400 hover:scale-105 hover:bg-slate-200'
                        : type === 'fire' ? 'bg-red-600 text-white shadow-lg shadow-red-500/30 animate-sos-pulse'
                        : type === 'medical' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-500/30 animate-sos-pulse'
                        : type === 'security' ? 'bg-amber-500 text-amber-950 shadow-lg shadow-amber-500/30 animate-sos-pulse'
                        : 'bg-purple-600 text-white shadow-lg shadow-purple-500/30 animate-sos-pulse'
                    ].join(' ')}
                    onMouseEnter={() => setHover(room)}
                    onMouseLeave={() => setHover(null)}
                  >
                    <span className="text-base mb-1">{isSOS ? (type === 'fire' ? '🔥' : type === 'medical' ? '🏥' : type === 'security' ? '🛡️' : '🆘') : ''}</span>
                    <span className="leading-none mt-0.5">{room}</span>
                    {hover === room && (
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 bg-slate-950 text-white text-[10px] px-3.5 py-2 rounded-xl whitespace-nowrap z-50 shadow-2xl font-black uppercase tracking-wider border border-white/10 animate-in fade-in zoom-in-95 duration-200">
                        {getTooltip(room)}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      <div className={`mt-12 p-5 rounded-3xl flex flex-wrap gap-5 items-center border ${darkMode ? 'bg-white/[0.01] border-white/5' : 'bg-slate-100/50 border-slate-200'}`}>
        <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest mr-2">Legend</div>
        <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
          <div className="w-3 h-3 bg-red-600 rounded-full shadow-lg shadow-red-600/35" /> FIRE
        </div>
        <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
          <div className="w-3 h-3 bg-emerald-600 rounded-full shadow-lg shadow-emerald-600/35" /> MEDICAL
        </div>
        <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
          <div className="w-3 h-3 bg-amber-500 rounded-full shadow-lg shadow-amber-500/35" /> SECURITY
        </div>
        <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
          <div className="w-3 h-3 bg-purple-600 rounded-full shadow-lg shadow-purple-600/35" /> COMMON
        </div>
        <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
          <div className={`w-3 h-3 rounded-full border ${darkMode ? 'bg-white/5 border-white/10' : 'bg-slate-200 border-slate-300'}`} /> AVAILABLE
        </div>
      </div>
    </div>
  )
}

function MyAssignmentTab({ myIncident, step, triggeredSeconds, formatTime, onMarkArrived, showResolveForm, setShowResolveForm, resolveNotes, setResolveNotes, onResolve, darkMode }) {
  if (!myIncident && step !== 3) {
    return (
      <div className="h-[60vh] flex flex-col items-center justify-center text-slate-500">
        <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-5 border ${darkMode ? 'bg-white/[0.02] border-white/5 text-slate-600' : 'bg-slate-100 border-slate-200 text-slate-400'}`}>
          <span className="material-symbols-outlined text-3xl">shield</span>
        </div>
        <h3 className="text-sm font-black uppercase tracking-widest mb-1.5">No Active Assignment</h3>
        <p className="text-xs text-slate-500">Stay on duty to receive emergency alerts.</p>
      </div>
    )
  }

  if (step === 3) {
    return (
      <div className="max-w-xl mx-auto py-8">
        <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-3xl p-10 text-center mb-6">
          <div className="w-16 h-16 bg-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-5 shadow-xl shadow-emerald-500/30">
            <span className="material-symbols-outlined text-white text-3xl">check_circle</span>
          </div>
          <h2 className="text-2xl font-black text-emerald-400 mb-1">EMERGENCY RESOLVED</h2>
          <p className="text-emerald-500/60 text-xs font-bold uppercase tracking-wide">Incident cleared successfully. Good work!</p>
        </div>
        <div className={`rounded-3xl p-6 border ${darkMode ? 'glass-2 border-white/5' : 'bg-white border-slate-200 shadow-sm'}`}>
          <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-6 text-center">Response Timeline</h4>
          <div className="space-y-5">
            {['SOS TRIGGERED', 'ASSIGNED', 'ARRIVED', 'RESOLVED'].map((label, i) => (
              <TimelineItem key={i} label={label} state="resolved" isLast={i === 3} />
            ))}
          </div>
        </div>
      </div>
    )
  }

  const emergency = getEmergency(myIncident?.emergencyType)
  const steps = ['SOS TRIGGERED', 'ASSIGNED', 'ARRIVED', 'RESOLVED']

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <div className={`rounded-3xl p-6 flex items-center gap-5 shadow-lg border transition-all ${
        myIncident.emergencyType === 'fire' ? 'bg-red-950/20 border-red-500/30 text-red-400'
        : myIncident.emergencyType === 'medical' ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-400'
        : myIncident.emergencyType === 'security' ? 'bg-amber-950/20 border-amber-500/30 text-amber-400'
        : 'bg-purple-950/20 border-purple-500/30 text-purple-400'
      }`}>
        <div className="w-14 h-14 bg-white/5 rounded-2xl flex items-center justify-center text-3xl border border-white/10 shrink-0">
          {emergency.icon}
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-xl font-black tracking-tight uppercase leading-none mb-1">{emergency.label} EMERGENCY</h2>
          <p className="opacity-80 text-xs font-bold uppercase tracking-wider">Action required immediately</p>
        </div>
        <div className="px-3.5 py-1.5 bg-white/5 border border-white/10 rounded-xl text-[9px] font-black tracking-widest uppercase shrink-0">
          Active Response
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div className={`rounded-3xl p-6 border ${darkMode ? 'glass-2 border-white/5' : 'bg-white border-slate-200 shadow-sm'}`}>
          <div className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-3">Location Info</div>
          <div className="flex items-end gap-2 mb-1">
            <span className="text-4xl font-black text-white">{myIncident.roomNumber}</span>
            <span className="text-slate-500 font-black mb-1 uppercase text-[10px] tracking-wider">Room</span>
          </div>
          <div className="text-sm font-black text-blue-400 uppercase tracking-wider mb-5">FLOOR {myIncident.floor || myIncident.roomNumber?.[0] || '—'}</div>

          <div className="space-y-3 pt-4 border-t border-white/5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 font-bold uppercase tracking-wider text-[9px]">Guest</span>
              <span className="font-black text-white">{myIncident.guestName || 'Unknown'}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 font-bold uppercase tracking-wider text-[9px]">Phone</span>
              <span className="font-mono font-bold text-slate-300">{myIncident.guestPhone || 'N/A'}</span>
            </div>
          </div>
        </div>

        <div className={`rounded-3xl p-6 border flex flex-col justify-between ${darkMode ? 'glass-2 border-white/5' : 'bg-white border-slate-200 shadow-sm'}`}>
          <div>
            <div className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-3">Response Timer</div>
            <div className="text-3xl font-black text-white">{formatTime(triggeredSeconds)}</div>
            <p className="text-[9px] text-slate-500 font-black uppercase tracking-wider mt-1">Elapsed Response Time</p>
          </div>
          <div className="mt-6 flex items-center gap-2.5 px-3 py-2 bg-blue-500/10 border border-blue-500/20 rounded-xl">
            <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse" />
            <span className="text-[9px] font-black text-blue-400 uppercase tracking-widest">Assigned to you</span>
          </div>
        </div>
      </div>

      <div className={`rounded-3xl p-6 border ${darkMode ? 'glass-2 border-white/5' : 'bg-white border-slate-200 shadow-sm'}`}>
        <h4 className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-6">Process Status</h4>
        <div className="space-y-5">
          {steps.map((label, i) => {
            let state = 'pending'
            if (i <= step) state = 'completed'
            return <TimelineItem key={i} label={label} state={state} isLast={i === 3} />
          })}
        </div>
      </div>

      <div className="space-y-4">
        {step === 1 && (
          <button
            className="w-full bg-blue-600 hover:bg-blue-500 text-white font-black py-4.5 rounded-2xl transition-all shadow-xl shadow-blue-600/20 flex items-center justify-center gap-2 active:scale-[0.98] text-xs uppercase tracking-widest"
            onClick={onMarkArrived}
          >
            <span className="material-symbols-outlined text-[18px]">how_to_reg</span>
            MARK ARRIVED AT ROOM
          </button>
        )}
        {step === 2 && !showResolveForm && (
          <button
            className="w-full bg-red-600 hover:bg-red-500 text-white font-black py-4.5 rounded-2xl transition-all shadow-xl shadow-red-600/20 flex items-center justify-center gap-2 active:scale-[0.98] text-xs uppercase tracking-widest"
            onClick={() => setShowResolveForm(true)}
          >
            <span className="material-symbols-outlined text-[18px]">check_circle</span>
            RESOLVE EMERGENCY
          </button>
        )}
        {showResolveForm && (
          <div className={`rounded-3xl p-5 transition-colors border space-y-4 animate-in fade-in slide-in-from-bottom-4 ${darkMode ? 'bg-white/[0.01] border-white/5' : 'bg-slate-100 border-slate-200'}`}>
            <div className="text-[9px] font-black text-slate-500 uppercase tracking-widest px-1">Resolution Findings</div>
            <textarea
              className={`w-full rounded-2xl p-4 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-red-500/30 transition-all min-h-[100px] resize-none ${darkMode ? 'bg-slate-950 border border-white/5 text-white placeholder-slate-700' : 'bg-white border border-slate-200 text-slate-800'}`}
              placeholder="Describe the action taken and final outcome..."
              value={resolveNotes}
              onChange={(e) => setResolveNotes(e.target.value)}
            />
            <div className="flex gap-2.5">
              <button
                className="flex-1 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white text-xs font-bold py-3.5 rounded-xl transition-all"
                onClick={() => setShowResolveForm(false)}
              >
                Cancel
              </button>
              <button
                className="flex-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-wider py-3.5 px-6 rounded-xl transition-all shadow-lg shadow-emerald-600/20 active:scale-[0.98]"
                onClick={onResolve}
              >
                Confirm Resolution
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function TimelineItem({ label, state, isLast }) {
  const isCompleted = state === 'completed' || state === 'resolved' || state === 'arrived' || (label === 'Assigned')
  const isCurrent = (label === 'Assigned' && state === 'assigned') || (label === 'Arrived' && state === 'arrived')

  return (
    <div className="flex gap-4">
      <div className="flex flex-col items-center">
        <div className={`w-3.5 h-3.5 rounded-full border-2 transition-colors duration-500 ${isCompleted ? 'bg-blue-600 border-blue-600 shadow-[0_0_8px_rgba(37,99,235,0.6)]' :
          isCurrent ? 'border-blue-600 animate-pulse bg-blue-500/20' : 'border-slate-700 bg-transparent'
        }`} />
        {!isLast && (
          <div className={`w-0.5 flex-1 transition-colors duration-500 ${isCompleted ? 'bg-blue-600' : 'bg-slate-800'}`} />
        )}
      </div>
      <div className={`pb-6 transition-colors duration-500 ${isCompleted || isCurrent ? 'text-white' : 'text-slate-500'}`}>
        <p className="text-xs font-black uppercase tracking-wider">{label}</p>
        {isCurrent && <p className="text-[8px] text-blue-400 mt-1.5 uppercase tracking-widest font-black">Active Phase</p>}
      </div>
    </div>
  )
}

function IncidentHistoryTab({ history, darkMode }) {
  const [expanded, setExpanded] = useState(null)

  if (!history || history.length === 0) {
    return (
      <div className="h-[60vh] flex flex-col items-center justify-center text-slate-500 bg-white/[0.01] border-2 border-dashed border-white/5 rounded-3xl mt-6">
        <span className="material-symbols-outlined text-5xl mb-3 opacity-30">history</span>
        <h3 className="text-xs font-black uppercase tracking-widest mb-1">No past incidents found</h3>
        <p className="text-[10px] text-slate-500">Your resolved emergencies history will appear here.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6 mt-6 pb-20">
      <div className="flex items-center justify-between px-2">
        <div>
          <h3 className="text-xl font-black uppercase tracking-wider">Past Missions</h3>
          <p className="text-slate-500 text-xs font-bold mt-0.5">History of your emergency responses</p>
        </div>
        <div className="text-right">
          <div className="text-2xl font-black text-blue-500">{history.length}</div>
          <div className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Total Resolved</div>
        </div>
      </div>

      <div className="grid gap-3.5">
        {history.map((incident) => (
          <div
            key={incident.id}
            className="bg-white/[0.02] border border-white/5 rounded-3xl overflow-hidden transition-all duration-300 hover:border-white/10"
          >
            <div
              className="p-5 cursor-pointer"
              onClick={() => setExpanded(expanded === incident.id ? null : incident.id)}
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-inner ${
                    incident.type === 'FIRE' ? 'bg-red-500/10 text-red-400 border border-red-500/20' :
                    incident.type === 'MEDICAL' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                    'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                  }`}>
                    <span className="material-symbols-outlined text-xl">
                      {incident.type === 'FIRE' ? 'local_fire_department' :
                        incident.type === 'MEDICAL' ? 'medical_services' : 'emergency'}
                    </span>
                  </div>
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h4 className="font-black text-base">Room {incident.roomNumber || 'N/A'}</h4>
                      <span className="px-2 py-0.5 bg-white/5 rounded-md text-[9px] font-black text-slate-400 uppercase tracking-wide">
                        {incident.type}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1">
                      {incident.response?.resolvedAt ? new Date(incident.response.resolvedAt.seconds * 1000).toLocaleString() : 'Date Unknown'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right hidden sm:block">
                    <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Resolution</p>
                    <p className="text-emerald-400 font-bold text-xs uppercase tracking-wide mt-0.5">Success</p>
                  </div>
                  <span className={`material-symbols-outlined transition-transform duration-300 ${expanded === incident.id ? 'rotate-180' : ''}`}>
                    expand_more
                  </span>
                </div>
              </div>
            </div>

            {expanded === incident.id && (
              <div className="px-5 pb-5 pt-1 animate-in fade-in slide-in-from-top-2 duration-200">
                <div className="p-4 bg-white/[0.01] rounded-2xl border border-white/5">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="material-symbols-outlined text-sm text-blue-500">rate_review</span>
                    <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">After-Action Report</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed italic">
                    "${incident.response?.resolutionNotes || 'No specific notes recorded for this incident. System indicates successful intervention by response team member.'}"
                  </p>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
