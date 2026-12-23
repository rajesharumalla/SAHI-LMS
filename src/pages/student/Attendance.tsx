import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle, CalendarCheck2, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Clock,
  Download, Info, TrendingUp, XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getStudentAttendance, type StudentAttendanceData } from '../../services/attendanceService';
import type { AttendanceRecord, AttendanceStatus } from '../../types';
import {
  DAY_NAMES, MONTH_NAMES, cn, downloadTextFile, formatDate, getMonthGrid, parseISODate, toISODate,
} from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ProgressRing, ProgressBar } from '../../components/ui/Progress';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { ErrorState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';

const STATUS_META: Record<AttendanceStatus, { label: string; variant: BadgeVariant; cell: string; dot: string; text: string; soft: string; icon: typeof CheckCircle2; note: string }> = {
  present: {
    label: 'Present', variant: 'emerald',
    cell: 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:border-emerald-400 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:bg-emerald-500/25',
    dot: 'bg-emerald-500', text: 'text-emerald-700 dark:text-emerald-400', soft: 'bg-emerald-50 dark:bg-emerald-500/10',
    icon: CheckCircle2, note: 'Marked present in all scheduled periods.',
  },
  late: {
    label: 'Late', variant: 'amber',
    cell: 'border-amber-300 bg-amber-50 text-amber-800 hover:border-amber-400 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25',
    dot: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400', soft: 'bg-amber-50 dark:bg-amber-500/10',
    icon: Clock, note: 'Arrived late — counted as attended, but try to be on time.',
  },
  absent: {
    label: 'Absent', variant: 'rose',
    cell: 'border-rose-200 bg-rose-50 text-rose-800 hover:border-rose-400 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25',
    dot: 'bg-rose-500', text: 'text-rose-600 dark:text-rose-400', soft: 'bg-rose-50 dark:bg-rose-500/10',
    icon: XCircle, note: 'Marked absent. If this is a mistake, contact your class teacher.',
  },
};

const WEEK_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const pad = (n: number) => String(n).padStart(2, '0');

/** Student → Attendance: monthly calendar with colour-coded statuses, insights and recent records. */
export default function StudentAttendance() {
  useDocumentTitle('Attendance');
  const { user, toast, t } = useApp();
  const studentId = user?.linkedId ?? 's1';

  const { data, loading, error, refetch } = useApi<StudentAttendanceData>(() => getStudentAttendance(studentId), [studentId]);

  const today = new Date();
  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [selectedDate, setSelectedDate] = useState<string | null>(toISODate(today));

  const records = data?.records ?? [];
  const summary = data?.summary;

  const byDate = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    records.forEach((r) => map.set(r.date, r));
    return map;
  }, [records]);

  // If the selected date isn't in the displayed month, keep the selection only when it's still in view.
  const cells = useMemo(() => getMonthGrid(cursor.year, cursor.month), [cursor]);

  const monthRecords = useMemo(() => {
    const prefix = `${cursor.year}-${pad(cursor.month + 1)}`;
    return records.filter((r) => r.date.startsWith(prefix));
  }, [records, cursor]);

  const monthStats = useMemo(() => {
    const present = monthRecords.filter((r) => r.status === 'present').length;
    const late = monthRecords.filter((r) => r.status === 'late').length;
    const absent = monthRecords.filter((r) => r.status === 'absent').length;
    const total = monthRecords.length;
    return { present, late, absent, total, percent: total ? Math.round(((present + late) / total) * 100) : 0 };
  }, [monthRecords]);

  const selectedRecord = selectedDate ? byDate.get(selectedDate) ?? null : null;
  const selectedDateObj = selectedDate ? parseISODate(selectedDate) : null;

  // When the month changes, select the first day that has a record (or today if in that month).
  useEffect(() => {
    const prefix = `${cursor.year}-${pad(cursor.month + 1)}`;
    if (selectedDate && selectedDate.startsWith(prefix)) return;
    const firstInMonth = records.filter((r) => r.date.startsWith(prefix)).sort((a, b) => b.date.localeCompare(a.date))[0];
    setSelectedDate(firstInMonth?.date ?? `${prefix}-01`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursor]);

  const isCurrentMonth = cursor.year === today.getFullYear() && cursor.month === today.getMonth();
  const goMonth = (delta: number) => {
    setCursor((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const exportCsv = () => {
    if (records.length === 0) return;
    const header = ['Date', 'Day', 'Status'];
    const rows = [...records].sort((a, b) => a.date.localeCompare(b.date)).map((r) => [formatDate(parseISODate(r.date)), DAY_NAMES[parseISODate(r.date).getDay()], STATUS_META[r.status].label]);
    const csv = [header, ...rows].map((row) => row.map((c) => `"${c}"`).join(',')).join('\n');
    downloadTextFile('sahilms-attendance.csv', csv);
    toast('Attendance exported', { description: `${records.length} attendance records saved as CSV.`, variant: 'success' });
  };

  if (loading && !data) return <PageSkeleton cards={4} />;
  if (error || !data || !summary) {
    return (
      <Card className="p-6">
        <ErrorState title="Couldn’t load your attendance" message={error ?? 'Please try again in a moment.'} onRetry={refetch} />
      </Card>
    );
  }

  const percentNow = summary.percent;
  const presentOnly = summary.present - summary.late;
  const recent = records.slice(0, 8);
  const neededFor90 = Math.max(0, 9 * summary.total - 10 * summary.present);
  const possibleAbsences = Math.max(0, Math.floor(summary.present / 0.75) - summary.total);
  const meetsMinimum = summary.total > 0 && summary.present * 4 >= summary.total * 3;
  const tone = summary.total > 0 && neededFor90 === 0 ? 'emerald' : meetsMinimum ? 'amber' : 'rose';

  return (
    <div>
      <PageHeader
        title="Attendance"
        description="A day-by-day record of your attendance this academic year. Green means present, amber means late and red means absent."
        actions={
          <Button variant="outline" size="sm" icon={Download} onClick={exportCsv}>
            Export CSV
          </Button>
        }
      />

      {/* Summary row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="flex items-center gap-4 p-5 sm:col-span-2 xl:col-span-1">
          <ProgressRing value={percentNow} size={92} strokeWidth={9} color={tone === 'emerald' ? '#059669' : tone === 'amber' ? '#d97706' : '#e11d48'} colorEnd={tone === 'emerald' ? '#34d399' : tone === 'amber' ? '#fbbf24' : '#fb7185'} label={`Attendance ${percentNow}%`}>
            <span className="font-display text-xl font-extrabold leading-none text-slate-900 dark:text-white">{percentNow}%</span>
          </ProgressRing>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Overall attendance</p>
            <p className={cn('mt-1 font-display text-lg font-extrabold', tone === 'emerald' ? 'text-emerald-700 dark:text-emerald-400' : tone === 'amber' ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400')}>
              {tone === 'emerald' ? 'Excellent' : tone === 'amber' ? 'Watch closely' : 'Low — improve now'}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{summary.present} of {summary.total} school days attended</p>
          </div>
        </Card>

        {[
          { label: 'Present', value: presentOnly, icon: CheckCircle2, tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300', hint: 'On time, full day' },
          { label: 'Late arrivals', value: summary.late, icon: Clock, tile: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300', hint: 'Counted as attended' },
          { label: 'Absent', value: summary.absent, icon: XCircle, tile: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300', hint: 'Missed school days' },
        ].map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label} className="flex items-center gap-4 p-5">
              <span className={cn('icon-tile', s.tile)}><Icon className="h-5 w-5" aria-hidden="true" /></span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">{s.label}</p>
                <p className="mt-1 font-display text-[26px] font-extrabold leading-none text-slate-900 dark:text-white">{s.value}<span className="ml-1 text-sm font-semibold text-slate-600 dark:text-slate-400">days</span></p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{s.hint}</p>
              </div>
            </Card>
          );
        })}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* Calendar */}
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><CalendarDays className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <div>
                <h2 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">{MONTH_NAMES[cursor.month]} {cursor.year}</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {monthStats.total > 0 ? `${monthStats.total} school days · ${monthStats.percent}% attendance this month` : 'No recorded school days this month'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button" onClick={() => goMonth(-1)} aria-label="Previous month"
                className="focus-ring flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-brand-300 hover:text-brand-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-brand-500/50"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => { setCursor({ year: today.getFullYear(), month: today.getMonth() }); setSelectedDate(toISODate(today)); }}
                disabled={isCurrentMonth}
                className="focus-ring h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-600 transition hover:border-brand-300 hover:text-brand-600 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                Today
              </button>
              <button
                type="button" onClick={() => goMonth(1)} disabled={isCurrentMonth} aria-label="Next month"
                className="focus-ring flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-brand-300 hover:text-brand-600 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Month mini stats */}
          {monthStats.total > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"><span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" /> {monthStats.present} present</span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"><span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" /> {monthStats.late} late</span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"><span className="h-2 w-2 rounded-full bg-rose-500" aria-hidden="true" /> {monthStats.absent} absent</span>
            </div>
          )}

          {/* Week header */}
          <div className="mt-5 grid grid-cols-7 gap-1.5 sm:gap-2" aria-hidden="true">
            {WEEK_HEADERS.map((d) => (
              <div key={d} className={cn('pb-1 text-center text-[11px] font-bold uppercase tracking-wider', d === 'Sun' ? 'text-rose-700 dark:text-rose-300' : 'text-slate-600 dark:text-slate-400')}>{d}</div>
            ))}
          </div>

          {/* Grid */}
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2" role="group" aria-label={`Attendance calendar for ${MONTH_NAMES[cursor.month]} ${cursor.year}`}>
            {cells.map(({ date, inMonth }) => {
              const iso = toISODate(date);
              const record = inMonth ? byDate.get(iso) : undefined;
              const meta = record ? STATUS_META[record.status] : null;
              const isToday = iso === toISODate(today);
              const isSelected = iso === selectedDate && inMonth;
              const isWeekend = date.getDay() === 0 || date.getDay() === 6;
              const label = record ? `${formatDate(date)} — ${meta!.label}` : `${formatDate(date)} — ${inMonth ? (isWeekend ? 'Weekend' : 'No record') : ''}`;

              if (!inMonth) {
                return <div key={iso} className="min-h-[58px] rounded-xl sm:min-h-[72px]" aria-hidden="true" />;
              }

              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => setSelectedDate(iso)}
                  aria-label={label}
                  aria-pressed={isSelected}
                  aria-current={isToday ? 'date' : undefined}
                  className={cn(
                    'focus-ring relative flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-xl border p-1 text-center transition sm:min-h-[72px] sm:items-start sm:justify-between sm:p-2',
                    record && meta ? meta.cell : 'border-transparent bg-slate-50/60 text-slate-400 hover:bg-slate-100 dark:bg-slate-900/40 dark:hover:bg-slate-800/60',
                    isWeekend && !record && 'text-slate-300 dark:text-slate-600',
                    isSelected && 'ring-2 ring-brand-500 ring-offset-2 ring-offset-white dark:ring-offset-slate-900',
                    isToday && !isSelected && 'border-brand-400 dark:border-brand-400',
                  )}
                >
                  <span className={cn('font-display text-sm font-extrabold leading-none sm:text-[15px]', record ? '' : 'text-slate-600 dark:text-slate-400')}>
                    {date.getDate()}
                  </span>
                  {record && meta ? (
                    <>
                      <span className={cn('hidden h-1.5 w-1.5 rounded-full sm:block', meta.dot)} aria-hidden="true" />
                      <span className="hidden text-[9px] font-extrabold uppercase tracking-wide sm:inline sm:text-[10px]">{meta.label}</span>
                      <span className={cn('h-1.5 w-1.5 rounded-full sm:hidden', meta.dot)} aria-hidden="true" />
                    </>
                  ) : (
                    <span className="hidden text-[9px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400 sm:block">{isWeekend ? 'Weekend' : '—'}</span>
                  )}
                  {isToday && (
                    <span className="absolute -top-1 right-1 rounded-full bg-brand-600 px-1.5 py-px text-[8px] font-extrabold uppercase tracking-wide text-white sm:-top-2">Today</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-100 pt-4 text-[11px] font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
            {(Object.keys(STATUS_META) as AttendanceStatus[]).map((s) => (
              <span key={s} className="inline-flex items-center gap-1.5">
                <span className={cn('h-2.5 w-2.5 rounded', STATUS_META[s].dot)} aria-hidden="true" /> {STATUS_META[s].label}
              </span>
            ))}
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded border border-slate-300 bg-slate-50 dark:border-slate-600 dark:bg-slate-800" aria-hidden="true" /> No record / weekend
            </span>
          </div>
        </Card>

        {/* Side panel */}
        <aside aria-label="Attendance details" className="space-y-5">
          {/* Selected day */}
          <Card className="overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Selected day</p>
              <h3 className="mt-1 text-base font-extrabold text-slate-900 dark:text-white">
                {selectedDateObj ? `${DAY_NAMES[selectedDateObj.getDay()]}, ${formatDate(selectedDateObj)}` : 'Pick a date'}
              </h3>
            </div>
            {selectedRecord ? (
              (() => {
                const meta = STATUS_META[selectedRecord.status];
                const Icon = meta.icon;
                return (
                  <motion.div key={selectedRecord.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="p-5">
                    <div className={cn('flex items-center gap-3 rounded-2xl p-4', meta.soft)}>
                      <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm dark:bg-slate-900', meta.text)}>
                        <Icon className="h-6 w-6" aria-hidden="true" />
                      </span>
                      <div>
                        <p className={cn('font-display text-lg font-extrabold leading-none', meta.text)}>{meta.label}</p>
                        <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">Recorded by your class teacher</p>
                      </div>
                    </div>
                    <p className="mt-3 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">{meta.note}</p>
                  </motion.div>
                );
              })()
            ) : (
              (() => {
                const isWeekend = selectedDateObj ? selectedDateObj.getDay() === 0 || selectedDateObj.getDay() === 6 : false;
                const isFuture = selectedDateObj ? selectedDateObj.getTime() > today.getTime() && toISODate(selectedDateObj) !== toISODate(today) : false;
                return (
                  <div className="flex flex-col items-center px-5 py-7 text-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                      {isFuture ? <CalendarCheck2 className="h-6 w-6" aria-hidden="true" /> : <Info className="h-6 w-6" aria-hidden="true" />}
                    </span>
                    <p className="mt-3 text-sm font-bold text-slate-700 dark:text-slate-200">{isFuture ? 'Upcoming day' : isWeekend ? 'Weekend — no classes' : 'No attendance record'}</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {isFuture ? 'Attendance for future dates will appear once the register is marked.' : isWeekend ? 'Enjoy your weekend and recharge for the week ahead.' : 'There is no attendance entry for this date (holiday or not marked).'}
                    </p>
                  </div>
                );
              })()
            )}
          </Card>

          {/* Threshold / insight */}
          <Card className="p-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"><TrendingUp className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Attendance insight</h3>
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
              {percentNow >= 90
                ? `You’re above the 90% requirement with ${presentOnly + summary.late} attended days. Great consistency — keep it up!`
                : percentNow >= 75
                  ? 'You’re above the minimum 75% requirement, but aim for 90%+. Avoid unnecessary leave to stay comfortably above the line.'
                  : 'Your attendance is below the 75% requirement. Please meet your class teacher and attend regularly to avoid exam eligibility issues.'}
            </p>
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <span>Current</span>
                <span>{percentNow}%</span>
              </div>
              <ProgressBar value={percentNow} barClassName={tone === 'emerald' ? 'bg-gradient-to-r from-emerald-400 to-teal-500' : tone === 'amber' ? 'bg-gradient-to-r from-amber-400 to-orange-500' : 'bg-gradient-to-r from-rose-400 to-rose-600'} label="Attendance percentage" />
              <div className="mt-1 flex justify-between text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                <span>0%</span><span>75% min</span><span>100%</span>
              </div>
            </div>
            <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
              <strong className="text-slate-700 dark:text-slate-200">75% attendance threshold:</strong> {meetsMinimum
                ? `You can miss ${possibleAbsences} more day${possibleAbsences === 1 ? '' : 's'} while staying at or above 75%.`
                : 'Your current attendance is below 75%.'}
            </p>
            <p className="mt-2 text-[10px] text-slate-600 dark:text-slate-400">Required 90% target: {percentNow >= 90 ? 'already achieved' : `attend ${neededFor90} more consecutive days (approx.) to reach 90%`}.</p>
          </Card>

          {/* Recent records */}
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Recent records</h3>
              <Badge variant="slate">{records.length} total</Badge>
            </div>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {recent.map((r) => {
                const meta = STATUS_META[r.status];
                const RecentIcon = meta.icon;
                const d = parseISODate(r.date);
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => { setSelectedDate(r.date); setCursor({ year: d.getFullYear(), month: d.getMonth() }); }}
                      className="focus-ring flex w-full items-center justify-between gap-3 px-5 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <span className="flex items-center gap-3">
                        <span className={cn('flex h-8 w-8 items-center justify-center rounded-lg', meta.soft)}>
                          <RecentIcon className={cn('h-4 w-4', meta.text)} aria-hidden="true" />
                        </span>
                        <span>
                          <span className="block text-[13px] font-bold text-slate-800 dark:text-slate-100">{formatDate(d)}</span>
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400">{DAY_NAMES[d.getDay()]}</span>
                        </span>
                      </span>
                      <Badge variant={meta.variant}>{meta.label}</Badge>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>
        </aside>
      </div>
    </div>
  );
}
