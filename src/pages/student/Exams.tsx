import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  Award, BarChart3, CalendarClock, CalendarDays, CheckCircle2, ClipboardList, Download, FileText,
  GraduationCap, Hourglass, MapPin, Medal, Percent, Target, TrendingDown, TrendingUp, Trophy,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getStudentResults, listExams, type ExamWithMeta, type StudentResultsData } from '../../services/examService';
import { COURSE_GRADIENTS, MONTH_NAMES, cn, downloadMockPdf, formatClock, formatDate } from '../../lib/utils';
import { courseIconFor } from '../../lib/courseVisuals';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Tabs } from '../../components/ui/Tabs';
import { Table, type Column } from '../../components/ui/Table';
import { ChartTooltip } from '../../components/ui/ChartTooltip';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import type { GradeCardRow } from '../../services/examService';
import { tr } from '../../lib/tr';

type TabId = 'performance' | 'gradecards' | 'schedule';

const SUBJECT_COLORS = ['var(--chart-accent)', 'var(--chart-sky)', 'var(--chart-violet)', 'var(--chart-emerald)', 'var(--chart-amber)', 'var(--chart-plum)', 'var(--chart-teal)', 'var(--chart-amber)'];

function scoreTone(pct: number): { text: string; bg: string; bar: string; label: string } {
  if (pct >= 85) return { text: 'text-emerald-700 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-500/10', bar: 'bg-emerald-500', label: tr('Outstanding') };
  if (pct >= 70) return { text: 'text-brand-600 dark:text-brand-300', bg: 'bg-brand-50 dark:bg-brand-500/10', bar: 'bg-brand-500', label: tr('Strong') };
  if (pct >= 50) return { text: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-500/10', bar: 'bg-amber-500', label: tr('Developing') };
  return { text: 'text-rose-600 dark:text-rose-400', bg: 'bg-rose-50 dark:bg-rose-500/10', bar: 'bg-rose-500', label: tr('Needs focus') };
}

function daysUntil(dateISO: string): number {
  const target = parseDate(dateISO);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

function parseDate(dateISO: string): Date {
  const d = new Date(dateISO);
  if (!Number.isNaN(d.getTime())) return d;
  const [y, m, day] = dateISO.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, day ?? 1);
}

function examDateLabel(dateISO: string): string {
  const d = parseDate(dateISO);
  return `${String(d.getDate()).padStart(2, '0')} ${tr(MONTH_NAMES[d.getMonth()].slice(0, 3))} ${d.getFullYear()}`;
}

/** Student → Exams & Results: GPA overview, analytics charts, grade cards and exam schedule. */
export default function StudentExams() {
  useDocumentTitle('Exams & Results');
  const { user, toast, t } = useApp();
  const studentId = user?.linkedId ?? 's1';

  const { data, loading, error, refetch } = useApi(async () => {
    const [results, exams] = await Promise.all([getStudentResults(studentId), listExams({ studentId })]);
    return { results, exams };
  }, [studentId]);

  const [tab, setTab] = useState<TabId>('performance');
  const [termIndex, setTermIndex] = useState<number | null>(null);

  const results: StudentResultsData | undefined = data?.results;
  const exams: ExamWithMeta[] = data?.exams ?? [];

  const upcoming = useMemo(() => exams.filter((e) => daysUntil(e.date) >= 0), [exams]);
  const past = useMemo(() => exams.filter((e) => daysUntil(e.date) < 0).reverse(), [exams]);

  const gradeCards = results?.gradeCards ?? [];
  const activeCardIndex = Math.min(termIndex ?? gradeCards.length - 1, Math.max(0, gradeCards.length - 1));
  const activeCard = gradeCards[activeCardIndex];

  const downloadReportCard = () => {
    if (!results || !activeCard) {
      toast(tr('Nothing to download yet'), { description: tr('Your report card will be available once results are published.'), variant: 'info' });
      return;
    }
    const lines: string[] = [
      `Student: ${user?.name ?? 'Student'} (${user?.identifier ?? '—'})`,
      `Academic Term: ${activeCard.term}`,
      `Overall GPA: ${results.overallGpa.toFixed(1)} / 10   |   Percentage: ${results.percentage}%   |   Grade: ${results.grade}`,
      '',
      'SUBJECT RESULTS',
      ...activeCard.rows.map((r) => `  ${r.subject.padEnd(18).slice(0, 18)} ${String(r.marksObtained).padStart(3)} / ${String(r.maxMarks).padEnd(3)}  (${String(r.percentage).padStart(3)}%)  Grade ${r.grade}`),
      '',
      `Total: ${activeCard.totalMarks} / ${activeCard.maxMarks}   Percentage: ${activeCard.percentage}%   Result: ${activeCard.result}`,
      '',
      `Best subject: ${results.bestSubject?.subject ?? '—'} (GPA ${results.bestSubject?.gpa.toFixed(1) ?? '—'})`,
      `Focus area: ${results.focusSubject?.subject ?? '—'} (GPA ${results.focusSubject?.gpa.toFixed(1) ?? '—'})`,
      '',
      'This is a mock report card generated by SAHI LMS for demonstration purposes.',
    ];
    downloadMockPdf(`sahilms-report-card-${activeCard.term.toLowerCase().replace(/\s+/g, '-')}.pdf`, `Report Card: ${activeCard.term}`, lines);
    toast(tr('Report card downloaded'), { description: tr('{0} report card saved as a mock PDF.', tr(activeCard.term)), variant: 'success' });
  };

  if (loading && !data) return <PageSkeleton cards={4} />;
  if (error || !data || !results) {
    return (
      <Card className="p-6">
        <ErrorState title={tr('Couldn’t load your results')} message={error ?? tr('Please try again in a moment.')} onRetry={refetch} />
      </Card>
    );
  }

  const subjectChartData = results.subjectGpa.map((s) => ({ subject: s.subject, gpa: s.gpa, trend: s.trend }));
  const trendData = results.trend.map((tItem) => ({ term: tItem.term, percentage: tItem.percentage }));
  const nextExam = upcoming[0];

  const gradeColumns: Array<Column<GradeCardRow>> = [
    {
      key: 'subject', header: tr('Subject'),
      render: (r) => <span className="font-semibold text-slate-900 dark:text-white">{r.subject}</span>,
    },
    {
      key: 'marks', header: tr('Marks obtained'),
      render: (r) => (
        <span className="font-medium tabular-nums text-slate-700 dark:text-slate-200">
          {r.marksObtained}<span className="font-medium text-slate-600 dark:text-slate-300"> / {r.maxMarks}</span>
        </span>
      ),
    },
    {
      key: 'pct', header: tr('Percentage'),
      render: (r) => {
        const tone = scoreTone(r.percentage);
        return (
          <div className="flex min-w-[120px] items-center gap-2">
            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div className={cn('h-full rounded-full', tone.bar)} style={{ width: `${Math.min(100, r.percentage)}%` }} />
            </div>
            <span className={cn('text-xs font-semibold tabular-nums', tone.text)}>{r.percentage}%</span>
          </div>
        );
      },
    },
    {
      key: 'grade', header: tr('Grade'),
      render: (r) => {
        const pct = r.percentage;
        const variant = pct >= 85 ? 'emerald' : pct >= 70 ? 'indigo' : pct >= 50 ? 'amber' : 'rose';
        return <Badge variant={variant}>{r.grade}</Badge>;
      },
    },
    {
      key: 'remark', header: tr('Teacher’s remark'),
      render: (r) => <span className="text-xs leading-relaxed text-slate-500 dark:text-slate-300">{r.remark}</span>,
      className: 'max-w-[260px]',
    },
  ];

  return (
    <div>
      <PageHeader
        title={tr('Exams & Results')}
        description={tr('Track your academic performance, download term grade cards and prepare for upcoming examinations.')}
        actions={
          <Button variant="outline" icon={Download} onClick={downloadReportCard} disabled={!activeCard}>{tr('Download report card')}</Button>
        }
      />

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* GPA hero */}
        <motion.div
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}
          className="relative overflow-hidden rounded-2xl paper p-5 text-slate-800 dark:text-white"
        >
          <div className="relative flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Overall GPA')}</p>
              <p className="mt-2 font-display text-[38px] font-semibold leading-none">{results.results.length ? results.overallGpa.toFixed(1) : '—'}<span className="ml-1 text-base font-medium text-slate-600 dark:text-slate-300">/ 10</span></p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/75 dark:bg-white/10"><GraduationCap className="h-5 w-5" aria-hidden="true" /></span>
          </div>
          <p className="relative mt-3 inline-flex items-center gap-1.5 rounded-lg bg-white/75 dark:bg-white/10 px-3 py-1 text-xs font-semibold">
            <Medal className="h-3.5 w-3.5 text-saffron-700 dark:text-saffron-200" aria-hidden="true" />{' '}{tr('Grade {0} · {1} term{2} evaluated', results.results.length ? results.grade : '—', results.gradeCards.length, results.gradeCards.length === 1 ? '' : 's')}</p>
        </motion.div>

        <Card className="flex items-center gap-4 p-5">
          <div>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Overall percentage')}</p>
            <p className="mt-1 font-display text-[26px] font-semibold leading-none text-slate-900 dark:text-white">{results.results.length ? `${results.percentage}%` : '—'}</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-300">{tr('Across {0} test{1} this year', results.results.length, results.results.length === 1 ? '' : 's')}</p>
          </div>
        </Card>

        <Card className="flex items-center gap-4 p-5">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Best subject')}</p>
            <p className="mt-1 break-words font-display text-xl font-semibold leading-tight text-slate-900 dark:text-white">{results.bestSubject?.subject ?? '—'}</p>
            <p className="mt-1 flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('GPA {0} / 10', results.bestSubject?.gpa.toFixed(1) ?? '—')}</p>
          </div>
        </Card>

        <Card className="flex items-center gap-4 p-5">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Next exam')}</p>
            {nextExam ? (
              <>
                <p className="mt-1 break-words font-display text-base font-semibold leading-tight text-slate-900 dark:text-white">{nextExam.title}</p>
                <p className="mt-1 text-xs font-medium text-sky-700 dark:text-sky-300">
                  {daysUntil(nextExam.date) === 0 ? tr('Today') : tr('In {0} day{1}', daysUntil(nextExam.date), daysUntil(nextExam.date) === 1 ? '' : 's')} · {examDateLabel(nextExam.date)}
                </p>
              </>
            ) : (
              <>
                <p className="mt-1 font-display text-base font-semibold text-slate-900 dark:text-white">{tr('No exams scheduled')}</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-300">{tr('Check back after your school publishes the datesheet.')}</p>
              </>
            )}
          </div>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs
        className="mt-6"
        ariaLabel={tr('Exams and results sections')}
        active={tab}
        onChange={(id) => setTab(id as TabId)}
        tabs={[
          { id: 'performance', label: tr('Performance'), icon: BarChart3 },
          { id: 'gradecards', label: tr('Grade cards'), icon: FileText, count: gradeCards.length },
          { id: 'schedule', label: tr('Exam schedule'), icon: CalendarDays, count: upcoming.length },
        ]}
      />

      {/* ------------------------------ Performance ------------------------------ */}
      {tab === 'performance' && (
        <div role="tabpanel" id="panel-performance" aria-labelledby="tab-performance" className="mt-5 space-y-5">
          {results.results.length === 0 ? (
            <Card className="p-6">
              <EmptyState icon={BarChart3} title={tr('No results yet')} description={tr('Once your teachers publish exam results, your performance charts and GPA will appear here.')} />
            </Card>
          ) : (
            <>
              <div className="grid gap-5 xl:grid-cols-12">
                {/* Subject GPA */}
                <Card className="p-6 xl:col-span-7">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Subject-wise GPA')}</h2>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-300">{tr('Average of all tests per subject, out of 10')}</p>
                    </div>
                    <Badge variant="indigo">{tr('{0} subjects', results.subjectGpa.length)}</Badge>
                  </div>
                  <div className="mt-5 h-[290px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={subjectChartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }} barCategoryGap="26%">
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
                        <XAxis dataKey="subject" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} interval={0} tickFormatter={(v: string) => (v.length > 10 ? `${v.slice(0, 9)}…` : v)} />
                        <YAxis domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]} tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                        <Tooltip cursor={{ fill: 'var(--chart-hover)' }} content={<ChartTooltip formatter={(value) => `${Number(value).toFixed(1)} GPA`} />} />
                        <Bar dataKey="gpa" name={tr('GPA')} radius={[8, 8, 0, 0]} maxBarSize={44}>
                          {subjectChartData.map((_, i) => <Cell key={i} fill={SUBJECT_COLORS[i % SUBJECT_COLORS.length]} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                {/* Trend */}
                <Card className="p-6 xl:col-span-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Term-wise progress')}</h2>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-300">{tr('Overall percentage across each assessment term')}</p>
                    </div>
                    {trendData.length >= 2 && (
                      <Badge variant={trendData[trendData.length - 1].percentage >= trendData[0].percentage ? 'emerald' : 'rose'} icon={trendData[trendData.length - 1].percentage >= trendData[0].percentage ? TrendingUp : TrendingDown}>
                        {trendData[trendData.length - 1].percentage - trendData[0].percentage >= 0 ? '+' : ''}{trendData[trendData.length - 1].percentage - trendData[0].percentage}%
                      </Badge>
                    )}
                  </div>
                  <div className="mt-5 h-[200px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={trendData} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                        <defs>
                          <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="var(--chart-accent)" stopOpacity={0.35} />
                            <stop offset="100%" stopColor="var(--chart-accent)" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
                        <XAxis dataKey="term" tickFormatter={(v: string) => tr(v)} tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                        <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                        <Tooltip content={<ChartTooltip formatter={(value) => `${value}%`} />} />
                        <Area type="monotone" dataKey="percentage" name={tr('Percentage')} stroke="var(--chart-accent)" strokeWidth={2.5} fill="url(#trendFill)" dot={{ r: 4, fill: 'var(--chart-accent)', strokeWidth: 2, stroke: '#fff' }} activeDot={{ r: 6 }} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-emerald-50 px-4 py-3 dark:bg-emerald-500/10">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300"><Trophy className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('Strength')}</p>
                      <p className="mt-1 break-words text-sm font-semibold text-slate-900 dark:text-white">{results.bestSubject?.subject ?? '—'}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{tr('GPA {0} · keep it up', results.bestSubject?.gpa.toFixed(1) ?? '—')}</p>
                    </div>
                    <div className="rounded-2xl bg-orange-50 px-4 py-3 dark:bg-orange-500/10">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-saffron-700 dark:text-orange-300"><Target className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('Focus area')}</p>
                      <p className="mt-1 break-words text-sm font-semibold text-slate-900 dark:text-white">{results.focusSubject?.subject ?? '—'}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{tr('GPA {0} · practise more', results.focusSubject?.gpa.toFixed(1) ?? '—')}</p>
                    </div>
                  </div>
                </Card>
              </div>

              {/* Subject breakdown */}
              <Card className="p-6">
                <div className="flex items-center gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Subject breakdown')}</h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{tr('How you’re doing in each subject and which way your scores are moving')}</p>
                  </div>
                </div>
                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  {results.subjectGpa.map((s, i) => {
                    const pct = Math.round(s.gpa * 10);
                    const tone = scoreTone(pct);
                    const Icon = courseIconFor(s.icon);
                    const up = (s.trend ?? 0) >= 0;
                    return (
                      <motion.div
                        key={s.subject}
                        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: i * 0.05 }}
                        className="rounded-2xl border border-slate-100 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-900/40"
                      >
                        <div className="flex items-center gap-3">
                          <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', COURSE_GRADIENTS[s.color] ?? COURSE_GRADIENTS.indigo)}>
                            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="break-words text-sm font-semibold text-slate-900 dark:text-white">{s.subject}</p>
                            <p className="text-xs text-slate-600 dark:text-slate-300">{tr('{0} · {1}% average', tr(tone.label), pct)}</p>
                          </div>
                          <div className="text-right">
                            <p className={cn('font-display text-xl font-semibold leading-none', tone.text)}>{s.gpa.toFixed(1)}</p>
                            <p className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">{tr('GPA')}</p>
                          </div>
                        </div>
                        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200/70 dark:bg-slate-800">
                          <motion.div
                            initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.7, delay: 0.15 + i * 0.05 }}
                            className={cn('h-full rounded-full', tone.bar)}
                          />
                        </div>
                        <p className={cn('mt-3 inline-flex items-center gap-1 text-xs font-semibold', up ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400')}>
                          {up ? <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" /> : <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />}
                          {s.trend === null ? tr('Trend appears after two terms') : tr('{0}{1} GPA vs Unit Test 1', up ? '+' : '', s.trend.toFixed(1))}
                        </p>
                      </motion.div>
                    );
                  })}
                </div>
              </Card>

              {/* Recent test results */}
              <Card className="overflow-hidden">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
                  <div className="flex items-center gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('All test results')}</h2>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{tr('{0} assessments across Unit Test 1, Mid Term and Unit Test 2', results.results.length)}</p>
                    </div>
                  </div>
                </div>
                <div className="grid gap-3 p-5 sm:grid-cols-2 sm:p-6 xl:grid-cols-3">
                  {[...results.results].reverse().map((r) => {
                    const pct = Math.round((r.marksObtained / r.maxMarks) * 100);
                    const tone = scoreTone(pct);
                    return (
                      <div key={r.id} className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="break-words text-sm font-semibold text-slate-900 dark:text-white">{r.subject}</p>
                            <p className="text-xs text-slate-600 dark:text-slate-300">{tr(r.term)} · {formatDate(r.examDate)}</p>
                          </div>
                          <span className={cn('rounded-lg px-2 py-1 text-xs font-semibold', tone.bg, tone.text)}>{pct}%</span>
                        </div>
                        <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">
                          <span className="font-semibold text-slate-900 dark:text-white">{r.marksObtained}/{r.maxMarks}</span>{' '}{tr('marks · {0}', r.remark || tone.label)}</p>
                      </div>
                    );
                  })}
                </div>
              </Card>
            </>
          )}
        </div>
      )}

      {/* ------------------------------- Grade cards ------------------------------ */}
      {tab === 'gradecards' && (
        <div role="tabpanel" id="panel-gradecards" aria-labelledby="tab-gradecards" className="mt-5">
          {gradeCards.length === 0 ? (
            <Card className="p-6">
              <EmptyState icon={FileText} title={tr('No grade cards published')} description={tr('Grade cards appear here once your school publishes term results.')} />
            </Card>
          ) : (
            <>
              {/* Term selector */}
              <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={tr('Select term')}>
                {gradeCards.map((card, i) => (
                  <button
                    key={card.term}
                    type="button"
                    onClick={() => setTermIndex(i)}
                    aria-pressed={i === activeCardIndex}
                    className={cn(
                      'focus-ring inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition',
                      i === activeCardIndex
                        ? 'border-brand-300 bg-brand-100 text-brand-800 dark:bg-brand-500/30 dark:text-brand-50'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-brand-500/50 dark:hover:text-brand-300',
                    )}
                  >
                    {tr(card.term)}
                    <span className={cn('rounded-md px-1.5 py-0.5 text-xs', i === activeCardIndex ? 'bg-white dark:bg-slate-900' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300')}>{card.percentage}%</span>
                  </button>
                ))}
              </div>

              {activeCard && (
                <Card className="overflow-hidden">
                  {/* Grade card header */}
                  <div className="relative overflow-hidden paper px-5 py-5 text-slate-800 dark:text-white sm:px-6">
                    <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('SAHI LMS · Statement of Marks')}</p>
                        <h2 className="mt-1 font-display text-xl font-semibold tracking-tight sm:text-2xl">{tr('{0} Grade Card', tr(activeCard.term))}</h2>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{user?.name} · {user?.identifier} · {user?.subtitle}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="rounded-2xl bg-white/75 dark:bg-white/10 px-4 py-2 text-center">
                          <p className="font-display text-2xl font-semibold leading-none">{activeCard.percentage}%</p>
                          <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Aggregate')}</p>
                        </div>
                        <div className="rounded-2xl bg-white/75 dark:bg-white/10 px-4 py-2 text-center">
                          <p className="font-display text-2xl font-semibold leading-none">{activeCard.grade}</p>
                          <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Grade')}</p>
                        </div>
                        <span className={cn('inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold', activeCard.result === 'PASS' ? 'bg-emerald-400 text-emerald-950' : 'bg-rose-400 text-rose-950')}>
                          {activeCard.result === 'PASS' ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : <Hourglass className="h-4 w-4" aria-hidden="true" />} {tr(activeCard.result)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <Table
                    columns={gradeColumns}
                    data={activeCard.rows}
                    rowKey={(r) => `${r.courseId}-${r.subject}`}
                    caption={tr('{0} grade card', tr(activeCard.term))}
                  />

                  <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-4 dark:border-slate-800 dark:bg-slate-900/40 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                      <p className="text-slate-500 dark:text-slate-300">{tr('Total marks:')}{' '}<span className="font-semibold text-slate-900 dark:text-white">{activeCard.totalMarks} / {activeCard.maxMarks}</span></p>
                      <p className="text-slate-500 dark:text-slate-300">{tr('Percentage:')}{' '}<span className="font-semibold text-slate-900 dark:text-white">{activeCard.percentage}%</span></p>
                      <p className="text-slate-500 dark:text-slate-300">{tr('Overall grade:')}{' '}<span className="font-semibold text-slate-900 dark:text-white">{activeCard.grade}</span></p>
                    </div>
                    <Button size="sm" variant="outline" icon={Download} onClick={downloadReportCard}>{tr('Download PDF')}</Button>
                  </div>
                </Card>
              )}
            </>
          )}
        </div>
      )}

      {/* ------------------------------ Exam schedule ----------------------------- */}
      {tab === 'schedule' && (
        <div role="tabpanel" id="panel-schedule" aria-labelledby="tab-schedule" className="mt-5 space-y-5">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
              <div className="flex items-center gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Upcoming examinations')}</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Datesheet for your enrolled courses · arrive 15 minutes early')}</p>
                </div>
              </div>
              <Badge variant="sky">{tr('{0} scheduled', upcoming.length)}</Badge>
            </div>
            {upcoming.length === 0 ? (
              <EmptyState icon={CalendarClock} title={tr('No upcoming exams')} description={tr('You’re all clear for now. New exam dates will be announced in Notices.')} />
            ) : (
              <ol className="divide-y divide-slate-100 dark:divide-slate-800">
                {upcoming.map((exam, i) => {
                  const days = daysUntil(exam.date);
                  const d = parseDate(exam.date);
                  const Icon = courseIconFor(exam.courseIcon);
                  return (
                    <motion.li
                      key={exam.id}
                      initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, delay: i * 0.05 }}
                      className="flex flex-col gap-4 px-5 py-4 transition hover:bg-slate-50/70 dark:hover:bg-slate-800/30 sm:flex-row sm:items-center sm:px-6"
                    >
                      {/* Date block */}
                      <div className={cn('flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border text-center', days <= 3 ? 'border-saffron-200 bg-orange-50 text-saffron-700 dark:border-orange-500/30 dark:bg-orange-500/10 dark:text-orange-300' : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200')}>
                        <span className="text-xs font-semibold">{tr(MONTH_NAMES[d.getMonth()].slice(0, 3))}</span>
                        <span className="font-display text-2xl font-semibold leading-none">{String(d.getDate()).padStart(2, '0')}</span>
                        <span className="text-xs font-medium">{d.getFullYear()}</span>
                      </div>

                      {/* Info */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{exam.title}</h3>
                          <Badge variant="indigo">{tr(exam.type)}</Badge>
                          {days === 0 && <Badge variant="rose" dot>{tr('Today')}</Badge>}
                          {days > 0 && days <= 3 && <Badge variant="amber" dot>{tr('In {0} day{1}', days, days === 1 ? '' : 's')}</Badge>}
                        </div>
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-300">
                          <span className="inline-flex items-center gap-1.5"><span className={cn('flex h-5 w-5 items-center justify-center rounded-md ', COURSE_GRADIENTS[exam.courseColor] ?? COURSE_GRADIENTS.indigo)}><Icon className="h-3 w-3" aria-hidden="true" /></span>{exam.courseTitle} · {exam.courseCode}</span>
                          <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" aria-hidden="true" /> {exam.room}</span>
                          <span className="inline-flex items-center gap-1"><Hourglass className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('{0} min', exam.durationMinutes)}</span>
                          <span className="font-medium text-slate-700 dark:text-slate-300">{tr('{0} marks', exam.maxMarks)}</span>
                        </p>
                      </div>

                      {/* Time */}
                      <div className="shrink-0 text-left sm:text-right">
                        <p className="inline-flex items-center gap-1.5 rounded-xl bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                          <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" /> {formatClock(exam.startTime)}
                        </p>
                        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-300">{tr('by {0}', exam.teacherName)}</p>
                      </div>
                    </motion.li>
                  );
                })}
              </ol>
            )}
          </Card>

          {past.length > 0 && (
            <Card className="overflow-hidden">
              <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Completed examinations')}</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Past papers, results appear on your grade card once published')}</p>
                </div>
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {past.map((exam) => (
                  <li key={exam.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold text-slate-700 dark:text-slate-200">{exam.title}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{exam.courseTitle} · {examDateLabel(exam.date)} · {formatClock(exam.startTime)} · {exam.room}</p>
                    </div>
                    <Badge variant={exam.resultsPublished ? 'emerald' : 'slate'} icon={exam.resultsPublished ? CheckCircle2 : Hourglass}>
                      {exam.resultsPublished ? tr('Results published') : tr('Results awaited')}
                    </Badge>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <p className="flex items-start gap-2 rounded-2xl border border-dashed border-slate-300 bg-white/60 px-4 py-3 text-xs leading-relaxed text-slate-500 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-300">
            <Target className="mt-0.5 h-4 w-4 shrink-0 text-saffron-500" aria-hidden="true" />
            <span><strong className="text-slate-700 dark:text-slate-200">{tr('Exam tip:')}</strong>{' '}{tr('revise with the lesson notes in your courses, attempt the practice questions, and use the library’s e-books for extra reading.')}</span>
          </p>
        </div>
      )}
    </div>
  );
}
