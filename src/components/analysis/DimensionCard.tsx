import { Activity, BedDouble, CalendarCheck, Droplets, TrendingUp } from 'lucide-react';
import type { DimensionId, DimensionResult, DimensionStatus } from '../../services/analysis';
import { STATUS_LABELS } from '../../services/analysis';
import { cn } from '../../lib/cn';
import { Chip } from '../ui/Primitives';

const ICONS: Record<DimensionId, typeof Activity> = { progression: TrendingUp, consistency: CalendarCheck, recovery: BedDouble, activity: Activity, wellness: Droplets };
export const STATUS_TONE: Record<DimensionStatus, 'default' | 'accent' | 'success' | 'warn'> = { insufficient: 'default', baseline: 'accent', improved: 'success', stable: 'accent', declined: 'warn', mixed: 'warn' };

export function DimensionCard({ d, compact }: { d: DimensionResult; compact?: boolean }) {
  const Icon = ICONS[d.id];
  return (
    <div className={cn('panel flex flex-col p-5', compact && 'p-4')} data-testid={`dimension-${d.id}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4 text-accent" />
          <span className="text-[14px] font-semibold">{d.title}</span>
        </div>
        <Chip tone={STATUS_TONE[d.status]}>{STATUS_LABELS[d.status]}</Chip>
      </div>
      <p className="mt-3 text-[13.5px] leading-relaxed text-ink/90">{d.headline}</p>
      {!compact && d.details.length > 0 && (
        <ul className="mt-2 space-y-1">{d.details.map((x, i) => <li key={i} className="flex gap-2 text-xs leading-relaxed text-muted"><span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent/60" />{x}</li>)}</ul>
      )}
      {!compact && (
        <table className="mt-4 w-full text-xs">
          <thead><tr className="eyebrow text-left"><th className="pb-1 font-normal">Measure</th><th className="pb-1 text-right font-normal">Now</th><th className="pb-1 text-right font-normal">Your baseline</th></tr></thead>
          <tbody>
            {d.metrics.map((m) => (
              <tr key={m.label} className="border-t border-line/60"><td className="py-1.5 text-muted">{m.label}</td><td className="num py-1.5 text-right text-ink">{m.current}</td><td className="num py-1.5 text-right text-muted">{m.baseline ?? '—'}</td></tr>
            ))}
          </tbody>
        </table>
      )}
      {!compact && <p className="mt-auto pt-3 text-[11px] leading-relaxed text-dim">Based on: {d.basis}</p>}
    </div>
  );
}
