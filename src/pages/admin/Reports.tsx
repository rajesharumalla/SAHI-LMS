import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, PolarAngleAxis, PolarGrid,
  PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  BarChart3, BookOpen, Building2, CalendarCheck, Download, FileText, GraduationCap, PieChart as PieIcon,
  RefreshCw, TrendingUp, Users, Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getAdminDashboard, type AdminDashboardData } from '../../services/dashboardService';
import { getExamPerformance } from '../../services/examService';
import { listStudents } from '../../services/studentService';
import { listTeachers } from '../../services/teacherService';
import {
  cn, downloadMockPdf, downloadTextFile, formatCompactINR, formatDate, formatINR, getAcademicYear,
} from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ChartTooltip } from '../../components/ui/ChartTooltip';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { ErrorState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';

const PIE_COLORS = ['#10b981', '#f59e0b', '#f43f5e', '#6366f1', '#0ea5e9', '#8b5cf6', '#14b8a6', '#fb7185'];

const NAVY = '#4f46e5';

type ReportSection = 'overview' | 'academic' | 'attendance' | 'finance' | 'faculty';

interface ReportBundle {
  dashboard: AdminDashboardData;
  exams: Array<{ subject: string; average: number; highest: number; students: number }>;
  gpaDistribution: Array<{ band: string; students: number }>;
  classStrength: Array<{ name: string; students: number; attendance: number }>;
  feeStatus: Array<{ name: string; value: number }>;
  genderSplit: Array<{ name: string; value: number }>;
  departments: Array<{ name: string; faculty: number }>;
  topStudents: Array<{ name: string; rollNo: string; className: string; gpa: number; attendance: number; avatarColor: string }>;
  totals: { students: number; teachers: number; courses: number; collected: number; outstanding: number; collectionRate: number; avgAttendance: number };
}

function buildCsv(headers: string[], rows: Array<Array<string | number>>): string {
  const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  return [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
}

/** Admin → Reports: cross-cutting analytics with chart visualisations and CSV / mock-PDF exports. */
export default function AdminReports() {
  useDocumentTitle('Reports & Analytics');
  const { toast } = useApp();
  const [section, setSection] = useState<ReportSection>('overview');

  const { data, loading, error, refetch } = useApi<ReportBundle>(async () => {
    const [dashboard, exams, studentPage, teacherPage] = await Promise.all([
      getAdminDashboard(),
      getExamPerformance(),
      listStudents({ pageSize: 500, sortBy: 'gpa', sortDir: 'desc' }),
      listTeachers({ pageSize: 200 }),
    ]);
    const students = studentPage.data;
    const teachers = teacherPage.data;

    const bands: Array<{ label: string; min: number; max: number }> = [
      { label: '9.0 – 10.0', min: 9, max: 10.01 },
      { label: '8.0 – 8.9', min: 8, max: 9 },
      { label: '7.0 – 7.9', min: 7, max: 8 },
      { label: '6.0 – 6.9', min: 6, max: 7 },
      { label: 'Below 6.0', min: 0, max: 6 },
    ];
    const gpaDistribution = bands.map((b) => ({ band: b.label, students: students.filter((s) => s.gpa >= b.min && s.gpa < b.max).length }));

    const classNames = Array.from(new Set(students.map((s) => s.classSection))).sort();
    const classStrength = classNames.map((name) => {
      const list = students.filter((s) => s.classSection === name);
      const avgAtt = list.length ? Math.round(list.reduce((sum, s) => sum + s.attendancePercent, 0) / list.length) : 0;
      return { name: name.replace('Class ', 'Cl. '), students: list.length, attendance: avgAtt };
    });

    const feeNames: Array<{ key: string; label: string }> = [
      { key: 'paid', label: 'Paid in full' }, { key: 'partial', label: 'Partially paid' }, { key: 'due', label: 'Unpaid / due' },
    ];
    const feeStatus = feeNames.map((f) => ({ name: f.label, value: students.filter((s) => s.feeStatus === f.key).length })).filter((f) => f.value > 0);

    const genderSplit = ['Male', 'Female', 'Other']
      .map((g) => ({ name: g, value: students.filter((s) => s.gender === g).length }))
      .filter((g) => g.value > 0);

    const deptMap = new Map<string, number>();
    teachers.forEach((tc) => deptMap.set(tc.department, (deptMap.get(tc.department) ?? 0) + 1));
    const departments = Array.from(deptMap.entries()).map(([name, faculty]) => ({ name, faculty })).sort((a, b) => b.faculty - a.faculty);

    const topStudents = students
      .filter((s) => s.status === 'active')
      .slice(0, 8)
      .map((s) => ({ name: s.name, rollNo: s.rollNo, className: s.classSection, gpa: s.gpa, attendance: s.attendancePercent, avatarColor: s.avatarColor }));

    const dashboardStats = dashboard.stats;
    const totals = {
      students: students.length, teachers: teachers.length, courses: dashboardStats.courses,
      collected: dashboardStats.feeCollected, outstanding: dashboardStats.feePending, collectionRate: dashboardStats.collectionRate,
      avgAttendance: dashboardStats.attendance,
    };

    return { dashboard, exams, gpaDistribution, classStrength, feeStatus, genderSplit, departments, topStudents, totals };
  }, []);

  const report = data;

  const classes = useMemo(() => report?.classStrength.map((c) => c.name.replace('Cl. ', 'Class ')) ?? [], [report]);

  const doExportCsv = () => {
    if (!report) return;
    let filename = 'sahilms-report.csv';
    let csv = '';
    if (section === 'overview') {
      filename = 'sahilms-institute-overview.csv';
      csv = buildCsv(['Metric', 'Value'], [
        ['Total students', report.totals.students], ['Faculty members', report.totals.teachers], ['Active courses', report.totals.courses],
        ['Fees collected (INR)', report.totals.collected], ['Fees outstanding (INR)', report.totals.outstanding],
        ['Collection rate (%)', report.totals.collectionRate], ['Average attendance (%)', report.totals.avgAttendance],
      ]);
    } else if (section === 'academic') {
      filename = 'sahilms-academic-performance.csv';
      const rows: Array<Array<string | number>> = [
        ...report.exams.map((e) => ['Exam performance', e.subject, `Avg ${e.average}%`, `Highest ${e.highest}%`, `${e.students} students`]),
        ...report.gpaDistribution.map((g) => ['GPA distribution', g.band, `${g.students} students`, '', '']),
      ];
      csv = buildCsv(['Section', 'Subject / Band', 'Metric', 'Detail', 'Notes'], rows);
    } else if (section === 'attendance') {
      filename = 'sahilms-attendance-report.csv';
      const rows: Array<Array<string | number>> = [
        ...report.dashboard.attendanceByClass.map((c) => [c.name, `${c.attendance}%`, c.students, '']),
        ...report.dashboard.attendanceTrend.map((t) => [`Month: ${t.month}`, `${t.attendance}%`, '', 'Monthly average']),
      ];
      csv = buildCsv(['Class / Month', 'Attendance %', 'Students', 'Notes'], rows);
    } else if (section === 'finance') {
      filename = 'sahilms-finance-report.csv';
      const rows: Array<Array<string | number>> = [
        ...report.dashboard.feeMonthly.map((m) => [m.month, m.collected, m.target, m.expenses]),
        ['TOTAL', report.totals.collected, '', ''],
      ];
      csv = buildCsv(['Month', 'Collected (INR)', 'Target (INR)', 'Expenses (INR)'], rows);
    } else {
      filename = 'sahilms-faculty-report.csv';
      csv = buildCsv(['Department', 'Faculty count'], report.departments.map((d) => [d.name, d.faculty]));
    }
    downloadTextFile(filename, csv);
    toast('Report exported as CSV', { description: `${filename} has been downloaded.`, variant: 'success' });
  };

  const doExportPdf = () => {
    if (!report) return;
    const lines: string[] = [];
    const titleMap: Record<ReportSection, string> = {
      overview: 'Institute Overview Report', academic: 'Academic Performance Report', attendance: 'Attendance Report',
      finance: 'Fee Collection & Finance Report', faculty: 'Faculty Report',
    };
    lines.push(`Academic Year: ${getAcademicYear()}`, `Generated on: ${formatDate(new Date())}`, '');
    if (section === 'overview') {
      lines.push(`Total students: ${report.totals.students}`, `Faculty members: ${report.totals.teachers}`, `Active courses: ${report.totals.courses}`,
        `Fees collected: Rs. ${report.totals.collected.toLocaleString('en-IN')}`, `Fees outstanding: Rs. ${report.totals.outstanding.toLocaleString('en-IN')}`,
        `Collection rate: ${report.totals.collectionRate}%`, `Average attendance: ${report.totals.avgAttendance}%`, '', 'CLASS STRENGTH',
        ...report.classStrength.map((c) => `- ${c.name}: ${c.students} students, ${c.attendance}% average attendance`));
    } else if (section === 'academic') {
      lines.push('EXAM PERFORMANCE BY SUBJECT', ...report.exams.map((e) => `- ${e.subject}: average ${e.average}%, highest ${e.highest}%, ${e.students} students`), '', 'GPA DISTRIBUTION',
        ...report.gpaDistribution.map((g) => `- ${g.band}: ${g.students} students`), '', 'TOP PERFORMERS',
        ...report.topStudents.map((s) => `- ${s.name} (${s.rollNo}, ${s.className}): GPA ${s.gpa.toFixed(1)}, attendance ${s.attendance}%`));
    } else if (section === 'attendance') {
      lines.push('ATTENDANCE BY CLASS', ...report.dashboard.attendanceByClass.map((c) => `- ${c.name}: ${c.attendance}% (${c.students} students)`), '', 'MONTHLY ATTENDANCE TREND',
        ...report.dashboard.attendanceTrend.map((t) => `- ${t.month}: ${t.attendance}%`));
    } else if (section === 'finance') {
      lines.push('FEE COLLECTION VS TARGET VS EXPENSES', ...report.dashboard.feeMonthly.map((m) => `- ${m.month}: collected Rs. ${m.collected.toLocaleString('en-IN')}, target Rs. ${m.target.toLocaleString('en-IN')}, expenses Rs. ${m.expenses.toLocaleString('en-IN')}`),
        '', `Total collected: Rs. ${report.totals.collected.toLocaleString('en-IN')}`, `Outstanding: Rs. ${report.totals.outstanding.toLocaleString('en-IN')}`, `Collection rate: ${report.totals.collectionRate}%`);
    } else {
      lines.push('FACULTY BY DEPARTMENT', ...report.departments.map((d) => `- ${d.name}: ${d.faculty} faculty members`));
    }
    lines.push('', 'This is a mock report generated by SAHI LMS for demonstration purposes.');
    downloadMockPdf(`sahilms-${section}-report.pdf`, titleMap[section], lines);
    toast('Report downloaded as PDF', { description: `${titleMap[section]} was saved as a mock PDF.`, variant: 'success' });
  };

  if (loading && !report) return <PageSkeleton cards={4} />;
  if (error || !report) {
    return (
      <Card className="p-6">
        <ErrorState title="Couldn’t load reports" message={error ?? 'Please try again in a moment.'} onRetry={refetch} />
      </Card>
    );
  }

  const { dashboard, totals } = report;
  const latestFee = dashboard.feeMonthly[dashboard.feeMonthly.length - 1];

  const sections: Array<{ id: ReportSection; label: string }> = [
    { id: 'overview', label: 'Institute overview' },
    { id: 'academic', label: 'Academic performance' },
    { id: 'attendance', label: 'Attendance' },
    { id: 'finance', label: 'Finance' },
    { id: 'faculty', label: 'Faculty' },
  ];

  return (
    <div>
      <PageHeader
        title="Reports & Analytics"
        description={`Consolidated insights across academics, attendance, finance and faculty for ${getAcademicYear()}.`}
        actions={
          <>
            <Button variant="outline" size="sm" icon={FileText} onClick={doExportPdf}>Export PDF</Button>
            <Button size="sm" icon={Download} onClick={doExportCsv}>Export CSV</Button>
          </>
        }
      />

      {/* Report selector */}
      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Choose report section">
          {sections.map((s) => (
            <button
              key={s.id} type="button" onClick={() => setSection(s.id)} aria-pressed={section === s.id}
              className={cn(
                'focus-ring rounded-full px-3.5 py-2 text-xs font-bold transition',
                section === s.id ? 'bg-brand-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700',
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          {loading && <RefreshCw className="h-3.5 w-3.5 animate-spin text-brand-500" aria-hidden="true" />}
          <Badge variant="indigo" icon={CalendarCheck}>{getAcademicYear()}</Badge>
        </div>
      </Card>

      {/* ------------------------------- Overview -------------------------------- */}
      {section === 'overview' && (
        <motion.div key="overview" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="mt-5 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: 'Total students', value: String(totals.students), sub: `${dashboard.classStrength.length} classes`, icon: Users, tile: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300' },
              { label: 'Faculty members', value: String(totals.teachers), sub: `${report.departments.length} departments`, icon: GraduationCap, tile: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300' },
              { label: 'Fees collected', value: formatCompactINR(totals.collected), sub: `${totals.collectionRate}% of billed amount`, icon: Wallet, tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
              { label: 'Average attendance', value: `${totals.avgAttendance}%`, sub: `${totals.courses} active courses`, icon: CalendarCheck, tile: 'bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300' },
            ].map((s) => (
              <Card key={s.label} className="flex items-center gap-4 p-5">
                <span className={cn('icon-tile', s.tile)}><s.icon className="h-5 w-5" aria-hidden="true" /></span>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">{s.label}</p>
                  <p className="mt-0.5 font-display text-2xl font-extrabold leading-none text-slate-900 dark:text-white">{s.value}</p>
                  <p className="mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400">{s.sub}</p>
                </div>
              </Card>
            ))}
          </div>

          <div className="grid gap-5 xl:grid-cols-12">
            <Card className="p-5 sm:p-6 xl:col-span-7">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><BarChart3 className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Class strength & attendance</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Students enrolled per class with average attendance %</p>
                </div>
              </div>
              <div className="mt-5 h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.classStrength} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.22)" />
                    <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} interval={0} angle={-16} textAnchor="end" height={54} />
                    <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11 }} allowDecimals={false} />
                    <Tooltip cursor={{ fill: 'rgba(99,102,241,0.06)' }} content={<ChartTooltip formatter={(v, name) => (name === 'Attendance %' ? `${v}%` : `${v} students`)} />} />
                    <Legend wrapperStyle={{ fontSize: 11, fontWeight: 700 }} iconType="circle" iconSize={8} />
                    <Bar dataKey="students" name="Students" fill={NAVY} radius={[6, 6, 0, 0]} maxBarSize={34} />
                    <Bar dataKey="attendance" name="Attendance %" fill="#fbbf24" radius={[6, 6, 0, 0]} maxBarSize={34} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <div className="space-y-5 xl:col-span-5">
              <Card className="p-5 sm:p-6">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300"><Users className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                  <div>
                    <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Student gender split</h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400">Across all classes & programmes</p>
                  </div>
                </div>
                <div className="mt-3 flex flex-col items-center gap-4 sm:flex-row">
                  <div className="h-[170px] w-full max-w-[200px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={report.genderSplit} dataKey="value" nameKey="name" innerRadius={48} outerRadius={74} paddingAngle={3} stroke="none">
                          {report.genderSplit.map((entry, i) => <Cell key={entry.name} aria-label={`${entry.name}: ${entry.value}`} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                        </Pie>
                        <Tooltip content={<ChartTooltip hideLabel formatter={(v) => `${v} students`} />} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="w-full flex-1 space-y-2.5">
                    {report.genderSplit.map((g, i) => (
                      <li key={g.name} className="flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-2 font-semibold text-slate-600 dark:text-slate-300"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} aria-hidden="true" /> {g.name}</span>
                        <span className="font-bold text-slate-800 dark:text-slate-100">{g.value} <span className="font-medium text-slate-600 dark:text-slate-400">({Math.round((g.value / Math.max(1, totals.students)) * 100)}%)</span></span>
                      </li>
                    ))}
                  </ul>
                </div>
              </Card>

              <Card className="p-5 sm:p-6">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"><TrendingUp className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                  <div>
                    <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">At a glance</h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400">Key performance indicators</p>
                  </div>
                </div>
                <ul className="mt-4 space-y-3">
                  {[
                    { label: 'Fee collection rate', value: `${totals.collectionRate}%`, tone: 'text-emerald-700 dark:text-emerald-400', bar: totals.collectionRate, barClass: 'bg-emerald-500' },
                    { label: 'Average attendance', value: `${totals.avgAttendance}%`, tone: 'text-brand-600 dark:text-brand-300', bar: totals.avgAttendance, barClass: 'bg-brand-500' },
                    { label: 'Target achieved this month', value: latestFee ? `${Math.min(100, Math.round((latestFee.collected / Math.max(1, latestFee.target)) * 100))}%` : '—', tone: 'text-saffron-800 dark:text-amber-300', bar: latestFee ? Math.min(100, Math.round((latestFee.collected / Math.max(1, latestFee.target)) * 100)) : 0, barClass: 'bg-saffron-400' },
                  ].map((k) => (
                    <li key={k.label}>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">{k.label}</span>
                        <span className={cn('font-extrabold tabular-nums', k.tone)}>{k.value}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className={cn('h-full rounded-full transition-all', k.barClass)} style={{ width: `${k.bar}%` }} /></div>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          </div>
        </motion.div>
      )}

      {/* ------------------------------- Academic -------------------------------- */}
      {section === 'academic' && (
        <motion.div key="academic" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="mt-5 space-y-5">
          <div className="grid gap-5 xl:grid-cols-12">
            <Card className="p-5 sm:p-6 xl:col-span-7">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><BarChart3 className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Exam performance by subject</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Average and highest marks percentage across all recorded results</p>
                </div>
              </div>
              <div className="mt-5 h-[310px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.exams} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barGap={4} barCategoryGap="24%">
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.22)" />
                    <XAxis dataKey="subject" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} interval={0} angle={-18} textAnchor="end" height={64} />
                    <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickLine={false} axisLine={false} tick={{ fontSize: 11 }} tickFormatter={(v: number) => `${v}%`} />
                    <Tooltip cursor={{ fill: 'rgba(99,102,241,0.06)' }} content={<ChartTooltip formatter={(v) => `${v}%`} />} />
                    <Legend wrapperStyle={{ fontSize: 11, fontWeight: 700 }} iconType="circle" iconSize={8} />
                    <Bar dataKey="average" name="Average" fill={NAVY} radius={[6, 6, 0, 0]} maxBarSize={28} />
                    <Bar dataKey="highest" name="Highest" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5 sm:p-6 xl:col-span-5">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300"><GraduationCap className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">GPA distribution</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Students grouped by overall GPA band</p>
                </div>
              </div>
              <div className="mt-5 h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.gpaDistribution} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.22)" />
                    <XAxis dataKey="band" tickLine={false} axisLine={false} tick={{ fontSize: 10 }} interval={0} />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                    <Tooltip cursor={{ fill: 'rgba(99,102,241,0.06)' }} content={<ChartTooltip formatter={(v) => `${v} student${Number(v) === 1 ? '' : 's'}`} />} />
                    <Bar dataKey="students" name="Students" radius={[8, 8, 0, 0]} maxBarSize={40}>
                      {report.gpaDistribution.map((_, i) => <Cell key={i} fill={['#10b981', '#34d399', '#4f46e5', '#f59e0b', '#f43f5e'][i % 5]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <div className="grid gap-5 xl:grid-cols-12">
            <Card className="p-5 sm:p-6 xl:col-span-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300"><BookOpen className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Subject averages radar</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Quick comparison of average performance</p>
                </div>
              </div>
              <div className="mt-4 h-[290px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={report.exams} outerRadius="72%">
                    <PolarGrid stroke="rgba(148,163,184,0.3)" />
                    <PolarAngleAxis dataKey="subject" tick={{ fontSize: 10, fontWeight: 700 }} />
                    <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 9 }} axisLine={false} tickCount={5} />
                    <Radar name="Average %" dataKey="average" stroke="#4f46e5" fill="#6366f1" fillOpacity={0.3} strokeWidth={2} />
                    <Tooltip content={<ChartTooltip formatter={(v) => `${v}%`} />} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="overflow-hidden xl:col-span-6">
              <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"><GraduationCap className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Top performers</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Active students ranked by overall GPA</p>
                </div>
              </div>
              {report.topStudents.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">No student records available.</div>
              ) : (
                <ol className="divide-y divide-slate-100 dark:divide-slate-800">
                  {report.topStudents.map((s, i) => (
                    <li key={s.rollNo} className="flex items-center gap-3 px-5 py-3 sm:px-6">
                      <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold', i === 0 ? 'bg-saffron-100 text-saffron-700 dark:bg-saffron-500/20 dark:text-saffron-300' : i === 1 ? 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200' : i === 2 ? 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300' : 'bg-slate-50 text-slate-400 dark:bg-slate-800')}>{i + 1}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-bold text-slate-900 dark:text-white">{s.name}</p>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{s.rollNo} · {s.className}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-extrabold tabular-nums text-brand-600 dark:text-brand-300">{s.gpa.toFixed(1)} <span className="text-[10px] font-bold text-slate-400">GPA</span></p>
                        <p className="text-[10px] font-semibold text-slate-400">{s.attendance}% attendance</p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          </div>
        </motion.div>
      )}

      {/* ------------------------------- Attendance ------------------------------- */}
      {section === 'attendance' && (
        <motion.div key="attendance" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="mt-5 space-y-5">
          <div className="grid gap-5 xl:grid-cols-12">
            <Card className="p-5 sm:p-6 xl:col-span-7">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"><TrendingUp className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Monthly attendance trend</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Institute-wide average attendance % over the last 6 months</p>
                </div>
              </div>
              <div className="mt-5 h-[280px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dashboard.attendanceTrend} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="repAttFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#4f46e5" stopOpacity={0.35} /><stop offset="100%" stopColor="#4f46e5" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.22)" />
                    <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
                    <YAxis domain={[60, 100]} ticks={[60, 70, 80, 90, 100]} tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                    <Tooltip content={<ChartTooltip formatter={(v) => `${v}%`} />} />
                    <Area type="monotone" dataKey="attendance" name="Attendance" stroke="#4f46e5" strokeWidth={2.5} fill="url(#repAttFill)" dot={{ r: 4, fill: '#4f46e5', stroke: '#fff', strokeWidth: 2 }} activeDot={{ r: 6 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5 sm:p-6 xl:col-span-5">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300"><PieIcon className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Attendance status mix</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Share of present, late and absent entries</p>
                </div>
              </div>
              <div className="mt-2 h-[200px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={dashboard.attendanceDonut} dataKey="value" nameKey="name" innerRadius={52} outerRadius={80} paddingAngle={3} stroke="none">
                      {dashboard.attendanceDonut.map((entry, i) => <Cell key={entry.name} aria-label={`${entry.name}: ${entry.value}`} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip content={<ChartTooltip hideLabel formatter={(v) => `${Number(v).toLocaleString('en-IN')} entries`} />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-2 space-y-2">
                {dashboard.attendanceDonut.map((d, i) => {
                  const total = Math.max(1, dashboard.attendanceDonut.reduce((s, x) => s + x.value, 0));
                  return (
                    <li key={d.name} className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-2 font-semibold text-slate-600 dark:text-slate-300"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} aria-hidden="true" /> {d.name}</span>
                      <span className="font-bold text-slate-800 dark:text-slate-100">{d.value.toLocaleString('en-IN')} <span className="font-medium text-slate-600 dark:text-slate-400">({Math.round((d.value / total) * 100)}%)</span></span>
                    </li>
                  );
                })}
              </ul>
            </Card>
          </div>

          <Card className="overflow-hidden">
            <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><Building2 className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Attendance by class</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">Average attendance % per class / programme</p>
              </div>
            </div>
            <div className="grid gap-x-8 gap-y-4 p-5 sm:grid-cols-2 sm:p-6">
              {[...dashboard.attendanceByClass].sort((a, b) => b.attendance - a.attendance).map((c) => (
                <div key={c.name}>
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-800 dark:text-slate-100">{c.name} <span className="ml-1 font-medium text-slate-400">· {c.students} students</span></span>
                    <span className={cn('font-extrabold tabular-nums', c.attendance >= 90 ? 'text-emerald-700 dark:text-emerald-400' : c.attendance >= 80 ? 'text-brand-600 dark:text-brand-300' : c.attendance >= 70 ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400')}>{c.attendance}%</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <motion.div initial={{ width: 0 }} animate={{ width: `${c.attendance}%` }} transition={{ duration: 0.7 }} className={cn('h-full rounded-full', c.attendance >= 90 ? 'bg-emerald-500' : c.attendance >= 80 ? 'bg-brand-500' : c.attendance >= 70 ? 'bg-amber-500' : 'bg-rose-500')} />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </motion.div>
      )}

      {/* -------------------------------- Finance -------------------------------- */}
      {section === 'finance' && (
        <motion.div key="finance" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="mt-5 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: 'Total billed', value: formatINR(totals.collected + totals.outstanding), sub: 'Academic year fee invoices', tone: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300', icon: Wallet },
              { label: 'Collected', value: formatINR(totals.collected), sub: `${totals.collectionRate}% collection rate`, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300', icon: TrendingUp },
              { label: 'Outstanding', value: formatINR(totals.outstanding), sub: `${dashboard.stats.overdueInvoices} overdue invoices`, tone: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300', icon: PieIcon },
              { label: 'Expenses (6 mo.)', value: formatINR(dashboard.feeMonthly.reduce((s, m) => s + m.expenses, 0)), sub: 'Operating spends recorded', tone: 'bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300', icon: FileText },
            ].map((s) => (
              <Card key={s.label} className="flex items-center gap-4 p-5">
                <span className={cn('icon-tile', s.tone)}><s.icon className="h-5 w-5" aria-hidden="true" /></span>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">{s.label}</p>
                  <p className="mt-0.5 font-display text-xl font-extrabold leading-none text-slate-900 dark:text-white">{s.value}</p>
                  <p className="mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400">{s.sub}</p>
                </div>
              </Card>
            ))}
          </div>

          <div className="grid gap-5 xl:grid-cols-12">
            <Card className="p-5 sm:p-6 xl:col-span-9">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><BarChart3 className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Fee collection vs target vs expenses</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Last 6 months · in Indian rupees</p>
                </div>
              </div>
              <div className="mt-5 h-[310px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dashboard.feeMonthly} margin={{ top: 8, right: 8, left: -4, bottom: 0 }} barGap={4} barCategoryGap="22%">
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.22)" />
                    <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
                    <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11 }} tickFormatter={(v: number) => formatCompactINR(v)} width={64} />
                    <Tooltip cursor={{ fill: 'rgba(99,102,241,0.06)' }} content={<ChartTooltip formatter={(v) => formatINR(Number(v))} />} />
                    <Legend wrapperStyle={{ fontSize: 11, fontWeight: 700 }} iconType="circle" iconSize={8} />
                    <Bar dataKey="collected" name="Collected" fill="#4f46e5" radius={[6, 6, 0, 0]} maxBarSize={26} />
                    <Bar dataKey="target" name="Target" fill="#fbbf24" radius={[6, 6, 0, 0]} maxBarSize={26} />
                    <Bar dataKey="expenses" name="Expenses" fill="#fb7185" radius={[6, 6, 0, 0]} maxBarSize={26} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5 sm:p-6 xl:col-span-3">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"><Wallet className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Fee status</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Students by payment status</p>
                </div>
              </div>
              <div className="mt-3 h-[180px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={dashboard.feeDistribution} dataKey="value" nameKey="name" innerRadius={48} outerRadius={74} paddingAngle={3} stroke="none">
                      {dashboard.feeDistribution.map((entry, i) => <Cell key={entry.name} aria-label={`${entry.name}: ${entry.value}`} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip content={<ChartTooltip hideLabel formatter={(v) => `${v} students`} />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-2 space-y-2">
                {dashboard.feeDistribution.map((d, i) => (
                  <li key={d.name} className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-2 font-semibold text-slate-600 dark:text-slate-300"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} aria-hidden="true" /> {d.name}</span>
                    <span className="font-bold text-slate-800 dark:text-slate-100">{d.value}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </motion.div>
      )}

      {/* -------------------------------- Faculty -------------------------------- */}
      {section === 'faculty' && (
        <motion.div key="faculty" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="mt-5 grid gap-5 xl:grid-cols-12">
          <Card className="p-5 sm:p-6 xl:col-span-7">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300"><GraduationCap className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Faculty by department</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">{totals.teachers} faculty members across {report.departments.length} departments</p>
              </div>
            </div>
            <div className="mt-5 h-[320px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={report.departments} layout="vertical" margin={{ top: 4, right: 24, left: 24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="rgba(148,163,184,0.22)" />
                  <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={120} tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                  <Tooltip cursor={{ fill: 'rgba(99,102,241,0.06)' }} content={<ChartTooltip formatter={(v) => `${v} faculty`} />} />
                  <Bar dataKey="faculty" name="Faculty" radius={[0, 8, 8, 0]} maxBarSize={22}>
                    {report.departments.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="overflow-hidden xl:col-span-5">
            <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300"><Building2 className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Department strength</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">Share of total faculty</p>
              </div>
            </div>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {report.departments.map((d, i) => (
                <li key={d.name} className="flex items-center gap-3 px-5 py-3 sm:px-6">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-slate-800 dark:text-slate-100">{d.name}</span>
                  <span className="text-xs font-bold tabular-nums text-slate-600 dark:text-slate-300">{d.faculty} <span className="font-medium text-slate-600 dark:text-slate-400">({Math.round((d.faculty / Math.max(1, totals.teachers)) * 100)}%)</span></span>
                </li>
              ))}
            </ul>
          </Card>
        </motion.div>
      )}

      {/* Footer note */}
      <p className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400">
        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
        Exports use the currently selected report section. {classes.length} classes tracked · data refreshes from the live demo database.
      </p>
    </div>
  );
}
