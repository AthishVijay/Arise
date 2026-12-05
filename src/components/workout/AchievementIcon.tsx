import {
  CalendarCheck, CalendarRange, Crown, Droplets, Dumbbell, Flame, GlassWater, HeartPulse, Lock, Moon, NotebookPen, Shield, Sparkles, Star, Swords, TrendingUp, Weight,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '../../lib/cn';
import type { AchievementTier } from '../../services/progress';

const ICONS: Record<string, LucideIcon> = {
  sparkles: Sparkles, dumbbell: Dumbbell, shield: Shield, crown: Crown, 'calendar-check': CalendarCheck, flame: Flame, droplets: Droplets,
  'heart-pulse': HeartPulse, moon: Moon, 'trending-up': TrendingUp, weight: Weight, 'notebook-pen': NotebookPen, star: Star,
  'calendar-range': CalendarRange, swords: Swords, 'glass-water': GlassWater,
};

const TIER: Record<AchievementTier, string> = {
  bronze: 'text-[#d9a37a] border-[#d9a37a]/30 bg-[#d9a37a]/[0.08]',
  silver: 'text-[#c4d3e6] border-[#c4d3e6]/30 bg-[#c4d3e6]/[0.07]',
  gold: 'text-warn border-warn/30 bg-warn/[0.08]',
  platinum: 'text-accent border-accent/35 bg-accent/10',
};

export function AchievementIcon({ name, tier, locked, size = 'md' }: { name: string; tier: AchievementTier; locked?: boolean; size?: 'sm' | 'md' | 'lg' }) {
  const Icon = locked ? Lock : ICONS[name] ?? Star;
  const dims = size === 'sm' ? 'h-8 w-8 rounded-lg' : size === 'lg' ? 'h-14 w-14 rounded-2xl' : 'h-11 w-11 rounded-xl';
  const ic = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-5 w-5';
  return (
    <div className={cn('flex shrink-0 items-center justify-center border', dims, locked ? 'border-line bg-deep text-dim' : TIER[tier])}>
      <Icon className={ic} />
    </div>
  );
}
