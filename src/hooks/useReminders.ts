import { useEffect, useRef } from 'react';
import { db } from '../db/db';
import { emit } from '../services/events';
import { today } from '../lib/date';
import type { Settings } from '../types';

/** Gentle hydration reminders while the app is open. Never nags past the goal. */
export function useHydrationReminders(settings: Settings | undefined) {
  const last = useRef(Date.now());
  useEffect(() => {
    if (!settings?.remindersEnabled) return;
    const t = setInterval(async () => {
      const now = new Date();
      const h = now.getHours();
      if (h < settings.reminderStartHour || h >= settings.reminderEndHour) return;
      if (Date.now() - last.current < settings.reminderIntervalMin * 60_000) return;
      last.current = Date.now();
      const total = (await db.hydration.where('date').equals(today()).toArray()).reduce((a, e) => a + e.amountMl, 0);
      if (total >= settings.hydrationGoalMl) return;
      const msg = `Hydration check — ${total} / ${settings.hydrationGoalMl} ml today. A glass of water may help.`;
      emit({ type: 'info', message: msg });
      if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
        new Notification('Project Arise', { body: msg, icon: '/favicon.svg' });
      }
    }, 60_000);
    return () => clearInterval(t);
  }, [settings?.remindersEnabled, settings?.reminderIntervalMin, settings?.reminderStartHour, settings?.reminderEndHour, settings?.hydrationGoalMl]);
}
