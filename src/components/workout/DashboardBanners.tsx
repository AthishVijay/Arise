import { ClipboardList, LineChart, Sparkles } from 'lucide-react';
import { useMemo } from 'react';
import { useAssessment, usePendingProposal } from '../../hooks/intel';
import { useAnalysisInput } from '../../hooks/analysis';
import { analyzeAll, rollingWindows, STATUS_LABELS } from '../../services/analysis';
import { monthLabel } from '../../lib/date';
import { navigate } from '../../lib/router';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Primitives';
import { STATUS_TONE } from '../analysis/DimensionCard';

export function DashboardBanners() {
  const pending = usePendingProposal();
  const assessment = useAssessment();
  return (
    <>
      {pending && (
        <div className="system-frame panel flex items-center gap-4 px-5 py-3.5" data-testid="proposal-banner">
          <Sparkles className="h-5 w-5 shrink-0 text-accent" />
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-semibold tracking-[0.18em] text-accent">{pending.kind === 'monthly' ? 'MONTHLY EVALUATION AVAILABLE.' : 'PERSONALISED PLAN READY.'}</div>
            <div className="text-[13px] text-ink/90">{pending.kind === 'monthly' ? `Review last month and the suggested changes for ${monthLabel(pending.month)}. Nothing changes until you approve.` : 'Review, edit and approve the plan generated from your assessment.'}</div>
          </div>
          <Button variant="primary" size="sm" onClick={() => navigate(`/plan/${pending.id}`)}>Review</Button>
        </div>
      )}
      {!pending && assessment && !assessment.updatedAt && (
        <div className="panel flex items-center gap-4 px-5 py-3">
          <ClipboardList className="h-4 w-4 shrink-0 text-muted" />
          <div className="flex-1 text-[13px] text-muted">Complete the Hunter assessment to get a plan built around your goals, schedule and equipment. Every question is optional.</div>
          <Button size="sm" onClick={() => navigate('/assessment')}>Start assessment</Button>
        </div>
      )}
    </>
  );
}

const SHORT = { progression: 'Progression', consistency: 'Consistency', recovery: 'Recovery', activity: 'Activity', wellness: 'Wellness' } as const;

export function InsightStrip({ date }: { date: string }) {
  const input = useAnalysisInput(date);
  const dims = useMemo(() => { if (!input) return null; const w = rollingWindows(date, 28); return analyzeAll(input, w.current, w.baseline); }, [input, date]);
  if (!dims) return null;
  return (
    <button type="button" onClick={() => navigate('/insights')} className="panel flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:border-line-strong" data-testid="insight-strip">
      <LineChart className="h-4 w-4 shrink-0 text-accent" />
      <span className="eyebrow shrink-0">Insights · 28 days vs your baseline</span>
      <div className="flex flex-1 flex-wrap justify-end gap-2">
        {dims.map((d) => <span key={d.id} title={d.headline} className="flex items-center gap-1.5 text-[12px] text-muted">{SHORT[d.id]}<Chip tone={STATUS_TONE[d.status]}>{STATUS_LABELS[d.status]}</Chip></span>)}
      </div>
    </button>
  );
}
