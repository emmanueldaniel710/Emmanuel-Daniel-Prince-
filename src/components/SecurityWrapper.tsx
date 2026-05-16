import React, { useState, useEffect } from 'react';
import { ShieldX } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export const SecurityWrapper = ({ children }: { children: React.ReactNode }) => {
  const [isAbnormal, setIsAbnormal] = useState(false);
  const [blur, setBlur] = useState(false);

  useEffect(() => {
    // Disable right click
    const handleContextMenu = (e: MouseEvent) => e.preventDefault();
    
    // Attempt to block screenshot keys and common devtools keys
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'PrintScreen' || 
        e.key === 'F12' || 
        (e.ctrlKey && e.shiftKey && (e.key === 'I' || e.key === 'J' || e.key === 'C')) ||
        (e.ctrlKey && (e.key === 's' || e.key === 'S' || e.key === 'u' || e.key === 'U' || e.key === 'p' || e.key === 'P')) ||
        (e.metaKey && e.shiftKey && (e.key === '3' || e.key === '4' || e.key === '5')) // Mac OS shortcuts
      ) {
        // We can't actually stop the OS-level screenshot from happening in many cases,
        // but we can disrupt the experience and show a warning.
        setIsAbnormal(true);
        setTimeout(() => setIsAbnormal(false), 3000);
        
        // This won't stop Mac OS Cmd+Shift+4 but it might stop some others
        if (e.key !== 'PrintScreen') e.preventDefault();
      }
    };

    // Blur content when the user switches tabs or focuses away (anti-screen recording/peek)
    const handleVisibilityChange = () => {
      setBlur(document.hidden);
    };

    const handleBlur = () => {
      setBlur(true);
    };

    const handleFocus = () => {
      setBlur(false);
    };

    window.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);

    return () => {
      window.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  return (
    <div className={`relative min-h-screen transition-all duration-300 ${blur ? 'security-blur' : ''}`}>
      {/* Background Glows */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
         <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-500/10 rounded-full blur-[120px] animate-pulse" />
         <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-500/10 rounded-full blur-[120px] animate-pulse" style={{ animationDelay: '2s' }} />
      </div>
      
      <div className="relative z-10">
        {children}
      </div>
      
      {/* Overlay triggered by forbidden keys */}
      <AnimatePresence>
        {isAbnormal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="security-overlay"
          >
            <div className="flex flex-col items-center gap-6 p-8 glass max-w-sm">
              <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center text-red-500 animate-pulse">
                <ShieldX size={48} />
              </div>
              <div className="text-center">
                <h1 className="text-3xl font-black text-white mb-2">SECURITY ALERT</h1>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Screen capturing, recording, and inspection tools are strictly prohibited on Connectly. Your session has been temporarily obscured.
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Persistent "No Recording" Meta tag hints (limited effectiveness but good practice) */}
      <style dangerouslySetInnerHTML={{ __html: `
        @media screen {
          /* Some recording software respects these if it's browser-based */
          video::cue { display: none !important; }
        }
      `}} />
    </div>
  );
};
