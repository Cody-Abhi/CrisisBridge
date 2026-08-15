// src/components/sos/SOSButton.jsx
import { useState, useRef } from 'react'
import { motion } from 'motion/react'

const CONFIG = {
  common:   { label: 'General SOS', icon: 'sos',                  bg: 'bg-purple-600', ring: 'ring-purple-400/40', shadow: 'shadow-purple-600/40', text: 'text-white' },
  fire:     { label: 'Fire',        icon: 'local_fire_department', bg: 'bg-red-600',    ring: 'ring-red-400/40',    shadow: 'shadow-red-600/40',    text: 'text-white' },
  medical:  { label: 'Medical',     icon: 'medical_services',      bg: 'bg-emerald-600',ring: 'ring-emerald-400/40',shadow: 'shadow-emerald-600/40',text: 'text-white' },
  security: { label: 'Security',    icon: 'security',              bg: 'bg-amber-500',  ring: 'ring-amber-400/40',  shadow: 'shadow-amber-500/40',  text: 'text-amber-950' },
}

export default function SOSButton({ type = 'common', size = 'small', onTrigger, disabled }) {
  const [pressing, setPressing] = useState(false)
  const [countdown, setCountdown] = useState(null)
  const timerRef = useRef(null)
  const intervalRef = useRef(null)
  const cfg = CONFIG[type] || CONFIG.common
  const isLarge = size === 'large'

  const startPress = () => {
    if (disabled) return
    setPressing(true); setCountdown(2)
    intervalRef.current = setInterval(() => {
      setCountdown(prev => { if (prev <= 1) { clearInterval(intervalRef.current); return null } return prev - 1 })
    }, 1000)
    timerRef.current = setTimeout(() => { setPressing(false); onTrigger(type) }, 2000)
  }
  const cancelPress = () => {
    setPressing(false); setCountdown(null)
    clearTimeout(timerRef.current); clearInterval(intervalRef.current)
  }

  const ringCls = pressing ? ('ring-4 ' + cfg.ring) : ''
  const lrgRingCls = pressing ? ('ring-8 ' + cfg.ring) : ''
  const baseCls = [cfg.bg, cfg.text, 'border border-white/20 select-none transition-colors duration-200 flex flex-col items-center justify-center gap-2'].join(' ')
  const disabledCls = 'opacity-30 cursor-not-allowed'
  const activeCls = 'shadow-xl cursor-pointer ' + cfg.shadow + ' ' + ringCls
  const lrgActiveCls = 'shadow-2xl cursor-pointer border-4 border-white/20 ' + cfg.shadow + ' ' + lrgRingCls


  if (isLarge) {
    return (
      <div className="relative flex items-center justify-center">
        {!disabled && !pressing && (
          <>
            <div className={['absolute w-60 h-60 rounded-full', cfg.bg, 'opacity-20 animate-ping'].join(' ')} />
            <div className={['absolute w-52 h-52 rounded-full', cfg.bg, 'opacity-15 animate-ping'].join(' ')} style={{ animationDelay: '0.5s' }} />
          </>
        )}
        <motion.button
          onMouseDown={startPress} onTouchStart={startPress}
          onMouseUp={cancelPress} onMouseLeave={cancelPress} onTouchEnd={cancelPress}
          disabled={disabled}
          animate={pressing ? { scale: 0.93 } : { scale: 1 }}
          transition={{ type: 'spring', stiffness: 400, damping: 20 }}
          className={['relative overflow-hidden w-48 h-48 rounded-full', disabled ? lrgActiveCls.replace('shadow','opacity-40 cursor-not-allowed grayscale shadow') : lrgActiveCls, cfg.bg, cfg.text].join(' ')}
        >
          {pressing ? (
            <div className="flex flex-col items-center z-10">
              <motion.span animate={{ scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 0.5 }} className="text-6xl font-black tracking-tighter drop-shadow-lg">{countdown}</motion.span>
              <span className="text-xs uppercase tracking-widest opacity-80 mt-1 font-bold">Hold...</span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 z-10">
              <span className="material-symbols-outlined text-5xl drop-shadow-lg">{cfg.icon}</span>
              <span className="text-base font-black uppercase tracking-widest opacity-90">{cfg.label}</span>
              <span className="text-[10px] font-bold opacity-60 uppercase tracking-widest">Hold to Activate</span>
            </div>
          )}
        </motion.button>
      </div>
    )
  }

  return (
    <motion.button
      onMouseDown={startPress} onTouchStart={startPress}
      onMouseUp={cancelPress} onMouseLeave={cancelPress} onTouchEnd={cancelPress}
      disabled={disabled}
      whileHover={!disabled ? { scale: 1.05 } : {}}
      whileTap={!disabled ? { scale: 0.95 } : {}}
      className={['relative overflow-hidden w-28 h-28 text-sm font-bold rounded-3xl', baseCls, disabled ? disabledCls : activeCls].join(' ')}
    >
      {pressing ? (
        <div className="flex flex-col items-center z-10">
          <span className="text-4xl font-black drop-shadow-lg">{countdown}</span>
          <span className="text-[10px] uppercase tracking-widest opacity-80 font-semibold">Hold</span>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-1 z-10">
          <span className="material-symbols-outlined text-2xl">{cfg.icon}</span>
          <span className="text-[11px] font-black uppercase tracking-wide leading-tight text-center px-1">{cfg.label}</span>
        </div>
      )}
    </motion.button>
  )
}
