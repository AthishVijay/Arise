import { motion } from 'framer-motion';
import { AnimatePresence } from 'framer-motion';
import {
  BarChart3, BedDouble, Bell, BookOpen, CalendarDays, ChevronsLeft, ChevronsRight, Droplets, FileText, FlaskConical, LayoutDashboard, LineChart, NotebookPen, Settings, Trophy, X,
} from 'lucide-react';
import { Fragment, useEffect, useRef, useState, type ComponentType } from 'react';
import { useNotifications } from '../../hooks/intel';
import { clearNotifications, markAllRead } from '../../services/notifications';
import { db } from '../../db/db';
import { useLevel, useProfile, useSettings } from '../../hooks/data';
import { cn } from '../../lib/cn';
import { navigate } from '../../lib/router';
import { ProgressBar } from '../ui/Progress';
import { LogoMark } from './Logo';

export interface NavItem { path: string; label: string; icon: ComponentType<{ className?: string }>; group?: string }

export const NAV: NavItem[] = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/planner', label: 'Workout Planner', icon: CalendarDays },
  { path: '/library', label: 'Exercise Library', icon: BookOpen },
  { path: '/log', label: 'Daily Log', icon: NotebookPen },
  { path: '/sleep', label: 'Sleep & Recovery', icon: BedDouble, group: 'Vitals' },
  { path: '/hydration', label: 'Hydration', icon: Droplets },
  { path: '/insights', label: 'Insights', icon: LineChart, group: 'Analysis' },
  { path: '/report', label: 'Monthly Report', icon: FileText },
  { path: '/stats', label: 'Statistics', icon: BarChart3 },
  { path: '/achievements', label: 'Achievements', icon: Trophy },
  { path: '/supplements', label: 'Supplement Basics', icon: FlaskConical, group: 'Learn' },
  { path: '/settings', label: 'Settings', icon: Settings },
];

export function activeNav(path: string): string {
  if (path.startsWith('/session') || path.startsWith('/plan/') || path === '/plan') return '/planner';
  if (path.startsWith('/assessment')) return '/settings';
  const match = NAV.filter((n) => n.path !== '/' && path.startsWith(n.path)).sort((a, b) => b.path.length - a.path.length)[0];
  return match?.path ?? '/';
}

export function Sidebar({ path }: { path: string }) {
  const settings = useSettings();
  const profile = useProfile();
  const level = useLevel();
  const collapsed = settings?.sidebarCollapsed ?? false;
  const active = activeNav(path);
  const toggle = () => db.settings.update('app', { sidebarCollapsed: !collapsed });

  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? 72 : 248 }}
      transition={{ type: 'spring', stiffness: 260, damping: 30 }}
      className="relative z-20 flex h-full shrink-0 flex-col border-r border-line bg-deep/80 backdrop-blur"
    >
      <div className={cn('flex h-16 items-center gap-3 px-5', collapsed && 'justify-center px-0')}>
        <LogoMark />
        {!collapsed && (
          <div className="flex-1 leading-none">
            <div className="font-display text-[15px] font-semibold tracking-[0.2em] text-ink">ARISE</div>
            <div className="eyebrow mt-1 text-[9px]">Hunter System</div>
          </div>
        )}
        {!collapsed && <NotificationBell />}
      </div>

      <nav className="mt-1 flex-1 space-y-0.5 overflow-y-auto px-3" aria-label="Main">
        {NAV.map((item) => {
          const isActive = active === item.path;
          const Icon = item.icon;
          return (
            <Fragment key={item.path}>
            {item.group && (collapsed ? <div className="mx-3 my-2 border-t border-line" /> : <div className="eyebrow px-3 pt-3 pb-1 text-[9px] text-dim">{item.group}</div>)}
            <button
              onClick={() => navigate(item.path)}
              title={collapsed ? item.label : undefined}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'group relative flex h-9 w-full items-center gap-3 rounded-[10px] px-3 text-[13.5px] transition-colors',
                collapsed && 'justify-center px-0',
                isActive ? 'text-ink' : 'text-muted hover:bg-elevated/50 hover:text-ink',
              )}
            >
              {isActive && (
                <motion.span
                  layoutId="nav-active"
                  className="absolute inset-0 rounded-[10px] border border-accent/20 bg-gradient-to-r from-accent/15 to-accent/[0.03]"
                  transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                />
              )}
              {isActive && <motion.span layoutId="nav-bar" className="absolute top-2.5 bottom-2.5 left-0 w-[2px] rounded-full bg-accent" />}
              <Icon className={cn('relative h-[18px] w-[18px] shrink-0', isActive ? 'text-accent' : '')} />
              {!collapsed && <span className="relative truncate">{item.label}</span>}
            </button>
            </Fragment>
          );
        })}
      </nav>

      <div className="space-y-3 p-3">
        <button
          onClick={() => navigate('/settings')}
          className={cn('panel flex w-full items-center gap-3 p-3 text-left transition-colors hover:border-line-strong', collapsed && 'justify-center p-2')}
          title="Profile settings"
        >
          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-accent/30 bg-accent/10 font-display text-sm font-semibold text-accent">
            {level?.rank ?? 'E'}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-[13px] font-medium">{profile?.name ?? 'Hunter'}</span>
                <span className="num text-[11px] text-muted">Lv {level?.level ?? 1}</span>
              </div>
              <ProgressBar value={level?.progress ?? 0} height={3} className="mt-1.5" />
            </div>
          )}
        </button>
        <button
          onClick={toggle}
          className={cn('flex h-8 w-full items-center gap-2 rounded-lg px-3 text-xs text-dim hover:bg-elevated/50 hover:text-muted', collapsed && 'justify-center px-0')}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronsRight className="h-4 w-4" /> : <><ChevronsLeft className="h-4 w-4" /> Collapse</>}
        </button>
      </div>
    </motion.aside>
  );
}

function NotificationBell() {
  const items = useNotifications();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const unread = items?.filter((n) => !n.read).length ?? 0;
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey); };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label={`Notifications${unread ? ` (${unread} unread)` : ''}`} aria-expanded={open} onClick={() => { setOpen((o) => !o); if (!open && unread) markAllRead(); }}
        className="relative flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-elevated/60 hover:text-ink">
        <Bell className="h-4 w-4" />
        {unread > 0 && <span className="num absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-bold text-void" data-testid="unread-count">{unread > 9 ? '9+' : unread}</span>}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -6 }} transition={{ duration: 0.15 }}
            className="panel system-frame absolute top-0 left-10 z-50 w-80 bg-panel/95 backdrop-blur" role="dialog" aria-label="Notifications">
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
              <span className="eyebrow">System notifications</span>
              <div className="flex items-center gap-1">
                {!!items?.length && <button type="button" className="rounded px-1.5 py-0.5 text-[11px] text-muted hover:text-ink" onClick={() => clearNotifications()}>Clear</button>}
                <button type="button" aria-label="Close" className="rounded p-1 text-muted hover:text-ink" onClick={() => setOpen(false)}><X className="h-3.5 w-3.5" /></button>
              </div>
            </div>
            <ul className="max-h-96 overflow-y-auto">
              {items?.length ? items.map((n) => (
                <li key={n.id} className="border-b border-line/60 px-4 py-2.5 last:border-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className={cn('text-[10px] font-semibold tracking-wider', n.read ? 'text-muted' : 'text-accent')}>{n.title}</span>
                    <span className="shrink-0 text-[10px] text-dim">{new Date(n.at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <div className="mt-0.5 text-[12.5px] text-ink/90">{n.message}</div>
                </li>
              )) : <li className="px-4 py-6 text-center text-xs text-dim">No notifications yet.</li>}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
