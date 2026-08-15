// src/components/ui/MetricCard.jsx
// Premium metric display card for dashboards

export default function MetricCard({ icon, label, value, sub, colorClass = 'text-blue-500 bg-blue-500/10', trend, className = '' }) {
  return (
    <div className={`rounded-2xl p-5 border transition-all duration-200 bg-white dark:bg-slate-900/40 border-slate-200 dark:border-white/5 hover:shadow-md dark:hover:shadow-black/20 group ${className}`}>
      <div className="flex items-center gap-4">
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${colorClass} transition-transform group-hover:scale-110 duration-200`}>
          <span className="material-symbols-outlined text-2xl">{icon}</span>
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest truncate">{label}</p>
          <p className="text-2xl font-black text-slate-800 dark:text-white mt-1 leading-none">{value}</p>
          {sub && <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1 font-medium">{sub}</p>}
        </div>
        {trend && (
          <div className="ml-auto shrink-0">
            <span className={`text-xs font-black ${trend > 0 ? 'text-emerald-500' : 'text-red-400'}`}>
              {trend > 0 ? '+' : ''}{trend}%
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

