import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts';
import { tr, useLanguage } from '../../lib/tr';
import { ChartArea } from '../ui/ChartArea';
import { ChartTooltip } from '../ui/ChartTooltip';

/** Bar shape with rounded top corners for the weekly chart. */
function RoundedBar(props: { x?: number; y?: number; width?: number; height?: number; fill?: string; radius?: number }) {
  const { x = 0, y = 0, width = 0, height = 0, fill = 'var(--chart-accent)' } = props;
  const r = Math.min(6, width / 2, Math.max(0, height));
  if (height <= 0) return null;
  return (
    <path
      d={`M${x},${y + height} V${y + r} Q${x},${y} ${x + r},${y} H${x + width - r} Q${x + width},${y} ${x + width},${y + r} V${y + height} Z`}
      fill={fill}
    />
  );
}

/** The student's last seven days. */
export default function WeekChart({ weekly, series, onPick }: { weekly: Array<{ day: string; isToday: boolean }>; series: Array<{ key: string; label: string; color: string }>; onPick: (day: number) => void }) {
  useLanguage();
  return (
    <ChartArea name="student-dashboard-1" width="100%" height="100%">
      <BarChart data={weekly} onClick={(state) => { if (typeof state?.activeTooltipIndex === 'number') onPick(state.activeTooltipIndex); }} className="cursor-pointer" barGap={4} barCategoryGap="22%" margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis
          dataKey="day"
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 12 }}
          tickFormatter={(value: string) => {
            const point = weekly.find((p) => p.day === value);
            return point?.isToday ? `${tr(value)} · ${tr('Today')}` : tr(value);
          }}
        />
        <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12 }} allowDecimals={false} />
        <Tooltip cursor={{ fill: 'var(--chart-hover)' }} content={<ChartTooltip />} />
        {series.map(({ key, label, color }) => (
          <Bar isAnimationActive={false} key={key} dataKey={key} name={label} fill={color} shape={<RoundedBar />} maxBarSize={16} />
        ))}
      </BarChart>
    </ChartArea>
  );
}
