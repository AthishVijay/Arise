import type { MuscleGroup } from '../../types';

/** Schematic front/back body diagram highlighting target muscles. */
type Shape = { m: MuscleGroup; d: string };

const FRONT: Shape[] = [
  { m: 'shoulders', d: 'M22 30 q-8 2 -9 12 l8 2 q2 -9 6 -11z M58 30 q8 2 9 12 l-8 2 q-2 -9 -6 -11z' },
  { m: 'chest', d: 'M28 32 h11 v12 q-7 2 -12 -2 q-1 -6 1 -10z M41 32 h11 q2 4 1 10 q-5 4 -12 2z' },
  { m: 'biceps', d: 'M13 45 l8 1 l-1 13 l-7 -1z M67 45 l-8 1 l1 13 l7 -1z' },
  { m: 'core', d: 'M30 47 h20 l-1 24 h-18z' },
  { m: 'quadriceps', d: 'M29 76 h10 l-1 30 h-8z M41 76 h10 l-1 30 h-8z' },
  { m: 'calves', d: 'M30 112 h7 l-1 22 h-5z M43 112 h7 l-1 22 h-5z' },
];
const BACK: Shape[] = [
  { m: 'shoulders', d: 'M22 30 q-8 2 -9 12 l8 2 q2 -9 6 -11z M58 30 q8 2 9 12 l-8 2 q-2 -9 -6 -11z' },
  { m: 'back', d: 'M27 31 h26 q2 10 -2 24 l-6 8 h-10 l-6 -8 q-4 -14 -2 -24z' },
  { m: 'triceps', d: 'M13 45 l8 1 l-1 13 l-7 -1z M67 45 l-8 1 l1 13 l7 -1z' },
  { m: 'glutes', d: 'M29 66 h10 v12 h-10z M41 66 h10 v12 h-10z' },
  { m: 'hamstrings', d: 'M29 80 h10 l-1 27 h-8z M41 80 h10 l-1 27 h-8z' },
  { m: 'calves', d: 'M30 111 h7 l-1 23 h-5z M43 111 h7 l-1 23 h-5z' },
];

function Figure({ shapes, primary, secondary, label }: { shapes: Shape[]; primary: MuscleGroup; secondary: MuscleGroup[]; label: string }) {
  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 80 140" className="h-52 w-auto" aria-label={`${label} muscle diagram`}>
        <circle cx="40" cy="16" r="9" fill="#14233A" stroke="#2A3D5A" />
        <path d="M24 28 h32 q12 2 13 16 l-2 20 h-6 l-3 -14 v26 l-1 62 h-8 l-1 -50 h-2 l-1 50 h-8 l-1 -62 v-26 l-3 14 h-6 l-2 -20 q1 -14 13 -16z" fill="#0F1A2B" stroke="#1E2D44" />
        {shapes.map((s, i) => {
          const isP = s.m === primary;
          const isS = !isP && secondary.includes(s.m);
          return (
            <path
              key={i}
              d={s.d}
              fill={isP ? '#46B8FF' : isS ? '#237FEA' : '#1A2C47'}
              fillOpacity={isP ? 0.85 : isS ? 0.45 : 0.7}
              stroke={isP ? '#46B8FF' : '#2A3D5A'}
              strokeWidth={0.6}
            />
          );
        })}
      </svg>
      <span className="eyebrow mt-1 text-[9px]">{label}</span>
    </div>
  );
}

export function MuscleMap({ primary, muscles }: { primary: MuscleGroup; muscles: MuscleGroup[] }) {
  const secondary = muscles.filter((m) => m !== primary);
  return (
    <div className="flex items-end justify-center gap-8">
      <Figure shapes={FRONT} primary={primary} secondary={secondary} label="Front" />
      <Figure shapes={BACK} primary={primary} secondary={secondary} label="Back" />
    </div>
  );
}
