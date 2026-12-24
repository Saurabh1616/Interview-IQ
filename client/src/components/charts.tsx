import { useId } from 'react';
import { Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Progress, TrendPoint } from '@/types';
import { TYPE_LABEL, formatDate, formatShortDate } from '@/utils/labels';

const tick = { fill: 'var(--mute)', fontSize: 12 };
const xAxis = { dataKey: 'label', tick, tickLine: false, axisLine: { stroke: 'var(--line-strong)' }, tickMargin: 8, minTickGap: 28, interval: 'preserveStartEnd' } as const;
const yAxis = { domain: [0, 10], ticks: [0, 5, 10], tick, tickLine: false, axisLine: false, width: 28 } as const;
const grid = <CartesianGrid vertical={false} stroke="var(--line)" />;
const cursor = { stroke: 'var(--line-strong)' };
const dot = (color: string) => ({ r: 4, fill: color, stroke: 'var(--card)', strokeWidth: 2, fillOpacity: 1 });

const Tip = ({ title, rows }: { title: string; rows: { label: string; value: string; color?: string }[] }) => (
  <div className="rounded-lg border border-line-strong bg-raised px-3 py-2 text-[0.8125rem] shadow-pop">
    <div className="mb-1 font-medium">{title}</div>
    {rows.map((r) => (
      <div key={r.label} className="flex items-center gap-2 text-mute">
        {r.color && <span className="h-0.5 w-3" style={{ background: r.color }} />}
        {r.label}
        <span className="nums ml-auto pl-3 font-medium text-fg">{r.value}</span>
      </div>
    ))}
  </div>
);

function DataTable({ caption, head, rows }: { caption: string; head: string[]; rows: string[][] }) {
  return (
    <div className="sr-only">
    <table>
      <caption>{caption}</caption>
      <thead>
        <tr>{head.map((h) => <th key={h}>{h}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}

export function TrendChart({ points, height = 220 }: { points: TrendPoint[]; height?: number }) {
  const fill = useId();
  const data = points.map((p) => ({ ...p, label: formatShortDate(p.at) }));
  return (
    <div>
      <div aria-hidden style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} accessibilityLayer={false}>
            <defs>
              <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="var(--chart-1)" stopOpacity={0.16} />
                <stop offset="1" stopColor="var(--chart-1)" stopOpacity={0} />
              </linearGradient>
            </defs>
            {grid}
            {/* Several interviews can share a date, so position by index and label by date. */}
            <XAxis {...xAxis} allowDuplicatedCategory />
            <YAxis {...yAxis} />
            <Tooltip
              cursor={cursor}
              isAnimationActive={false}
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload as TrendPoint | undefined;
                return active && p ? <Tip title={p.role} rows={[{ label: `${TYPE_LABEL[p.type]}, ${formatDate(p.at)}`, value: p.score.toFixed(1) }]} /> : null;
              }}
            />
            <Area type="linear" dataKey="score" stroke="var(--chart-1)" strokeWidth={2} fill={`url(#${fill})`} dot={data.length <= 12 ? dot('var(--chart-1)') : false} activeDot={{ ...dot('var(--chart-1)'), r: 5 }} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <DataTable caption="Interview scores over time" head={['Date', 'Role', 'Score']} rows={points.map((p) => [formatDate(p.at), p.role, p.score.toFixed(1)])} />
    </div>
  );
}

const SERIES = [
  { key: 'technical', label: 'Technical and design', color: 'var(--chart-1)' },
  { key: 'behavioral', label: 'Behavioral and HR', color: 'var(--chart-2)', dash: '5 4' },
] as const;

export function ComparisonChart({ points, height = 220 }: { points: Progress['comparison']; height?: number }) {
  const data = points.map((p) => ({ ...p, label: formatShortDate(p.at) }));
  return (
    <div>
      <ul className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-[0.8125rem] text-mute">
        {SERIES.map((s) => (
          <li key={s.key} className="flex items-center gap-2">
            <svg width="18" height="4" aria-hidden>
              <line x1="0" x2="18" y1="2" y2="2" stroke={s.color} strokeWidth="2.5" strokeDasharray={'dash' in s ? s.dash : undefined} />
            </svg>
            {s.label}
          </li>
        ))}
      </ul>
      <div aria-hidden style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} accessibilityLayer={false}>
            {grid}
            <XAxis {...xAxis} />
            <YAxis {...yAxis} />
            <Tooltip
              cursor={cursor}
              isAnimationActive={false}
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload as Progress['comparison'][number] | undefined;
                if (!active || !p) return null;
                return <Tip title={formatDate(p.at)} rows={SERIES.filter((s) => p[s.key] !== null).map((s) => ({ label: s.label, value: p[s.key]!.toFixed(1), color: s.color }))} />;
              }}
            />
            {SERIES.map((s) => (
              <Line key={s.key} type="linear" dataKey={s.key} stroke={s.color} strokeWidth={2} strokeDasharray={'dash' in s ? s.dash : undefined} connectNulls dot={{ ...dot(s.color), strokeDasharray: '' }} activeDot={{ ...dot(s.color), r: 5 }} isAnimationActive={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <DataTable caption="Technical and behavioral scores over time" head={['Date', 'Technical and design', 'Behavioral and HR']} rows={points.map((p) => [formatDate(p.at), p.technical?.toFixed(1) ?? 'none', p.behavioral?.toFixed(1) ?? 'none'])} />
    </div>
  );
}
