import { FileText, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useToday } from '../hooks/data';
import { useAnalysisInput } from '../hooks/analysis';
import { analyzeAll, monthWindows, rollingWindows } from '../services/analysis';
import { monthKey } from '../lib/date';
import { navigate } from '../lib/router';
import { PageHeader, Segmented } from '../components/ui/Primitives';
import { Button } from '../components/ui/Button';
import { DimensionCard } from '../components/analysis/DimensionCard';

export function Insights() {
  const today = useToday();
  const input = useAnalysisInput(today);
  const [win, setWin] = useState<'28' | 'month'>('28');
  const results = useMemo(() => {
    if (!input) return null;
    const w = win === '28' ? rollingWindows(today, 28) : monthWindows(monthKey(today));
    return { w, dims: analyzeAll(input, w.current, w.baseline) };
  }, [input, win, today]);
  if (!results) return null;

  return (
    <>
      <PageHeader
        eyebrow="Continuous analysis"
        title="Hunter Insights"
        description="Five independent views of your training, each compared only with your own earlier records. No scores, no rankings, no comparisons with anyone else."
        actions={<>
          <Segmented value={win} onChange={setWin} options={[{ value: '28', label: 'Last 28 days' }, { value: 'month', label: 'This month' }]} />
          <Button icon={<FileText className="h-4 w-4" />} onClick={() => navigate('/report')}>Monthly report</Button>
        </>}
      />
      <div className="mb-5 flex items-center gap-2 text-xs text-dim"><ShieldCheck className="h-3.5 w-3.5 text-accent" />Comparing {results.w.current.label} with {results.w.baseline.label}. Sections without enough records say so instead of guessing.</div>
      <div className="grid grid-cols-2 gap-5">
        {results.dims.map((d) => <DimensionCard key={d.id} d={d} />)}
        <div className="panel flex flex-col justify-center p-5 text-xs leading-relaxed text-muted">
          <div className="mb-2 text-[13px] font-medium text-ink">How to read this</div>
          <p><span className="text-success">Improving</span>, <span className="text-accent">Stable</span> and <span className="text-warn">Below your baseline</span> describe change relative to your own previous period. "Building baseline" means there isn't an earlier period to compare yet.</p>
          <p className="mt-2">Short-term changes are normal. ARISE never raises your training difficulty automatically — monthly suggestions always wait for your approval.</p>
        </div>
      </div>
    </>
  );
}
