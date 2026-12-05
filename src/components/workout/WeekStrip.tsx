import { Check, Moon, X } from 'lucide-react';
import { cn } from '../../lib/cn';
import { parseISODate, WEEKDAY_SHORT } from '../../lib/date';
import { navigate } from '../../lib/router';
import { useWeekOverview } from '../../hooks/progress';
import { Skeleton } from '../ui/Primitives';
import type { DayStatus } from '../../services/schedule';

const statusStyle: Record<DayStatus, string> = {
  done: 'border-accent/40 bg-accent/10 text-accent',
  modified: 'border-warn/40 bg-warn/10 text-warn',
  bonus: 'border-success/30 bg-success/10 text-success',
  missed: 'border-danger/25 bg-danger/[0.06] text-danger/80',
  pending: 'border-accent/50 bg-transparent text-accent',
  future: 'border-line bg-transparent text-dim',
  rest: 'border-line bg-deep text-dim',
  optional: 'border-line border-dashed bg-transparent text-dim',
  inactive: 'border-transparent bg-deep/40 text-dim/60',
};

export function WeekStrip({ date }: { date: string }) {
  const week = useWeekOverview(date);
  if (!week) return <Skeleton className="h-24" />;
  return (
    <div className="grid grid-cols-7 gap-2">
      {week.map((d) => {
        const isToday = d.date === date;
        return (
          <button
            key={d.date}
            onClick={() => navigate(`/log/${d.date}`)}
            className={cn('group flex flex-col items-center rounded-xl border px-1 py-3 text-center transition-colors hover:border-line-strong', isToday ? 'border-accent/30 bg-elevated/60' : 'border-transparent')}
          >
            <span className={cn('eyebrow text-[9.5px]', isToday && 'text-accent')}>{WEEKDAY_SHORT[parseISODate(d.date).getDay()]}</span>
            <span className="num mt-1 text-sm text-ink">{parseISODate(d.date).getDate()}</span>
            <span className={cn('mt-2 flex h-7 w-7 items-center justify-center rounded-full border', statusStyle[d.status])}>
              {d.status === 'done' || d.status === 'modified' || d.status === 'bonus' ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : d.status === 'missed' ? <X className="h-3 w-3" /> : d.day.kind === 'rest' ? <Moon className="h-3 w-3" /> : <span className="h-1 w-1 rounded-full bg-current" />}
            </span>
            <span className="mt-2 line-clamp-1 w-full px-1 text-[10.5px] text-muted">{d.day.title}</span>
          </button>
        );
      })}
    </div>
  );
}
