import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'framer-motion';
import { ArrowRight, Award, Droplets, Plus, Radio, TrendingUp, Trophy } from 'lucide-react';
import { db } from '../db/db';
import { useExerciseMap, useHydrationTotal, useLevel, useProfile, useSettings, useToday } from '../hooks/data';
import { useDailyQuests, useWeeklyMissions } from '../hooks/progress';
import { monthKey, prettyDate, weekDates } from '../lib/date';
import { navigate } from '../lib/router';
import { ACHIEVEMENT_MAP, loadTrackingStart } from '../services/progress';
import { computeMonthStats } from '../services/stats';
import { personalRecords } from '../services/records';
import { addWater } from '../services/hydration';
import { levelFromXp, sumXp } from '../services/xp';
import { emit } from '../services/events';
import { Panel } from '../components/ui/Panel';
import { ProgressBar, ProgressRing } from '../components/ui/Progress';
import { EmptyState, PageLoading } from '../components/ui/Primitives';
import { Button } from '../components/ui/Button';
import { QuestList } from '../components/workout/QuestList';
import { WeekStrip } from '../components/workout/WeekStrip';
import { TodayCard } from '../components/workout/TodayCard';
import { AchievementIcon } from '../components/workout/AchievementIcon';
import { DashboardBanners, InsightStrip } from '../components/workout/DashboardBanners';

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Late night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

function useSystemMessages(date: string) {
  return useLiveQuery(async () => {
    const msgs: string[] = [];
    const settings = await db.settings.get('app');
    const xp = await db.xp.toArray();
    const lvl = levelFromXp(sumXp(xp));
    const week = weekDates(date);
    const weekWorkouts = new Set((await db.sessions.where('date').between(week[0], week[6], true, true).toArray()).filter((s) => s.status === 'completed' && s.kind === 'workout').map((s) => s.date)).size;
    const sessionsToday = await db.sessions.where('date').equals(date).toArray();
    if (sessionsToday.some((s) => s.status === 'active')) msgs.push('A training session is in progress. Resume when ready.');
    if (weekWorkouts >= 5) msgs.push(`${weekWorkouts} training days this week. Recovery is where adaptation happens — consider resting.`);
    if (lvl.needed - lvl.intoLevel <= 40) msgs.push(`Level ${lvl.level + 1} is within reach — ${lvl.needed - lvl.intoLevel} XP remaining.`);
    if (xp.length === 0) msgs.push('The System has awakened. Complete your first quest to begin levelling.');
    const hyd = (await db.hydration.where('date').equals(date).toArray()).reduce((a, e) => a + e.amountMl, 0);
    if (settings && hyd === 0 && new Date().getHours() >= 11) msgs.push('No water logged yet today. Start with a glass.');
    if (msgs.length === 0) msgs.push('Daily quests are available. Steady progress beats intensity.');
    return msgs;
  }, [date]);
}

export function Dashboard() {
  const date = useToday();
  const profile = useProfile();
  const level = useLevel();
  const settings = useSettings();
  const quests = useDailyQuests(date);
  const missions = useWeeklyMissions(date);
  const hydration = useHydrationTotal(date);
  const exMap = useExerciseMap();
  const messages = useSystemMessages(date);

  const month = useLiveQuery(async () => {
    const s = await db.settings.get('app');
    if (!s) return undefined;
    const [schedule, sessions, activities, hyd, xp, trackingStart] = await Promise.all([db.schedule.toArray(), db.sessions.toArray(), db.activities.toArray(), db.hydration.toArray(), db.xp.toArray(), loadTrackingStart()]);
    return computeMonthStats({ monthKey: monthKey(date), schedule, sessions, activities, hydration: hyd, xp, hydrationGoalMl: s.hydrationGoalMl, now: date, trackingStart });
  }, [date]);
  const recent = useLiveQuery(() => db.achievements.orderBy('unlockedAt').reverse().limit(4).toArray());
  const prs = useLiveQuery(async () => personalRecords(await db.sessions.where('status').equals('completed').toArray()).slice(0, 4));

  if (!level || !settings || !profile) return <PageLoading />;
  const questsDone = quests?.filter((q) => q.done).length ?? 0;
  const hydPct = (hydration ?? 0) / settings.hydrationGoalMl;

  const quickAdd = async (ml: number) => {
    try { await addWater(date, ml); } catch (e) { emit({ type: 'error', message: (e as Error).message }); }
  };

  return (
    <div className="space-y-5">
      <DashboardBanners />
      {/* Header + System notification */}
      <div className="grid grid-cols-12 items-stretch gap-5">
        <div className="col-span-7 flex flex-col justify-end">
          <div className="eyebrow text-accent/80">{prettyDate(date, { weekday: 'long', month: 'long', day: 'numeric' })}</div>
          <h1 className="mt-1.5 font-display text-[28px] font-semibold tracking-tight">
            {greeting()}, <span className="text-accent">{profile.name}</span>.
          </h1>
          <p className="mt-1 text-sm text-muted">
            {questsDone === (quests?.length ?? 3) ? 'All daily quests cleared. Rest well, Hunter.' : `${questsDone} of ${quests?.length ?? 3} daily quests complete.`}
          </p>
        </div>
        <motion.div className="panel system-frame col-span-5 flex items-start gap-3 px-4 py-3.5" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-accent/30 bg-accent/10">
            <Radio className="h-3.5 w-3.5 text-accent" />
          </div>
          <div className="min-w-0">
            <div className="eyebrow text-[9.5px] text-accent/80">System notification</div>
            <ul className="mt-1 space-y-0.5">
              {(messages ?? []).slice(0, 2).map((m) => <li key={m} className="text-[13px] leading-snug text-ink/90">{m}</li>)}
            </ul>
          </div>
        </motion.div>
      </div>

      {/* Status row */}
      <div className="grid grid-cols-12 gap-5">
        <Panel className="col-span-5" eyebrow="Hunter status" action={<span className="rounded-md border border-accent/25 bg-accent/10 px-2 py-0.5 font-display text-xs font-semibold text-accent">{level.rank}-Rank</span>}>
          <div className="flex items-center gap-6">
            <ProgressRing value={level.progress} size={124} stroke={7}>
              <span className="eyebrow text-[9px]">Level</span>
              <span className="num text-4xl font-semibold leading-none">{level.level}</span>
            </ProgressRing>
            <div className="flex-1 space-y-3.5">
              <div>
                <div className="eyebrow">Total XP</div>
                <div className="num mt-1 text-2xl font-semibold">{level.totalXp.toLocaleString()}</div>
              </div>
              <div>
                <div className="flex justify-between text-xs"><span className="text-muted">Next level</span><span className="num text-ink">{level.intoLevel} / {level.needed}</span></div>
                <ProgressBar value={level.progress} className="mt-1.5" />
                <div className="mt-1.5 text-xs text-dim">{level.needed - level.intoLevel} XP to Level {level.level + 1}</div>
              </div>
            </div>
          </div>
        </Panel>

        <Panel className="col-span-3" eyebrow="Monthly completion" action={<Button variant="ghost" size="icon-sm" aria-label="Open statistics" onClick={() => navigate('/stats')}><ArrowRight className="h-4 w-4" /></Button>}>
          {month ? (
            <div className="flex flex-col items-center">
              <ProgressRing value={month.completionPct / 100} size={112} stroke={6}>
                {month.requiredDays ? <span className="num text-3xl font-semibold">{month.completionPct}<span className="text-base text-muted">%</span></span> : <span className="num text-3xl font-semibold text-muted">—</span>}
              </ProgressRing>
              <div className="mt-3 text-center text-xs text-muted">
                <span className="num text-ink">{month.completedRequired}</span> of <span className="num text-ink">{month.requiredDays}</span> planned days · <span className="num text-ink">{month.workoutsCompleted}</span> workouts
              </div>
            </div>
          ) : null}
        </Panel>

        <Panel className="col-span-4" eyebrow="Hydration" action={<Button variant="ghost" size="icon-sm" aria-label="Open hydration" onClick={() => navigate('/hydration')}><ArrowRight className="h-4 w-4" /></Button>}>
          <div className="flex items-center gap-5">
            <ProgressRing value={hydPct} size={100} stroke={6}>
              <Droplets className="h-4 w-4 text-accent" />
              <span className="num mt-0.5 text-lg font-semibold">{Math.round(Math.min(1, hydPct) * 100)}%</span>
            </ProgressRing>
            <div className="flex-1">
              <div className="num text-xl font-semibold">{(hydration ?? 0).toLocaleString()} <span className="text-sm font-normal text-muted">/ {settings.hydrationGoalMl.toLocaleString()} ml</span></div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {settings.quickAddMl.map((ml) => (
                  <Button key={ml} size="sm" variant="secondary" icon={<Plus className="h-3 w-3" />} onClick={() => quickAdd(ml)}>{ml}</Button>
                ))}
              </div>
            </div>
          </div>
        </Panel>
      </div>

      {/* Today + quests */}
      <div className="grid grid-cols-12 gap-5">
        <Panel className="col-span-7" eyebrow="Today's scheduled activity">
          <TodayCard date={date} />
        </Panel>
        <Panel className="col-span-5" eyebrow="Daily quests" action={<span className="num text-xs text-muted">{questsDone}/{quests?.length ?? 3}</span>}>
          <QuestList quests={quests} />
        </Panel>
      </div>

      {/* Week + missions */}
      <div className="grid grid-cols-12 gap-5">
        <Panel className="col-span-7" eyebrow="This week" action={<Button variant="ghost" size="sm" onClick={() => navigate('/planner')}>Planner <ArrowRight className="h-3.5 w-3.5" /></Button>}>
          <WeekStrip date={date} />
        </Panel>
        <Panel className="col-span-5" eyebrow="Weekly missions">
          <QuestList quests={missions} compact />
        </Panel>
      </div>

      <InsightStrip date={date} />

      {/* Achievements + PRs */}
      <div className="grid grid-cols-12 gap-5">
        <Panel className="col-span-6" eyebrow="Recent achievements" action={<Button variant="ghost" size="sm" onClick={() => navigate('/achievements')}>All <ArrowRight className="h-3.5 w-3.5" /></Button>}>
          {recent && recent.length > 0 ? (
            <ul className="grid grid-cols-2 gap-2">
              {recent.map((r) => {
                const a = ACHIEVEMENT_MAP.get(r.achievementId);
                if (!a) return null;
                return (
                  <li key={r.id} className="flex items-center gap-3 rounded-[10px] border border-line bg-deep/50 px-3 py-2.5">
                    <AchievementIcon name={a.icon} tier={a.tier} size="sm" />
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium">{a.name}{r.period ? <span className="text-dim"> · {r.period}</span> : null}</div>
                      <div className="text-[11px] text-muted">{new Date(r.unlockedAt).toLocaleDateString()}</div>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState icon={<Trophy className="h-5 w-5" />} title="No achievements yet" description="Complete your first workout to unlock “Awakening”." className="py-6" />
          )}
        </Panel>
        <Panel className="col-span-6" eyebrow="Latest personal records" action={<Button variant="ghost" size="sm" onClick={() => navigate('/stats')}>Progress <ArrowRight className="h-3.5 w-3.5" /></Button>}>
          {prs && prs.length > 0 ? (
            <ul className="divide-y divide-line">
              {prs.map((p) => (
                <li key={p.exerciseId} className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    <TrendingUp className="h-4 w-4 text-accent" />
                    <div>
                      <div className="text-[13px] font-medium">{exMap.get(p.exerciseId)?.name ?? p.exerciseId}</div>
                      <div className="text-[11px] text-muted">{prettyDate(p.date)}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="num text-sm font-semibold">{p.weight} kg × {p.reps}</div>
                    <div className="num text-[11px] text-dim">e1RM {p.e1rm} kg</div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<Award className="h-5 w-5" />} title="No records yet" description="Log weights during a session and your best sets appear here." className="py-6" />
          )}
        </Panel>
      </div>
    </div>
  );
}
