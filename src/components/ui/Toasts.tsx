import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Award, Bell, Info, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';
import { subscribe, type SystemEvent } from '../../services/events';

interface Toast { id: number; e: SystemEvent }
let seq = 0;

export function Toasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  useEffect(
    () =>
      subscribe((e) => {
        const id = ++seq;
        setToasts((t) => [...t.slice(-3), { id, e }]);
        setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), e.type === 'achievement' || (e.type === 'system' && e.kind === 'achievement') ? 6000 : 3800);
      }),
    [],
  );
  return (
    <div className="pointer-events-none fixed right-6 bottom-6 z-[60] flex w-80 flex-col gap-2" aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.map(({ id, e }) => (
          <motion.div
            key={id}
            layout
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.2 }}
            className="panel system-frame pointer-events-auto flex items-start gap-3 bg-panel/95 px-4 py-3 backdrop-blur"
          >
            <div className="mt-0.5">
              {e.type === 'xp' && <Zap className="h-4 w-4 text-accent" />}
              {e.type === 'achievement' && <Award className="h-4 w-4 text-warn" />}
              {e.type === 'info' && <Info className="h-4 w-4 text-accent" />}
              {e.type === 'system' && (e.kind === 'achievement' ? <Award className="h-4 w-4 text-warn" /> : <Bell className="h-4 w-4 text-accent" />)}
              {e.type === 'error' && <AlertTriangle className="h-4 w-4 text-danger" />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="eyebrow text-[9.5px]">{e.type === 'system' ? e.title : e.type === 'achievement' ? 'Achievement unlocked' : e.type === 'error' ? 'System error' : 'System'}</div>
              <div className="mt-0.5 text-[13px] text-ink">
                {e.type === 'xp' && <>{e.label} <span className="num font-semibold text-accent">+{e.amount} XP</span></>}
                {e.type === 'achievement' && <>{e.name}{e.xp > 0 && <span className="num ml-1 font-semibold text-accent">+{e.xp} XP</span>}</>}
                {(e.type === 'info' || e.type === 'error' || e.type === 'system') && e.message}
              </div>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
