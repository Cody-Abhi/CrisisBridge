// src/components/staff/StaffSidebar.jsx
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTheme } from '../../contexts/ThemeContext'
import { STAFF_DESIGNATIONS } from '../../utils/emergencyHelpers'
import toast from 'react-hot-toast'

export default function StaffSidebar({ isOnDuty, onToggleDuty, activeTab, onTabChange, mobileOpen = false, onMobileClose }) {
  const { logout, userProfile } = useAuth()
  const { darkMode } = useTheme()
  const navigate = useNavigate()

  const designation = STAFF_DESIGNATIONS[userProfile?.staffProfile?.designation]

  const handleLogout = async () => {
    try {
      await logout()
      navigate('/')
    } catch (err) {
      toast.error('Logout failed')
    }
  }

  const tabs = [
    { id: 'grid',      icon: 'dashboard', label: 'Monitor' },
    { id: 'incident',  icon: 'notification_important', label: 'Mission' },
    { id: 'chat',      icon: 'forum', label: 'Chat' },
    { id: 'group',     icon: 'sensors', label: 'Staff Channel' },
    { id: 'history',   icon: 'history', label: 'History' },
    { id: 'profile',   icon: 'person', label: 'Profile', isRoute: true },
  ]

  const handleTabClick = (tab) => {
    if (tab.isRoute) {
      navigate('/staff/profile')
    } else {
      if (window.location.pathname !== '/staff/dashboard') {
        navigate('/staff/dashboard')
      }
      onTabChange?.(tab.id)
    }
    onMobileClose?.()
  }

  return (
    <>
      {onMobileClose && (
        <button
          onClick={onMobileClose}
          aria-label="Close navigation overlay"
          className={`md:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-40 transition-opacity duration-300 ${
            mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        />
      )}

      <aside className={`fixed md:static inset-y-0 left-0 w-72 max-w-[86vw] md:w-80 h-screen flex flex-col transition-all duration-300 z-50 shrink-0 border-r transform bg-slate-950 border-white/[0.06] shadow-2xl ${mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}>
        <div className="p-5 flex items-center justify-between border-b border-white/[0.05]">
          <div 
            onClick={() => navigate('/staff/dashboard')}
            className="w-44 cursor-pointer group transition-transform duration-300 hover:scale-105"
          >
            <img 
              src="/logo.png" 
              alt="CrisisBridge Logo" 
              className="w-full h-auto object-contain" 
            />
          </div>
          {onMobileClose && (
            <button
              onClick={onMobileClose}
              className="md:hidden w-9 h-9 rounded-xl bg-white/5 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
              title="Close navigation"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          )}
        </div>

        <div className="px-4 py-5">
          <div className="p-4 rounded-[2rem] bg-white/[0.02] border border-white/5 hover:border-white/10 transition-colors">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white text-sm font-black shadow-lg">
                {userProfile?.name?.charAt(0)?.toUpperCase()}
              </div>
              <div className="flex-1 overflow-hidden">
                <h4 className="font-black text-xs text-white truncate">
                  {userProfile?.name}
                </h4>
                <div className="flex items-center gap-1 mt-0.5">
                  <span className="material-symbols-outlined text-[10px] text-emerald-400">{designation?.icon || 'shield'}</span>
                  <span className="text-[9px] font-black uppercase tracking-widest text-slate-500">
                    {designation?.label || 'Responder'}
                  </span>
                </div>
              </div>
            </div>
            
            <div className="mt-3 pt-3 border-t border-white/[0.04] flex items-center justify-between text-[9px] font-bold text-slate-500 uppercase tracking-widest">
              <span>Hotel Link</span>
              <span className="text-emerald-400 font-black">{userProfile?.staffProfile?.hotelCode}</span>
            </div>
          </div>
        </div>

        <div className="px-4 mb-4">
          <div className="p-3.5 rounded-[2rem] bg-white/[0.02] border border-white/5">
            <div className="flex items-center justify-between mb-2.5 px-1">
              <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Duty Status</span>
              <div className={`w-2 h-2 rounded-full ${isOnDuty ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)] animate-pulse' : 'bg-slate-500'}`} />
            </div>
            <button
              onClick={() => onToggleDuty?.(!isOnDuty)}
              className={`w-full py-3 rounded-xl font-black text-[10px] tracking-widest uppercase transition-all duration-300 active:scale-[0.98] ${
                isOnDuty 
                  ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20 hover:bg-emerald-500' 
                  : 'bg-white/5 text-slate-400 hover:text-white hover:bg-white/10'
              }`}
            >
              {isOnDuty ? 'ONLINE (ON DUTY)' : 'OFFLINE (OFF DUTY)'}
            </button>
          </div>
        </div>

        <nav className="flex-1 px-4 space-y-1 overflow-y-auto">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => handleTabClick(tab)}
                className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl transition-all duration-200 group ${
                  isActive 
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-xl shadow-emerald-600/25' 
                    : 'text-slate-500 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className={`material-symbols-outlined text-[22px] transition-transform duration-200 group-hover:scale-110 ${isActive ? 'scale-105' : ''}`}>
                  {tab.icon}
                </span>
                <span className="text-xs font-bold tracking-tight">{tab.label}</span>
                {isActive && (
                  <div className="ml-auto w-1.5 h-1.5 rounded-full bg-white opacity-65" />
                )}
              </button>
            )
          })}
        </nav>

        <div className="p-4 border-t border-white/[0.05]">
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border border-white/5 text-slate-500 hover:border-red-500/20 hover:text-red-400 hover:bg-red-500/5"
          >
            <span className="material-symbols-outlined text-[16px]">logout</span>
            Terminal Shutdown
          </button>
        </div>
      </aside>
    </>
  )
}
