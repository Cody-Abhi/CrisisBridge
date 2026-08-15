import { timeAgo } from '../../utils/timeHelpers'
import { getEmergency } from '../../utils/emergencyHelpers'
import { motion } from 'motion/react'

const EMERGENCY_CONFIG = {
  fire:     { border: 'border-l-red-500',    badge: 'status-active',    icon: 'local_fire_department', iconBg: 'bg-red-500/10 text-red-400',     dot: 'bg-red-500'     },
  medical:  { border: 'border-l-emerald-500', badge: 'status-resolved',  icon: 'medical_services',      iconBg: 'bg-emerald-500/10 text-emerald-400', dot: 'bg-emerald-500' },
  security: { border: 'border-l-amber-500',  badge: 'status-warning',   icon: 'security',              iconBg: 'bg-amber-500/10 text-amber-400',   dot: 'bg-amber-500'   },
  common:   { border: 'border-l-purple-500', badge: 'status-info',      icon: 'warning',               iconBg: 'bg-purple-500/10 text-purple-400', dot: 'bg-purple-500'  },
}

const STATUS_STYLES = {
  active:   'bg-red-500/15 text-red-400 border-red-500/30',
  assigned: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  resolved: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
}

export default function IncidentCard({ sosData, onViewChat, onMarkResolved }) {
  const emergency = getEmergency(sosData.emergencyType)
  const cfg = EMERGENCY_CONFIG[sosData.emergencyType] || EMERGENCY_CONFIG.common

  return (
    <motion.div
      initial={{ opacity:0, y:12 }}
      animate={{ opacity:1, y:0 }}
      transition={{ duration:0.35, ease:[0.22,1,0.36,1] }}
      className={`border-l-4 ${cfg.border} rounded-2xl p-5 mb-4 transition-all duration-200 bg-surface-container-low border border-white/5 hover:border-white/10 hover:bg-surface-container-high group`}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3.5">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 border border-white/5 ${cfg.iconBg}`}>
            <span className="material-symbols-outlined text-xl">{cfg.icon}</span>
          </div>
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <p className="font-black text-sm text-white">{emergency?.label}</p>
              <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot} ${sosData.status === 'active' ? 'animate-pulse' : ''} shadow-lg`} />
            </div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">{timeAgo(sosData.triggeredAt)}</p>
          </div>
        </div>
        <span className={`text-[10px] uppercase font-black px-3 py-1.5 rounded-full tracking-widest border ${STATUS_STYLES[sosData.status] || STATUS_STYLES.active}`}>
          {sosData.status || 'Active'}
        </span>
      </div>

      {/* Details */}
      <div className="grid grid-cols-2 gap-3 text-sm mb-5 p-4 rounded-xl bg-white/[0.03] border border-white/[0.04]">
        <div>
          <p className="text-[9px] uppercase font-black tracking-widest mb-1 text-slate-500">Room</p>
          <p className="font-black text-xl text-white leading-none">{sosData.roomNumber}</p>
        </div>
        <div>
          <p className="text-[9px] uppercase font-black tracking-widest mb-1 text-slate-500">Guest</p>
          <p className="font-bold text-slate-300 truncate text-sm">{sosData.guestName}</p>
        </div>
        <div>
          <p className="text-[9px] uppercase font-black tracking-widest mb-1 text-slate-500">Phone</p>
          <p className="font-bold text-slate-300 text-sm">{sosData.guestPhone}</p>
        </div>
        <div>
          <p className="text-[9px] uppercase font-black tracking-widest mb-1 text-slate-500">Responder</p>
          <p className="font-bold text-sm truncate">
            {sosData.assignedStaffName
              ? <span className="text-emerald-400">{sosData.assignedStaffName}</span>
              : <span className="text-red-400 text-[10px] font-black uppercase tracking-widest">Unassigned</span>
            }
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-2.5">
        <button onClick={() => onViewChat && onViewChat(sosData.incidentId)}
          className="flex-1 flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest py-3 rounded-xl transition-all active:scale-[0.98] bg-white/5 border border-white/8 text-slate-300 hover:bg-white/10 hover:text-white">
          <span className="material-symbols-outlined text-[16px]">chat</span>Chat
        </button>
        <button onClick={() => onMarkResolved && onMarkResolved(sosData)}
          className="flex-1 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black uppercase tracking-widest py-3 rounded-xl transition-all active:scale-[0.98] shadow-lg shadow-emerald-600/20">
          <span className="material-symbols-outlined text-[16px]">check_circle</span>Resolve
        </button>
      </div>
    </motion.div>
  )
}
