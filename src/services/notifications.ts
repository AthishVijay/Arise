import { db } from '../db/db';
import type { NotificationKind } from '../types';
import { emit } from './events';

/** Canonical System notification headlines. Informative, never judgmental. */
export const HEADLINES: Record<NotificationKind, string> = {
  quest: 'DAILY QUEST COMPLETED.',
  evaluation: 'MONTHLY EVALUATION AVAILABLE.',
  training: 'TRAINING HISTORY UPDATED.',
  recovery: 'RECOVERY DATA UPDATED.',
  achievement: 'NEW ACHIEVEMENT UNLOCKED.',
  info: 'SYSTEM NOTICE.',
};

/** Persist a notification (notification centre) and show it as a toast. */
export async function notify(kind: NotificationKind, message: string, opts: { persist?: boolean } = {}) {
  const title = HEADLINES[kind];
  emit({ type: 'system', kind, title, message });
  if (opts.persist === false) return;
  try {
    await db.notifications.add({ kind, title, message, at: Date.now(), read: false });
    // keep the centre bounded
    const count = await db.notifications.count();
    if (count > 200) {
      const old = await db.notifications.orderBy('at').limit(count - 200).primaryKeys();
      await db.notifications.bulkDelete(old);
    }
  } catch {
    /* notifications are best-effort */
  }
}

export async function markAllRead() {
  await db.notifications.filter((n) => !n.read).modify({ read: true });
}

export async function clearNotifications() {
  await db.notifications.clear();
}
