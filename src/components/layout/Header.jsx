import { useTheme } from '../../contexts/ThemeContext'
import { useAuth } from '../../contexts/AuthContext'

export default function Header({ title, subtitle, showNotifications = true, customActions, onMenuClick }) {
  const { darkMode, toggleDarkMode } = useTheme()
  const { userProfile } = useAuth()

  const roleColors = { admin: 'from-purple-600 to-indigo-700', staff: 'from-emerald-600 to-teal-700', guest: 'from-blue-600 to-blue-700' }
  const gradColor = roleColors[userProfile?.role] || roleColors.admin

  return (
    <header className="bg-slate-950/80 backdrop-blur-2xl border-b border-white/[0.06] px-4 sm:px-6 lg:px-8 py-3 sm:py-4 flex justify-between items-center gap-3 shrink-0 z-30 sticky top-0 transition-all duration-300 shadow-lg shadow-black/10">
      <div className="flex items-center gap-3 min-w-0">
        {onMenuClick && (
          <button onClick={onMenuClick} className="md:hidden p-2.5 rounded-xl bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white transition-all flex items-center justify-center" title="Open nav">
            <span className="material-symbols-outlined text-[20px]">menu</span>
          </button>
        )}
        <div className="flex flex-col min-w-0">
          <h1 className="text-lg sm:text-xl font-black text-white tracking-tight truncate">{title}</h1>
          {subtitle && <p className="hidden sm:block text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-0.5 truncate">{subtitle}</p>}
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {customActions && <div className="hidden sm:flex items-center gap-2">{customActions}</div>}
        <div className="flex items-center gap-2">
          <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
            <div className="live-dot animate-pulse" />
            <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">Live</span>
          </div>
          <button onClick={toggleDarkMode} className="p-2 rounded-xl bg-white/5 border border-white/[0.06] text-slate-400 hover:bg-white/10 hover:text-white transition-all flex items-center justify-center" title={darkMode ? 'Light mode' : 'Dark mode'}>
            <span className="material-symbols-outlined text-[18px]">{darkMode ? 'light_mode' : 'dark_mode'}</span>
          </button>
          {showNotifications && (
            <button className="relative p-2 rounded-xl bg-white/5 border border-white/[0.06] text-slate-400 hover:bg-white/10 hover:text-white transition-all">
              <span className="material-symbols-outlined text-[18px]">notifications</span>
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border border-slate-950 shadow-[0_0_6px_rgba(239,68,68,0.8)]" />
            </button>
          )}
        </div>
        <div className="hidden sm:block h-7 w-px bg-white/5" />
        <div className="flex items-center gap-2.5 group px-2 py-1.5 rounded-2xl hover:bg-white/5 transition-all cursor-pointer">
          <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${gradColor} text-white flex items-center justify-center font-black text-sm shadow-lg transform group-hover:scale-105 transition-transform flex-shrink-0`}>
            {userProfile?.name?.charAt(0) || 'U'}
          </div>
          <div className="hidden md:block">
            <p className="font-black text-white text-sm truncate max-w-[120px] leading-tight">{userProfile?.name || 'User'}</p>
            <p className="text-[10px] text-slate-500 uppercase tracking-widest font-black">{userProfile?.role || 'Member'}</p>
          </div>
        </div>
      </div>
    </header>
  )
}
