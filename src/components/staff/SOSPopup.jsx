// src/components/staff/SOSPopup.jsx
// Premium full-screen SOS accept/decline modal

import { useEffect, useState } from 'react'
import { getEmergency } from '../../utils/emergencyHelpers'
import { timeAgo } from '../../utils/timeHelpers'
import { motion } from 'motion/react'

const EMERGENCY_STYLES = {
  fire:     { headerBg: 'bg-red-600',     border: 'border-red-500',    glow: 'shadow-red-600/40',     badge: 'bg-red-100 text-red-800',     icon: 'local_fire_department', dot: 'bg-red-500'     },
  medical:  { headerBg: 'bg-emerald-600', border: 'border-emerald-500',glow: 'shadow-emerald-600/40', badge: 'bg-emerald-100 text-emerald-800',icon:'medical_services',      dot: 'bg-emerald-500' },
  security: { headerBg: 'bg-amber-500',   border: 'border-amber-400',  glow: 'shadow-amber-500/40',   badge: 'bg-amber-100 text-amber-800',  icon: 'security',             dot: 'bg-amber-500'   },
  common:   { headerBg: 'bg-purple-600',  border: 'border-purple-500', glow: 'shadow-purple-600/40',  badge: 'bg-purple-100 text-purple-800',icon: 'warning',              dot: 'bg-purple-500'  },
}

const AUTO_DISMISS_SECONDS = 90

export default function SOSPopup({ sosData, onAccept, onDecline }) {
  const [secondsLeft, setSecondsLeft] = useState(AUTO_DISMISS_SECONDS)
  const [accepting, setAccepting] = useState(false)

  const emergency = getEmergency(sosData.emergencyType)
  const styles = EMERGENCY_STYLES[sosData.emergencyType] || EMERGENCY_STYLES.common
  const progress = (secondsLeft / AUTO_DISMISS_SECONDS) * 100

  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsLeft(prev => {
        if (prev <= 1) { clearInterval(interval); onDecline(); return 0 }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(interval)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext
      const ctx = new AudioContext()
      const freqs = [880, 1100, 880, 1100]
      let time = ctx.currentTime
      freqs.forEach(freq => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.connect(gain); gain.connect(ctx.destination)
        osc.frequency.value = freq; osc.type = 'square'
        gain.gain.setValueAtTime(0.1, time)
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15)
        osc.start(time); osc.stop(time + 0.15)
        time += 0.2
      })
    } catch { /* browser may block */ }
  }, [])

  const handleAccept = async () => {
    setAccepting(true)
    await onAccept(sosData)
    setAccepting(false)
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[200] flex items-center justify-center p-4 overflow-hidden"
      style={{ backgroundColor: 'rgba(0,0,0,0.88)', backdropFilter: 'blur(16px)' }}
    >
      <div className={`absolute inset-0 opacity-15 animate-pulse ${styles.headerBg}`} />

      <motion.div
        initial={{ opacity:0, scale:0.7, y:40 }}
        animate={{ opacity:1, scale:1, y:0 }}
        transition={{ type:'spring', stiffness:380, damping:26 }}
        className={`relative w-full max-w-sm rounded-[2rem] overflow-hidden border-2 ${styles.border} shadow-2xl ${styles.glow}`}
      >
        <div className={`${styles.headerBg} px-6 py-8 text-center relative overflow-hidden`}>
          <div className="absolute inset-0 opacity-20" style={{ backgroundImage:'linear-gradient(135deg, transparent, rgba(255,255,255,0.15), transparent)', backgroundSize:'200% 200%' }} />
          <motion.div animate={{ scale:[1,1.12,1] }} transition={{ repeat:Infinity, duration:1.2, ease:'easeInOut' }}>
            <span className="material-symbols-outlined text-white" style={{ fontSize:'56px' }}>{styles.icon}</span>
          </motion.div>
          <h2 className="text-3xl font-black tracking-tighter uppercase text-white mt-3">{emergency?.label}</h2>
          <div className="flex items-center justify-center gap-2 mt-2">
            <span className={`w-2 h-2 rounded-full ${styles.dot} animate-ping`} />
            <p className="text-xs uppercase tracking-widest font-bold text-white/70">Live Emergency · {timeAgo(sosData.triggeredAt)}</p>
          </div>
        </div>

        <div className="px-6 py-5 bg-white space-y-3">
          {[
            { icon:'location_on', label:'Location', value:`ROOM ${sosData.roomNumber} (FLOOR ${sosData.floor || sosData.roomNumber?.[0] || '?'})` },
            { icon:'person',      label:'Guest',    value:sosData.guestName },
            { icon:'phone',       label:'Phone',    value:sosData.guestPhone, isPhone:true },
            { icon:'group',       label:'Occupancy',value:`${sosData.numberOfGuests || 1} Person(s)` },
          ].map((row, i) => (
            <div key={i} className="flex items-center justify-between gap-4 py-2 border-b border-slate-100 last:border-0">
              <div className="flex items-center gap-2.5 text-slate-500 text-sm flex-shrink-0">
                <span className="material-symbols-outlined text-[16px]">{row.icon}</span>
                <span className="text-[11px] font-bold uppercase tracking-wide">{row.label}</span>
              </div>
              {row.isPhone
                ? <a href={`tel:${row.value}`} className="font-bold text-red-600 hover:text-red-700 text-sm underline decoration-red-200">{row.value}</a>
                : <span className="text-slate-800 font-bold text-sm text-right">{row.value}</span>
              }
            </div>
          ))}
          <div className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-[10px] font-black tracking-wider uppercase ${styles.badge}`}>
            <span className="w-1.5 h-1.5 rounded-full bg-current animate-ping" />
            Awaiting Immediate Response
          </div>
        </div>

        <div className="px-6 pb-3 bg-slate-50">
          <div className="flex items-center justify-between text-[10px] font-black tracking-widest uppercase mb-2 text-slate-400">
            <span>Auto-dismiss in</span>
            <span className={secondsLeft < 20 ? 'text-red-500 animate-pulse' : 'text-slate-600'}>{secondsLeft}s</span>
          </div>
          <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
            <div className={`h-full rounded-full ${styles.headerBg} relative overflow-hidden`} style={{ width: `${progress}%`, transition:'width 1s linear' }}>
              <div className="absolute inset-0 bg-white/20" />
            </div>
          </div>
        </div>

        <div className="px-6 pb-6 pt-3 flex gap-3 bg-slate-50">
          <button onClick={handleAccept} disabled={accepting}
            className={`flex-[2] py-4 rounded-2xl font-black text-white text-sm uppercase tracking-wider transition-all active:scale-95 shadow-xl disabled:opacity-50 ${accepting ? 'bg-emerald-400 cursor-wait' : 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-600/25'}`}>
            {accepting ? 'Deploying...' : 'Accept Mission'}
          </button>
          <button onClick={onDecline} disabled={accepting}
            className="flex-1 py-4 rounded-2xl font-black text-slate-500 text-xs uppercase tracking-tight bg-white hover:bg-slate-100 border-2 border-slate-200 transition-all active:scale-95">
            Pass
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}
