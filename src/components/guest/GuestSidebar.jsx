// src/components/guest/GuestSidebar.jsx
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTheme } from '../../contexts/ThemeContext'

export default function GuestSidebar({ hotelData, isOpen, onClose, onCheckOut }) {
  const navigate = useNavigate()
  const { userProfile, logout } = useAuth()
  const { darkMode } = useTheme()

  const guest = userProfile?.guestProfile
  const hotel = hotelData

  const handleSignOut = async () => {
    await logout()
    navigate('/')
  }

  const emergencyLines = [
    { label: 'Fire Service', icon: 'local_fire_department', number: hotel?.emergencyNumbers?.fire || '101' },
    { label: 'Ambulance',    icon: 'medical_services',      number: hotel?.emergencyNumbers?.ambulance || '108' },
    { label: 'Police',       icon: 'shield',                number: hotel?.emergencyNumbers?.police || '100' },
    { label: 'Front Desk',   icon: 'apartment',             number: hotel?.emergencyNumbers?.security || 'Reception' },
  ]

  return (
    <>
      {isOpen && onClose && (
        <button
          onClick={onClose}
          aria-label="Close navigation overlay"
          className="md:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-40 transition-opacity duration-300"
        />
      )}
      <div
        className={`fixed md:static inset-y-0 left-0 z-50 md:z-auto w-[86vw] max-w-80 md:w-80 h-full flex flex-col shadow-2xl transition-all duration-300 transform bg-slate-950 border-r border-white/[0.06] ${
          isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className="p-5 flex items-center justify-between border-b border-white/[0.05] relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-600/5 rounded-full blur-3xl pointer-events-none" />
          <div 
            onClick={() => navigate('/guest/dashboard')}
            className="w-44 cursor-pointer group transition-transform duration-300 hover:scale-105 relative z-10"
          >
            <img 
              src="/logo.png" 
              alt="CrisisBridge Logo" 
              className="w-full h-auto object-contain"
            />
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="md:hidden rounded-xl w-9 h-9 flex items-center justify-center bg-white/5 text-slate-400 hover:text-white transition-colors relative z-10"
              title="Close sidebar"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          )}
        </div>

        {/* User Card */}
        <div className="p-4 border-b border-white/[0.05]">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white font-black text-base shadow-lg">
              {userProfile?.name?.charAt(0)?.toUpperCase() || '?'}
            </div>
            <div>
              <p className="text-white font-black text-xs">
                {userProfile?.name || '-'}
              </p>
              <p className="text-slate-500 text-[10px] uppercase tracking-wider font-bold mt-0.5">{userProfile?.email}</p>
            </div>
          </div>
        </div>

        <div className="flex-1 p-4 space-y-5 overflow-y-auto">
          {/* Stay Card */}
          <section>
            <div className="flex items-center justify-between mb-2.5">
              <h4 className="text-[9px] font-black text-slate-500 uppercase tracking-[0.15em]">Active Stay</h4>
              <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)] animate-pulse" />
            </div>
            <div className="rounded-2xl p-4 bg-white/[0.02] border border-white/5 space-y-2.5">
              <InfoRow label="Hotel" value={guest?.currentHotelName} highlight />
              <InfoRow label="Room" value={`Rm ${guest?.currentRoomNumber || '-'}`} mono />
              <InfoRow label="ID Code" value={guest?.currentHotelCode} mono />
              <InfoRow label="Guests" value={guest?.numberOfGuests ? `${guest.numberOfGuests} Pax` : '-'} />
            </div>
          </section>

          {/* Emergency Hotlines */}
          <section>
            <h4 className="text-[9px] font-black text-slate-500 uppercase tracking-[0.15em] mb-2.5">Emergency Lines</h4>
            <div className="space-y-1.5">
              {emergencyLines.map((item) => (
                <a
                  key={item.label}
                  href={`tel:${item.number}`}
                  className="flex items-center justify-between rounded-xl px-4 py-3 transition-all bg-white/[0.02] hover:bg-red-500/10 border border-white/5 hover:border-red-500/20 group cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <span className="material-symbols-outlined text-[20px] text-slate-400 group-hover:text-red-400 transition-colors">{item.icon}</span>
                    <span className="text-xs font-bold text-slate-400 group-hover:text-white transition-colors">{item.label}</span>
                  </div>
                  <span className="text-[9px] font-black text-slate-500 group-hover:text-red-400 tracking-widest uppercase">CALL</span>
                </a>
              ))}
            </div>
          </section>

          {/* Stay History Link */}
          <button
            onClick={() => navigate('/guest/history')}
            className="w-full text-left rounded-xl px-4 py-3.5 text-xs font-bold transition-all flex items-center justify-between bg-white/[0.02] hover:bg-white/5 border border-white/5 text-slate-400 hover:text-white"
          >
            <span className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-[18px] opacity-70">history</span>
              View Stay History
            </span>
            <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
          </button>
        </div>

        {/* Footer Area */}
        <div className="p-4 border-t border-white/[0.05] space-y-2.5">
          {onCheckOut && (
            <button
              onClick={onCheckOut}
              className="w-full bg-red-600 hover:bg-red-500 text-white py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all duration-300 active:scale-[0.98] shadow-lg shadow-red-600/15"
            >
              Check Out & Disconnect
            </button>
          )}
          <button
            onClick={handleSignOut}
            className="w-full text-slate-500 hover:text-red-400 py-2.5 text-[10px] font-black uppercase tracking-widest transition-colors flex items-center justify-center gap-1.5"
          >
            <span className="material-symbols-outlined text-sm">logout</span>
            Sign Out
          </button>
        </div>
      </div>
    </>
  )
}

const InfoRow = ({ label, value, mono, highlight }) => (
  <div className="flex justify-between items-center text-xs">
    <span className="text-slate-500 font-bold uppercase tracking-wider text-[9px]">{label}</span>
    <span
      className={[
        highlight ? 'text-white font-black' : 'text-slate-300 font-bold',
        mono ? 'font-mono tracking-widest text-[#5DCAA5]' : '',
      ].join(' ')}
    >
      {value || '-'}
    </span>
  </div>
)
