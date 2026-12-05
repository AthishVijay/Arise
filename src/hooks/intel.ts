import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { EMPTY_ASSESSMENT } from '../services/assessment';

export const useAssessment = () => useLiveQuery(async () => ({ ...EMPTY_ASSESSMENT, ...((await db.assessment.get('me')) ?? {}) }));
export const useSleepLogs = () => useLiveQuery(() => db.sleep.orderBy('date').toArray());
export const useSleepFor = (date: string) => useLiveQuery(() => db.sleep.where('date').equals(date).first(), [date]);
export const useProposals = () => useLiveQuery(() => db.proposals.orderBy('createdAt').reverse().toArray());
export const usePendingProposal = () => useLiveQuery(async () => (await db.proposals.orderBy('createdAt').reverse().filter((p) => p.status === 'pending').first()) ?? null);
export const useNotifications = () => useLiveQuery(() => db.notifications.orderBy('at').reverse().limit(60).toArray());
export const useSupplementNotes = () => useLiveQuery(() => db.supplementNotes.orderBy('at').reverse().toArray());
