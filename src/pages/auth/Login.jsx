import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTheme } from '../../contexts/ThemeContext'
import { motion } from 'motion/react'

const fadeUp = { hidden: { opacity:0, y:20 }, visible: { opacity:1, y:0, transition:{ duration:0.5, ease:[0.22,1,0.36,1] } } }
const stagger = { hidden:{}, visible:{ transition:{ staggerChildren:0.08, delayChildren:0.1 } } }

export default function Login() {
  const { login, loginWithGoogle } = useAuth()
  const { darkMode } = useTheme()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('guest')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPw, setShowPw] = useState(false)

  const handleGoogleLogin = async () => {
    setError(''); setLoading(true)
    try {
      const { profileExists, profile } = await loginWithGoogle()
      if (!profileExists) { setError('No CrisisBridge account found for this Google account. Please create one.'); setLoading(false); return }
      if (profile.role !== role) { setError(`This account is a "${profile.role}", not "${role}". Select the correct role.`); setLoading(false); return }
      if (profile.role === 'admin') navigate(profile.adminProfile?.isHotelRegistered ? '/admin/dashboard' : '/admin/register-hotel')
      else if (profile.role === 'staff') navigate(profile.staffProfile?.isApproved ? '/staff/dashboard' : '/staff/pending')
      else navigate('/guest/mode-select')
    } catch (err) { setError(err.message || 'Google Sign-in failed.') }
    setLoading(false)
  }

  const handleSubmit = async (e) => {
    e.preventDefault(); setError(''); setLoading(true)
    try {
      const { profile } = await login(email, password)
      if (profile.role !== role) { setError(`This account is a "${profile.role}", not "${role}". Select the correct role.`); setLoading(false); return }
      if (profile.role === 'admin') navigate(profile.adminProfile?.isHotelRegistered ? '/admin/dashboard' : '/admin/register-hotel')
      else if (profile.role === 'staff') navigate(profile.staffProfile?.isApproved ? '/staff/dashboard' : '/staff/pending')
      else navigate('/guest/mode-select')
    } catch (err) {
      const msg = { 'auth/user-not-found':'No account with this email.', 'auth/wrong-password':'Incorrect password.', 'auth/invalid-email':'Enter a valid email.', 'auth/too-many-requests':'Too many attempts. Try later.', 'auth/invalid-credential':'Invalid email or password.' }
      setError(msg[err.code] || 'Login failed.')
    }
    setLoading(false)
  }

  const roles = [{ value:'guest', label:'Guest', icon:'luggage' }, { value:'staff', label:'Staff', icon:'badge' }, { value:'admin', label:'Admin', icon:'admin_panel_settings' }]

  return (
    <div className={`min-h-screen flex ${darkMode ? 'dark bg-[#060e20]' : 'bg-slate-50'}`}>

      {/* Left panel */}
      <div className="hidden lg:flex w-[45%] bg-slate-950 flex-col items-center justify-center relative overflow-hidden p-12">
        <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-slate-900 to-[#0a1628]" />
        <div className="absolute top-1/4 left-1/4 w-80 h-80 bg-red-600/[0.08] rounded-full blur-[80px]" />
        <div className="absolute bottom-1/4 right-1/4 w-60 h-60 bg-blue-600/[0.08] rounded-full blur-[80px]" />
        <div className="absolute inset-0 opacity-[0.015]" style={{ backgroundImage:'linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)', backgroundSize:'40px 40px' }} />

        <div className="relative z-10 flex flex-col items-center text-center max-w-xs">
          <motion.div initial={{ opacity:0, y:-20 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.6 }} onClick={() => navigate('/')} className="mb-8 cursor-pointer group">
            <img src="/logo.png" alt="CrisisBridge" className="h-20 object-contain transition-transform duration-300 group-hover:scale-105 drop-shadow-2xl" />
          </motion.div>
          <motion.p initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ delay:0.3, duration:0.6 }} className="text-slate-300 text-lg font-medium mb-10 italic">
            "One Tap. Every Responder. Zero Delay."
          </motion.p>
          <motion.div initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }} transition={{ delay:0.4, duration:0.6 }} className="w-full space-y-3">
            {[
              { icon:'touch_app', color:'text-red-400', bg:'bg-red-500/10 border-red-500/20', title:'Instant SOS', desc:'Sub-second broadcast to all matched staff' },
              { icon:'chat_bubble', color:'text-blue-400', bg:'bg-blue-500/10 border-blue-500/20', title:'Live Chat', desc:'Real-time incident communication channel' },
              { icon:'smart_toy', color:'text-purple-400', bg:'bg-purple-500/10 border-purple-500/20', title:'AI Companion', desc:'Gemini-powered safety guidance on demand' },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-4 bg-white/[0.03] border border-white/5 rounded-2xl p-4 text-left">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${item.bg} flex-shrink-0`}>
                  <span className={`material-symbols-outlined text-xl ${item.color}`}>{item.icon}</span>
                </div>
                <div>
                  <p className="text-white font-bold text-sm">{item.title}</p>
                  <p className="text-slate-500 text-xs">{item.desc}</p>
                </div>
              </div>
            ))}
          </motion.div>
          <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ delay:0.7 }} className="mt-8 flex items-center gap-2 text-emerald-400">
            <div className="live-dot animate-pulse" />
            <span className="text-[11px] font-black uppercase tracking-widest">System Operational</span>
          </motion.div>
        </div>
      </div>

      {/* Right panel */}
      <div className={`flex-1 flex items-center justify-center p-6 sm:p-10 ${darkMode ? 'bg-[#060e20]' : 'bg-white'}`}>
        <motion.div variants={stagger} initial="hidden" animate="visible" className="w-full max-w-md">
          <motion.div variants={fadeUp} className="mb-8">
            <h1 className={`text-3xl font-black tracking-tight mb-2 ${darkMode ? 'text-white' : 'text-slate-900'}`}>Welcome Back</h1>
            <p className={darkMode ? 'text-slate-400' : 'text-slate-500'}>Sign in to your CrisisBridge account</p>
          </motion.div>

          {error && (
            <motion.div initial={{ opacity:0, y:-8 }} animate={{ opacity:1, y:0 }} className={`border rounded-xl p-4 mb-6 text-sm flex items-center gap-3 ${darkMode ? 'bg-red-500/10 border-red-500/20 text-red-400' : 'bg-red-50 border-red-200 text-red-700'}`}>
              <span className="material-symbols-outlined text-[18px] flex-shrink-0">error</span>{error}
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <motion.div variants={fadeUp}>
              <label className={`block text-[10px] font-black uppercase tracking-widest mb-3 ${darkMode ? 'text-slate-500' : 'text-slate-600'}`}>I am a...</label>
              <div className="grid grid-cols-3 gap-2">
                {roles.map(r => (
                  <button type="button" key={r.value} onClick={() => setRole(r.value)}
                    className={`py-3 rounded-2xl text-[10px] font-black uppercase tracking-wider border-2 transition-all active:scale-[0.97] flex flex-col items-center gap-1.5 ${role === r.value ? 'border-red-600 bg-red-500/10 text-red-500' : darkMode ? 'border-white/5 text-slate-500 hover:border-white/10 bg-white/[0.02]' : 'border-slate-100 text-slate-500 hover:border-slate-200 bg-slate-50'}`}>
                    <span className={`material-symbols-outlined text-xl ${role === r.value ? 'text-red-500' : ''}`}>{r.icon}</span>
                    <span>{r.label}</span>
                  </button>
                ))}
              </div>
            </motion.div>

            <motion.div variants={fadeUp}>
              <label className={`block text-[10px] font-black uppercase tracking-widest mb-2 ${darkMode ? 'text-slate-500' : 'text-slate-600'}`}>Email</label>
              <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"
                className={`w-full rounded-2xl px-5 py-4 text-sm font-medium transition-all focus:outline-none focus:ring-2 focus:ring-red-500/30 ${darkMode ? 'bg-surface-container-high border border-white/5 text-white placeholder:text-slate-600' : 'bg-slate-50 border border-slate-200 text-slate-800 placeholder:text-slate-400 focus:bg-white'}`} />
            </motion.div>

            <motion.div variants={fadeUp}>
              <div className="flex justify-between items-center mb-2">
                <label className={`text-[10px] font-black uppercase tracking-widest ${darkMode ? 'text-slate-500' : 'text-slate-600'}`}>Password</label>
              </div>
              <div className="relative">
                <input type={showPw ? 'text' : 'password'} required value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••"
                  className={`w-full rounded-2xl px-5 py-4 pr-12 text-sm font-medium transition-all focus:outline-none focus:ring-2 focus:ring-red-500/30 ${darkMode ? 'bg-surface-container-high border border-white/5 text-white placeholder:text-slate-600' : 'bg-slate-50 border border-slate-200 text-slate-800 placeholder:text-slate-400 focus:bg-white'}`} />
                <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300">
                  <span className="material-symbols-outlined text-[18px]">{showPw ? 'visibility_off' : 'visibility'}</span>
                </button>
              </div>
            </motion.div>

            <motion.button variants={fadeUp} type="submit" disabled={loading}
              className="w-full bg-red-600 hover:bg-red-500 disabled:bg-red-400 text-white py-4 rounded-2xl font-black text-sm transition-all shadow-xl shadow-red-600/20 active:scale-[0.98] hover:-translate-y-0.5 mt-2 group flex items-center justify-center gap-2">
              {loading
                ? <><span className="material-symbols-outlined text-[18px] animate-spin">progress_activity</span>Authenticating...</>
                : <>Sign In<span className="material-symbols-outlined text-[20px] group-hover:translate-x-1 transition-transform">arrow_forward</span></>
              }
            </motion.button>

            <motion.div variants={fadeUp} className="flex items-center gap-4">
              <div className={`flex-1 h-px ${darkMode ? 'bg-white/5' : 'bg-slate-200'}`} />
              <span className={`text-[10px] font-black uppercase tracking-widest ${darkMode ? 'text-slate-600' : 'text-slate-400'}`}>or</span>
              <div className={`flex-1 h-px ${darkMode ? 'bg-white/5' : 'bg-slate-200'}`} />
            </motion.div>

            <motion.button variants={fadeUp} type="button" disabled={loading} onClick={handleGoogleLogin}
              className={`w-full flex items-center justify-center gap-3 py-4 rounded-2xl font-black text-sm transition-all active:scale-[0.98] border-2 hover:-translate-y-0.5 group ${darkMode ? 'border-white/[0.08] text-white hover:bg-white/[0.03]' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'}`}>
              <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-5 h-5 group-hover:scale-110 transition-transform" />
              Continue with Google
            </motion.button>
          </form>

          <motion.p variants={fadeUp} className={`text-center text-sm mt-8 font-medium ${darkMode ? 'text-slate-500' : 'text-slate-500'}`}>
            Don't have an account?{' '}
            <Link to="/signup" className="text-red-500 font-black hover:underline ml-1">Create Account</Link>
          </motion.p>
        </motion.div>
      </div>
    </div>
  )
}
