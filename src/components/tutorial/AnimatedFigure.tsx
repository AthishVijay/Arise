import type { Prop, TutorialAnimation } from '../../data/animations';
import { dir, type SolvedPose, type Vec } from '../../lib/kinematics';

const FIG = '#46B8FF';
const FIG_FAR = '#237FEA';
const EQUIP = '#5A6B84';
const EQUIP_LIGHT = '#8294AD';
const PAD = '#1E3352';

const P = (v: Vec) => `${v[0].toFixed(2)},${v[1].toFixed(2)}`;
const seg = (a: Vec, b: Vec) => `M${P(a)} L${P(b)}`;

function PropShape({ p, pose }: { p: Prop; pose: SolvedPose }) {
  const hand = pose.arms[0].end;
  switch (p.kind) {
    case 'bench': {
      const h = p.h ?? 8;
      return (
        <g transform={p.angle ? `rotate(${p.angle} ${p.x} ${p.y})` : undefined}>
          <rect x={p.x} y={p.y - h} width={p.w} height={h} rx={3} fill={PAD} stroke={EQUIP} strokeWidth={1} />
          {p.legs !== false && !p.angle && (
            <path d={`M${p.x + 8},${p.y} V214 M${p.x + p.w - 8},${p.y} V214`} stroke={EQUIP} strokeWidth={3} strokeLinecap="round" />
          )}
        </g>
      );
    }
    case 'rect':
      return <rect x={p.x} y={p.y} width={p.w} height={p.h} rx={2.5} transform={p.angle ? `rotate(${p.angle} ${p.x} ${p.y + p.h})` : undefined} fill={p.tone === 'pad' ? PAD : 'none'} stroke={EQUIP} strokeWidth={p.tone === 'pad' ? 1 : 1.6} />;
    case 'line':
      if (p.tone === 'pad')
        return (
          <g strokeLinecap="round">
            <path d={seg(p.from, p.to)} stroke={EQUIP} strokeWidth={10} />
            <path d={seg(p.from, p.to)} stroke={PAD} strokeWidth={8} />
          </g>
        );
      return <path d={seg(p.from, p.to)} stroke={p.tone === 'cable' ? EQUIP_LIGHT : EQUIP} strokeWidth={p.tone === 'cable' ? 1 : 3} strokeLinecap="round" />;
    case 'circle':
      return <circle cx={p.c[0]} cy={p.c[1]} r={p.r} fill={p.tone === 'pad' ? PAD : 'none'} stroke={EQUIP} strokeWidth={1.6} />;
    case 'cable': {
      const end = p.at === 'hand' ? hand : pose.legs[0].end;
      return <path d={seg(p.from, end)} stroke={EQUIP_LIGHT} strokeWidth={1} strokeDasharray="0" />;
    }
    case 'handle':
      return <rect x={hand[0] - 3} y={hand[1] - 6} width={6} height={12} rx={2} fill="none" stroke={EQUIP_LIGHT} strokeWidth={1.6} />;
    case 'dumbbell': {
      const h = p.at === 'hand' ? hand : pose.arms[1].end;
      return p.vertical ? (
        <g>
          <rect x={h[0] - 5} y={h[1] - 13} width={10} height={6} rx={2} fill={EQUIP} />
          <rect x={h[0] - 1.2} y={h[1] - 8} width={2.4} height={16} fill={EQUIP_LIGHT} />
          <rect x={h[0] - 5} y={h[1] + 7} width={10} height={6} rx={2} fill={EQUIP} />
        </g>
      ) : (
        <g>
          <circle cx={h[0]} cy={h[1]} r={7} fill={EQUIP} stroke={EQUIP_LIGHT} strokeWidth={1} />
          <circle cx={h[0]} cy={h[1]} r={2} fill={EQUIP_LIGHT} />
        </g>
      );
    }
    case 'barbell': {
      const base = p.at === 'hand' ? hand : p.at === 'hip' ? pose.hip : pose.shoulder;
      const c: Vec = [base[0] + (p.offset?.[0] ?? 0), base[1] + (p.offset?.[1] ?? 0)];
      const r = p.at === 'hand' && p.offset ? 4 : p.at === 'shoulder' ? 13 : 16;
      return (
        <g>
          <circle cx={c[0]} cy={c[1]} r={r} fill={r > 5 ? 'rgba(90,107,132,0.35)' : EQUIP} stroke={EQUIP_LIGHT} strokeWidth={1.2} />
          <circle cx={c[0]} cy={c[1]} r={2.2} fill={EQUIP_LIGHT} />
        </g>
      );
    }
    case 'roller': {
      const limb = pose.legs[0];
      const base = p.at === 'ankle' ? limb.end : limb.mid;
      const shinAngle = (Math.atan2(limb.end[0] - limb.mid[0], -(limb.end[1] - limb.mid[1])) * 180) / Math.PI;
      const off = dir(shinAngle + 90 * p.side);
      const back = dir(shinAngle);
      const c: Vec = [base[0] + off[0] * 7 - back[0] * 3, base[1] + off[1] * 7 - back[1] * 3];
      return <circle cx={c[0]} cy={c[1]} r={5.5} fill={PAD} stroke={EQUIP_LIGHT} strokeWidth={1.2} />;
    }
    case 'plate': {
      const l = pose.legs[0];
      const ang = (Math.atan2(l.tip![0] - l.end[0], -(l.tip![1] - l.end[1])) * 180) / Math.PI;
      const n = dir(ang + 90); // sole normal (forward of the sole)
      const a: Vec = [l.end[0] + n[0] * 5 - dir(ang)[0] * 8, l.end[1] + n[1] * 5 - dir(ang)[1] * 8];
      const b: Vec = [l.tip![0] + n[0] * 5 + dir(ang)[0] * 8, l.tip![1] + n[1] * 5 + dir(ang)[1] * 8];
      return <path d={seg(a, b)} stroke={EQUIP_LIGHT} strokeWidth={5} strokeLinecap="round" />;
    }
    case 'shoulderPad': {
      const s = pose.shoulder;
      return <rect x={s[0] - 14} y={s[1] - 9} width={22} height={7} rx={3} fill={PAD} stroke={EQUIP_LIGHT} strokeWidth={1} />;
    }
    case 'kneePad': {
      const k = pose.legs[0].mid;
      return <rect x={k[0] - 22} y={k[1] + 4} width={34} height={6} rx={3} fill={PAD} stroke={EQUIP_LIGHT} strokeWidth={1} />;
    }
  }
}

function Limb({ root, mid, end, tip, color, width }: { root: Vec; mid: Vec; end: Vec; tip?: Vec; color: string; width: number }) {
  return (
    <g stroke={color} strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d={`M${P(root)} L${P(mid)} L${P(end)}`} strokeWidth={width} />
      {tip && <path d={seg(end, tip)} strokeWidth={width * 0.7} />}
      <circle cx={mid[0]} cy={mid[1]} r={width * 0.32} fill="#070B14" stroke="none" />
    </g>
  );
}

/** Pure renderer: draws a solved pose plus equipment. */
export function AnimatedFigure({ anim, pose, ghost }: { anim: TutorialAnimation; pose: SolvedPose; ghost?: SolvedPose }) {
  const back = anim.props.filter((p) => ['bench', 'rect', 'line', 'circle', 'cable', 'kneePad'].includes(p.kind));
  const front = anim.props.filter((p) => !back.includes(p));
  const floor = anim.floor ?? { from: [20, 214] as Vec, to: [300, 214] as Vec };

  const body = (s: SolvedPose, faded: boolean) => (
    <g opacity={faded ? 0.18 : 1}>
      <Limb {...s.legs[1]} color={FIG_FAR} width={7} />
      <Limb {...s.arms[1]} color={FIG_FAR} width={5.5} />
      <path d={seg(s.hip, s.shoulder)} stroke={FIG} strokeWidth={12} strokeLinecap="round" />
      <path d={seg(s.shoulder, s.neck)} stroke={FIG} strokeWidth={5} strokeLinecap="round" />
      <circle cx={s.head[0]} cy={s.head[1]} r={10.5} fill="#0B1220" stroke={FIG} strokeWidth={2.5} />
      <Limb {...s.legs[0]} color={FIG} width={8.5} />
      <Limb {...s.arms[0]} color={FIG} width={6.5} />
    </g>
  );

  return (
    <svg viewBox="0 0 320 240" className="h-full w-full" role="img" aria-label="Exercise movement animation">
      <defs>
        <filter id="fig-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.2" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      <path d={seg(floor.from, floor.to)} stroke="#2A3D5A" strokeWidth={1.5} />
      {Array.from({ length: 14 }, (_, i) => (
        <path key={i} d={`M${30 + i * 20},${floor.from[1] + 2 + ((floor.to[1] - floor.from[1]) * (10 + i * 20)) / 280} l-6,6`} stroke="#1A2840" strokeWidth={1} />
      ))}
      {back.map((p, i) => <PropShape key={`b${i}`} p={p} pose={pose} />)}
      {ghost && body(ghost, true)}
      <g filter="url(#fig-glow)">{body(pose, false)}</g>
      {front.map((p, i) => <PropShape key={`f${i}`} p={p} pose={pose} />)}
    </svg>
  );
}
