import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { loadAnalysisInput } from '../services/proposals';
import type { ReportInput } from '../services/report';

/** Live analysis input (re-evaluates whenever any underlying table changes). */
export function useAnalysisInput(now: string) {
  return useLiveQuery(() => loadAnalysisInput(now), [now]);
}

export function useReportInput(now: string, month: string) {
  return useLiveQuery(async (): Promise<ReportInput> => {
    const [base, xp, achievements, proposals] = await Promise.all([loadAnalysisInput(now), db.xp.toArray(), db.achievements.toArray(), db.proposals.where('kind').equals('monthly').toArray()]);
    const [y, m] = month.split('-').map(Number);
    const next = `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, '0')}`;
    return { ...base, xp, achievements, proposal: proposals.find((p) => p.month === next) ?? null };
  }, [now, month]);
}
