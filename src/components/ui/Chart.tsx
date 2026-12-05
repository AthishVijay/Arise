/** Shared Recharts styling so every chart reads as one system. */
export const AXIS = {
  grid: '#1A2840',
  x: { tick: { fill: '#5A6B84', fontSize: 10.5 }, axisLine: false, tickLine: false, tickMargin: 8 } as const,
  y: { tick: { fill: '#5A6B84', fontSize: 10.5 }, axisLine: false, tickLine: false, width: 44 } as const,
};

interface TooltipProps {
  active?: boolean;
  label?: string | number;
  payload?: { name?: string; value?: number | string; color?: string }[];
  unit?: string;
}

export function ChartTooltip({ active, payload, label, unit }: TooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line-strong bg-panel/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
      <div className="mb-1 text-muted">{label}</div>
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-sm" style={{ background: p.color }} />
          <span className="text-muted">{p.name}</span>
          <span className="num ml-auto font-semibold text-ink">{typeof p.value === 'number' ? p.value.toLocaleString() : p.value}{unit ? ` ${unit}` : ''}</span>
        </div>
      ))}
    </div>
  );
}
