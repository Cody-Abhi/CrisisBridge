// src/components/ui/StatusBadge.jsx
// Reusable status badge: active | assigned | resolved | operational | info

const VARIANTS = {
  active:      'bg-red-500/15 text-red-400 border-red-500/30',
  assigned:    'bg-amber-500/15 text-amber-400 border-amber-500/30',
  resolved:    'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  operational: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  info:        'bg-blue-500/15 text-blue-400 border-blue-500/30',
  ai:          'bg-purple-500/15 text-purple-400 border-purple-500/30',
  warning:     'bg-amber-500/15 text-amber-400 border-amber-500/30',
}

const DOTS = {
  active:      'bg-red-400',
  assigned:    'bg-amber-400',
  resolved:    'bg-emerald-400',
  operational: 'bg-emerald-400',
  info:        'bg-blue-400',
  ai:          'bg-purple-400',
  warning:     'bg-amber-400',
}

export default function StatusBadge({ status = 'info', label, showDot = false, pulse = false, className = '' }) {
  return (
    <span className={inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border  }>
      {showDot && (
        <span className={w-1.5 h-1.5 rounded-full  } />
      )}
      {label}
    </span>
  )
}
