import { useState, useEffect } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useTheme } from '../../contexts/ThemeContext'
import { db, rtdb } from '../../firebase/config'
import { doc, getDoc, collection, query, where, onSnapshot, updateDoc, arrayUnion, serverTimestamp } from 'firebase/firestore'
import { ref, onValue, remove } from 'firebase/database'
import { pushChatMessage } from '../../firebase/realtime'
import ChatWindow from '../../components/chat/ChatWindow'
import AdminSidebar from '../../components/layout/AdminSidebar'
import RoomGrid from '../../components/sos/RoomGrid'
import IncidentCard from '../../components/sos/IncidentCard'
import AdminAIChatbot from '../../components/admin/ai/AdminAIChatbot'
import Header from '../../components/layout/Header'
import MetricCard from '../../components/ui/MetricCard'
import toast from 'react-hot-toast'

const computeAvgResponseTime = (incidents) => {
  const resolved = incidents.filter(
    i => i.status === 'resolved' && i.response?.acceptedAt && i.emergency?.triggeredAt
  )
  if (resolved.length === 0) return 'N/A'
  const avgMs = resolved.reduce((sum, i) => {
    const accepted = i.response.acceptedAt?.toMillis ? i.response.acceptedAt.toMillis() : (i.response.acceptedAt || 0)
    const triggered = i.emergency.triggeredAt?.toMillis ? i.emergency.triggeredAt.toMillis() : (i.emergency.triggeredAt || 0)
    return sum + Math.abs(accepted - triggered)
  }, 0) / resolved.length
  const avgSec = Math.floor(avgMs / 1000)
  return avgSec < 60
    ? `${avgSec}s`
    : `${Math.floor(avgSec / 60)}m ${avgSec % 60}s`
}

export default function AdminDashboard() {
  const { currentUser, userProfile } = useAuth()
  const { darkMode } = useTheme()
  const hotelCode = userProfile?.adminProfile?.hotelCode

  const [hotel, setHotel] = useState(null)
  const [activeSOS, setActiveSOS] = useState([])
  const [pendingCount, setPendingCount] = useState(0)
  const [incidents, setIncidents] = useState([])
  const [staffList, setStaffList] = useState([])

  const [openChatId, setOpenChatId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const activeSOSMap = activeSOS.reduce((acc, s) => {
    if (s.roomNumber) acc[s.roomNumber] = s
    return acc
  }, {})

  const todayStatsObj = {
    totalIncidents: incidents.length,
    resolvedCount: incidents.filter(i => i.status === 'resolved').length,
    avgResponseTime: computeAvgResponseTime(incidents),
    pendingApprovals: pendingCount,
  }

  useEffect(() => {
    if (!hotelCode) { setLoading(false); return }
    const fetchHotel = async () => {
      try {
        const snap = await getDoc(doc(db, 'hotels', hotelCode))
        if (snap.exists()) setHotel(snap.data())
      } catch (err) {
        console.error('Failed to fetch hotel:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchHotel()
  }, [hotelCode])

  useEffect(() => {
    if (!hotelCode) return
    const sosRef = ref(rtdb, `sos/${hotelCode}`)
    const unsub = onValue(sosRef, (snapshot) => {
      const data = snapshot.val()
      if (!data) { setActiveSOS([]); return }
      const sosList = Object.entries(data).map(([roomKey, val]) => ({
        ...val,
        roomKey,
        roomNumber: val.roomNumber || roomKey,
        incidentId: val.incidentId || roomKey,
        firestoreIncidentId: val.incidentId || null,
      }))
      setActiveSOS(sosList.sort((a, b) => (b.triggeredAt || b.timestamp || 0) - (a.triggeredAt || a.timestamp || 0)))
    })
    return () => unsub()
  }, [hotelCode])

  useEffect(() => {
    if (!hotelCode) return
    const q = query(
      collection(db, 'staff_requests'),
      where('hotelCode', '==', hotelCode),
      where('status', '==', 'pending')
    )
    const unsub = onSnapshot(q, (snap) => {
      setPendingCount(snap.size)
    })
    return () => unsub()
  }, [hotelCode])

  useEffect(() => {
    if (!hotelCode) return
    const q = query(
      collection(db, 'users'),
      where('role', '==', 'staff'),
      where('staffProfile.hotelCode', '==', hotelCode)
    )
    const unsub = onSnapshot(q, (snap) => {
      setStaffList(snap.docs.map(d => ({ uid: d.id, ...d.data() })))
    })
    return () => unsub()
  }, [hotelCode])

  useEffect(() => {
    if (!hotelCode) return
    const q = query(
      collection(db, 'incidents'),
      where('hotelCode', '==', hotelCode)
    )
    const unsub = onSnapshot(q, (snap) => {
      setIncidents(snap.docs.map(d => ({ id: d.id, ...d.data() })))
    })
    return () => unsub()
  }, [hotelCode])

  const handleResolve = async (sosData) => {
    const incidentDocId = sosData.firestoreIncidentId || sosData.incidentId
    const resolvedByName = userProfile?.name || 'Admin'
    const resolutionNote = 'Resolved from the admin dashboard.'

    try {
      if (incidentDocId) {
        await updateDoc(doc(db, 'incidents', incidentDocId), {
          status: 'resolved',
          resolvedAt: serverTimestamp(),
          resolvedBy: currentUser.uid,
          resolutionNotes: resolutionNote,
          'response.resolvedAt': serverTimestamp(),
          'response.resolvedBy': currentUser.uid,
          'response.resolvedByName': resolvedByName,
          'response.resolutionNotes': resolutionNote,
          timeline: arrayUnion({
            event: 'ADMIN_RESOLVED',
            timestamp: Date.now(),
            actor: currentUser.uid,
            actorName: resolvedByName,
            note: resolutionNote,
          }),
        })

        try {
          await pushChatMessage(incidentDocId, {
            type: 'system_message',
            message: `Emergency resolved by ${resolvedByName}. ${resolutionNote}`,
            timestamp: Date.now(),
          })
        } catch (chatError) {
          console.warn('Failed to post admin resolution message:', chatError)
        }
      }

      await remove(ref(rtdb, `sos/${hotelCode}/${sosData.roomKey || sosData.roomNumber}`))
      if (openChatId === sosData.incidentId) setOpenChatId(null)
      toast.success(`Incident in Room ${sosData.roomNumber} resolved.`)
    } catch (err) {
      console.error('Failed to resolve:', err)
      toast.error('Failed to resolve incident.')
    }
  }

  if (loading) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${darkMode ? 'bg-[#060e20]' : 'bg-slate-50'}`}>
        <span className="material-symbols-outlined animate-spin text-4xl text-blue-500">progress_activity</span>
      </div>
    )
  }

  if (!hotelCode) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${darkMode ? 'bg-[#060e20]' : 'bg-slate-50'}`}>
        <div className="text-center">
          <p className="text-slate-500 mb-4">No hotel registered yet.</p>
          <a href="/admin/register-hotel" className="text-blue-600 underline font-bold">Register your hotel</a>
        </div>
      </div>
    )
  }

  return (
    <div className={`min-h-screen flex transition-colors duration-300 ${darkMode ? 'dark bg-[#060e20] text-white' : 'bg-slate-50 text-slate-800'}`}>
      <AdminSidebar
        hotelCode={hotelCode}
        pendingCount={pendingCount}
        mobileOpen={sidebarOpen}
        onMobileClose={() => setSidebarOpen(false)}
      />
      <main className="flex-1 flex flex-col min-h-screen md:h-screen min-w-0">
        <Header
          title="Real-Time Dashboard"
          subtitle={`${activeSOS.length} Active Emergencies`}
          onMenuClick={() => setSidebarOpen(true)}
        />

        <div className="flex-1 overflow-auto p-4 lg:p-6">
          <div className="w-full flex flex-col gap-6">

            {/* Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
              <MetricCard label="Total Incidents" value={todayStatsObj.totalIncidents} icon="warning" colorClass="text-blue-400 bg-blue-500/10 border-blue-500/15" />
              <MetricCard label="Resolved" value={todayStatsObj.resolvedCount} icon="check_circle" colorClass="text-emerald-400 bg-emerald-500/10 border-emerald-500/15" />
              <MetricCard label="Avg Response" value={todayStatsObj.avgResponseTime} icon="timer" colorClass="text-purple-400 bg-purple-500/10 border-purple-500/15" />
              <MetricCard label="Pending Approvals" value={todayStatsObj.pendingApprovals} icon="group_add" colorClass="text-amber-400 bg-amber-500/10 border-amber-500/15" />
            </div>

            {/* Main grid */}
            <div className="grid lg:grid-cols-3 gap-4 lg:gap-6">
              {/* Map */}
              <div className="lg:col-span-2 flex flex-col gap-6">
                <div className={`rounded-3xl border overflow-hidden transition-colors ${darkMode ? 'glass-2 border-white/5' : 'bg-white border-slate-200 shadow-sm'}`}>
                  <div className={`px-6 py-4 border-b flex items-center justify-between ${darkMode ? 'bg-white/[0.02] border-white/5' : 'bg-slate-50 border-slate-100'}`}>
                    <h2 className="font-black text-sm uppercase tracking-wider flex items-center gap-2">
                      <span className="material-symbols-outlined text-blue-500 dark:text-blue-400">grid_on</span>
                      Live Facility Map
                    </h2>
                    <span className="text-[10px] font-black uppercase px-3 py-1 bg-emerald-500/15 text-emerald-400 rounded-full tracking-widest border border-emerald-500/25">
                      System Online
                    </span>
                  </div>
                  <div className="p-4 lg:p-6 overflow-x-auto flex flex-col items-center justify-center">
                    <div className="w-full max-w-4xl">
                      <RoomGrid floorLayout={hotel?.hotelConfig?.floorLayout || {}} activeSOS={activeSOS} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Active Alerts */}
              <div className="flex flex-col gap-6 lg:h-[calc(100vh-225px)]">
                {openChatId ? (
                  <div className="flex-1 flex flex-col min-h-0 relative z-20 shadow-2xl rounded-2xl overflow-hidden border border-white/10">
                    <button
                      onClick={() => setOpenChatId(null)}
                      className="absolute right-3 top-3 z-30 text-slate-400 hover:text-white bg-white/10 rounded-full w-6 h-6 flex items-center justify-center transition-colors"
                    >
                      <span className="material-symbols-outlined text-sm">close</span>
                    </button>
                    <ChatWindow
                      channelId={openChatId}
                      currentUser={currentUser}
                      userProfile={userProfile}
                      title="Emergency Comm Link"
                    />
                  </div>
                ) : (
                  <div className={`flex-1 flex flex-col min-h-0 rounded-3xl border overflow-hidden transition-colors ${darkMode ? 'glass-2 border-white/5' : 'bg-white border-slate-200 shadow-sm'}`}>
                    <div className={`px-5 py-4 border-b flex items-center gap-2 shrink-0 ${darkMode ? 'bg-white/[0.02] border-white/5' : 'bg-slate-50 border-slate-100'}`}>
                      <span className="material-symbols-outlined text-red-500 animate-pulse">emergency</span>
                      <h2 className="font-black text-sm uppercase tracking-wider">Active Alerts</h2>
                      <span className="ml-auto bg-white/10 text-slate-300 text-xs font-black px-2.5 py-0.5 rounded-full">{activeSOS.length}</span>
                    </div>
                    <div className={`p-4 overflow-y-auto flex-1 space-y-4 ${darkMode ? 'bg-slate-950/20' : 'bg-slate-50/50'}`}>
                      {activeSOS.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-slate-500">
                          <span className="material-symbols-outlined text-5xl mb-3 opacity-30">check_circle</span>
                          <p className="font-black text-xs uppercase tracking-widest">All Clear</p>
                          <p className="text-[10px] uppercase font-bold mt-1 tracking-wider">No Active Emergencies</p>
                        </div>
                      ) : (
                        activeSOS.map(sos => (
                          <IncidentCard
                            key={sos.incidentId}
                            sosData={sos}
                            onViewChat={setOpenChatId}
                            onMarkResolved={handleResolve}
                          />
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

          </div>
        </div>
      </main>

      <AdminAIChatbot
        hotel={hotel}
        activeSOS={activeSOSMap}
        staffList={staffList}
        todayStats={todayStatsObj}
        currentUser={currentUser}
      />
    </div>
  )
}
