'use client';

import { Area, AreaChart, Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatINR } from '@/lib/money';
import { EmptyState } from './Bits';

// Every chart here shows one measure, so one hue does the job and no legend is needed.
const HUE = '#ff5a1f';
const axis = { stroke: '#303035', tick: { fill: '#a9a7a2', fontSize: 12 }, tickLine: false };
const compact = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 });
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function periodLabel(period, long = false) {
  const [y, m, d] = period.split('-');
  if (!m || m.startsWith('W')) return m ? `Week ${m.slice(1)}${long ? `, ${y}` : ''}` : y;
  const month = MONTHS[Number(m) - 1];
  if (d) return `${Number(d)} ${month}${long ? ` ${y}` : ''}`;
  return long ? `${month} ${y}` : `${month} ${y.slice(2)}`;
}

function Tip({ active, payload, label, name, money, isPeriod }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="border border-line bg-iron px-3 py-2 text-sm shadow-xl shadow-black/40">
      <p className="text-ash">{isPeriod ? periodLabel(String(label), true) : label}</p>
      <p className="font-semibold text-chalk tabular-nums">{money ? formatINR(payload[0].value) : `${payload[0].value.toLocaleString('en-IN')} ${name}`}</p>
    </div>
  );
}

const hasData = (data, key) => data?.some((row) => row[key]);
const frame = (label, height, chart) => (
  <div role="img" aria-label={label} style={{ height }}><ResponsiveContainer width="100%" height="100%">{chart}</ResponsiveContainer></div>
);

/** Change over time. kind: "bar" for monthly totals, "area" for a daily trend. */
export function TrendChart({ data, dataKey, name, money = false, kind = 'bar', height = 260 }) {
  if (!hasData(data, dataKey)) return <EmptyState text="No activity in this period yet." />;
  const shared = [
    <CartesianGrid key="grid" stroke="#303035" strokeOpacity={0.6} vertical={false} />,
    <XAxis key="x" dataKey="period" {...axis} tickFormatter={(p) => periodLabel(p)} minTickGap={24} />,
    <YAxis key="y" {...axis} axisLine={false} width={48} allowDecimals={false} tickFormatter={(n) => compact.format(n)} />,
    <Tooltip key="tip" cursor={kind === 'bar' ? { fill: '#ffffff0a' } : { stroke: '#a9a7a2', strokeWidth: 1 }} content={<Tip name={name} money={money} isPeriod />} />,
  ];
  const margin = { top: 8, right: 8, bottom: 0, left: 0 };
  return frame(`${name} over time`, height, kind === 'bar' ? (
    <BarChart data={data} margin={margin}>{shared}<Bar dataKey={dataKey} fill={HUE} maxBarSize={28} radius={[4, 4, 0, 0]} isAnimationActive={false} /></BarChart>
  ) : (
    <AreaChart data={data} margin={margin}>{shared}<Area dataKey={dataKey} type="monotone" stroke={HUE} strokeWidth={2} fill={HUE} fillOpacity={0.14} activeDot={{ r: 5, stroke: '#141416', strokeWidth: 2 }} isAnimationActive={false} /></AreaChart>
  ));
}

export function RankChart({ data, dataKey, name }) {
  if (!hasData(data, dataKey)) return <EmptyState text="No sales in this period yet." />;
  return frame(`${name} by plan`, Math.max(data.length * 46, 120), (
    <BarChart data={data} layout="vertical" margin={{ top: 0, right: 36, bottom: 0, left: 0 }}>
      <XAxis type="number" hide allowDecimals={false} />
      <YAxis type="category" dataKey="name" width={120} {...axis} axisLine={false} />
      <Tooltip cursor={{ fill: '#ffffff0a' }} content={<Tip name={name} />} />
      <Bar dataKey={dataKey} fill={HUE} maxBarSize={20} radius={[0, 4, 4, 0]} isAnimationActive={false}>
        <LabelList dataKey={dataKey} position="right" fill="#f5f3ef" fontSize={13} />
      </Bar>
    </BarChart>
  ));
}
