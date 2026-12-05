import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export function ProgressBar({ value, className, tone = 'accent', height = 6 }: { value: number; className?: string; tone?: 'accent' | 'success' | 'warn'; height?: number }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  const color = tone === 'success' ? 'bg-success' : tone === 'warn' ? 'bg-warn' : 'bg-gradient-to-r from-accent-2 to-accent';
  return (
    <div className={cn('w-full overflow-hidden rounded-full bg-deep ring-1 ring-line ring-inset', className)} style={{ height }} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <motion.div className={cn('h-full rounded-full', color)} initial={false} animate={{ width: `${pct}%` }} transition={{ type: 'spring', stiffness: 120, damping: 22 }} />
    </div>
  );
}

export function ProgressRing({ value, size = 120, stroke = 8, children, className }: { value: number; size?: number; stroke?: number; children?: ReactNode; className?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value));
  const id = `ring-${size}-${stroke}`;
  return (
    <div className={cn('relative inline-flex items-center justify-center', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#237FEA" />
            <stop offset="100%" stopColor="#46B8FF" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#14233A" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r - stroke / 2 - 3} fill="none" stroke="#1E2D44" strokeWidth={1} strokeDasharray="2 4" />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#${id})`} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} initial={false} animate={{ strokeDashoffset: c * (1 - pct) }} transition={{ type: 'spring', stiffness: 60, damping: 18 }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}
