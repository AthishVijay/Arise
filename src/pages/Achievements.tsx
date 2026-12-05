import { useLiveQuery } from 'dexie-react-hooks';
import { History, Trophy, Zap } from 'lucide-react';
import { useState } from 'react';
import { db } from '../db/db';
import { useLevel, useToday } from '../hooks/data';
import { useDailyQuests, useWeeklyMissions } from '../hooks/progress';
import { monthKey, monthLabel, prettyDate } from '../lib/date';
import { cn } from '../lib/cn';
import { ACHIEVEMENTS, ACHIEVEMENT_MAP, achievementKey, loadAchievementContext } from '../services/progress';
import { rankForLevel, xpForLevel, XP_RULES } from '../services/xp';
import { Panel } from '../components/ui/Panel';
import { ProgressBar, ProgressRing } from '../components/ui/Progress';
import { Chip, EmptyState, PageHeader, PageLoading, Segmented } from '../components/ui/Primitives';
import { QuestList } from '../components/workout/QuestList';
import { AchievementIcon } from '../components/workout/AchievementIcon';

export function Achievements() {
  const today = useToday();
  const level = useLevel();
  const quests = useDailyQuests(today);
  const missions = useWeeklyMissions(today);
  const month = monthKey(today);
  const unlocked = useLiveQuery(() => db.achievements.toArray());
  const progress = useLiveQuery(async () => {
    if (!(await db.settings.get('app'))) return undefined;
    const ctx = await loadAchievementContext();
    return new Map(ACHIEVEMENTS.map((a) => [a.id, a.progress?.(ctx, month)]));
  }, [month]);
  const xpLog = useLiveQuery(() => db.xp.orderBy('at').reverse().limit(30).toArray());
  const [filter, setFilter] = useState<'all' | 'unlocked' | 'locked'>('all');

  if (!level || !unlocked) return <PageLoading />;
  const unlockedIds = new Set(unlocked.map((u) => u.id));
  const permanent = ACHIEVEMENTS.filter((a) => !a.monthly);
  const monthly = ACHIEVEMENTS.filter((a) => a.monthly);
  const isUnlocked = (a: (typeof ACHIEVEMENTS)[number]) => unlockedIds.has(achievementKey(a, month));
  const shown = permanent.filter((a) => filter === 'all' || (filter === 'unlocked') === isUnlocked(a));
  const history = [...unlocked].sort((a, b) => b.unlockedAt - a.unlockedAt);
  const ranks: [string, number][] = [['E', 1], ['D', 5], ['C', 12], ['B', 20], ['A', 30], ['S', 40]];

  return (
    <div>
      <PageHeader eyebrow="Progression" title="Hunter Achievements" description="XP rewards healthy, completed activity. Rest is never penalised and extra volume earns nothing extra." />

      <div className="grid grid-cols-12 gap-5">
        <Panel variant="system" className="col-span-5" eyebrow="Hunter rank">
          <div className="flex items-center gap-6">
            <ProgressRing value={level.progress} size={132} stroke={7}>
              <span className="font-display text-4xl font-semibold text-accent">{level.rank}</span>
              <span className="eyebrow mt-0.5 text-[9px]">Lv {level.level}</span>
            </ProgressRing>
            <div className="flex-1">
              <div className="num text-3xl font-semibold">{level.totalXp.toLocaleString()} <span className="text-sm font-normal text-muted">XP</span></div>
              <div className="mt-1 text-xs text-muted">{level.needed - level.intoLevel} XP to level {level.level + 1}</div>
              <div className="mt-4 flex gap-1">
                {ranks.map(([r, lv]) => (
                  <div key={r} className="flex-1 text-center">
                    <div className={cn('h-1 rounded-full', level.level >= lv ? 'bg-accent' : 'bg-line')} />
                    <div className={cn('mt-1.5 font-display text-xs', rankForLevel(level.level) === r ? 'text-accent' : 'text-dim')}>{r}</div>
                    <div className="num text-[9.5px] text-dim">{xpForLevel(lv).toLocaleString()}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Panel>
        <Panel className="col-span-4" eyebrow="Daily quests"><QuestList quests={quests} compact /></Panel>
        <Panel className="col-span-3" eyebrow="Weekly missions"><QuestList quests={missions} compact /></Panel>
      </div>

      <div className="mt-5 grid grid-cols-12 gap-5">
        <div className="col-span-8 space-y-5">
          <Panel eyebrow={`Monthly achievements · ${monthLabel(month)}`}>
            <div className="grid grid-cols-3 gap-3">
              {monthly.map((a) => {
                const done = isUnlocked(a);
                const p = progress?.get(a.id);
                return (
                  <div key={a.id} className={cn('rounded-xl border p-4', done ? 'border-accent/25 bg-accent/[0.05]' : 'border-line bg-deep/40')}>
                    <AchievementIcon name={a.icon} tier={a.tier} locked={!done} />
                    <div className="mt-3 text-[13px] font-semibold">{a.name}</div>
                    <div className="mt-0.5 text-[11.5px] leading-snug text-muted">{a.description}</div>
                    {p && !done && <div className="mt-3"><ProgressBar value={p.value / p.target} height={3} /><div className="num mt-1 text-[10.5px] text-dim">{p.value}{p.unit ?? ''} / {p.target}{p.unit ?? ''}</div></div>}
                    {done && <Chip tone="success" className="mt-3">Unlocked · +{a.xp} XP</Chip>}
                  </div>
                );
              })}
            </div>
          </Panel>

          <Panel eyebrow="Badges" action={<Segmented size="sm" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'unlocked', label: 'Unlocked' }, { value: 'locked', label: 'Locked' }]} />}>
            {shown.length === 0 ? <EmptyState icon={<Trophy className="h-5 w-5" />} title="Nothing here yet" /> : (
              <div className="grid grid-cols-3 gap-3">
                {shown.map((a) => {
                  const done = isUnlocked(a);
                  const p = progress?.get(a.id);
                  return (
                    <div key={a.id} className={cn('flex gap-3 rounded-xl border p-3.5', done ? 'border-line-strong bg-elevated/40' : 'border-line bg-deep/30')}>
                      <AchievementIcon name={a.icon} tier={a.tier} locked={!done} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className={cn('truncate text-[13px] font-semibold', !done && 'text-muted')}>{a.name}</span>
                          {a.xp > 0 && <span className="num shrink-0 text-[10.5px] text-dim">+{a.xp}</span>}
                        </div>
                        <div className="mt-0.5 text-[11px] leading-snug text-muted">{a.description}</div>
                        {!done && p && <div className="mt-2"><ProgressBar value={p.value / p.target} height={3} /></div>}
                        {done && <div className="mt-1.5 text-[10.5px] capitalize text-dim">{a.tier}</div>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>
        </div>

        <div className="col-span-4 space-y-5">
          <Panel eyebrow="Achievement history" action={<History className="h-4 w-4 text-dim" />}>
            {history.length === 0 ? <EmptyState title="No unlocks yet" className="py-4" /> : (
              <ol className="relative space-y-3 border-l border-line pl-4">
                {history.map((h) => {
                  const a = ACHIEVEMENT_MAP.get(h.achievementId);
                  return (
                    <li key={h.id} className="relative">
                      <span className="absolute top-1.5 -left-[21px] h-2 w-2 rounded-full bg-accent ring-4 ring-panel" />
                      <div className="text-[13px] font-medium">{a?.name ?? h.achievementId}{h.period && <span className="text-dim"> · {monthLabel(h.period)}</span>}</div>
                      <div className="text-[11px] text-muted">{new Date(h.unlockedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</div>
                    </li>
                  );
                })}
              </ol>
            )}
          </Panel>
          <Panel eyebrow="XP log" action={<Zap className="h-4 w-4 text-dim" />}>
            {xpLog && xpLog.length > 0 ? (
              <ul className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
                {xpLog.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-3 text-[12.5px]">
                    <span className="truncate text-muted">{e.label}</span>
                    <span className="flex shrink-0 items-center gap-2"><span className="text-[10.5px] text-dim">{prettyDate(e.date, { month: 'short', day: 'numeric' })}</span><span className="num font-semibold text-accent">+{e.amount}</span></span>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title="No XP yet" className="py-4" />}
          </Panel>
          <Panel eyebrow="How XP works">
            <ul className="space-y-1.5 text-[12px] text-muted">
              <li className="flex justify-between"><span>Completed session (once/day)</span><span className="num text-ink">{XP_RULES.workoutBase}–{XP_RULES.workoutBase + XP_RULES.maxExercisesCounted * XP_RULES.perExercise}</span></li>
              <li className="flex justify-between"><span>Recovery / recreation ≥ {XP_RULES.minActivityMinutes} min</span><span className="num text-ink">{XP_RULES.activity}</span></li>
              <li className="flex justify-between"><span>Rest day check-in</span><span className="num text-ink">{XP_RULES.restCheckIn}</span></li>
              <li className="flex justify-between"><span>Daily quests</span><span className="num text-ink">10–20 each</span></li>
              <li className="flex justify-between"><span>All daily quests bonus</span><span className="num text-ink">{XP_RULES.allDailyQuestsBonus}</span></li>
              <li className="flex justify-between"><span>Weekly missions</span><span className="num text-ink">30–75</span></li>
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  );
}
