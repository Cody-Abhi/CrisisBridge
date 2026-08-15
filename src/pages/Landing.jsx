import { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useInView } from 'motion/react';
import { useTheme } from '../contexts/ThemeContext';

const heroStagger = { hidden:{}, visible:{ transition:{ staggerChildren:0.1, delayChildren:0.15 } } };
const heroItem = { hidden:{ opacity:0, y:28 }, visible:{ opacity:1, y:0, transition:{ duration:0.65, ease:[0.22,1,0.36,1] } } };
const fadeUp = { hidden:{ opacity:0, y:24 }, visible:{ opacity:1, y:0, transition:{ duration:0.55, ease:[0.22,1,0.36,1] } } };
const stagger = { hidden:{}, visible:{ transition:{ staggerChildren:0.08, delayChildren:0.05 } } };

function CommandCenter() {
  const [time, setTime] = useState('');
  const [blink, setBlink] = useState(true);
  useEffect(() => {
    const tick = () => setTime(new Date().toLocaleTimeString('en-GB', { hour12: false }));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    const id = setInterval(() => setBlink(b => !b), 900);
    return () => clearInterval(id);
  }, []);

  const rooms = ['401','402','403','404','405','406','407','408','409','410','411','412'];

  return (
    <motion.div
      initial={{ opacity:0, x:50, scale:0.96 }}
      animate={{ opacity:1, x:0, scale:1 }}
      transition={{ duration:0.8, ease:[0.22,1,0.36,1], delay:0.5 }}
      className="relative w-full max-w-sm mx-auto"
    >
      <div className="absolute -inset-8 bg-gradient-to-br from-blue-600/10 via-purple-600/5 to-red-600/10 rounded-full blur-3xl" />
      <div className="relative glass-3 rounded-3xl p-6 shadow-[0_32px_80px_rgba(0,0,0,0.5)]">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <div className="live-dot animate-pulse" />
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-400">CrisisBridge Live</span>
          </div>
          <span className="text-[11px] font-mono text-slate-400">{time}</span>
        </div>

        <div className="bg-red-500/10 border border-red-500/25 rounded-2xl p-4 mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[9px] font-black uppercase tracking-widest text-red-400">Active Incident</span>
            <span className={`w-2 h-2 rounded-full bg-red-500 transition-opacity ${blink ? 'opacity-100' : 'opacity-30'}`} />
          </div>
          <p className="text-white font-black text-lg leading-none">MEDICAL</p>
          <p className="text-slate-400 text-xs mt-1">Room 402 &bull; Floor 4</p>
          <div className="flex items-center gap-2 mt-3">
            <span className="text-[10px] font-mono text-red-400 bg-red-500/10 px-2 py-0.5 rounded-full border border-red-500/20">00:01:42</span>
            <span className="text-[10px] text-emerald-400 font-bold">&#x2713; Responder En Route</span>
          </div>
        </div>

        <div className="mb-4">
          <p className="text-[9px] font-black uppercase tracking-widest text-slate-500 mb-2">Floor Map</p>
          <div className="grid grid-cols-6 gap-1.5">
            {rooms.map((room, i) => (
              <div key={room} className={`aspect-square rounded-lg flex items-center justify-center text-[9px] font-black transition-all ${room === '402' ? 'bg-red-500 text-white shadow-lg shadow-red-500/40 animate-pulse' : i % 4 === 3 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-white/5 text-slate-600'}`}>{room}</div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {[{label:'Responders',value:'12',color:'text-blue-400'},{label:'On Duty',value:'8',color:'text-emerald-400'},{label:'Incidents',value:'1',color:'text-red-400'}].map(s => (
            <div key={s.label} className="bg-white/5 rounded-xl p-2.5 text-center border border-white/[0.05]">
              <p className={`text-lg font-black ${s.color}`}>{s.value}</p>
              <p className="text-[9px] text-slate-500 uppercase tracking-wide">{s.label}</p>
            </div>
          ))}
        </div>
      </div>

      <motion.div initial={{opacity:0,x:-20}} animate={{opacity:1,x:0}} transition={{delay:1.1,duration:0.5}} className="absolute -left-4 top-16 glass-2 rounded-2xl px-3 py-2 shadow-xl border border-white/10">
        <div className="flex items-center gap-2">
          <div className="live-dot" />
          <div><p className="text-[10px] font-black text-white">12 Responders</p><p className="text-[9px] text-slate-400">Online now</p></div>
        </div>
      </motion.div>

      <motion.div initial={{opacity:0,x:20}} animate={{opacity:1,x:0}} transition={{delay:1.3,duration:0.5}} className="absolute -right-4 bottom-20 glass-2 rounded-2xl px-3 py-2 shadow-xl border border-white/10">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
          <div><p className="text-[10px] font-black text-white">AI Companion</p><p className="text-[9px] text-purple-400">Active</p></div>
        </div>
      </motion.div>

      <motion.div initial={{opacity:0,y:20}} animate={{opacity:1,y:0}} transition={{delay:1.5,duration:0.5}} className="absolute -right-2 top-8 glass-2 rounded-2xl px-3 py-2 shadow-xl border border-white/10">
        <p className="text-[10px] font-black text-emerald-400">Staff Acknowledged</p>
        <p className="text-[9px] text-slate-400">0.8s response</p>
      </motion.div>
    </motion.div>
  );
}

function HowItWorksSection({ darkMode }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });
  const steps = [
    { num: '01', icon: 'touch_app', color: 'from-blue-500 to-blue-600', title: 'Guest Taps SOS', desc: 'One tap from any room triggers an instant broadcast across the entire hotel network in under a second.' },
    { num: '02', icon: 'dashboard', color: 'from-purple-500 to-indigo-600', title: 'Command Center Activates', desc: 'The admin dashboard and all matched staff receive real-time alerts with room, floor, and guest data.' },
    { num: '03', icon: 'support_agent', color: 'from-emerald-500 to-teal-600', title: 'Staff Responds', desc: 'The matched responder accepts, travels, and resolves the incident — all tracked in real time.' },
  ];
  return (
    <section ref={ref} className="py-24" id="how-it-works">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <motion.div variants={stagger} initial="hidden" animate={inView ? 'visible' : 'hidden'} className="text-center mb-16">
          <motion.div variants={fadeUp}>
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-[11px] font-black uppercase tracking-widest mb-4">
              <span className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-pulse" /> Response Protocol
            </span>
          </motion.div>
          <motion.h2 variants={fadeUp} className={`text-4xl sm:text-5xl font-black tracking-tight mb-4 ${darkMode ? 'text-white' : 'text-slate-900'}`}>The Moment Something Happens</motion.h2>
          <motion.p variants={fadeUp} className="text-slate-400 max-w-2xl mx-auto text-lg">From tap to resolution — every step tracked, every responder notified, every second counted.</motion.p>
        </motion.div>
        <motion.div variants={stagger} initial="hidden" animate={inView ? 'visible' : 'hidden'} className="grid md:grid-cols-3 gap-6">
          {steps.map((step, i) => (
            <motion.div key={i} variants={fadeUp} className="relative group">
              <div className={`glass-2 rounded-3xl p-8 h-full border ${darkMode ? 'border-white/5' : 'border-slate-200'} hover:-translate-y-2 transition-all duration-300 group-hover:shadow-2xl`}>
                <div className="flex justify-between items-start mb-8">
                  <span className={`text-6xl font-black ${darkMode ? 'text-white/5 group-hover:text-white/10' : 'text-slate-200 group-hover:text-slate-300'} transition-colors`}>{step.num}</span>
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center bg-gradient-to-br ${step.color} shadow-lg flex-shrink-0`}>
                    <span className="material-symbols-outlined text-white text-2xl">{step.icon}</span>
                  </div>
                </div>
                <h3 className={`text-xl font-black mb-3 ${darkMode ? 'text-white' : 'text-slate-800'}`}>{step.title}</h3>
                <p className="text-slate-400 leading-relaxed text-sm">{step.desc}</p>
              </div>
            </motion.div>
          ))}
        </motion.div>
        <motion.div variants={fadeUp} initial="hidden" animate={inView ? 'visible' : 'hidden'} className="mt-16 glass-2 rounded-3xl p-6 border border-white/5">
          <p className="text-center text-[10px] font-black uppercase tracking-widest text-slate-500 mb-6">Incident Timeline</p>
          <div className="flex flex-wrap justify-center gap-0">
            {[{label:'SOS Triggered',time:'00:00.0',color:'text-red-400'},{label:'Staff Notified',time:'00:00.8',color:'text-amber-400'},{label:'Accepted',time:'00:02.1',color:'text-blue-400'},{label:'En Route',time:'00:17.4',color:'text-purple-400'},{label:'Arrived',time:'01:42.0',color:'text-emerald-400'},{label:'Resolved',time:'04:18.2',color:'text-emerald-500'}].map((ev,i) => (
              <div key={i} className="flex items-center">
                <div className="flex flex-col items-center px-4 py-2">
                  <span className={`text-[10px] font-mono font-black ${ev.color}`}>{ev.time}</span>
                  <div className={`w-2 h-2 rounded-full ${ev.color.replace('text-','bg-')} mt-1 mb-1 shadow-lg`} />
                  <span className="text-[9px] text-slate-500 uppercase tracking-wide text-center max-w-[64px]">{ev.label}</span>
                </div>
                {i < 5 && <div className="w-8 h-px bg-slate-700/60" />}
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}

function FeaturesSection({ darkMode }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });
  const features = [
    { icon:'notification_important', color:'text-red-400', bg:'bg-red-500/10 border-red-500/20', title:'Instant SOS Alerts', desc:'Hotel-wide broadcast within milliseconds. Every matched responder notified simultaneously.' },
    { icon:'smart_toy', color:'text-purple-400', bg:'bg-purple-500/10 border-purple-500/20', title:'AI Safety Companion', desc:'Gemini-powered guide provides calm, contextual safety instructions while responders are en route.' },
    { icon:'chat_bubble', color:'text-blue-400', bg:'bg-blue-500/10 border-blue-500/20', title:'Live Incident Chat', desc:'Real-time bidirectional communication between the guest and their assigned responder.' },
    { icon:'grid_on', color:'text-emerald-400', bg:'bg-emerald-500/10 border-emerald-500/20', title:'Live Room Map', desc:'Visual floor map with real-time incident overlays, glow indicators, and room status updates.' },
    { icon:'history', color:'text-amber-400', bg:'bg-amber-500/10 border-amber-500/20', title:'Incident Audit Trail', desc:'Complete timestamped history of every action, responder movement, and resolution note.' },
    { icon:'shield', color:'text-indigo-400', bg:'bg-indigo-500/10 border-indigo-500/20', title:'Role-Based Access', desc:'Guest, Staff, and Admin interfaces — each purpose-built for their unique emergency role.' },
  ];
  return (
    <section ref={ref} className="py-24" id="features">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <motion.div variants={stagger} initial="hidden" animate={inView ? 'visible' : 'hidden'} className="text-center mb-16">
          <motion.h2 variants={fadeUp} className={`text-4xl sm:text-5xl font-black tracking-tight mb-4 ${darkMode ? 'text-white' : 'text-slate-900'}`}>Built for Emergency. Designed for Clarity.</motion.h2>
        </motion.div>
        <motion.div variants={stagger} initial="hidden" animate={inView ? 'visible' : 'hidden'} className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map((f, i) => (
            <motion.div key={i} variants={fadeUp} whileHover={{y:-4,transition:{duration:0.2}}} className={`glass-2 rounded-2xl p-7 border ${darkMode ? 'border-white/5' : 'border-slate-200'} group transition-all duration-200`}>
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-5 border ${f.bg} group-hover:scale-110 transition-transform duration-200`}>
                <span className={`material-symbols-outlined text-xl ${f.color}`}>{f.icon}</span>
              </div>
              <h4 className={`text-lg font-black mb-2 ${darkMode ? 'text-white' : 'text-slate-800'}`}>{f.title}</h4>
              <p className="text-slate-400 text-sm leading-relaxed">{f.desc}</p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

function EmergencyTypesSection({ darkMode }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });
  const types = [
    { badge:'Level 1', icon:'local_fire_department', title:'FIRE', color:'text-red-400', bgGrad:'from-red-500/20 to-red-600/5', border:'border-red-500/30', badgeBg:'bg-red-500/15 text-red-400 border-red-500/30', desc:'Evacuation protocols, fire suppression coordination, and floor-by-floor containment status.' },
    { badge:'Priority', icon:'medical_services', title:'MEDICAL', color:'text-emerald-400', bgGrad:'from-emerald-500/20 to-emerald-600/5', border:'border-emerald-500/30', badgeBg:'bg-emerald-500/15 text-emerald-400 border-emerald-500/30', desc:'First responder dispatch, AED locations, and guest medical profile integration.' },
    { badge:'Tactical', icon:'security', title:'SECURITY', color:'text-amber-400', bgGrad:'from-amber-500/20 to-amber-600/5', border:'border-amber-500/30', badgeBg:'bg-amber-500/15 text-amber-400 border-amber-500/30', desc:'Intruder alerts, soft lockdown procedures, and security team coordination.' },
    { badge:'Standard', icon:'warning', title:'GENERAL', color:'text-purple-400', bgGrad:'from-purple-500/20 to-purple-600/5', border:'border-purple-500/30', badgeBg:'bg-purple-500/15 text-purple-400 border-purple-500/30', desc:'Maintenance, elevator failures, noise complaints, and general guest distress.' },
  ];
  return (
    <section ref={ref} className="py-24" id="emergency-types">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <motion.div variants={stagger} initial="hidden" animate={inView ? 'visible' : 'hidden'} className="text-center mb-16">
          <motion.h2 variants={fadeUp} className={`text-4xl sm:text-5xl font-black tracking-tight mb-4 ${darkMode ? 'text-white' : 'text-slate-900'}`}>Emergency Response Taxonomy</motion.h2>
          <motion.p variants={fadeUp} className="text-slate-400 max-w-xl mx-auto">Universal visual standards so every responder knows exactly what to do without reading a single word.</motion.p>
        </motion.div>
        <motion.div variants={stagger} initial="hidden" animate={inView ? 'visible' : 'hidden'} className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {types.map((t, i) => (
            <motion.div key={i} variants={fadeUp} whileHover={{y:-6,scale:1.02,transition:{duration:0.2}}} className={`glass-2 rounded-3xl p-6 border ${t.border} bg-gradient-to-b ${t.bgGrad} group transition-all duration-200`}>
              <div className="flex justify-between items-center mb-5">
                <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest border ${t.badgeBg}`}>{t.badge}</span>
                <span className={`material-symbols-outlined text-2xl ${t.color} group-hover:scale-110 transition-transform duration-200`}>{t.icon}</span>
              </div>
              <h4 className={`text-3xl font-black mb-3 ${t.color}`}>{t.title}</h4>
              <p className="text-slate-400 text-sm leading-relaxed">{t.desc}</p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

function RoleSection({ darkMode }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });
  const roles = [
    { role:'Guest', tag:'Simple & Safe', icon:'luggage', color:'from-blue-500 to-blue-600', glow:'shadow-blue-500/25', border:'border-white/5', features:['One-tap SOS','AI Safety Guide','Live responder status','Incident chat','Emergency history'] },
    { role:'Staff', tag:'Fast & Focused', icon:'badge', color:'from-emerald-500 to-teal-600', glow:'shadow-emerald-500/25', border:'border-emerald-500/30', featured:true, features:['Instant alert popup','Accept / decline','Mark arrived','Resolve with notes','Incident timeline'] },
    { role:'Admin', tag:'Powerful & Complete', icon:'admin_panel_settings', color:'from-purple-500 to-indigo-600', glow:'shadow-purple-500/25', border:'border-white/5', features:['Live room map','All active incidents','Staff management','Incident history','AI operations assistant'] },
  ];
  return (
    <section ref={ref} className="py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <motion.div variants={stagger} initial="hidden" animate={inView ? 'visible' : 'hidden'} className="text-center mb-16">
          <motion.h2 variants={fadeUp} className={`text-4xl sm:text-5xl font-black tracking-tight mb-4 ${darkMode ? 'text-white' : 'text-slate-900'}`}>One Platform. Three Roles.</motion.h2>
          <motion.p variants={fadeUp} className="text-slate-400 max-w-xl mx-auto">Each interface is purpose-built for how that person needs to act during an emergency.</motion.p>
        </motion.div>
        <motion.div variants={stagger} initial="hidden" animate={inView ? 'visible' : 'hidden'} className="grid md:grid-cols-3 gap-6">
          {roles.map((r, i) => (
            <motion.div key={i} variants={fadeUp} whileHover={{y:-6,transition:{duration:0.2}}} className={`glass-2 rounded-3xl p-8 border transition-all duration-200 relative overflow-hidden ${r.border} ${r.featured ? 'shadow-2xl shadow-emerald-500/10' : ''}`}>
              {r.featured && <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-emerald-500 to-transparent" />}
              <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${r.color} flex items-center justify-center mb-6 shadow-xl ${r.glow}`}>
                <span className="material-symbols-outlined text-white text-2xl">{r.icon}</span>
              </div>
              <div className="mb-6">
                <h3 className={`text-2xl font-black mb-1 ${darkMode ? 'text-white' : 'text-slate-800'}`}>{r.role}</h3>
                <p className="text-slate-400 text-sm font-medium">{r.tag}</p>
              </div>
              <ul className="space-y-2.5">
                {r.features.map((f, j) => (
                  <li key={j} className="flex items-center gap-3 text-sm text-slate-400">
                    <span className={`w-4 h-4 rounded-full bg-gradient-to-br ${r.color} flex items-center justify-center flex-shrink-0`}>
                      <span className="text-white text-[10px] font-black">&#10003;</span>
                    </span>
                    {f}
                  </li>
                ))}
              </ul>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

export default function LandingPage() {
  const { darkMode, toggleDarkMode } = useTheme();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handler, { passive: true });
    return () => window.removeEventListener('scroll', handler);
  }, []);

  return (
    <div className={`${darkMode ? 'dark bg-[#060e20] text-on-surface' : 'bg-slate-50 text-slate-900'} font-body selection:bg-primary/30 min-h-screen transition-colors duration-300`}>

      {/* Navbar */}
      <motion.nav
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className={`fixed top-0 w-full z-50 transition-all duration-500 ${scrolled ? 'bg-slate-950/80 backdrop-blur-2xl border-b border-white/5 shadow-xl' : 'bg-transparent'}`}
      >
        <div className="flex justify-between items-center px-4 sm:px-8 py-3 sm:py-4 max-w-7xl mx-auto">
          <div onClick={() => window.scrollTo({ top:0, behavior:'smooth' })} className="h-12 sm:h-14 cursor-pointer group flex items-center gap-2">
            <img src="/logo.png" alt="CrisisBridge" className="h-full w-auto object-contain transition-transform duration-300 group-hover:scale-105" />
          </div>
          <div className="hidden md:flex gap-8 items-center">
            {[['#how-it-works','How It Works'],['#features','Features'],['#emergency-types','Emergency Types']].map(([href,label]) => (
              <a key={href} href={href} className="text-sm font-medium text-slate-400 hover:text-white transition-colors duration-200 tracking-wide">{label}</a>
            ))}
          </div>
          <div className="flex gap-3 items-center">
            <button onClick={toggleDarkMode} className="p-2 rounded-xl bg-white/5 border border-white/10 text-slate-400 hover:text-white hover:bg-white/10 transition-all duration-200" aria-label="Toggle theme">
              <span className="material-symbols-outlined text-[18px]">{darkMode ? 'light_mode' : 'dark_mode'}</span>
            </button>
            <Link to="/login" className="hidden sm:inline-flex px-4 py-2 rounded-xl text-sm font-bold border border-white/10 text-slate-300 hover:bg-white/5 hover:text-white transition-all duration-200">Sign In</Link>
            <Link to="/signup" className="px-4 py-2 rounded-xl text-sm font-black bg-red-600 text-white hover:bg-red-500 transition-all duration-200 shadow-lg shadow-red-600/25 hover:-translate-y-0.5">Get Started</Link>
          </div>
        </div>
      </motion.nav>

      {/* Hero */}
      <section className="relative pt-28 pb-20 min-h-screen flex flex-col justify-center overflow-hidden">
        <div className="absolute inset-0 -z-10 pointer-events-none">
          <div className="absolute top-1/4 left-1/4 w-[600px] h-[600px] bg-blue-600/5 rounded-full blur-[120px]" />
          <div className="absolute top-1/3 right-1/4 w-[500px] h-[500px] bg-red-600/5 rounded-full blur-[120px]" />
          <div className="absolute bottom-1/4 left-1/3 w-[400px] h-[400px] bg-purple-600/5 rounded-full blur-[100px]" />
          <div className="absolute inset-0 opacity-[0.02]" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.3) 1px, transparent 1px)', backgroundSize: '48px 48px' }} />
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-8 grid lg:grid-cols-2 gap-12 lg:gap-20 items-center">
          <motion.div variants={heroStagger} initial="hidden" animate="visible" className="space-y-7">
            <motion.div variants={heroItem}>
              <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] font-black uppercase tracking-widest">
                <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />Real-Time Emergency Response Platform
              </span>
            </motion.div>
            <motion.h1 variants={heroItem} className={`text-5xl sm:text-6xl lg:text-7xl font-black tracking-tight leading-[1.05] ${darkMode ? 'text-white' : 'text-slate-900'}`}>
              One Tap.<br />
              <span className="text-gradient-red">Every Responder.</span><br />
              Zero Confusion.
            </motion.h1>
            <motion.p variants={heroItem} className="text-lg text-slate-400 max-w-lg leading-relaxed">CrisisBridge connects hotel guests, staff, and admins in one unified emergency platform — alerting the right responder in under a second.</motion.p>
            <motion.div variants={heroItem} className="flex flex-wrap gap-4">
              <Link to="/signup" className="btn-emergency flex items-center gap-2.5">
                <span className="material-symbols-outlined text-xl">luggage</span>I'm a Guest
              </Link>
              <Link to="/login" className={`px-7 py-4 rounded-2xl font-bold border-2 transition-all duration-200 flex items-center gap-2 hover:-translate-y-0.5 ${darkMode ? 'border-white/10 text-white hover:bg-white/5' : 'border-slate-200 text-slate-700 hover:bg-slate-100'}`}>
                <span className="material-symbols-outlined text-xl">hotel</span>Staff / Admin Login
              </Link>
            </motion.div>
            <motion.div variants={heroItem} className="flex flex-wrap gap-6 pt-2">
              {[{icon:'bolt',label:'Sub-second alerts'},{icon:'shield',label:'Role-based access'},{icon:'smart_toy',label:'AI-powered guidance'}].map((f,i) => (
                <div key={i} className="flex items-center gap-2 text-slate-500">
                  <span className="material-symbols-outlined text-[16px] text-slate-400">{f.icon}</span>
                  <span className="text-sm font-medium">{f.label}</span>
                </div>
              ))}
            </motion.div>
          </motion.div>
          <div className="flex justify-center lg:justify-end">
            <CommandCenter />
          </div>
        </div>
      </section>

      {/* Sections */}
      <div className={darkMode ? '' : 'bg-white'}><HowItWorksSection darkMode={darkMode} /></div>
      <div className={darkMode ? 'bg-[#070f22]' : 'bg-slate-50/60'}><FeaturesSection darkMode={darkMode} /></div>
      <div className={darkMode ? '' : 'bg-white'}><EmergencyTypesSection darkMode={darkMode} /></div>
      <div className={darkMode ? 'bg-[#070f22]' : 'bg-slate-50/60'}><RoleSection darkMode={darkMode} /></div>

      {/* CTA */}
      <section className="py-28 relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-gradient-to-br from-red-600/10 via-transparent to-purple-600/10" />
        <div className="max-w-4xl mx-auto px-4 sm:px-8 text-center">
          <motion.div initial={{ opacity:0, y:30 }} whileInView={{ opacity:1, y:0 }} viewport={{ once:true, margin:'-80px' }} transition={{ duration:0.65, ease:[0.22,1,0.36,1] }}>
            <h2 className={`text-4xl sm:text-5xl md:text-6xl font-black tracking-tight mb-6 ${darkMode ? 'text-white' : 'text-slate-900'}`}>
              Ready to Upgrade Your<br /><span className="text-gradient-red">Emergency Protocol?</span>
            </h2>
            <p className="text-xl text-slate-400 mb-10 max-w-xl mx-auto">Join hotels worldwide using CrisisBridge to protect their guests and staff.</p>
            <div className="flex flex-wrap justify-center gap-4">
              <Link to="/signup" className="btn-emergency text-lg px-10 py-5 inline-flex items-center gap-2">
                <span className="material-symbols-outlined">rocket_launch</span>Get Started Free
              </Link>
              <Link to="/login" className={`px-10 py-5 rounded-2xl text-lg font-bold border-2 transition-all duration-200 hover:-translate-y-0.5 ${darkMode ? 'border-white/10 text-white hover:bg-white/5' : 'border-slate-200 text-slate-700 hover:bg-slate-100'}`}>Sign In</Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-950 text-slate-500 pt-20 pb-10 border-t border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-16">
            <div className="md:col-span-1">
              <div className="text-xl font-black text-white mb-3 tracking-tight">CrisisBridge</div>
              <p className="text-sm leading-relaxed mb-4">Real-time emergency response for hotels.</p>
              <div className="flex items-center gap-1.5 text-emerald-400">
                <div className="live-dot animate-pulse" />
                <span className="text-[10px] font-bold uppercase tracking-widest">System Operational</span>
              </div>
            </div>
            {[{title:'Platform',links:['Features','How It Works','Security','Emergency Types']},{title:'Access',links:['Guest Login','Staff Portal','Admin Dashboard','Sign Up']},{title:'Contact',links:['emergency@crisisbridge.io','Tech Hub, Bangalore']}].map((col,i) => (
              <div key={i}>
                <h5 className="text-white font-black mb-5 text-sm tracking-tight">{col.title}</h5>
                <ul className="space-y-3">
                  {col.links.map((link,j) => <li key={j}><a href="#" className="text-sm hover:text-blue-400 transition-colors duration-200">{link}</a></li>)}
                </ul>
              </div>
            ))}
          </div>
          <div className="pt-8 border-t border-slate-900 flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-xs text-slate-600">&copy; 2024 CrisisBridge. All rights reserved.</p>
            <div className="bg-red-950/40 border border-red-900/30 px-4 py-2 rounded-lg text-[10px] text-red-500/70 font-bold uppercase tracking-wider text-center">
              &#9888; Supplemental tool only. Always contact local emergency services (911/112) in life-threatening situations.
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
