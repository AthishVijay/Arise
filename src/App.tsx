import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { AlertTriangle } from 'lucide-react';
import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { ensureSeeded } from './db/seed';
import { useSettings } from './hooks/data';
import { useHydrationReminders } from './hooks/useReminders';
import { useRoute } from './lib/router';
import { Sidebar } from './components/layout/Sidebar';
import { Toasts } from './components/ui/Toasts';
import { PageLoading } from './components/ui/Primitives';
import { Button } from './components/ui/Button';
import { Dashboard } from './pages/Dashboard';
import { Planner } from './pages/Planner';
import { SessionPage } from './pages/Session';
import { Library } from './pages/Library';
import { DailyLog } from './pages/DailyLog';
import { Achievements } from './pages/Achievements';
import { SettingsPage } from './pages/Settings';
import { syncProgress } from './services/progress';
import { ensureMonthlyEvaluation } from './services/proposals';
import { useProfile, useToday } from './hooks/data';

// Chart-heavy pages are split out so Recharts loads on demand.
const ExerciseDetail = lazy(() => import('./pages/ExerciseDetail').then((m) => ({ default: m.ExerciseDetail })));
const Hydration = lazy(() => import('./pages/Hydration').then((m) => ({ default: m.Hydration })));
const Statistics = lazy(() => import('./pages/Statistics').then((m) => ({ default: m.Statistics })));
const Onboarding = lazy(() => import('./pages/Onboarding').then((m) => ({ default: m.Onboarding })));
const Sleep = lazy(() => import('./pages/Sleep').then((m) => ({ default: m.Sleep })));
const Report = lazy(() => import('./pages/Report').then((m) => ({ default: m.Report })));
const Insights = lazy(() => import('./pages/Insights').then((m) => ({ default: m.Insights })));
const PlanReview = lazy(() => import('./pages/PlanReview').then((m) => ({ default: m.PlanReview })));
const Supplements = lazy(() => import('./pages/Supplements').then((m) => ({ default: m.Supplements })));
import { today } from './lib/date';

class ErrorBoundary extends Component<{ children: ReactNode; resetKey: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidUpdate(prev: { resetKey: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }
  render() {
    if (this.state.error)
      return (
        <div className="panel mx-auto mt-20 max-w-md p-6 text-center">
          <AlertTriangle className="mx-auto mb-3 h-6 w-6 text-danger" />
          <div className="font-medium">Something went wrong on this page.</div>
          <p className="mt-1 text-sm text-muted">{this.state.error.message}</p>
          <Button className="mt-4" onClick={() => this.setState({ error: null })}>Try again</Button>
        </div>
      );
    return this.props.children;
  }
}

function Page({ segments }: { segments: string[] }) {
  const [root, id] = segments;
  switch (root) {
    case undefined: return <Dashboard />;
    case 'planner': return <Planner />;
    case 'session': return <SessionPage id={Number(id)} />;
    case 'library': return id ? <ExerciseDetail id={decodeURIComponent(id)} /> : <Library />;
    case 'log': return <DailyLog initialDate={id} />;
    case 'achievements': return <Achievements />;
    case 'hydration': return <Hydration />;
    case 'stats': return <Statistics />;
    case 'settings': return <SettingsPage />;
    case 'sleep': return <Sleep />;
    case 'insights': return <Insights />;
    case 'report': return <Report month={id} />;
    case 'plan': return <PlanReview id={id ? decodeURIComponent(id) : undefined} />;
    case 'assessment': return <Onboarding mode="edit" />;
    case 'supplements': return <Supplements />;
    default: return <Dashboard />;
  }
}

function Shell() {
  const { path, segments } = useRoute();
  const settings = useSettings();
  const profile = useProfile();
  useHydrationReminders(settings);
  const motionPref = settings?.reducedMotion === 'on' ? 'always' : settings?.reducedMotion === 'off' ? 'never' : 'user';

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', settings?.reducedMotion === 'on');
  }, [settings?.reducedMotion]);

  // First run: show the assessment (skippable). Plan review stays reachable so the generated plan can be approved.
  const day = useToday();
  useEffect(() => { ensureMonthlyEvaluation(day).catch(() => null); }, [day]);
  const showOnboarding = profile && !profile.onboardingComplete && segments[0] !== 'plan';

  return (
    <MotionConfig reducedMotion={motionPref}>
      {showOnboarding && <Suspense fallback={null}><Onboarding mode="first" /></Suspense>}
      <div className="app-backdrop flex h-full" aria-hidden={showOnboarding ? true : undefined}>
        <Sidebar path={path} />
        <main className="relative flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[1360px] px-8 py-7">
            <ErrorBoundary resetKey={path}>
              <AnimatePresence mode="wait">
                <motion.div key={segments.slice(0, 2).join('/')} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18, ease: 'easeOut' }}>
                  <Suspense fallback={<PageLoading />}>
                    <Page segments={segments} />
                  </Suspense>
                </motion.div>
              </AnimatePresence>
            </ErrorBoundary>
          </div>
        </main>
        <Toasts />
      </div>
    </MotionConfig>
  );
}

export function App() {
  const [state, setState] = useState<'loading' | 'ready' | Error>('loading');
  useEffect(() => {
    ensureSeeded()
      .then(() => syncProgress(today()))
      .then(() => ensureMonthlyEvaluation(today()).catch(() => null))
      .then(() => setState('ready'))
      .catch((e) => setState(e instanceof Error ? e : new Error(String(e))));
    navigator.storage?.persist?.().catch(() => {});
  }, []);

  if (state === 'loading')
    return (
      <div className="app-backdrop flex h-full items-center justify-center p-10">
        <div className="w-full max-w-4xl"><PageLoading /></div>
      </div>
    );
  if (state instanceof Error)
    return (
      <div className="app-backdrop flex h-full items-center justify-center">
        <div className="panel max-w-md p-6 text-center">
          <AlertTriangle className="mx-auto mb-3 h-6 w-6 text-danger" />
          <div className="font-medium">Could not open local database</div>
          <p className="mt-1 text-sm text-muted">{state.message}. IndexedDB may be disabled (e.g. private browsing).</p>
          <Button className="mt-4" onClick={() => location.reload()}>Reload</Button>
        </div>
      </div>
    );
  return <Shell />;
}
