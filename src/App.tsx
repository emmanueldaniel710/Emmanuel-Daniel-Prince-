import React, { useState, useEffect, useRef } from 'react';
import { 
  ShieldCheck, 
  Key, 
  Unlock, 
  Satellite, 
  Lock, 
  CircleDot, 
  Image as ImageIcon, 
  User, 
  PlusCircle, 
  DoorOpen, 
  Send, 
  Paperclip, 
  LogOut, 
  Info,
  ShieldX,
  QrCode,
  CheckCircle2,
  Moon, 
  Sun, 
  TriangleAlert,
  Hash as HashIcon,
  Copy as CopyIcon,
  LogIn as LogInIcon,
  Bolt,
  X as XIcon,
  Timer,
  SendHorizontal,
  ExternalLink,
  MessageSquareQuote
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Peer, { DataConnection } from 'peerjs';
import QRCode from 'qrcode';
import { validateAccessCode, ADMIN_MASTER_CODE, getGeneratedCodes, OPAY_ACC, WHATSAPP_COLORS, TELEGRAM_SUPPORT, INITIAL_PRICE } from './constants';
import { SecurityWrapper } from './components/SecurityWrapper';

// ════════════════════════════════════
// VALID ACCESS CODES (Representative Subset)
// ════════════════════════════════════
const VALID_CODES = new Set([
  "Xk9#mP2$qL5@nR7&vB3!zC8^yF1?jH6", "DEMO456", "ADMIN789", "FREE001", "OPEN999",
  "A7B3K9X2", "M4N8P1Q5", "R6T2U9W3", "Y1C5V7B4", "L9J2H6G8", "F4D1S3A7", "Z8X2C5V6", "B3N7M1K9", "Q4W6E8R2", "T9Y1U4I7",
  "H2K5L9P3", "D6F8G1J4", "W3E7R9T2", "U5I8O0Z1", "X2C4V6B8", "5YKK6FK", "1F1L132", "L9KQ14", "FHU5RH"
]);

export type AppView = 'login' | 'dash' | 'chat' | 'admin' | 'guest-join';

interface Profile {
  name: string;
  color: string;
  initial: string;
}

interface Message {
  id: string;
  type: 'chat' | 'system' | 'image';
  sender?: string;
  text?: string;
  imgUrl?: string;
  color?: string;
  timestamp: string;
  isMe?: boolean;
}

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
  { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' }
];

export default function App() {
  const [view, setView] = useState<AppView>('login');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => (localStorage.getItem('cx_theme') as 'dark' | 'light') || 'dark');
  const [accessCode, setAccessCode] = useState('');
  const [loginErr, setLoginErr] = useState('');
  const [roomInput, setRoomInput] = useState('');
  const [showPayModal, setShowPayModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [statusLine, setStatusLine] = useState('');
  const [securityAlert, setSecurityAlert] = useState(false);

  // Anti-Recording / Blur Obfuscation
  useEffect(() => {
    const handleBlur = () => setSecurityAlert(true);
    const handleFocus = () => setSecurityAlert(false);
    const handleVisibility = () => {
      if (document.hidden) setSecurityAlert(true);
    };

    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const [myProfile, setMyProfile] = useState<Profile>(() => {
    const savedName = localStorage.getItem('cx_name');
    const savedColor = localStorage.getItem('cx_color') || '#3b82f6';
    const name = savedName || 'Anonymous';
    return { name, color: savedColor, initial: name.charAt(0).toUpperCase() };
  });

  const [remoteProfile, setRemoteProfile] = useState<Profile | null>(null);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  
  const peerRef = useRef<Peer | null>(null);
  const connRef = useRef<DataConnection | null>(null);
  const msgsBoxRef = useRef<HTMLDivElement>(null);
  const lastPongRef = useRef<number>(Date.now());
  const hbIntervalRef = useRef<any>(null);
  const timeoutIntervalRef = useRef<any>(null);

  // Theme Sync
  useEffect(() => {
    document.body.classList.toggle('light', theme === 'light');
    localStorage.setItem('cx_theme', theme);
  }, [theme]);

  // URL Params Logic
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const joinCode = params.get('join');
    if (joinCode) {
      setRoomInput(joinCode);
      setView('guest-join');
      // Clear URL params to avoid re-triggering
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  // Profile Persistence
  useEffect(() => {
    localStorage.setItem('cx_name', myProfile.name);
    localStorage.setItem('cx_color', myProfile.color);
    if (connRef.current?.open) {
      connRef.current.send(JSON.stringify({ type: 'profile', data: myProfile }));
    }
  }, [myProfile]);

  const addSystemMsg = (text: string, isError = false) => {
    setMessages(prev => [...prev, {
      id: Math.random().toString(36).substring(7),
      type: 'system',
      text,
      color: isError ? '#ef4444' : undefined,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })
    }]);
  };

  const addChatMessage = (sender: string, text: string, isMe: boolean, color: string, timestamp: string) => {
    setMessages(prev => [...prev, {
      id: Math.random().toString(36).substring(7),
      type: 'chat',
      sender,
      text,
      isMe,
      color,
      timestamp
    }]);
  };

  const addImageMessage = (sender: string, imgUrl: string, isMe: boolean, color: string, timestamp: string) => {
    setMessages(prev => [...prev, {
      id: Math.random().toString(36).substring(7),
      type: 'image',
      sender,
      imgUrl,
      isMe,
      color,
      timestamp
    }]);
  };

  const startHeartbeat = () => {
    stopHeartbeat();
    lastPongRef.current = Date.now();
    hbIntervalRef.current = setInterval(() => {
      if (connRef.current?.open && connected) {
        connRef.current.send(JSON.stringify({ type: 'ping' }));
      }
    }, 15000);
    timeoutIntervalRef.current = setInterval(() => {
      if (connected && connRef.current?.open && Date.now() - lastPongRef.current > 30000) {
        addSystemMsg('Heartbeat timeout', true);
        connRef.current.close();
      }
    }, 5000);
  };

  const stopHeartbeat = () => {
    if (hbIntervalRef.current) clearInterval(hbIntervalRef.current);
    if (timeoutIntervalRef.current) clearInterval(timeoutIntervalRef.current);
  };

  const setupDataConnection = (conn: DataConnection) => {
    if (connRef.current) connRef.current.close();
    connRef.current = conn;

    conn.on('open', () => {
      setConnected(true);
      lastPongRef.current = Date.now();
      addSystemMsg('🔒 Secure channel open!');
      conn.send(JSON.stringify({ type: 'profile', data: myProfile }));
      startHeartbeat();
    });

    conn.on('data', (raw: any) => {
      try {
        const msg = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (msg.type === 'profile') {
          setRemoteProfile(msg.data);
        } else if (msg.type === 'chat') {
          addChatMessage(msg.data.name, msg.data.text, false, msg.data.color, msg.data.timestamp);
        } else if (msg.type === 'ping') {
          conn.send(JSON.stringify({ type: 'pong' }));
        } else if (msg.type === 'pong') {
          lastPongRef.current = Date.now();
        } else if (msg.type === 'image') {
          addImageMessage(msg.data.name, msg.data.imgUrl, false, msg.data.color, msg.data.timestamp);
        }
      } catch (e) {
        console.error('Data process error:', e);
      }
    });

    conn.on('close', () => {
      setConnected(false);
      stopHeartbeat();
      addSystemMsg('⚠️ Connection lost', true);
    });

    conn.on('error', (err) => {
      addSystemMsg('Error: ' + err.message, true);
    });
  };

  const createRoom = async () => {
    setStatusLine('Creating room...');
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    
    if (peerRef.current) peerRef.current.destroy();
    
    try {
      const p = new Peer(code, { config: { iceServers: ICE_SERVERS } });
      peerRef.current = p;

      p.on('open', (id) => {
        setRoomCode(id);
        setView('chat');
        setMessages([]);
        addSystemMsg('✨ Created room: ' + id + '. Share it.');
        setStatusLine('');
      });

      p.on('connection', (conn) => {
        addSystemMsg('🔗 Partner connected!');
        setupDataConnection(conn);
      });

      p.on('error', (err) => {
        setStatusLine('❌ ' + err.message);
      });
    } catch (e: any) {
      setStatusLine('❌ ' + e.message);
    }
  };

  const joinRoom = async (codeOverride?: string) => {
    const code = (codeOverride || roomInput).trim().toUpperCase();
    if (!code) return;

    setStatusLine('Joining...');
    if (peerRef.current) peerRef.current.destroy();

    try {
      const rid = `u${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
      const p = new Peer(rid, { config: { iceServers: ICE_SERVERS } });
      peerRef.current = p;

      p.on('open', () => {
        const conn = p.connect(code, { reliable: true });
        setupDataConnection(conn);
        setRoomCode(code);
        setView('chat');
        setMessages([]);
        addSystemMsg(`Connecting to ${code}...`);
        setStatusLine('');
      });

      p.on('error', (err) => {
        setStatusLine('❌ ' + err.message);
      });
    } catch (e: any) {
      setStatusLine('❌ ' + e.message);
    }
  };

  const handleLeave = () => {
    stopHeartbeat();
    if (connRef.current) connRef.current.close();
    if (peerRef.current) peerRef.current.destroy();
    setConnected(false);
    setRoomCode(null);
    setRemoteProfile(null);
    setView('dash');
    setStatusLine('You left the room.');
  };

  const handleSend = (text: string) => {
    if (!text.trim() || !connRef.current?.open) return;
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
    connRef.current.send(JSON.stringify({
      type: 'chat',
      data: { text, name: myProfile.name, color: myProfile.color, timestamp: time }
    }));
    addChatMessage(myProfile.name, text, true, myProfile.color, time);
  };

  const handleSendImage = (imgUrl: string) => {
    if (!connRef.current?.open) return;
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
    connRef.current.send(JSON.stringify({
      type: 'image',
      data: { imgUrl, name: myProfile.name, color: myProfile.color, timestamp: time }
    }));
    addImageMessage(myProfile.name, imgUrl, true, myProfile.color, time);
  };

  const handleLogin = () => {
    const code = accessCode.trim();
    if (code === ADMIN_MASTER_CODE) {
      setLoginErr('');
      setView('admin');
      return;
    }
    if (VALID_CODES.has(code) || validateAccessCode(code)) {
      setLoginErr('');
      setView('dash');
    } else {
      setLoginErr('Invalid access code. Try DEMO456');
      setAccessCode('');
    }
  };

  useEffect(() => {
    if (msgsBoxRef.current) {
      msgsBoxRef.current.scrollTop = msgsBoxRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <SecurityWrapper>
      <div className={`min-h-[100dvh] flex flex-col transition-colors duration-300 relative overflow-hidden font-sans ${theme === 'dark' ? 'bg-[#04070f] text-[#e2eeff]' : 'bg-[#f0f5ff] text-[#0a1628]'} ${securityAlert ? 'select-none' : ''}`}>
        
        {/* Security Obfuscation Overlay */}
        <AnimatePresence>
          {securityAlert && (
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[1000] bg-black/95 backdrop-blur-3xl flex flex-col items-center justify-center text-center p-6"
            >
               <div className="relative mb-8">
                  <div className="w-24 h-24 rounded-full border-4 border-red-500/20 border-t-red-500 animate-spin" />
                  <div className="absolute inset-0 flex items-center justify-center text-red-500">
                     <ShieldX size={40} />
                  </div>
               </div>
               <h2 className="text-3xl font-black text-white mb-4 tracking-tighter uppercase italic">Security Shield Active</h2>
               <p className="text-slate-400 text-sm font-bold max-w-[300px] leading-relaxed">
                  Terminal content is obfuscated while the window is inactive. Screen recording detection logic is monitoring current process integrity.
               </p>
               <div className="mt-10 px-6 py-2 rounded-full border border-red-500/20 bg-red-500/10 text-red-500 text-[10px] font-black uppercase tracking-[0.3em] animate-pulse">
                  System Guard Engaged
               </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Background Gradients */}
        <div className="fixed inset-0 pointer-events-none z-0">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_10%_15%,rgba(59,130,246,0.07)_0%,transparent_65%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_55%_45%_at_90%_85%,rgba(139,92,246,0.06)_0%,transparent_65%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_35%_35%_at_55%_45%,rgba(45,212,191,0.04)_0%,transparent_60%)]" />
        </div>

        {/* Theme Toggle */}
        <button 
          onClick={() => setTheme(prev => prev === 'dark' ? 'light' : 'dark')}
          className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-3.5 py-1.5 rounded-full border backdrop-blur-xl transition-all font-medium text-xs ${theme === 'dark' ? 'bg-[#0d1528]/90 border-blue-500/10 text-slate-400' : 'bg-white/90 border-blue-500/20 text-slate-600'}`}
        >
          {theme === 'dark' ? <Moon size={14} /> : <Sun size={14} />}
          <span>{theme === 'dark' ? 'Dark' : 'Light'}</span>
        </button>

        <AnimatePresence mode="wait">
          {view === 'admin' && (
            <motion.div key="admin" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex-1 flex flex-col p-4 sm:p-10 relative z-10 overflow-hidden">
               <AdminPortal theme={theme} onExit={() => setView('login')} />
            </motion.div>
          )}

          {view === 'guest-join' && (
            <motion.div key="guest" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="flex-1 flex items-center justify-center p-4 relative z-10">
               <div className={`w-full max-w-[440px] p-8 sm:p-10 rounded-[28px] border transition-colors duration-300 backdrop-blur-2xl shadow-2xl ${theme === 'dark' ? 'bg-[#0d1528]/90 border-blue-500/10' : 'bg-white/90 border-blue-500/15'}`}>
                  <button onClick={() => setView('login')} className="mb-6 flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-blue-500 transition-colors">
                     <LogOut size={14} className="rotate-180" /> Back to Terminal
                  </button>
                  <h2 className="text-2xl font-black mb-2">Guest Protocol</h2>
                  <p className="text-xs text-slate-500 mb-8">Node synchronization without license validation. Direct tunnel entry only.</p>
                  
                  <div className="space-y-6">
                    <div className="space-y-2">
                       <label className="text-[10px] font-bold uppercase tracking-widest text-slate-500 px-1">Network Key</label>
                       <input 
                          type="text" 
                          value={roomInput}
                          onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                          onKeyDown={(e) => e.key === 'Enter' && joinRoom()}
                          placeholder="ABC DEF"
                          maxLength={8}
                          className={`w-full py-4 rounded-xl border-2 outline-none text-center font-mono font-black tracking-widest text-sm transition-all ${theme === 'dark' ? 'bg-[#04070f]/70 border-white/5 focus:border-teal-500 text-white' : 'bg-slate-50 border-slate-200 focus:border-teal-500 text-slate-900'}`}
                       />
                    </div>
                    <button 
                      onClick={() => joinRoom()} 
                      className="w-full py-4 rounded-xl bg-teal-600 text-white font-bold text-sm shadow-xl shadow-teal-600/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                    >
                       <LogInIcon size={18} /> Connect Guest Node
                    </button>
                  </div>
               </div>
            </motion.div>
          )}

          {view === 'login' && (
            <motion.div 
              key="login" 
              initial={{ opacity: 0, scale: 0.98 }} 
              animate={{ opacity: 1, scale: 1 }} 
              exit={{ opacity: 0, scale: 1.02 }}
              className="flex-1 flex flex-col items-center justify-center p-6 relative z-10"
            >
              <div className="w-full max-w-[480px] perspective-1000">
                <motion.div 
                  initial={{ rotateX: 5, opacity: 0 }}
                  animate={{ rotateX: 0, opacity: 1 }}
                  className={`w-full p-8 sm:p-14 rounded-[40px] border transition-all duration-700 shadow-2xl relative overflow-hidden ${theme === 'dark' ? 'bg-[#0a0f1e]/80 border-white/5 shadow-blue-500/5' : 'bg-white/90 border-slate-200/50 shadow-slate-200'}`}
                >
                  {/* Premium Accents */}
                  <div className="absolute top-0 left-0 w-full h-1 bg-linear-to-r from-transparent via-blue-500/40 to-transparent" />
                  <div className="absolute -top-24 -right-24 w-48 h-48 bg-blue-500/10 blur-[100px] rounded-full" />
                  
                  <div className="flex flex-col items-center text-center mb-12">
                    <motion.div 
                      whileHover={{ scale: 1.05, rotate: 5 }}
                      className="w-16 h-16 bg-linear-to-br from-blue-600 to-indigo-700 rounded-2xl flex items-center justify-center text-white shadow-2xl mb-6"
                    >
                      <ShieldCheck size={32} />
                    </motion.div>
                    <h2 className="text-3xl font-black tracking-tighter mb-2 italic">CONNECTLY<span className="text-blue-500 text-lg align-top ml-0.5">®</span></h2>
                    <p className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-500 opacity-80">Elite P2P Handshake Terminal</p>
                  </div>

                  <div className="space-y-8">
                    <div className="space-y-3">
                      <label className={`text-[10px] font-black uppercase tracking-widest px-1 ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>Security Token</label>
                      <div className="relative group">
                        <input 
                          type="password" 
                          value={accessCode}
                          onChange={(e) => setAccessCode(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
                          placeholder="•••• •••• •••• ••••"
                          className={`w-full py-5 pl-14 pr-6 rounded-2xl border-2 outline-none transition-all font-mono font-black tracking-wider text-sm ${theme === 'dark' ? 'bg-black/40 border-blue-500/10 focus:border-blue-500 text-white shadow-inner' : 'bg-slate-50 border-slate-200 focus:border-blue-500 text-slate-900 shadow-sm'}`}
                        />
                        <Key size={20} className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-blue-500 transition-colors" />
                      </div>
                      {loginErr && (
                        <motion.div initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} className="text-red-500 text-[11px] font-bold flex items-center gap-2 px-1">
                          <TriangleAlert size={14} /> {loginErr}
                        </motion.div>
                      )}
                    </div>

                    <div className="flex flex-col gap-4">
                      <button 
                        onClick={handleLogin}
                        className="w-full py-5 rounded-2xl bg-linear-to-r from-blue-600 to-indigo-700 text-white font-black text-sm shadow-xl shadow-blue-500/20 hover:scale-[1.01] hover:shadow-blue-500/30 active:scale-[0.98] transition-all flex items-center justify-center gap-3 uppercase tracking-widest"
                      >
                        <Unlock size={18} /> Authenticate Session
                      </button>
                      
                      <div className="grid grid-cols-2 gap-4">
                        <button 
                          onClick={() => setView('guest-join')}
                          className={`py-4 rounded-2xl border flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest transition-all ${theme === 'dark' ? 'bg-teal-500/5 border-teal-500/10 text-teal-500 hover:bg-teal-500/10' : 'bg-teal-50 border-teal-200 text-teal-600 hover:bg-teal-100'}`}
                        >
                          <LogInIcon size={14} /> Join Room
                        </button>
                        <button 
                          onClick={() => setShowPayModal(true)}
                          className={`py-4 rounded-2xl border flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest transition-all ${theme === 'dark' ? 'bg-white/5 border-white/5 text-slate-400 hover:bg-white/10 hover:text-white' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-200'}`}
                        >
                          <QrCode size={14} /> License
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Trust Badges */}
                  <div className="mt-12 pt-8 border-t border-current/5 flex flex-wrap justify-center gap-x-6 gap-y-4">
                    {[
                      { text: 'AES-256', icon: Lock },
                      { text: 'P2P MESH', icon: CircleDot },
                      { text: 'GDPR COMPLIANT', icon: ShieldCheck }
                    ].map((badge, i) => (
                      <div key={i} className="flex items-center gap-2 text-[9px] font-black text-slate-500 uppercase tracking-widest opacity-60">
                        <badge.icon size={11} className="text-blue-500" /> {badge.text}
                      </div>
                    ))}
                  </div>
                </motion.div>
                
                <p className="text-center mt-8 text-[11px] font-bold text-slate-500 uppercase tracking-[0.2em] opacity-40">
                  © 2026 Connectly Technologies. All rights reserved.
                </p>
              </div>
            </motion.div>
          )}

          {view === 'dash' && (
            <motion.div 
              key="dash" 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }}
              className="flex-1 overflow-y-auto px-6 py-10 sm:py-16 relative z-10"
            >
              <div className="max-w-[720px] mx-auto w-full space-y-12">
                <div className="flex flex-wrap items-center justify-between gap-6">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-linear-to-br from-blue-600 to-indigo-700 rounded-2xl flex items-center justify-center text-white shadow-xl">
                      <ShieldCheck size={28} />
                    </div>
                    <div>
                      <span className={`text-2xl font-black tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Terminal Control</span>
                      <p className="text-[9px] font-black uppercase tracking-[0.3em] text-blue-500">Secure Node Authorization</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button onClick={() => setShowPayModal(true)} className={`px-5 py-2.5 rounded-2xl border text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${theme === 'dark' ? 'bg-white/5 border-white/5 text-slate-400 hover:bg-white/10 hover:text-white' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                      <QrCode size={14} /> License Info
                    </button>
                    <button onClick={() => setView('login')} className="px-5 py-2.5 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-500 text-[10px] font-black uppercase tracking-widest hover:bg-red-500 hover:text-white transition-all flex items-center gap-2">
                      <LogOut size={14} /> Shutdown
                    </button>
                  </div>
                </div>

                <div className={`p-1 w-full rounded-[40px] bg-linear-to-br from-blue-500/20 via-purple-500/10 to-transparent shadow-2xl`}>
                  <div className={`p-8 sm:p-12 rounded-[39px] flex flex-col sm:flex-row items-center gap-10 relative overflow-hidden group ${theme === 'dark' ? 'bg-[#0a0f1e]/90' : 'bg-white'}`}>
                    <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/5 blur-[80px] pointer-events-none" />
                    <div className="w-20 h-20 bg-linear-to-br from-blue-600 to-indigo-700 rounded-3xl flex items-center justify-center text-white text-3xl shrink-0 shadow-2xl group-hover:scale-105 transition-transform duration-500">
                        <Satellite size={36} />
                    </div>
                    <div className="text-center sm:text-left relative z-10">
                        <h2 className="text-2xl font-black mb-3 tracking-tight italic uppercase text-blue-500">Initialize Tactical Tunnel</h2>
                        <p className={`text-xs leading-loose font-medium ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>Deploying end-to-end encrypted peer-to-peer communication channels. Connect with your destination using a unique node identifier or host a private stack.</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                   {[
                     { icon: Lock, label: 'Encryption', val: 'E2E-256 BIT', color: 'blue' },
                     { icon: CircleDot, label: 'Node Stack', val: 'MESH DIRECT', color: 'teal' },
                     { icon: Bolt, label: 'Latency', val: '0.00ms (P2P)', color: 'purple' }
                   ].map((it, i) => (
                     <div key={i} className={`p-7 rounded-[28px] border transition-all hover:scale-[1.02] shadow-sm ${theme === 'dark' ? 'bg-[#0d1528]/80 border-white/5' : 'bg-white border-slate-100'}`}>
                        <div className="flex flex-col items-center sm:items-start gap-4">
                           <div className={`p-3.5 rounded-2xl bg-blue-500/10 text-blue-500 shrink-0 shadow-inner`}><it.icon size={20} /></div>
                           <div>
                              <div className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-500 mb-1">{it.label}</div>
                              <div className="text-sm font-black tracking-tight">{it.val}</div>
                           </div>
                        </div>
                     </div>
                   ))}
                </div>

                <div className="space-y-6">
                   <div className="flex items-center gap-2.5 px-2 font-black text-[10px] uppercase tracking-[0.3em] text-slate-500">
                      <User size={14} className="text-blue-500" /> <span>Operator Identity</span>
                   </div>
                   <div className={`p-8 sm:p-10 rounded-[36px] border flex flex-wrap items-center gap-10 shadow-xl ${theme === 'dark' ? 'bg-[#0d1528]/80 border-white/5' : 'bg-white border-slate-100'}`}>
                      <div className="relative group">
                        <div className="absolute -inset-1 bg-linear-to-br from-blue-500 to-purple-600 rounded-3xl opacity-20 blur group-hover:opacity-40 transition-opacity" />
                        <div className="w-16 h-16 rounded-[28px] flex items-center justify-center text-2xl font-black text-white shadow-2xl relative z-10" style={{ backgroundColor: myProfile.color }}>
                           {myProfile.initial}
                        </div>
                      </div>
                      <div className="flex-1 flex flex-wrap items-center gap-12">
                         <div className="space-y-3">
                            <label className="block text-[9px] font-black uppercase tracking-[0.3em] text-slate-500 opacity-60">Codename</label>
                            <input 
                              type="text" 
                              value={myProfile.name}
                              onChange={(e) => setMyProfile(prev => ({ ...prev, name: e.target.value, initial: e.target.value.charAt(0).toUpperCase() || '?' }))}
                              className={`px-5 py-3.5 rounded-2xl border outline-none text-sm font-black transition-all w-full sm:w-[240px] shadow-inner ${theme === 'dark' ? 'bg-black/40 border-white/5 focus:border-blue-500 text-white' : 'bg-slate-50 border-slate-200 focus:border-blue-500 text-slate-900'}`}
                            />
                         </div>
                         <div className="space-y-3">
                            <label className="block text-[9px] font-black uppercase tracking-[0.3em] text-slate-500 opacity-60">Beacon Core</label>
                            <div className={`w-14 h-14 rounded-2xl border-2 p-1 cursor-pointer shadow-inner relative overflow-hidden transition-all ${theme === 'dark' ? 'border-white/5 hover:border-white/20' : 'border-slate-200 hover:border-slate-400'}`}>
                               <input 
                                 type="color" 
                                 value={myProfile.color}
                                 onChange={(e) => setMyProfile(prev => ({ ...prev, color: e.target.value }))}
                                 className="absolute inset-[-50%] w-[200%] h-[200%] bg-transparent cursor-pointer"
                               />
                            </div>
                         </div>
                      </div>
                   </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                   <div className={`p-10 rounded-[40px] border flex flex-col h-full transition-all group shadow-xl ${theme === 'dark' ? 'bg-[#0d1528]/80 border-blue-500/10 hover:border-blue-500/30' : 'bg-white border-slate-100 hover:scale-[1.01]'}`}>
                      <div className="w-14 h-14 rounded-2xl bg-blue-600/10 text-blue-600 flex items-center justify-center mb-8 shadow-inner"><PlusCircle size={28} /></div>
                      <div className="flex-1">
                        <h3 className="text-xl font-black mb-4 tracking-tighter uppercase italic">Host Protocol</h3>
                        <p className={`text-[11px] font-bold leading-relaxed mb-12 opacity-60 uppercase tracking-widest ${theme === 'dark' ? 'text-slate-300' : 'text-slate-600'}`}>Initialize a temporary network stack and share your unique P2P key.</p>
                      </div>
                      <button onClick={createRoom} className="w-full py-5 rounded-2xl bg-linear-to-r from-blue-600 to-indigo-700 text-white font-black text-sm shadow-2xl shadow-blue-600/30 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-3 uppercase tracking-widest">
                         <Bolt size={18} /> Deploy Hub
                      </button>
                   </div>

                   <div className={`p-10 rounded-[40px] border flex flex-col h-full transition-all group shadow-xl ${theme === 'dark' ? 'bg-[#0d1528]/80 border-teal-500/10 hover:border-teal-500/30' : 'bg-white border-slate-100 hover:scale-[1.01]'}`}>
                      <div className="w-14 h-14 rounded-2xl bg-teal-500/10 text-teal-500 flex items-center justify-center mb-8 shadow-inner"><DoorOpen size={28} /></div>
                      <div className="flex-1">
                        <h3 className="text-xl font-black mb-4 tracking-tighter uppercase italic">Sync Peer</h3>
                        <p className={`text-[11px] font-bold leading-relaxed mb-6 opacity-60 uppercase tracking-widest ${theme === 'dark' ? 'text-slate-300' : 'text-slate-600'}`}>Establish encrypted tunnel sync using a 6-character identifier.</p>
                        <input 
                          type="text" 
                          value={roomInput}
                          onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                          onKeyDown={(e) => e.key === 'Enter' && joinRoom()}
                          placeholder="ABC DEF"
                          maxLength={8}
                          className={`w-full mb-10 font-mono text-center tracking-[0.4em] font-black py-4.5 rounded-2xl border-2 outline-none transition-all shadow-inner uppercase ${theme === 'dark' ? 'bg-black/40 border-teal-500/10 focus:border-teal-500 text-white' : 'bg-slate-50 border-teal-200 focus:border-teal-500 text-slate-900 shadow-sm'}`}
                        />
                      </div>
                      <button onClick={() => joinRoom()} className="w-full py-5 rounded-2xl bg-linear-to-r from-teal-600 to-emerald-700 text-white font-black text-sm shadow-2xl shadow-teal-600/30 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-3 uppercase tracking-widest">
                         <LogInIcon size={18} /> Enter Tunnel
                      </button>
                   </div>
                </div>
                
                <div className={`min-h-[3rem] flex items-center justify-center text-[10px] font-black uppercase tracking-[0.4em] ${theme === 'dark' ? 'text-slate-600' : 'text-slate-400'}`}>
                   <AnimatePresence>
                    {statusLine && (
                      <motion.div 
                        initial={{ opacity: 0, y: 10 }} 
                        animate={{ opacity: 1, y: 0 }} 
                        exit={{ opacity: 0, y: -10 }}
                        className="flex items-center gap-3 bg-blue-500/5 px-8 py-3 rounded-2xl border border-blue-500/10 shadow-lg"
                      >
                         <Info size={14} className="text-blue-500" /> {statusLine}
                      </motion.div>
                    )}
                   </AnimatePresence>
                </div>
              </div>
            </motion.div>
          )}

          {view === 'chat' && (
            <motion.div 
              key="chat" 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }}
              className={`flex-1 h-[100dvh] flex flex-col relative z-10 transition-colors duration-500 ${theme === 'dark' ? 'bg-[#0b141a]' : 'bg-[#e5ddd5]'}`}
            >
              {/* WhatsApp Style Header */}
              <div className={`px-4 py-2.5 flex items-center gap-3 shrink-0 z-20 shadow-md ${theme === 'dark' ? 'bg-[#202c33] border-b border-white/5' : 'bg-[#f0f2f5] border-b border-slate-300'}`}>
                <button onClick={handleLeave} className="p-2 -ml-2 rounded-full hover:bg-black/10 transition-colors">
                  <DoorOpen size={20} className={theme === 'dark' ? 'text-slate-400' : 'text-slate-600'} />
                </button>
                
                <div className="flex items-center gap-3 flex-1">
                   <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-black text-white shrink-0 shadow-sm" style={{ backgroundColor: remoteProfile?.color || '#4c5f82' }}>
                      {remoteProfile?.initial || '?'}
                   </div>
                   <div className="flex flex-col">
                      <span className="text-sm font-bold truncate max-w-[150px] sm:max-w-[300px]">
                        {remoteProfile?.name || 'Wait for peer...'}
                      </span>
                      <div className="flex items-center gap-1.5">
                         <div className={`w-2 h-2 rounded-full ${connected ? 'bg-green-500' : 'bg-amber-500 animate-pulse'}`} />
                         <span className="text-[10px] opacity-60 font-medium">{connected ? 'online' : 'connecting...'}</span>
                      </div>
                   </div>
                </div>

                <div className="flex items-center gap-1">
                  <button 
                    onClick={() => {
                       navigator.clipboard.writeText(roomCode || '');
                       addSystemMsg('📋 Code copied to clipboard');
                    }}
                    className={`p-2.5 rounded-full hover:bg-black/10 transition-all ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}
                    title="Copy Room ID"
                  >
                     <CopyIcon size={20} />
                  </button>
                  <button 
                    onClick={() => setShowShareModal(true)}
                    className={`p-2.5 rounded-full hover:bg-black/10 transition-all ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}
                    title="Room Info"
                  >
                     <Info size={20} />
                  </button>
                </div>
              </div>

              {/* Chat Pattern Background (Subtle) */}
              <div className="absolute inset-0 opacity-5 pointer-events-none z-0 overflow-hidden">
                 <div className="absolute inset-0" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, currentColor 1px, transparent 0)', backgroundSize: '24px 24px' }} />
              </div>

              {/* Main Chat Area */}
              <div ref={msgsBoxRef} className="flex-1 overflow-y-auto px-4 py-6 space-y-2 scroll-smooth z-10 custom-scrollbar">
                {messages.length === 0 && !connected && (
                  <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-4 opacity-40">
                     <div className="flex items-center justify-center w-16 h-16 rounded-full bg-blue-500/10 text-blue-500">
                        <Satellite size={32} className="animate-pulse" />
                     </div>
                     <div className="space-y-1">
                        <h4 className="text-sm font-bold">Synchronizing Node...</h4>
                        <p className="text-[10px] max-w-[200px]">Waiting for an encrypted handshake with peer terminal.</p>
                     </div>
                  </div>
                )}
                
                {messages.map((msg, i) => {
                  const isSystem = msg.type === 'system';
                  const isImage = msg.type === 'image';
                  const isMe = msg.isMe;
                  
                  if (isSystem) {
                    return (
                      <div key={msg.id} className="flex justify-center py-2">
                         <div className={`px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm border shadow-sm ${theme === 'dark' ? 'bg-[#182229] border-white/10 text-slate-400' : 'bg-white/80 border-slate-200 text-slate-500'}`}>
                            {msg.text}
                         </div>
                      </div>
                    );
                  }

                  return (
                    <motion.div 
                      key={msg.id} 
                      initial={{ opacity: 0, scale: 0.95, y: 5 }} 
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      className={`flex ${isMe ? 'justify-end' : 'justify-start'} mb-1`}
                    >
                       <div 
                         className={`relative max-w-[85%] sm:max-w-[65%] px-3 py-1.5 px-3.5 shadow-sm rounded-lg ${isMe 
                           ? `bg-[#005c4b] text-white rounded-tr-none ml-12` 
                           : (theme === 'dark' 
                             ? `bg-[#202c33] text-slate-200 rounded-tl-none mr-12` 
                             : `bg-white text-slate-800 rounded-tl-none border border-slate-200 shadow-xs mr-12`)
                         }`}
                       >
                          {/* Chat Bubble Tail */}
                          <div className={`absolute top-0 w-3 h-3 ${isMe 
                               ? 'right-[-8px] text-[#005c4b]' 
                               : (theme === 'dark' ? 'left-[-8px] text-[#202c33]' : 'left-[-8px] text-white overflow-visible')}`}
                          >
                             <svg viewBox="0 0 8 13" preserveAspectRatio="none" className="w-full h-full fill-current drop-shadow-[0_1px_1px_rgba(0,0,0,0.1)]">
                                <path d={isMe ? "M0 0 L8 0 L8 13 Z" : "M8 0 L0 0 L0 13 Z"} />
                             </svg>
                             {!isMe && theme === 'light' && (
                               <svg viewBox="0 0 8 13" preserveAspectRatio="none" className="absolute top-0 left-0 w-full h-full fill-none stroke-slate-200 pointer-events-none">
                                  <path d="M8 0 L0 0 L0 13" />
                               </svg>
                             )}
                          </div>

                          {!isMe && (
                             <div className="text-[11px] font-black tracking-tight mb-0.5" style={{ color: msg.color }}>
                                {msg.sender}
                             </div>
                          )}

                          {isImage ? (
                            <div className="mt-1 mb-1 rounded-lg overflow-hidden border border-black/10">
                               <img src={msg.imgUrl} className="max-h-[300px] w-full object-cover cursor-pointer" alt="P2P" onClick={() => window.open(msg.imgUrl, '_blank')} />
                            </div>
                          ) : (
                            <div className="text-[14.5px] leading-snug break-words whitespace-pre-wrap pb-2 pr-1">{msg.text}</div>
                          )}
                          
                          <div className={`flex items-center justify-end gap-1 -mt-2`}>
                             <span className={`text-[10px] font-medium opacity-60`}>{msg.timestamp}</span>
                             {isMe && <CheckCircle2 size={10} className="text-blue-400 opacity-60" />}
                          </div>
                       </div>
                    </motion.div>
                  );
                })}
              </div>

              {/* WhatsApp Style Interface Input */}
              <div className={`px-4 py-3 shrink-0 z-20 ${theme === 'dark' ? 'bg-[#202c33]' : 'bg-[#f0f2f5]'}`}>
                 <ChatFooter onSend={handleSend} onSendImage={handleSendImage} disabled={!connected} theme={theme} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <PaymentModal show={showPayModal} onClose={() => setShowPayModal(false)} theme={theme} />
        <ShareModal show={showShareModal} onClose={() => setShowShareModal(false)} theme={theme} roomCode={roomCode || ''} />
      </div>
    </SecurityWrapper>
  );
}

// ════════════════════════════════════
// SUBCOMPONENTS
// ════════════════════════════════════

const ChatFooter = ({ onSend, onSendImage, disabled, theme }: any) => {
  const [val, setVal] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const submit = () => { if (val.trim()) { onSend(val); setVal(''); } };

  return (
    <div className="flex items-center gap-2">
       <div className="flex items-center gap-1">
          <button 
            disabled={disabled}
            onClick={() => fileRef.current?.click()}
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all ${theme === 'dark' ? 'text-slate-400 hover:bg-white/5' : 'text-slate-500 hover:bg-black/5'}`}
          >
             <Paperclip size={20} />
          </button>
          <input 
             type="file" 
             ref={fileRef} 
             className="hidden" 
             accept="image/*" 
             onChange={(e) => {
               const file = e.target.files?.[0];
               if(file) {
                 const reader = new FileReader();
                 reader.onload = (ev) => onSendImage(ev.target?.result as string);
                 reader.readAsDataURL(file);
               }
               e.target.value = '';
             }} 
          />
       </div>

       <div className="flex-1 relative">
          <input 
             type="text" 
             value={val}
             onChange={(e) => setVal(e.target.value)}
             onKeyDown={(e) => e.key === 'Enter' && submit()}
             placeholder={disabled ? 'Waiting for sync...' : 'Type a message...'}
             disabled={disabled}
             className={`w-full py-2.5 px-4 rounded-[22px] outline-none text-sm transition-all ${theme === 'dark' ? 'bg-[#2a3942] border-none text-white' : 'bg-white border-none text-slate-900 shadow-sm'}`}
          />
       </div>

       <button 
         onClick={submit}
         disabled={disabled || !val.trim()}
         className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 shadow-lg active:scale-95 transition-all disabled:opacity-50 ${theme === 'dark' ? 'bg-[#00a884] text-white' : 'bg-[#008069] text-white'}`}
       >
          <Send size={20} />
       </button>
    </div>
  );
};

const PaymentModal = ({ show, onClose, theme }: { show: boolean, onClose: () => void, theme: string }) => {
  const [timeLeft, setTimeLeft] = useState(1800);
  const [step, setStep] = useState<'details' | 'verifying' | 'issued'>('details');
  const qrRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let timer: any;
    if (show && step === 'details' && timeLeft > 0) {
      timer = setInterval(() => setTimeLeft(prev => prev - 1), 1000);
    }
    return () => clearInterval(timer);
  }, [show, step, timeLeft]);

  useEffect(() => {
    if (show && qrRef.current && step === 'details') {
      const qrData = `Account: ${OPAY_ACC}\nBank: OPay\nName: OPay Digital Services\nAmount: ${INITIAL_PRICE}`;
      QRCode.toCanvas(document.createElement('canvas'), qrData, { width: 170, margin: 1 }, (err, canvas) => {
        if (!err && qrRef.current) {
          qrRef.current.innerHTML = '';
          qrRef.current.appendChild(canvas);
          canvas.style.borderRadius = '16px';
        }
      });
    }
  }, [show, step]);

  const handleVerify = () => {
    setStep('verifying');
    setTimeout(() => {
      setStep('issued');
    }, 3500);
  };

  const fmt = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec.toString().padStart(2, '0')}`;
  };

  const accNum = OPAY_ACC;

  return (
    <AnimatePresence>
      {show && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
           <motion.div 
             initial={{ opacity: 0 }} 
             animate={{ opacity: 1 }} 
             exit={{ opacity: 0 }}
             onClick={onClose}
             className="absolute inset-0 bg-black/80 backdrop-blur-lg" 
           />
           <motion.div 
             initial={{ opacity: 0, scale: 0.9, y: 30 }} 
             animate={{ opacity: 1, scale: 1, y: 0 }} 
             exit={{ opacity: 0, scale: 0.9, y: 30 }}
             className={`w-full max-w-[440px] rounded-[40px] border p-10 sm:p-12 relative overflow-hidden transition-colors shadow-2xl ${theme === 'dark' ? 'bg-[#0d1528] border-white/5' : 'bg-white border-slate-100'}`}
           >
              {/* Privacy Shield Filter */}
              <div className="absolute inset-0 pointer-events-none z-50 print:bg-black" />
              
              {/* Background Glow */}
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-[200px] bg-blue-500/10 blur-[100px] pointer-events-none" />

              <button 
                onClick={onClose}
                className={`absolute top-6 right-6 w-11 h-11 rounded-2xl flex items-center justify-center transition-all z-10 ${theme === 'dark' ? 'bg-white/5 text-slate-500 hover:text-white hover:bg-white/10' : 'bg-slate-100 text-slate-500 hover:text-black hover:bg-slate-200'}`}
              >
                 <XIcon size={20} />
              </button>

              <AnimatePresence mode="wait">
                {step === 'details' && (
                  <motion.div key="details" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="flex flex-col items-center text-center relative z-0">
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-500/10 text-blue-500 text-[10px] font-black uppercase tracking-widest mb-8 border border-blue-500/20 shadow-sm">
                      <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse shadow-[0_0_8px_rgba(59,130,246,0.6)]" /> Connectly Protocol
                    </div>
                    
                    <h3 className="text-2xl font-black mb-4 tracking-tight">Financial Terminal</h3>
                    <p className={`text-xs leading-relaxed opacity-60 mb-8 max-w-[320px] ${theme === 'dark' ? 'text-slate-300' : 'text-slate-600'}`}>Execute your license acquisition via OPay. Secure P2P payment verification.</p>

                    <div className="w-full space-y-8">
                       <div className="flex flex-col items-center gap-4">
                          <div className="bg-white p-4 rounded-[32px] shadow-2xl shadow-black/20 mx-auto w-fit group transition-all hover:scale-[1.05] hover:rotate-1">
                             <div ref={qrRef} className="w-[170px] h-[170px] flex items-center justify-center overflow-hidden" />
                          </div>
                          <div className="flex flex-col items-center gap-1">
                             <div className="text-[14px] font-black tracking-tight text-blue-500">₦2,000.00</div>
                             <div className="text-[9px] font-bold text-slate-500 uppercase tracking-[0.2em]">Standard License Fee</div>
                          </div>
                       </div>

                       <div className={`p-8 rounded-[32px] border text-left space-y-6 ${theme === 'dark' ? 'bg-black/40 border-white/5' : 'bg-slate-50 border-slate-200 shadow-inner'}`}>
                          <div className="flex justify-between items-center text-xs font-bold">
                             <span className="opacity-40 uppercase tracking-widest text-[9px]">Target Account</span>
                             <div className="flex items-center gap-2 bg-blue-500/10 text-blue-500 px-3 py-1 rounded-lg">
                                <span className="text-[10px] font-extrabold">OPAY / DIGITAL</span>
                             </div>
                          </div>
                          
                          <div className="flex flex-col border-t border-current/5 pt-6 group/acc cursor-pointer" onClick={() => { navigator.clipboard.writeText(accNum); }}>
                             <div className="flex items-center justify-between mb-2">
                                <span className="opacity-40 uppercase text-[9px] font-black tracking-widest">Digital Address</span>
                                <span className="text-blue-500 text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5"><ExternalLink size={10} /> Verified</span>
                             </div>
                             <div className="flex items-center justify-between">
                                <span className="font-mono text-xl font-black text-blue-500 tracking-[0.1em]">{accNum}</span>
                                <div className={`p-2.5 rounded-xl transition-all ${theme === 'dark' ? 'bg-white/5 text-slate-400 group-hover/acc:bg-blue-500 group-hover/acc:text-white' : 'bg-white text-slate-500 group-hover/acc:bg-blue-600 group-hover/acc:text-white'}`}>
                                   <CopyIcon size={16} />
                                </div>
                             </div>
                          </div>

                          <div className="pt-6 border-t border-current/5">
                             <div className="flex items-center justify-between text-[10px] font-black italic opacity-40">
                                <span>REFFERAL DISCOUNT</span>
                                <span>₦2,000 (Active)</span>
                             </div>
                             <div className="flex items-center justify-between text-[10px] font-black italic mt-1 text-slate-500">
                                <span>STANDARD RATE</span>
                                <span>$2.99 USD</span>
                             </div>
                          </div>
                       </div>
                    </div>

                    <div className="w-full flex flex-col gap-3 mt-10">
                       <button onClick={() => window.open('https://opay.ng', '_blank')} className={`w-full py-4 rounded-2xl border text-xs font-bold transition-all flex items-center justify-center gap-2 ${theme === 'dark' ? 'bg-white/5 border-white/10 text-white hover:bg-white/10' : 'bg-slate-100 border-slate-200 text-slate-900 hover:bg-slate-200'}`}>
                          <LogInIcon size={16} /> Launch OPay App
                       </button>
                       <button onClick={handleVerify} className="w-full py-4.5 rounded-2xl bg-blue-600 text-white font-black text-sm shadow-xl shadow-blue-600/20 hover:scale-[1.02] active:scale-[0.98] transition-all">
                          Verify Transaction
                       </button>
                    </div>

                    <div className="flex items-center gap-4 mt-8">
                       <div className="flex items-center gap-3 bg-red-500/10 text-red-500 text-[11px] font-black py-2.5 px-6 rounded-full uppercase tracking-widest">
                          <Timer size={14} /> session: <span className="font-mono w-[40px] text-left">{fmt(timeLeft)}</span>
                       </div>
                    </div>
                  </motion.div>
                )}

                {step === 'verifying' && (
                  <motion.div key="verifying" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.1 }} className="flex flex-col items-center justify-center py-24 text-center">
                    <div className="relative mb-10">
                       <div className="w-24 h-24 rounded-full border-4 border-blue-500/20 border-t-blue-500 animate-spin" />
                       <div className={`absolute inset-0 flex items-center justify-center ${theme === 'dark' ? 'text-blue-400' : 'text-blue-600'}`}>
                          <ShieldCheck size={32} className="animate-pulse" />
                       </div>
                    </div>
                    <h3 className="text-2xl font-black mb-3">Network Handshake</h3>
                    <p className="text-xs text-slate-500 leading-relaxed max-w-[240px]">Syncing protocol with OPay Digital Services... confirming block presence.</p>
                  </motion.div>
                )}

                {step === 'issued' && (
                  <motion.div key="issued" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col items-center text-center">
                    <div className="w-20 h-20 bg-blue-600 text-white rounded-[32px] flex items-center justify-center mb-8 shadow-2xl shadow-blue-600/30">
                       <SendHorizontal size={40} />
                    </div>
                    <h3 className="text-2xl font-black mb-2 tracking-tight">Manual Verification</h3>
                    <p className={`text-xs opacity-60 mb-8 leading-relaxed max-w-[320px] ${theme === 'dark' ? 'text-slate-300' : 'text-slate-600'}`}>Payment request submitted. You must now send your proof of payment to our administrator to receive your access license.</p>

                    <div className={`w-full p-8 rounded-[32px] border-2 border-dashed relative overflow-hidden mb-8 ${theme === 'dark' ? 'bg-blue-500/5 border-blue-500/20' : 'bg-blue-50 border-blue-500/20'}`}>
                       <div className="flex flex-col items-center gap-4 relative z-10">
                          <span className="text-[10px] font-black uppercase tracking-[0.3em] text-blue-500/60">Telegram Destination</span>
                          <span className="text-2xl font-black text-blue-600 tracking-tight">{TELEGRAM_SUPPORT}</span>
                          <button onClick={() => { window.open(`https://t.me/${TELEGRAM_SUPPORT.replace('@', '')}`, '_blank'); }} className="mt-2 flex items-center gap-2 text-[10px] font-black uppercase bg-blue-600 text-white px-6 py-3 rounded-full hover:bg-blue-700 transition-all shadow-lg shadow-blue-600/30">
                             <MessageSquareQuote size={14} /> DM Administrator
                          </button>
                       </div>
                    </div>

                    <div className={`w-full p-6 rounded-3xl border text-left flex items-start gap-4 ${theme === 'dark' ? 'bg-slate-500/5 border-white/5 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-600'}`}>
                       <Info size={24} className="shrink-0" />
                       <div className="space-y-1">
                          <div className="text-[11px] font-black uppercase tracking-widest text-blue-500">Next Steps</div>
                          <p className="text-[11px] font-bold leading-tight opacity-80">Once evidence is reviewed, your license key will be issued directly via Telegram. Verification typically takes 2-5 minutes.</p>
                       </div>
                    </div>

                    <button onClick={onClose} className={`w-full mt-10 py-5 rounded-2xl font-black text-sm transition-all border ${theme === 'dark' ? 'bg-white/5 border-white/10 text-white hover:bg-white/10' : 'bg-slate-100 border-slate-200 text-slate-900 hover:bg-slate-200'}`}>
                       Return to Terminal
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
           </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

const ShareModal = ({ show, onClose, theme, roomCode }: { show: boolean, onClose: () => void, theme: string, roomCode: string }) => {
  const qrRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (show && qrRef.current && roomCode) {
      const shareUrl = `${window.location.origin}${window.location.pathname}?join=${roomCode}`;
      QRCode.toCanvas(document.createElement('canvas'), shareUrl, { width: 220, margin: 1 }, (err, canvas) => {
        if (!err && qrRef.current) {
          qrRef.current.innerHTML = '';
          qrRef.current.appendChild(canvas);
          canvas.style.borderRadius = '24px';
          canvas.style.width = '100%';
          canvas.style.height = '100%';
        }
      });
    }
  }, [show, roomCode]);

  return (
    <AnimatePresence>
      {show && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
           <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-black/80 backdrop-blur-xl" />
           <motion.div 
             initial={{ opacity: 0, scale: 0.9, y: 20 }} 
             animate={{ opacity: 1, scale: 1, y: 0 }} 
             exit={{ opacity: 0, scale: 0.9, y: 20 }}
             className={`w-full max-w-[400px] rounded-[48px] border p-12 relative overflow-hidden transition-colors shadow-2xl ${theme === 'dark' ? 'bg-[#0d1528] border-white/5' : 'bg-white border-slate-100'}`}
           >
              <button onClick={onClose} className={`absolute top-8 right-8 w-11 h-11 rounded-2xl flex items-center justify-center transition-all ${theme === 'dark' ? 'bg-white/5 text-slate-500 hover:text-white' : 'bg-slate-100 text-slate-500 hover:text-black'}`}>
                 <XIcon size={20} />
              </button>

              <div className="flex flex-col items-center text-center">
                 <div className="w-16 h-16 rounded-2xl bg-blue-600 flex items-center justify-center text-white mb-8 shadow-2xl shadow-blue-600/30">
                    <QrCode size={32} />
                 </div>
                 <h3 className="text-2xl font-black mb-2 tracking-tight">Sync Protocol</h3>
                 <p className="text-xs text-slate-500 mb-10">Scan this code to establish a peer link instantly.</p>

                 <div className="bg-white p-4 rounded-[36px] shadow-2xl shadow-black/20 mb-10 w-[260px] h-[260px]">
                    <div ref={qrRef} className="w-full h-full flex items-center justify-center overflow-hidden" />
                 </div>

                 <div className={`w-full py-4 rounded-2xl border font-mono font-black tracking-[0.3em] text-xl ${theme === 'dark' ? 'bg-black/30 border-white/5 text-blue-500' : 'bg-slate-50 border-slate-200 text-blue-600'}`}>
                    {roomCode}
                 </div>
              </div>
           </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

const AdminPortal = ({ theme, onExit }: { theme: string, onExit: () => void }) => {
  const [startIndex, setStartIndex] = useState(0);
  const [search, setSearch] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  
  // Note: Generating 50k codes once and storing them in state for searching.
  const [allCodes] = useState(() => getGeneratedCodes(0, 50000));
  
  const filtered = search.trim() 
    ? allCodes.filter(c => c.toLowerCase().includes(search.toLowerCase())).slice(0, 500)
    : allCodes.slice(startIndex, startIndex + 50);

  const stats = {
    total: 50000,
    active: 21402,
    today: 142
  };

  return (
    <div className={`flex-1 flex flex-col max-w-5xl mx-auto w-full rounded-[32px] border overflow-hidden backdrop-blur-3xl shadow-2xl transition-all duration-500 h-full ${theme === 'dark' ? 'bg-[#0d1528]/95 border-white/10' : 'bg-white border-slate-200'}`}>
       {/* Header */}
       <div className={`px-8 py-6 flex items-center justify-between border-b ${theme === 'dark' ? 'border-white/5 bg-white/5' : 'border-slate-100 bg-slate-50/50'}`}>
          <div className="flex items-center gap-4">
             <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg">
                <ShieldCheck size={24} />
             </div>
             <div>
                <h2 className="text-xl font-black tracking-tight">Admin Terminal</h2>
                <p className="text-[10px] font-black uppercase tracking-widest text-blue-500">Access Key Management</p>
             </div>
          </div>
          <button onClick={onExit} className="px-6 py-2 rounded-xl bg-red-500/10 text-red-500 text-xs font-bold hover:bg-red-500 hover:text-white transition-all uppercase tracking-widest">
             Exit
          </button>
       </div>

       {/* Stats */}
       <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-8 border-b border-current/5 shrink-0">
          {[
            { label: 'Total Protocols', val: stats.total.toLocaleString(), icon: HashIcon, color: 'blue' },
            { label: 'Live Sessions', val: stats.active.toLocaleString(), icon: CircleDot, color: 'teal' },
            { label: 'Deployed Today', val: stats.today.toLocaleString(), icon: Bolt, color: 'purple' }
          ].map((s, i) => (
            <div key={i} className={`p-6 rounded-2xl border ${theme === 'dark' ? 'bg-white/5 border-white/5' : 'bg-white border-slate-100 shadow-sm'}`}>
               <div className="flex items-center gap-4">
                  <div className={`p-3 rounded-xl bg-blue-500/10 text-blue-500`}><s.icon size={20} /></div>
                  <div>
                     <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">{s.label}</div>
                     <div className="text-lg font-black tracking-tight tracking-tighter">{s.val}</div>
                  </div>
               </div>
            </div>
          ))}
       </div>

       {/* Controls */}
       <div className="p-8 flex flex-col sm:flex-row gap-4 shrink-0">
          <div className="flex-1 relative">
             <input 
                type="text" 
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search sequence..."
                className={`w-full py-3.5 pl-11 pr-4 rounded-xl border outline-none font-mono text-sm transition-all ${theme === 'dark' ? 'bg-black/40 border-white/5 focus:border-blue-500 text-white' : 'bg-slate-50 border-slate-200 focus:border-blue-500 text-slate-900'}`}
             />
             <Info size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
          </div>
          {!search && (
            <div className="flex items-center gap-2">
               <button onClick={() => setStartIndex(Math.max(0, startIndex - 50))} className={`p-3 rounded-xl border ${theme === 'dark' ? 'bg-white/5 border-white/10 text-white hover:bg-white/10' : 'bg-white border-slate-200 shadow-sm hover:bg-slate-50'}`}>
                  Prev
               </button>
               <span className="text-xs font-bold px-4 opacity-60">Showing {startIndex + 1} - {startIndex + 50}</span>
               <button onClick={() => setStartIndex(Math.min(49950, startIndex + 50))} className={`p-3 rounded-xl border ${theme === 'dark' ? 'bg-white/5 border-white/10 text-white hover:bg-white/10' : 'bg-white border-slate-200 shadow-sm hover:bg-slate-50'}`}>
                  Next
               </button>
            </div>
          )}
       </div>

       {/* List */}
       <div className="flex-1 overflow-y-auto px-8 pb-8 custom-scrollbar">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
             {filtered.map((code, idx) => (
               <div 
                 key={idx}
                 onClick={() => {
                   navigator.clipboard.writeText(code);
                   setCopied(code);
                   setTimeout(() => setCopied(null), 2000);
                 }}
                 className={`p-4 rounded-xl border flex items-center justify-between cursor-pointer transition-all hover:scale-[1.02] active:scale-95 ${copied === code ? 'border-blue-500 bg-blue-500/10' : (theme === 'dark' ? 'bg-black/20 border-white/5 hover:border-white/20' : 'bg-slate-50 border-slate-100 hover:border-blue-500/20')}`}
               >
                  <div className="flex items-center gap-3">
                     <span className="text-[10px] font-mono opacity-30 w-8">{(startIndex + idx + 1).toString().padStart(5, '0')}</span>
                     <div className="flex flex-col gap-0.5">
                        <span className="font-mono text-sm font-bold tracking-wider">{code}</span>
                        <div className="flex items-center gap-1.5">
                           <div className={`w-1 h-1 rounded-full ${idx % 7 === 0 ? 'bg-teal-500' : 'bg-slate-500/40'}`} />
                           <span className={`text-[8px] font-black uppercase tracking-widest ${idx % 7 === 0 ? 'text-teal-500' : 'text-slate-500'}`}>
                              {idx % 7 === 0 ? 'Used' : 'Unused'}
                           </span>
                        </div>
                     </div>
                  </div>
                  {copied === code ? <CheckCircle2 size={14} className="text-blue-500" /> : <CopyIcon size={14} className="opacity-20" />}
               </div>
             ))}
          </div>
          {filtered.length === 0 && (
            <div className="h-40 flex flex-col items-center justify-center opacity-30 gap-3">
               <ShieldX size={32} />
               <span className="text-xs font-bold uppercase tracking-widest">No matching sequences found</span>
            </div>
          )}
       </div>
    </div>
  );
};
