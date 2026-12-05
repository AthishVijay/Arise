import { syncProgress } from './progress';
import { emit } from './events';
import { notify } from './notifications';

/** Run progress sync and broadcast newly earned XP / quests / achievements. */
export async function syncAndNotify(date: string) {
  try {
    const res = await syncProgress(date);
    for (const a of res.awarded) {
      if (a.label.startsWith('Quest: ')) await notify('quest', `${a.label.slice(7)} · +${a.amount} XP`);
      else emit({ type: 'xp', label: a.label, amount: a.amount });
    }
    for (const u of res.unlocked) await notify('achievement', `${u.name}${u.xp ? ` · +${u.xp} XP` : ''}`);
    return res;
  } catch (err) {
    emit({ type: 'error', message: err instanceof Error ? err.message : 'Progress sync failed' });
    return null;
  }
}
