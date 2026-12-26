import { Bar, BarChart, CartesianGrid, Legend, Tooltip, XAxis, YAxis } from 'recharts';
import { tr, useLanguage } from '../../lib/tr';
import { ChartArea } from '../ui/ChartArea';
import { ChartTooltip } from '../ui/ChartTooltip';

/** Submissions received and work graded over the last seven days. */
export default function GradingChart({ data }: { data: object[] }) {
  useLanguage();
  return (
    <ChartArea name="teacher-dashboard-1" width="100%" height="100%">
      <BarChart data={data} margin={{ top: 8, right: 8, left: -22, bottom: 0 }} barGap={4} barCategoryGap="26%">
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey="day" tickFormatter={(d: string) => tr(d)} tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
        <Tooltip cursor={{ fill: 'var(--chart-hover)' }} content={<ChartTooltip />} />
        <Legend wrapperStyle={{ fontSize: 12, fontWeight: 500 }} iconType="circle" iconSize={8} />
        <Bar isAnimationActive={false} dataKey="submissions" name={tr('Submitted')} fill="var(--chart-sky)" radius={[6, 6, 0, 0]} maxBarSize={24} />
        <Bar isAnimationActive={false} dataKey="graded" name={tr('Graded')} fill="var(--chart-emerald)" radius={[6, 6, 0, 0]} maxBarSize={24} />
      </BarChart>
    </ChartArea>
  );
}
