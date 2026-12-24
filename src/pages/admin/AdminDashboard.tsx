import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  ArrowUpRight, BarChart3, BookOpen, CalendarClock, ChevronRight, ClipboardCheck, IndianRupee, Megaphone, Pin,
  UserPlus, Users, UserRoundCheck, Wallet,
} from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { ACTIVITY_META } from '../../lib/activityMeta';
import { NOTICE_CATEGORY_META } from '../../lib/noticeMeta';
import { getAdminFigures, type AdminFigures } from '../../lib/realFigures';
import { cn, formatCompactINR, formatINR, timeAgo } from '../../lib/utils';
import { Card, CardHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { MoreLink } from '../../components/ui/MoreLink';
import { SeriesToggle } from '../../components/ui/SeriesToggle';
import { StatCard } from '../../components/ui/StatCard';
import { ChartTooltip } from '../../components/ui/ChartTooltip';
import { DashboardSkeleton } from '../../components/ui/PageSkeleton';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import { tr, dateLocale, useLanguage } from '../../lib/tr';

const FEE_SERIES = [
  { key: 'collected', label: 'Collected', color: 'var(--chart-accent)' },
  { key: 'billed', label: 'Billed', color: 'var(--chart-neutral)' },
  { key: 'expenses', label: 'Expenses', color: 'var(--chart-rose)' },
];
const PIE_COLORS = ['var(--chart-emerald)', 'var(--chart-amber)', 'var(--chart-rose)'];

/** Admin → Dashboard: what needs action first, then fees, attendance, classes and recent changes. */
export default function AdminDashboard() {
  useLanguage();
  useDocumentTitle('Admin Dashboard');
  const navigate = useNavigate();
  const [hiddenSeries, setHiddenSeries] = useState<string[]>([]);
  const [span, setSpan] = useState(6);
  const [activeMonth, setActiveMonth] = useState<string | null>(null);
  const { data, loading, error, refetch } = useApi<AdminFigures>(() => getAdminFigures(), []);

  if (loading && !data) return <DashboardSkeleton wide />;
  if (error || !data) {
    return (
      <Card className="p-6">
        <ErrorState title={tr('Couldn’t load the dashboard')} message={error ?? tr('Please try again in a moment.')} onRetry={refetch} />
      </Card>
    );
  }

  const { stats, attendanceDonut, feeDistribution, recentActivities, notices } = data.dashboard;
  const today = new Date();
  const marks = attendanceDonut.reduce((sum, d) => sum + d.value, 0);
  const feeStudents = feeDistribution.reduce((sum, d) => sum + d.value, 0);
  const months = data.months.slice(-span);
  const month = months.find((m) => m.month === activeMonth) ?? months[months.length - 1];
  const hasFees = months.some((m) => m.collected || m.billed || m.expenses);
  const quietMonths = months.filter((m) => !m.collected && !m.billed && !m.expenses).map((m) => tr(m.month));
  const lowest = Math.min(100, ...data.attendance.map((p) => p.attendance));
  const floor = Math.max(0, Math.min(60, Math.floor(lowest / 10) * 10));

  return (
    <div>
      <PageHeader
        title={tr('Dashboard')}
        description={today.toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        actions={
          <>
            <Button variant="outline" icon={BarChart3} onClick={() => navigate('/admin/reports')}>{tr('View reports')}</Button>
            <Button icon={UserPlus} onClick={() => navigate('/admin/students?new=1')}>{tr('Add student')}</Button>
          </>
        }
      />

      <div className="space-y-5 lg:space-y-6">
        {/* Needs action */}
        <section className="paper rounded-2xl p-5 sm:p-7" aria-labelledby="attention-title">
          <h2 id="attention-title" className="text-[22px] font-semibold leading-tight tracking-[-0.018em] text-slate-900 dark:text-white">{tr('Needs your attention')}</h2>
          <p className="mt-1.5 text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">{tr('{0} collected so far, {1}% of the billed amount.', formatINR(stats.feeCollected), stats.collectionRate)}</p>
          <ul className="mt-5 grid gap-px overflow-hidden rounded-xl border border-[color:var(--hairline)] bg-[color:var(--hairline)] sm:grid-cols-3">
            {[
              { label: tr('Fees pending'), value: formatCompactINR(stats.feePending), to: '/admin/finance' },
              { label: tr('Overdue invoices'), value: String(stats.overdueInvoices), to: '/admin/finance' },
              { label: tr('Submissions to grade'), value: String(stats.pendingGrading), to: '/admin/reports' },
            ].map((k) => (
              <li key={k.label} className="bg-white dark:bg-slate-900">
                <Link to={k.to} className="focus-ring group flex h-full items-end justify-between gap-3 px-5 py-4 transition-colors hover:bg-brand-50 active:bg-brand-100 dark:hover:bg-slate-800 dark:active:bg-slate-700">
                  <span className="min-w-0">
                    <span className="block text-sm text-slate-600 dark:text-slate-300">{k.label}</span>
                    <span className="mt-1.5 block text-[32px] font-semibold leading-none tracking-[-0.025em] tabular-nums text-slate-900 dark:text-white">{k.value}</span>
                  </span>
                  <ChevronRight className="mb-1 h-5 w-5 shrink-0 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-600 motion-reduce:transform-none dark:text-slate-400 dark:group-hover:text-brand-300" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* Key figures */}
        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 lg:gap-5 xl:grid-cols-4">
          <StatCard onClick={() => navigate('/admin/students')} label={tr('Total students')} value={stats.activeStudents} icon={Users} hint={tr('Active on the rolls')} />
          <StatCard onClick={() => navigate('/admin/teachers')} label={tr('Faculty members')} value={stats.teachers} icon={UserRoundCheck} hint={tr('Active teaching staff')} />
          <StatCard onClick={() => navigate('/admin/courses')} label={tr('Courses')} value={stats.courses} icon={BookOpen} trend={{ value: String(data.classes.length), label: tr('classes & programmes') }} />
          <StatCard
            onClick={() => navigate('/admin/reports')} label={tr('Average attendance')} value={stats.attendance} icon={CalendarClock} suffix="%"
            hint={tr('{0} attendance entries', marks.toLocaleString('en-IN'))}
          />
        </div>

        {/* Fees lead, attendance supports */}
        <div className="grid gap-5 lg:gap-6 xl:grid-cols-12">
          <Card className="flex flex-col p-5 sm:p-7 xl:col-span-8">
            <CardHeader
              title={tr('Fees collected and billed')} subtitle={tr('Counted from saved payments, invoices and expenses')}
              action={
                <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800" role="group" aria-label={tr('Chart period')}>
                  {[3, 6].map((count) => (
                    <button key={count} type="button" aria-pressed={span === count} onClick={() => setSpan(count)} className={cn('focus-ring h-8 rounded-lg px-3 text-[13px] font-medium transition', span === count ? 'bg-white text-slate-900 shadow-card dark:bg-slate-700 dark:text-white' : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white')}>{tr('{0} months', count)}</button>
                  ))}
                </div>
              }
            />
            {hasFees ? (
              <>
                <div className="mt-6 h-[300px] w-full 2xl:h-[340px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={months} className="cursor-pointer" onClick={(state) => { if (state?.activeLabel) setActiveMonth(String(state.activeLabel)); }} margin={{ top: 8, right: 4, left: -8, bottom: 0 }} barGap={3} barCategoryGap="16%">
                      <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                      <XAxis dataKey="month" tickFormatter={(m: string) => tr(m)} tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
                      <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12 }} tickFormatter={(v: number) => formatCompactINR(v)} width={64} />
                      <Tooltip cursor={{ fill: 'var(--chart-hover)' }} content={<ChartTooltip formatter={(v) => formatINR(Number(v))} />} />
                      {FEE_SERIES.filter(({ key }) => !hiddenSeries.includes(key)).map(({ key, label, color }) => (
                        <Bar key={key} dataKey={key} name={label} fill={color} radius={[5, 5, 0, 0]} maxBarSize={26} />
                      ))}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <SeriesToggle className="mt-4" series={FEE_SERIES} hidden={hiddenSeries} onChange={setHiddenSeries} />
                <div className="mt-4 border-t border-slate-100 pt-4 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">
                  {month && <p aria-live="polite"><strong className="font-semibold text-slate-900 dark:text-white">{tr(month.month)}:</strong>{' '}{tr('{0} collected, {1} billed, {2} spent.', formatINR(month.collected), formatINR(month.billed), formatINR(month.expenses))}</p>}
                  {quietMonths.length > 0 && <p>{tr('Nothing recorded in {0}.', quietMonths.join(', '))}</p>}
                </div>
              </>
            ) : (
              <EmptyState compact icon={IndianRupee} title={tr('No fee records yet')} description={tr('Payments, invoices and expenses will appear here once they are saved.')} />
            )}
          </Card>

          <Card className="flex flex-col p-5 sm:p-7 xl:col-span-4">
            <CardHeader title={tr('Attendance trend')} subtitle={tr('Monthly average, all classes')} action={<MoreLink to="/admin/reports">{tr('View reports')}</MoreLink>} />
            {data.attendance.length === 0 ? (
              <EmptyState compact icon={CalendarClock} title={tr('No attendance yet')} description={tr('The trend starts after the first register is saved.')} className="flex-1" />
            ) : (
              <>
                <div className="mt-6 min-h-[240px] w-full flex-1">
                  <ResponsiveContainer width="100%" height="100%" minHeight={240}>
                    <AreaChart data={data.attendance} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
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
                      <Area type="monotone" dataKey="attendance" name={tr('Attendance')} stroke="var(--chart-accent)" strokeWidth={2.5} fill="url(#adminAttFill)" dot={{ r: 4, fill: 'var(--chart-accent)', strokeWidth: 0 }} activeDot={{ r: 6 }} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <p className="mt-3 text-[13px] text-slate-600 dark:text-slate-300">{tr('Records start in {0}.', tr(data.attendance[0].month))}</p>
              </>
            )}
            <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              {attendanceDonut.map((d) => (
                <div key={d.name} className="flex flex-col-reverse">
                  <dt className="mt-1 text-[13px] text-slate-600 dark:text-slate-300">{tr(d.name)}</dt>
                  <dd className="text-xl font-semibold leading-none tracking-tight tabular-nums text-slate-900 dark:text-white">{d.value.toLocaleString('en-IN')}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>

        {/* Every class, with fee status beside it */}
        <div className="grid gap-5 lg:gap-6 xl:grid-cols-12">
          <Card className="p-5 sm:p-7 xl:col-span-8">
            <CardHeader title={tr('Class strength and attendance')} subtitle={tr('Active students and average attendance. Select a class to see its students.')} />
            {data.classes.length === 0 ? (
              <EmptyState compact icon={Users} title={tr('No students yet')} description={tr('Classes appear here after the first admission.')} />
            ) : (
              <ul className="mt-4 grid gap-x-10 md:grid-cols-2">
                {data.classes.map((c) => (
                  <li key={c.name} className="border-b border-slate-100 dark:border-slate-800">
                    <Link to={`/admin/students?class=${encodeURIComponent(c.name)}`} className="focus-ring group -mx-2 grid min-h-[48px] grid-cols-[minmax(0,1fr)_auto_64px_44px] items-center gap-3 rounded-xl px-2 py-1.5 transition-colors hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-slate-800/60 dark:active:bg-slate-800">
                      <span className="text-sm font-medium leading-snug text-slate-900 dark:text-white">{c.name}</span>
                      <span className="inline-flex items-center gap-1 text-[13px] tabular-nums text-slate-600 dark:text-slate-300"><Users className="h-3.5 w-3.5" aria-hidden="true" />{c.students}<span className="sr-only">{' '}{tr('students')}</span></span>
                      <span className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700" aria-hidden="true">
                        <span className={cn('block h-full rounded-full', (c.attendance ?? 0) >= 75 ? 'bg-brand-500' : 'bg-rose-500')} style={{ width: `${c.attendance ?? 0}%` }} />
                      </span>
                      <span className="text-right text-sm font-semibold tabular-nums text-slate-900 dark:text-white">{c.attendance === null ? '—' : `${c.attendance}%`}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="flex flex-col p-5 sm:p-7 xl:col-span-4">
            <CardHeader title={tr('Fee status')} subtitle={tr('Students by payment status')} action={<MoreLink to="/admin/finance">{tr('Finance')}</MoreLink>} />
            {feeStudents === 0 ? (
              <EmptyState compact icon={Wallet} title={tr('No students yet')} className="flex-1" />
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-6 sm:flex-row sm:justify-around xl:flex-col xl:justify-center">
                <div className="relative mt-5 h-[200px] w-[200px] shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={feeDistribution.filter((d) => d.value > 0)} dataKey="value" nameKey="name" innerRadius={70} outerRadius={94} paddingAngle={3} cornerRadius={5} stroke="none">
                        {feeDistribution.map((entry, i) => entry.value > 0 && <Cell key={entry.name} aria-label={`${tr(entry.name)}: ${entry.value}`} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                      </Pie>
                      <Tooltip content={<ChartTooltip hideLabel formatter={(v) => `${v} ${tr('students')}`} />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-[34px] font-semibold leading-none tracking-[-0.025em] tabular-nums text-slate-900 dark:text-white">{feeStudents}</span>
                    <span className="mt-1 text-[13px] text-slate-600 dark:text-slate-300">{tr('students')}</span>
                  </div>
                </div>
                <ul className="w-full max-w-[280px] divide-y divide-slate-100 dark:divide-slate-800">
                  {feeDistribution.map((d, i) => (
                    <li key={d.name} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                      <span className="inline-flex items-center gap-2.5 text-slate-700 dark:text-slate-200">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} aria-hidden="true" /> {tr(d.name)}
                      </span>
                      <span className="font-semibold tabular-nums text-slate-900 dark:text-white">{d.value} <span className="font-normal text-slate-600 dark:text-slate-300">({Math.round((d.value / feeStudents) * 100)}%)</span></span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        </div>

        {/* What changed */}
        <div className="grid items-start gap-5 lg:gap-6 xl:grid-cols-12">
          <Card className="overflow-hidden pb-2 xl:col-span-7">
            <CardHeader className="px-5 pt-5 sm:px-6 sm:pt-6" title={tr('Recent activity')} subtitle={tr('Latest actions across admissions, fees, courses and exams')} />
            {recentActivities.length === 0 ? (
              <EmptyState compact title={tr('No recent activity')} description={tr('Actions taken in SAHI LMS will be recorded here.')} />
            ) : (
              <ol className="relative mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                {recentActivities.map((a, i) => {
                  const meta = ACTIVITY_META[a.type];
                  const Icon = meta.icon;
                  return (
                    <motion.li
                      key={a.id}
                      initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.28, delay: i * 0.04 }}
                      className="flex items-start gap-4 px-5 py-4 sm:px-6"
                    >
                      <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', meta.tile)}><Icon className="h-4 w-4" aria-hidden="true" /></span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold leading-snug text-slate-900 dark:text-white">{a.title}</p>
                        <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-300">{a.description}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{timeAgo(a.timestamp)}</p>
                        {a.role && <p className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">{tr(a.role.charAt(0).toUpperCase() + a.role.slice(1))}</p>}
                      </div>
                    </motion.li>
                  );
                })}
              </ol>
            )}
          </Card>

          <div className="space-y-5 lg:space-y-6 xl:col-span-5">
            <Card className="overflow-hidden pb-2">
              <CardHeader className="px-5 pt-5 sm:px-6 sm:pt-6" title={tr('Latest notices')} subtitle={tr('Recently published circulars')} action={<MoreLink to="/admin/notices">{tr('All')}</MoreLink>} />
              {notices.length === 0 ? (
                <EmptyState compact icon={Megaphone} title={tr('No notices yet')} description={tr('Publish a notice to keep everyone informed.')} />
              ) : (
                <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                  {notices.map((n) => {
                    const meta = NOTICE_CATEGORY_META[n.category];
                    const Icon = meta.icon;
                    return (
                      <li key={n.id} className="flex items-start gap-3 px-5 py-3.5 sm:px-6">
                        <span className={cn('mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', meta.tile)}><Icon className="h-4 w-4" aria-hidden="true" /></span>
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-1.5 text-sm font-semibold leading-snug text-slate-800 dark:text-slate-100">
                            {n.pinned && <Pin className="h-3 w-3 shrink-0 text-saffron-500" aria-hidden="true" />}
                            <span className="line-clamp-1">{n.title}</span>
                          </p>
                          <p className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-300">
                            <Badge variant={meta.tone}>{tr(meta.label)}</Badge>
                            <span>{timeAgo(n.date)}</span>
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>

            <Card className="p-5 sm:p-6">
              <CardHeader title={tr('Quick actions')} action={<MoreLink to="/admin/reports">{tr('Open reports')}</MoreLink>} />
              <div className="mt-4 grid grid-cols-2 gap-2">
                {[
                  { to: '/admin/students?new=1', label: tr('Add student'), icon: UserPlus },
                  { to: '/admin/teachers?new=1', label: tr('Add teacher'), icon: UserRoundCheck },
                  { to: '/admin/courses', label: tr('Courses'), icon: BookOpen },
                  { to: '/admin/finance', label: tr('Collect fees'), icon: Wallet },
                  { to: '/admin/exams', label: tr('Exams'), icon: ClipboardCheck },
                  { to: '/admin/notices', label: tr('Post notice'), icon: Megaphone },
                ].map((q) => (
                  <Link
                    key={q.to} to={q.to}
                    className="focus-ring group flex items-center gap-2 min-h-[48px] rounded-xl bg-slate-100/70 px-3 py-2 transition hover:bg-slate-200/70 active:scale-[0.98] motion-reduce:active:scale-100 dark:bg-slate-800/60 dark:hover:bg-slate-800"
                  >
                    <q.icon className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-300" aria-hidden="true" />
                    <span className="text-[13px] font-medium leading-snug text-slate-800 dark:text-slate-200">{tr(q.label)}</span>
                    <ArrowUpRight className="ml-auto h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
