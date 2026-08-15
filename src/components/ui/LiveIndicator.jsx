// src/components/ui/LiveIndicator.jsx
// Live system status indicator with animated dot

export default function LiveIndicator({ status = 'operational', label = 'System Operational', size = 'sm' }) {
  const colors = {
    operational: { dot: 'bg-emerald-500', text: 'text-emerald-400', shadow: 'shadow-[0_0_8px_rgba(16,185,129,0.8)]' },
    active:      { dot: 'bg-red-500',     text: 'text-red-400',     shadow: 'shadow-[0_0_8px_rgba(220,38,38,0.8)]' },
    warning:     { dot: 'bg-amber-400',   text: 'text-amber-400',   shadow: 'shadow-[0_0_8px_rgba(245,158,11,0.8)]' },
    offline:     { dot: 'bg-slate-500',   text: 'text-slate-400',   shadow: '' },
  }

  const c = colors[status] || colors.operational
  const textSize = size === 'sm' ? 'text-[10px]' : 'text-xs'
  const dotSize  = size === 'sm' ? 'w-1.5 h-1.5' : 'w-2 h-2'

  return (
    <div className={lex items-center gap-1.5 }>
      <span className={${dotSize} rounded-full    flex-shrink-0} />
      <span className={${textSize} font-bold uppercase tracking-widest}>{label}</span>
    </div>
  )
}
