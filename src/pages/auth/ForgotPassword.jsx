import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { sendPasswordResetEmail } from 'firebase/auth'
import { auth } from '../../firebase/config'
import { useTheme } from '../../contexts/ThemeContext'
import { motion } from 'motion/react'
import toast from 'react-hot-toast'

const fadeUp = { hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } } }
const stagger = { hidden: {}, visible: { transition: { staggerChildren: 0.08, delayChildren: 0.1 } } }

export default function ForgotPassword() {
  const { darkMode } = useTheme()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await sendPasswordResetEmail(auth, email)
      setSuccess(true)
      toast.success('Password reset email sent!')
    } catch (err) {
      console.error(err)
      toast.error(err.message || 'Failed to send password reset email.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={`min-h-screen flex items-center justify-center p-6 ${darkMode ? 'dark bg-[#060e20] text-white' : 'bg-slate-50 text-slate-800'}`}>
      <motion.div variants={stagger} initial="hidden" animate="visible" className="w-full max-w-md bg-white dark:bg-[#0b162a]/80 border border-slate-200 dark:border-white/5 rounded-3xl p-8 shadow-2xl backdrop-blur-xl">
        <motion.div variants={fadeUp} className="mb-8">
          <div className="flex items-center gap-2 mb-4 text-red-500 cursor-pointer" onClick={() => navigate('/login')}>
            <span className="material-symbols-outlined text-sm">arrow_back</span>
            <span className="text-xs font-black uppercase tracking-wider">Back to Login</span>
          </div>
          <h1 className={`text-2xl font-black tracking-tight mb-2 ${darkMode ? 'text-white' : 'text-slate-900'}`}>Reset Password</h1>
          <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            Enter your email address and we'll send you a link to reset your password.
          </p>
        </motion.div>

        {success ? (
          <motion.div variants={fadeUp} className="text-center py-6 space-y-4">
            <div className="w-16 h-16 bg-red-500/10 border border-red-500/20 rounded-full flex items-center justify-center mx-auto text-red-500">
              <span className="material-symbols-outlined text-3xl">mail</span>
            </div>
            <h3 className="font-bold text-lg">Check Your Email</h3>
            <p className={`text-xs leading-relaxed ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              We have sent a password reset link to <strong className="text-red-400">{email}</strong>. Please check your inbox and spam folder.
            </p>
            <button onClick={() => navigate('/login')} className="w-full bg-slate-800 hover:bg-slate-700 text-white py-3.5 rounded-2xl text-xs font-black uppercase tracking-wider transition-all mt-4">
              Return to Sign In
            </button>
          </motion.div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <motion.div variants={fadeUp}>
              <label className={`block text-[10px] font-black uppercase tracking-widest mb-2.5 ${darkMode ? 'text-slate-500' : 'text-slate-600'}`}>Email Address</label>
              <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"
                className={`w-full rounded-2xl px-5 py-4 text-sm font-medium transition-all focus:outline-none focus:ring-2 focus:ring-red-500/30 ${darkMode ? 'bg-white/5 border border-white/5 text-white placeholder:text-slate-600' : 'bg-slate-50 border border-slate-200 text-slate-800 placeholder:text-slate-400 focus:bg-white'}`} />
            </motion.div>

            <motion.button variants={fadeUp} type="submit" disabled={loading}
              className="w-full bg-red-600 hover:bg-red-500 disabled:bg-red-400 text-white py-4 rounded-2xl font-black text-sm transition-all shadow-xl shadow-red-600/20 active:scale-[0.98] flex items-center justify-center gap-2">
              {loading
                ? <><span className="material-symbols-outlined text-[18px] animate-spin">progress_activity</span>Sending...</>
                : <>Send Reset Link<span className="material-symbols-outlined text-[20px]">send</span></>
              }
            </motion.button>
          </form>
        )}
      </motion.div>
    </div>
  )
}
