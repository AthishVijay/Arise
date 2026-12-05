// Tiny pub/sub used to surface System notifications (XP, unlocks, errors).
import type { NotificationKind } from '../types';

export type SystemEvent =
  | { type: 'xp'; label: string; amount: number }
  | { type: 'system'; kind: NotificationKind; title: string; message: string }
  | { type: 'achievement'; name: string; xp: number }
  | { type: 'info'; message: string }
  | { type: 'error'; message: string };

type Listener = (e: SystemEvent) => void;
const listeners = new Set<Listener>();

export function emit(e: SystemEvent) {
  listeners.forEach((l) => l(e));
}
export function subscribe(l: Listener) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
