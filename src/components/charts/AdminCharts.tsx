import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, Tooltip, XAxis, YAxis } from 'recharts';
import type { AdminFigures } from '../../lib/realFigures';
import { formatCompactINR, formatINR } from '../../lib/utils';
import { tr, useLanguage } from '../../lib/tr';
import { ChartArea } from '../ui/ChartArea';
import { ChartTooltip } from '../ui/ChartTooltip';

/** The dashboard charts, in a file of their own so the page can show its figures before they load. */
export function FeesChart({ months, series, onPick }: { months: object[]; series: Array<{ key: string; label: string; color: string }>; onPick: (month: string) => void }) {
  useLanguage();
  return (
    <ChartArea name="admin-admindashboard-1" width="100%" height="100%">
      <BarChart data={months} className="cursor-pointer" onClick={(state) => { if (state?.activeLabel) onPick(String(state.activeLabel)); }} margin={{ top: 8, right: 4, left: -8, bottom: 0 }} barGap={3} barCategoryGap="16%">
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey="month" tickFormatter={(m: string) => tr(m)} tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
        <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12 }} tickFormatter={(v: number) => formatCompactINR(v)} width={64} />
        <Tooltip cursor={{ fill: 'var(--chart-hover)' }} content={<ChartTooltip formatter={(v) => formatINR(Number(v))} />} />
        {series.map(({ key, label, color }) => (
          <Bar isAnimationActive={false} key={key} dataKey={key} name={label} fill={color} radius={[5, 5, 0, 0]} maxBarSize={26} />
        ))}
      </BarChart>
    </ChartArea>
  );
}

export function AttendanceTrend({ data, floor }: { data: AdminFigures['attendance']; floor: number }) {
  useLanguage();
  return (
    <ChartArea name="admin-admindashboard-2" width="100%" height="100%" minHeight={240}>
      <AreaChart data={data} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id="adminAttFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-accent)" stopOpacity={0.2} />
            <stop offset="100%" stopColor="var(--chart-accent)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey="month" tickFormatter={(m: string) => tr(m)} tickLine={false} axisLine={false} tick={{ fontSize: 12 }} padding={{ left: 12, right: 12 }} />
        <YAxis domain={[floor, 100]} tickLine={false} axisLine={false} tick={{ fontSize: 12 }} tickFormatter={(v: number) => `${v}%`} />
        <Tooltip content={<ChartTooltip formatter={(v) => `${v}%`} />} />
        <Area isAnimationActive={false} type="monotone" dataKey="attendance" name={tr('Attendance')} stroke="var(--chart-accent)" strokeWidth={2.5} fill="url(#adminAttFill)" dot={{ r: 4, fill: 'var(--chart-accent)', strokeWidth: 0 }} activeDot={{ r: 6 }} />
      </AreaChart>
    </ChartArea>
  );
}

export function FeeStatusChart({ data, colors }: { data: Array<{ name: string; value: number }>; colors: string[] }) {
  useLanguage();
  return (
    <ChartArea name="admin-admindashboard-3" width="100%" height="100%">
      <PieChart>
        <Pie isAnimationActive={false} data={data.filter((d) => d.value > 0)} dataKey="value" nameKey="name" innerRadius={70} outerRadius={94} paddingAngle={3} cornerRadius={5} stroke="none">
          {data.map((entry, i) => entry.value > 0 && <Cell key={entry.name} aria-label={`${tr(entry.name)}: ${entry.value}`} fill={colors[i % colors.length]} />)}
        </Pie>
        <Tooltip content={<ChartTooltip hideLabel formatter={(v) => `${v} ${tr('students')}`} />} />
      </PieChart>
    </ChartArea>
  );
}
