import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { confirmPasswordReset, verifyPasswordResetCode } from 'firebase/auth'
import { auth } from '../../firebase/config'
import { useTheme } from '../../contexts/ThemeContext'
import { motion } from 'motion/react'
import toast from 'react-hot-toast'

const fadeUp = { hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } } }
const stagger = { hidden: {}, visible: { transition: { staggerChildren: 0.08, delayChildren: 0.1 } } }

export default function ResetPassword() {
  const { darkMode } = useTheme()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const oobCode = searchParams.get('oobCode')

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [verifying, setVerifying] = useState(true)
  const [codeValid, setCodeValid] = useState(false)
  const [email, setEmail] = useState('')
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    if (!oobCode) {
      setVerifying(false)
      setCodeValid(false)
      return
    }

    const verifyCode = async () => {
      try {
        const userEmail = await verifyPasswordResetCode(auth, oobCode)
        setEmail(userEmail)
        setCodeValid(true)
      } catch (err) {
        console.error(err)
        setCodeValid(false)
        toast.error('Invalid or expired password reset link.')
      } finally {
        setVerifying(false)
      }
    }

    verifyCode()
  }, [oobCode])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (password !== confirmPassword) {
      toast.error('Passwords do not match.')
      return
    }

    setLoading(true)
    try {
      await confirmPasswordReset(auth, oobCode, password)
      setSuccess(true)
      toast.success('Password reset successfully!')
    } catch (err) {
      console.error(err)
      toast.error(err.message || 'Failed to reset password.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={`min-h-screen flex items-center justify-center p-6 ${darkMode ? 'dark bg-[#060e20] text-white' : 'bg-slate-50 text-slate-800'}`}>
      <motion.div variants={stagger} initial="hidden" animate="visible" className="w-full max-w-md bg-white dark:bg-[#0b162a]/80 border border-slate-200 dark:border-white/5 rounded-3xl p-8 shadow-2xl backdrop-blur-xl">
        
        {verifying ? (
          <div className="text-center py-10 space-y-4">
            <span className="material-symbols-outlined text-4xl text-red-500 animate-spin">progress_activity</span>
            <p className="text-xs font-black uppercase tracking-wider">Verifying Link...</p>
          </div>
        ) : !codeValid ? (
          <div className="text-center py-6 space-y-4">
            <div className="w-16 h-16 bg-red-500/10 border border-red-500/20 rounded-full flex items-center justify-center mx-auto text-red-500">
              <span className="material-symbols-outlined text-3xl">gpp_bad</span>
            </div>
            <h3 className="font-bold text-lg">Invalid Reset Link</h3>
            <p className={`text-xs leading-relaxed ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              The password reset link is invalid, expired, or has already been used. Please request a new one.
            </p>
            <button onClick={() => navigate('/forgot-password')} className="w-full bg-red-600 hover:bg-red-500 text-white py-3.5 rounded-2xl text-xs font-black uppercase tracking-wider transition-all mt-4">
              Request New Link
            </button>
          </div>
        ) : success ? (
          <motion.div variants={fadeUp} className="text-center py-6 space-y-4">
            <div className="w-16 h-16 bg-emerald-500/10 border border-emerald-500/20 rounded-full flex items-center justify-center mx-auto text-emerald-500">
              <span className="material-symbols-outlined text-3xl">check_circle</span>
            </div>
            <h3 className="font-bold text-lg">Password Changed</h3>
            <p className={`text-xs leading-relaxed ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              Your password has been successfully updated. You can now sign in with your new password.
            </p>
            <button onClick={() => navigate('/login')} className="w-full bg-red-600 hover:bg-red-500 text-white py-3.5 rounded-2xl text-xs font-black uppercase tracking-wider transition-all mt-4">
              Proceed to Login
            </button>
          </motion.div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <motion.div variants={fadeUp} className="mb-6">
              <h1 className={`text-2xl font-black tracking-tight mb-2 ${darkMode ? 'text-white' : 'text-slate-900'}`}>Create New Password</h1>
              <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                Resetting password for <strong className="text-red-400">{email}</strong>.
              </p>
            </motion.div>

            <motion.div variants={fadeUp}>
              <label className={`block text-[10px] font-black uppercase tracking-widest mb-2 ${darkMode ? 'text-slate-500' : 'text-slate-600'}`}>New Password</label>
              <input type="password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••"
                className={`w-full rounded-2xl px-5 py-4 text-sm font-medium transition-all focus:outline-none focus:ring-2 focus:ring-red-500/30 ${darkMode ? 'bg-white/5 border border-white/5 text-white placeholder:text-slate-600' : 'bg-slate-50 border border-slate-200 text-slate-800 placeholder:text-slate-400 focus:bg-white'}`} />
            </motion.div>

            <motion.div variants={fadeUp}>
              <label className={`block text-[10px] font-black uppercase tracking-widest mb-2 ${darkMode ? 'text-slate-500' : 'text-slate-600'}`}>Confirm Password</label>
              <input type="password" required value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="••••••••"
                className={`w-full rounded-2xl px-5 py-4 text-sm font-medium transition-all focus:outline-none focus:ring-2 focus:ring-red-500/30 ${darkMode ? 'bg-white/5 border border-white/5 text-white placeholder:text-slate-600' : 'bg-slate-50 border border-slate-200 text-slate-800 placeholder:text-slate-400 focus:bg-white'}`} />
            </motion.div>

            <motion.button variants={fadeUp} type="submit" disabled={loading}
              className="w-full bg-red-600 hover:bg-red-500 disabled:bg-red-400 text-white py-4 rounded-2xl font-black text-sm transition-all shadow-xl shadow-red-600/20 active:scale-[0.98] flex items-center justify-center gap-2">
              {loading
                ? <><span className="material-symbols-outlined text-[18px] animate-spin">progress_activity</span>Updating...</>
                : <>Reset Password<span className="material-symbols-outlined text-[20px]">lock_reset</span></>
              }
            </motion.button>
          </form>
        )}
      </motion.div>
    </div>
  )
}
