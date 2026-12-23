import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  ArrowRight, ArrowUpRight, BarChart3, BookOpen, CalendarClock, ChevronRight, ClipboardCheck, Clock,
  GraduationCap, IndianRupee, Megaphone, Pin, TrendingUp, UserPlus, Users, UserRoundCheck, Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getAdminDashboard, type AdminDashboardData } from '../../services/dashboardService';
import { ACTIVITY_META } from '../../lib/activityMeta';
import { NOTICE_CATEGORY_META } from '../../lib/noticeMeta';
import { cn, formatCompactINR, formatDate, formatINR, timeAgo } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { StatCard } from '../../components/ui/StatCard';
import { ChartTooltip } from '../../components/ui/ChartTooltip';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';

const PIE_COLORS = ['#10b981', '#f59e0b', '#f43f5e', '#6366f1', '#0ea5e9', '#8b5cf6'];

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

/** Admin → Dashboard: institute KPIs, fee & attendance analytics, activity feed and notices. */
export default function AdminDashboard() {
  useDocumentTitle('Admin Dashboard');
  const { user, t } = useApp();
  const { data, loading, error, refetch } = useApi<AdminDashboardData>(() => getAdminDashboard(), []);

  if (loading && !data) return <PageSkeleton cards={4} />;
  if (error || !data) {
    return (
      <Card className="p-6">
        <ErrorState title="Couldn’t load the dashboard" message={error ?? 'Please try again in a moment.'} onRetry={refetch} />
      </Card>
    );
  }

  const { stats } = data;
  const today = new Date();
  const totalAttendanceMarks = data.attendanceDonut.reduce((sum, d) => sum + d.value, 0);
  const feeTotalStudents = data.feeDistribution.reduce((sum, d) => sum + d.value, 0);
  const unpaid = stats.overdueInvoices;
  const latestFee = data.feeMonthly[data.feeMonthly.length - 1];

  return (
    <div>
      <PageHeader
        title={`${greeting()}, ${user?.name?.split(' ').slice(0, 2).join(' ') ?? 'Administrator'}`}
        description={`Here’s what’s happening at your institute today — ${today.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}.`}
        actions={
          <>
            <Link to="/admin/students?new=1"><Button icon={UserPlus} size="sm" className="sm:h-10 sm:px-4">Add student</Button></Link>
            <Link to="/admin/reports"><Button variant="outline" icon={BarChart3} size="sm" className="sm:h-10 sm:px-4">View reports</Button></Link>
          </>
        }
      />

      {/* Welcome banner */}
      <motion.section
        initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
        className="relative isolate mb-5 overflow-hidden rounded-3xl bg-gradient-to-br from-navy-950 via-brand-800 to-brand-600 p-6 text-white shadow-card-hover sm:p-7"
        aria-label="Institute overview"
      >
        <div className="pointer-events-none absolute inset-0 bg-dots opacity-30" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-saffron-400/25 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-indigo-400/25 blur-3xl" aria-hidden="true" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-saffron-200 backdrop-blur">
              <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" /> SAHI LMS · Admin Console
            </p>
            <h2 className="mt-3 font-display text-2xl font-extrabold leading-tight tracking-tight sm:text-[28px]">
              Your campus at a glance — everything in one place.
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-indigo-100/85">
              {stats.activeStudents} active students and {stats.teachers} faculty across {stats.courses} courses. You’ve collected{' '}
              <strong className="text-white">{formatINR(stats.feeCollected)}</strong> in fees ({stats.collectionRate}% of billed amount) with{' '}
              <strong className="text-saffron-200">{formatINR(stats.feePending)}</strong> still pending.
            </p>
          </div>
          <div className="grid shrink-0 grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
            {[
              { label: 'Collection rate', value: `${stats.collectionRate}%`, icon: Wallet, tone: 'bg-emerald-400/20 text-emerald-200' },
              { label: 'Attendance', value: `${stats.attendance}%`, icon: CalendarClock, tone: 'bg-sky-400/20 text-sky-200' },
              { label: 'Pending grading', value: String(stats.pendingGrading), icon: ClipboardCheck, tone: 'bg-saffron-400/25 text-saffron-100' },
              { label: 'Overdue invoices', value: String(unpaid), icon: IndianRupee, tone: 'bg-rose-400/20 text-rose-100' },
            ].map((k) => (
              <div key={k.label} className="rounded-2xl bg-white/10 px-3.5 py-3 backdrop-blur">
                <span className={cn('mb-2 flex h-8 w-8 items-center justify-center rounded-lg', k.tone)}><k.icon className="h-4 w-4" aria-hidden="true" /></span>
                <p className="font-display text-xl font-extrabold leading-none">{k.value}</p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-indigo-100/75">{k.label}</p>
              </div>
            ))}
          </div>
        </div>
      </motion.section>

      {/* KPI row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total students" value={stats.activeStudents} icon={Users} tone="indigo"
          hint={`${stats.students} active enrolments`} trend={{ value: 'Live', label: 'from student records' }}
        />
        <StatCard
          label="Faculty members" value={stats.teachers} icon={UserRoundCheck} tone="violet"
          hint="Active teaching staff" trend={{ value: `${data.classStrength.length}`, label: 'classes & programmes' }}
        />
        <StatCard
          label="Fees collected" value={stats.feeCollected} icon={Wallet} tone="emerald" formatter={(v) => formatCompactINR(v)}
          hint={`of ${formatCompactINR(stats.feeCollected + stats.feePending)} billed`} trend={{ value: `${stats.collectionRate}%`, label: 'collection rate' }}
        />
        <StatCard
          label="Average attendance" value={stats.attendance} icon={CalendarClock} tone="saffron" suffix="%"
          hint={`${totalAttendanceMarks.toLocaleString('en-IN')} attendance entries`} trend={{ value: `${totalAttendanceMarks > 0 ? Math.round((data.attendanceDonut[0].value / totalAttendanceMarks) * 100) : 0}%`, label: 'on-time present' }}
        />
      </div>

      {/* Charts row 1 */}
      <div className="mt-5 grid gap-5 xl:grid-cols-12">
        <Card className="p-5 sm:p-6 xl:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><BarChart3 className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Fee collection vs target</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">Last 6 months · collections, targets and operating expenses</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-brand-600" aria-hidden="true" /> Collected</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-saffron-400" aria-hidden="true" /> Target</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-rose-400" aria-hidden="true" /> Expenses</span>
            </div>
          </div>
          <div className="mt-5 h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.feeMonthly} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} barGap={4} barCategoryGap="22%">
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.22)" />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11 }} tickFormatter={(v: number) => formatCompactINR(v)} width={62} />
                <Tooltip cursor={{ fill: 'rgba(99,102,241,0.06)' }} content={<ChartTooltip formatter={(v) => formatINR(Number(v))} />} />
                <Bar dataKey="collected" name="Collected" fill="#4f46e5" radius={[6, 6, 0, 0]} maxBarSize={26} />
                <Bar dataKey="target" name="Target" fill="#fbbf24" radius={[6, 6, 0, 0]} maxBarSize={26} />
                <Bar dataKey="expenses" name="Expenses" fill="#fb7185" radius={[6, 6, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          {latestFee && (
            <p className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
              <strong className="text-slate-800 dark:text-slate-100">{latestFee.month}:</strong> {formatINR(latestFee.collected)} collected against a target of {formatINR(latestFee.target)} —{' '}
              {latestFee.collected >= latestFee.target ? <span className="font-bold text-emerald-700 dark:text-emerald-400">target met 🎉</span> : <span className="font-bold text-amber-600 dark:text-amber-400">{Math.round((latestFee.collected / latestFee.target) * 100)}% of target</span>}.
            </p>
          )}
        </Card>

        <Card className="p-5 sm:p-6 xl:col-span-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"><TrendingUp className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Attendance trend</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">Monthly average across all classes</p>
              </div>
            </div>
          </div>
          <div className="mt-5 h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.attendanceTrend} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="adminAttFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.22)" />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                <YAxis domain={[60, 100]} ticks={[60, 70, 80, 90, 100]} tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                <Tooltip content={<ChartTooltip formatter={(v) => `${v}%`} />} />
                <Area type="monotone" dataKey="attendance" name="Attendance" stroke="#059669" strokeWidth={2.5} fill="url(#adminAttFill)" dot={{ r: 4, fill: '#059669', stroke: '#fff', strokeWidth: 2 }} activeDot={{ r: 6 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {data.attendanceDonut.map((d) => (
              <div key={d.name} className="rounded-xl bg-slate-50 px-3 py-2.5 text-center dark:bg-slate-800/60">
                <p className="font-display text-lg font-extrabold leading-none text-slate-900 dark:text-white">{d.value.toLocaleString('en-IN')}</p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">{d.name}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Charts row 2 */}
      <div className="mt-5 grid gap-5 xl:grid-cols-12">
        {/* Attendance by class */}
        <Card className="p-5 sm:p-6 xl:col-span-5">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300"><GraduationCap className="h-[18px] w-[18px]" aria-hidden="true" /></span>
            <div>
              <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Attendance by class</h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">Average attendance % per class / programme</p>
            </div>
          </div>
          <div className="mt-4 h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.attendanceByClass} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="rgba(148,163,184,0.22)" />
                <XAxis type="number" domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickLine={false} axisLine={false} tick={{ fontSize: 11 }} tickFormatter={(v: number) => `${v}%`} />
                <YAxis type="category" dataKey="shortName" width={78} tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                <Tooltip cursor={{ fill: 'rgba(99,102,241,0.06)' }} content={<ChartTooltip formatter={(v) => `${v}%`} />} />
                <Bar dataKey="attendance" name="Attendance" radius={[0, 8, 8, 0]} maxBarSize={20}>
                  {data.attendanceByClass.map((entry, i) => (
                    <Cell key={entry.name} fill={entry.attendance >= 90 ? '#10b981' : entry.attendance >= 80 ? '#4f46e5' : entry.attendance >= 70 ? '#f59e0b' : '#f43f5e'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Fee distribution donut */}
        <Card className="p-5 sm:p-6 xl:col-span-3">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"><Wallet className="h-[18px] w-[18px]" aria-hidden="true" /></span>
            <div>
              <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Fee status</h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">Students by payment status</p>
            </div>
          </div>
          <div className="relative mx-auto mt-3 h-[180px] w-full max-w-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.feeDistribution} dataKey="value" nameKey="name" innerRadius={52} outerRadius={78} paddingAngle={3} stroke="none">
                  {data.feeDistribution.map((entry, i) => <Cell key={entry.name} aria-label={`${entry.name}: ${entry.value}`} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip content={<ChartTooltip hideLabel formatter={(v) => `${v} students`} />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-display text-2xl font-extrabold leading-none text-slate-900 dark:text-white">{feeTotalStudents}</span>
              <span className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">students</span>
            </div>
          </div>
          <ul className="mt-3 space-y-2">
            {data.feeDistribution.map((d, i) => (
              <li key={d.name} className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} aria-hidden="true" /> {d.name}
                </span>
                <span className="font-bold text-slate-800 dark:text-slate-100">{d.value} <span className="font-medium text-slate-600 dark:text-slate-400">({feeTotalStudents ? Math.round((d.value / feeTotalStudents) * 100) : 0}%)</span></span>
              </li>
            ))}
          </ul>
        </Card>

        {/* Notices */}
        <Card className="overflow-hidden xl:col-span-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300"><Megaphone className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Latest notices</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">Recently published circulars</p>
              </div>
            </div>
            <Link to="/admin/notices" className="focus-ring inline-flex items-center gap-0.5 rounded-md text-xs font-bold text-brand-600 hover:underline dark:text-brand-300">
              All <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          {data.notices.length === 0 ? (
            <EmptyState compact icon={Megaphone} title="No notices yet" description="Publish a notice to keep everyone informed." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.notices.map((n) => {
                const meta = NOTICE_CATEGORY_META[n.category];
                const Icon = meta.icon;
                return (
                  <li key={n.id} className="flex items-start gap-3 px-5 py-3.5">
                    <span className={cn('mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', meta.tile)}><Icon className="h-4 w-4" aria-hidden="true" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 text-[13px] font-bold leading-snug text-slate-800 dark:text-slate-100">
                        {n.pinned && <Pin className="h-3 w-3 shrink-0 text-saffron-500" aria-hidden="true" />}
                        <span className="line-clamp-1">{n.title}</span>
                      </p>
                      <p className="mt-1 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <Badge variant={meta.tone}>{meta.label}</Badge>
                        <span>{timeAgo(n.date)}</span>
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      {/* Activity + quick links */}
      <div className="mt-5 grid gap-5 xl:grid-cols-12">
        <Card className="overflow-hidden xl:col-span-8">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300"><Clock className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Recent activity</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">Latest actions across admissions, fees, courses and exams</p>
              </div>
            </div>
            <Badge variant="slate">Live feed</Badge>
          </div>
          {data.recentActivities.length === 0 ? (
            <EmptyState compact title="No recent activity" description="Actions taken in SAHI LMS will be recorded here." />
          ) : (
            <ol className="relative divide-y divide-slate-100 dark:divide-slate-800">
              {data.recentActivities.map((a, i) => {
                const meta = ACTIVITY_META[a.type];
                const Icon = meta.icon;
                return (
                  <motion.li
                    key={a.id}
                    initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.28, delay: i * 0.04 }}
                    className="flex items-start gap-3.5 px-5 py-3.5 sm:px-6"
                  >
                    <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', meta.tile)}><Icon className="h-4 w-4" aria-hidden="true" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-bold leading-snug text-slate-900 dark:text-white">{a.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{a.description}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">{timeAgo(a.timestamp)}</p>
                      {a.role && <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">{a.role}</p>}
                    </div>
                  </motion.li>
                );
              })}
            </ol>
          )}
        </Card>

        <div className="space-y-5 xl:col-span-4">
          {/* Class strength */}
          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"><Users className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Class strength</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">Students per class / programme</p>
              </div>
            </div>
            <ul className="mt-4 space-y-3">
              {data.classStrength.map((c, i) => {
                const max = Math.max(...data.classStrength.map((x) => x.students), 1);
                return (
                  <li key={c.name}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">{c.name}</span>
                      <span className="font-bold text-slate-500 dark:text-slate-400">{c.students}</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <motion.div
                        initial={{ width: 0 }} animate={{ width: `${(c.students / max) * 100}%` }} transition={{ duration: 0.7, delay: i * 0.05 }}
                        className="h-full rounded-full bg-gradient-to-r from-brand-600 to-indigo-400"
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>

          {/* Quick actions */}
          <Card className="p-5 sm:p-6">
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Quick actions</h2>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {[
                { to: '/admin/students?new=1', label: 'Add student', icon: UserPlus, tile: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300' },
                { to: '/admin/teachers?new=1', label: 'Add teacher', icon: UserRoundCheck, tile: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300' },
                { to: '/admin/courses', label: 'Manage courses', icon: BookOpen, tile: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300' },
                { to: '/admin/finance', label: 'Collect fees', icon: Wallet, tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
                { to: '/admin/exams', label: 'Schedule exam', icon: ClipboardCheck, tile: 'bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300' },
                { to: '/admin/notices', label: 'Post notice', icon: Megaphone, tile: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300' },
              ].map((q) => (
                <Link
                  key={q.to} to={q.to}
                  className="focus-ring group flex items-center gap-2.5 rounded-2xl border border-slate-100 bg-slate-50/60 px-3 py-3 transition hover:border-brand-300 hover:bg-white hover:shadow-card dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-brand-500/50 dark:hover:bg-slate-800"
                >
                  <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', q.tile)}><q.icon className="h-4 w-4" aria-hidden="true" /></span>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{q.label}</span>
                  <ArrowUpRight className="ml-auto h-3.5 w-3.5 text-slate-300 transition group-hover:text-brand-500" aria-hidden="true" />
                </Link>
              ))}
            </div>
            <Link to="/admin/reports" className="focus-ring mt-3 inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:underline dark:text-brand-300">
              Explore reports & analytics <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
