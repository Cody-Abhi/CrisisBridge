import { useState, useRef, useEffect } from 'react'
import { useTheme } from '../../contexts/ThemeContext'
import { httpsCallable } from 'firebase/functions'
import { functions } from '../../firebase/config'

const AUTO_MESSAGES = {
  fire: '🔥 FIRE ALERT: Stay low. Do NOT use elevators. Move to the nearest staircase exit. If the door handle is hot, do not open it. Help is on the way.',
  medical: '⚕️ MEDICAL ALERT: Stay calm. Sit or lie down. Do not move if injured. Help has been alerted. Is the person conscious and breathing?',
  security: '🛡️ SECURITY ALERT: Lock your door. Move away from windows. Do not confront anyone. Security personnel are en route.',
  common: '🆘 EMERGENCY ALERT: Stay in place. Help has been dispatched. Please describe what is happening so I can guide you.',
}

export default function GuestGeminiChatbot({ emergencyContext }) {
  const { darkMode } = useTheme()
  const [isOpen, setIsOpen] = useState(false)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef(null)

  useEffect(() => {
    if (emergencyContext?.type && messages.length === 0) {
      setMessages([{ role: 'bot', text: AUTO_MESSAGES[emergencyContext.type] }])
      setIsOpen(true)
    }
    if (!emergencyContext) {
      setMessages([])
    }
  }, [emergencyContext])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const sendMessage = async () => {
    if (!input.trim() || loading) return
    const userMsg = input.trim()
    setInput('')
    setMessages(prev => [...prev, { role: 'user', text: userMsg }])
    setLoading(true)

    try {
      const guidanceFn = httpsCallable(functions, 'generateSafetyGuidance')
      const result = await guidanceFn({
        incidentId: emergencyContext.incidentId,
        messages: messages.map(m => ({ role: m.role === 'user' ? 'user' : 'model', text: m.text })),
        userMessage: userMsg
      })
      const reply = result.data
      setMessages(prev => [...prev, { role: 'bot', text: reply }])
    } catch (err) {
      console.error('Chatbot Error:', err)
      setMessages(prev => [...prev, { role: 'bot', text: 'Responders are already on the way. Please stay calm, keep your phone with you, and wait for staff arrival.' }])
    }
    setLoading(false)
  }

  return (
    <div className="fixed bottom-4 right-2 z-[100] w-[calc(100vw-1rem)] sm:w-auto sm:bottom-6 sm:right-6">
      {isOpen && (
        <div className={`mb-4 w-full sm:w-96 max-w-[calc(100vw-1rem)] rounded-3xl border shadow-[0_32px_64px_rgba(0,0,0,0.5)] backdrop-blur-2xl flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-5 duration-300 bg-slate-950/90 border-white/10`}
          style={{ height: 'min(440px, 70vh)' }}>

          <div className="px-4 py-3 flex items-center justify-between border-b bg-gradient-to-r from-indigo-500/20 to-purple-500/20 border-white/5">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-sm">🤖</div>
              <div>
                <p className="font-black text-xs text-slate-100">Safety Intelligence</p>
                <p className="text-[9px] uppercase font-black tracking-widest text-indigo-400 mt-0.5">Powered by Gemini</p>
              </div>
            </div>
            <button onClick={() => setIsOpen(false)} className="text-xl p-1 text-slate-400 hover:text-white transition-colors">×</button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 && (
              <div className="text-center text-slate-500 text-xs mt-6 px-4">
                <div className="text-3xl mb-3">✨</div>
                <p className="font-bold uppercase tracking-wider text-[9px] mb-1">AI Safety Guide</p>
                <p className="text-[10px] text-slate-500 leading-relaxed font-semibold">Ask me anything about hotel safety protocols. I am here to help you stay safe.</p>
              </div>
            )}
            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-in fade-in slide-in-from-bottom-2`}>
                <div className={`max-w-[85%] px-4 py-2.5 rounded-2xl text-xs leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white rounded-br-none border border-indigo-500/20 shadow-lg shadow-indigo-600/15'
                    : 'bg-white/5 text-slate-200 rounded-bl-none border border-white/5'
                }`}>{msg.text}</div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="px-4 py-3 rounded-2xl border bg-white/5 border-white/5">
                  <div className="flex gap-1.5">
                    {[0, 150, 300].map(d => <div key={d} className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: `${d}ms` }} />)}
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <div className="p-3 border-t bg-slate-950/50 border-white/5">
            <div className="flex gap-2 items-center border rounded-full px-2 py-1.5 bg-slate-950 border-white/10 focus-within:border-indigo-500/50 transition-all">
              <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && sendMessage()}
                placeholder="Ask for safety advice…"
                className="flex-1 bg-transparent border-none px-3 py-1 text-xs placeholder-slate-600 focus:outline-none text-white" />
              <button onClick={sendMessage} disabled={loading || !input.trim()}
                className="bg-indigo-600 text-white w-8 h-8 rounded-full flex items-center justify-center text-sm hover:bg-indigo-500 transition disabled:opacity-40 border border-indigo-400/20">↑</button>
            </div>
          </div>
        </div>
      )}

      <button onClick={() => setIsOpen(!isOpen)}
        className={[
          'relative w-12 h-12 sm:w-16 sm:h-16 rounded-full flex items-center justify-center shadow-[0_16px_48px_rgba(0,0,0,0.6)] border transition-all duration-300 hover:scale-110 active:scale-95 z-50',
          emergencyContext
            ? 'bg-gradient-to-tr from-red-600 to-rose-500 animate-pulse ring-4 ring-red-500/30 border-white/10 text-white'
            : 'bg-slate-900 border-white/5 hover:border-indigo-500/50 text-white',
        ].join(' ')}
      >
        <span className="text-xl sm:text-2xl drop-shadow-md">{isOpen ? '✕' : '💬'}</span>
        {emergencyContext && !isOpen && (
          <div className="absolute top-0 right-0 w-4 h-4 bg-red-500 rounded-full border-2 border-slate-950 shadow-[0_0_10px_rgba(239,68,68,1)]" />
        )}
      </button>
    </div>
  )
}
