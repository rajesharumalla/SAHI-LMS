import { useMemo, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle, CalendarDays, CalendarOff, CheckCircle2, Clock, FileText, Plus, Send, XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import {
  applyLeave, listLeaveRequests, type LeaveInput, type LeaveRequestWithTeacher,
} from '../../services/teacherService';
import type { LeaveRequest } from '../../types';
import { cn, formatDate, parseISODate, toISODate } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Field, Input, Select, Textarea } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { ProgressBar } from '../../components/ui/Progress';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { PageHeader } from '../../components/ui/PageHeader';

type LeaveType = LeaveRequest['type'];
type FilterId = 'all' | LeaveRequest['status'];

const LEAVE_TYPES: LeaveType[] = ['Casual Leave', 'Sick Leave', 'Earned Leave', 'Compensatory Off'];

const STATUS_META: Record<LeaveRequest['status'], { label: string; variant: BadgeVariant; icon: typeof Clock }> = {
  pending: { label: 'Pending approval', variant: 'amber', icon: Clock },
  approved: { label: 'Approved', variant: 'emerald', icon: CheckCircle2 },
  rejected: { label: 'Rejected', variant: 'rose', icon: XCircle },
};

const ENTITLEMENT: Record<LeaveType, number> = {
  'Casual Leave': 12,
  'Sick Leave': 8,
  'Earned Leave': 15,
  'Compensatory Off': 5,
};

const TYPE_TILE: Record<LeaveType, string> = {
  'Casual Leave': 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300',
  'Sick Leave': 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300',
  'Earned Leave': 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
  'Compensatory Off': 'bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300',
};

const FILTERS: Array<{ id: FilterId; label: string }> = [
  { id: 'all', label: 'All requests' },
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
];

interface LeaveForm {
  type: LeaveType;
  fromDate: string;
  toDate: string;
  reason: string;
}

function dayCount(fromDate: string, toDate: string): number {
  if (!fromDate || !toDate || toDate < fromDate) return 0;
  return Math.round((parseISODate(toDate).getTime() - parseISODate(fromDate).getTime()) / 86400000) + 1;
}

function validateLeave(f: LeaveForm): Partial<Record<keyof LeaveForm, string>> {
  const e: Partial<Record<keyof LeaveForm, string>> = {};
  if (!f.fromDate) e.fromDate = 'Please select the first day of leave.';
  if (!f.toDate) e.toDate = 'Please select the last day of leave.';
  else if (f.fromDate && f.toDate < f.fromDate) e.toDate = 'End date cannot be before the start date.';
  if (f.reason.trim().length < 10) e.reason = 'Please give a brief reason (at least 10 characters).';
  return e;
}

/** Teacher → Leave requests: apply for leave, check balances and follow approval status. */
export default function TeacherLeaves() {
  useDocumentTitle('Leave Requests');
  const { user, toast } = useApp();
  const teacherId = user?.linkedId ?? 't1';
  const { data, loading, error, refetch } = useApi<LeaveRequestWithTeacher[]>(() => listLeaveRequests(teacherId), [teacherId]);
  const leaves = useMemo(() => data ?? [], [data]);

  const [filter, setFilter] = useState<FilterId>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<LeaveForm>({ type: 'Casual Leave', fromDate: toISODate(new Date()), toDate: toISODate(new Date()), reason: '' });
  const [errors, setErrors] = useState<Partial<Record<keyof LeaveForm, string>>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const counts = useMemo(() => ({
    all: leaves.length,
    pending: leaves.filter((l) => l.status === 'pending').length,
    approved: leaves.filter((l) => l.status === 'approved').length,
    rejected: leaves.filter((l) => l.status === 'rejected').length,
  }), [leaves]);

  const usedByType = useMemo(() => {
    const used: Record<LeaveType, number> = { 'Casual Leave': 0, 'Sick Leave': 0, 'Earned Leave': 0, 'Compensatory Off': 0 };
    leaves.filter((l) => l.status === 'approved').forEach((l) => { used[l.type] += dayCount(l.fromDate, l.toDate); });
    return used;
  }, [leaves]);

  const totalApprovedDays = LEAVE_TYPES.reduce((sum, tp) => sum + usedByType[tp], 0);
  const pendingDays = leaves.filter((l) => l.status === 'pending').reduce((sum, l) => sum + dayCount(l.fromDate, l.toDate), 0);

  const filtered = useMemo(
    () => leaves.filter((l) => filter === 'all' || l.status === filter)
      .sort((a, b) => +new Date(b.appliedOn) - +new Date(a.appliedOn)),
    [leaves, filter],
  );

  const openApply = () => {
    const today = toISODate(new Date());
    setForm({ type: 'Casual Leave', fromDate: today, toDate: today, reason: '' });
    setErrors({});
    setFormError('');
    setFormOpen(true);
  };

  const setField = <K extends keyof LeaveForm>(key: K, value: LeaveForm[K]) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      // Keep the end date in sync while it is still before the start date.
      if (key === 'fromDate' && next.toDate && next.toDate < value) next.toDate = value;
      return next;
    });
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
    if (key === 'fromDate' && errors.toDate) setErrors((prev) => ({ ...prev, toDate: undefined }));
    if (formError) setFormError('');
  };

  const formDays = dayCount(form.fromDate, form.toDate);
  const selectedUsed = usedByType[form.type];
  const selectedLeft = Math.max(0, ENTITLEMENT[form.type] - selectedUsed);

  const handleApply = async (event: FormEvent) => {
    event.preventDefault();
    const errs = validateLeave(form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      setFormError('Please fix the highlighted fields before submitting.');
      return;
    }
    setSaving(true);
    setFormError('');
    const payload: LeaveInput = {
      teacherId, type: form.type, fromDate: form.fromDate, toDate: form.toDate, reason: form.reason.trim(),
    };
    try {
      const created = await applyLeave(payload);
      await refetch();
      toast('Leave request submitted', {
        description: `${created.type} for ${dayCount(created.fromDate, created.toDate)} day${dayCount(created.fromDate, created.toDate) === 1 ? '' : 's'} is now pending approval.`,
        variant: 'success',
      });
      setFilter('all');
      setFormOpen(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The leave request could not be submitted. Please try again.';
      setFormError(message);
      toast('Could not apply for leave', { description: message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (error && !data) {
    return (
      <div>
        <PageHeader title="Leave Requests" description="Apply for leave and track approval status." />
        <Card className="p-6"><ErrorState title="Couldn’t load leave requests" message={error} onRetry={refetch} /></Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Leave Requests"
        description="Apply for casual, sick, earned or compensatory leave and follow the status of each request — approvals are handled by the principal’s office."
        actions={<Button size="sm" icon={Plus} onClick={openApply}>Apply for leave</Button>}
      />

      {/* Summary */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Pending approval', value: String(counts.pending), sub: pendingDays > 0 ? `${pendingDays} day${pendingDays === 1 ? '' : 's'} awaiting review` : 'Nothing awaiting review', icon: Clock, tile: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300' },
          { label: 'Approved requests', value: String(counts.approved), sub: `${totalApprovedDays} leave day${totalApprovedDays === 1 ? '' : 's'} taken`, icon: CheckCircle2, tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
          { label: 'Declined requests', value: String(counts.rejected), sub: 'Not counted against balance', icon: XCircle, tile: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300' },
          { label: 'Total requests', value: String(counts.all), sub: 'Since joining', icon: FileText, tile: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300' },
        ].map((s) => (
          <Card key={s.label} className="flex items-center gap-4 p-4">
            <span className={cn('icon-tile', s.tile)}><s.icon className="h-5 w-5" aria-hidden="true" /></span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">{s.label}</p>
              <p className="mt-0.5 font-display text-2xl font-extrabold leading-none text-slate-900 dark:text-white">{s.value}</p>
              <p className="mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400">{s.sub}</p>
            </div>
          </Card>
        ))}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-12">
        {/* Balance card */}
        <Card className="p-5 sm:p-6 xl:col-span-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><CalendarDays className="h-[18px] w-[18px]" aria-hidden="true" /></span>
            <div>
              <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Leave balance</h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">Indicative annual entitlement (demo)</p>
            </div>
          </div>
          <ul className="mt-5 space-y-4">
            {LEAVE_TYPES.map((tp) => {
              const used = usedByType[tp];
              const total = ENTITLEMENT[tp];
              const left = Math.max(0, total - used);
              const pct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;
              return (
                <li key={tp}>
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-700 dark:text-slate-200">{tp}</span>
                    <span className="font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                      <strong className={cn('font-extrabold', left === 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-800 dark:text-slate-100')}>{left}</strong> of {total} left
                    </span>
                  </div>
                  <ProgressBar value={pct} height="sm" label={`${tp} used`} barClassName={pct >= 100 ? 'bg-rose-500' : pct >= 75 ? 'bg-amber-500' : 'bg-gradient-to-r from-brand-500 to-indigo-400'} />
                </li>
              );
            })}
          </ul>
          <p className="mt-5 flex items-start gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
            <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0 text-brand-500" aria-hidden="true" />
            Balances are illustrative for this demo and count only approved leave. Pending requests are not deducted until approved.
          </p>
        </Card>

        {/* History */}
        <div className="xl:col-span-8">
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300"><CalendarOff className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">My leave requests</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Newest applications first</p>
                </div>
              </div>
              <div className="no-scrollbar flex max-w-full gap-1.5 overflow-x-auto" role="group" aria-label="Filter leave requests">
                {FILTERS.map((f) => (
                  <button
                    key={f.id} type="button" onClick={() => setFilter(f.id)} aria-pressed={filter === f.id}
                    className={cn(
                      'focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition',
                      filter === f.id ? 'bg-brand-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700',
                    )}
                  >
                    {f.label} <span className="opacity-70">{counts[f.id]}</span>
                  </button>
                ))}
              </div>
            </div>

            {loading && !data ? (
              <div className="p-5"><PageSkeleton cards={0} /></div>
            ) : filtered.length === 0 ? (
              <EmptyState
                icon={CalendarOff}
                title={leaves.length === 0 ? 'No leave requests yet' : `No ${filter} requests`}
                description={leaves.length === 0 ? 'Need a day off? Apply for leave and it will be sent to the principal’s office for approval.' : 'Try a different filter to see your other requests.'}
                action={leaves.length === 0 ? <Button size="sm" icon={Plus} onClick={openApply}>Apply for leave</Button> : <Button size="sm" variant="outline" onClick={() => setFilter('all')}>Show all requests</Button>}
              />
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((leave, i) => {
                  const meta = STATUS_META[leave.status];
                  const StatusIcon = meta.icon;
                  const days = dayCount(leave.fromDate, leave.toDate);
                  return (
                    <motion.li
                      key={leave.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: Math.min(i * 0.03, 0.2) }}
                      className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-6"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <span className={cn('mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', TYPE_TILE[leave.type])}>
                          <CalendarOff className="h-[18px] w-[18px]" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-slate-900 dark:text-white">{leave.type}</p>
                            <Badge variant="slate">{days} day{days === 1 ? '' : 's'}</Badge>
                          </div>
                          <p className="mt-1 inline-flex flex-wrap items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                            <CalendarDays className="h-3.5 w-3.5 text-brand-500" aria-hidden="true" />
                            {formatDate(parseISODate(leave.fromDate))}
                            {leave.toDate !== leave.fromDate && <> <span aria-hidden="true">→</span> {formatDate(parseISODate(leave.toDate))}</>}
                          </p>
                          <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-slate-600 dark:text-slate-300">{leave.reason}</p>
                          <p className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                            Applied {formatDate(new Date(leave.appliedOn))}
                            {leave.reviewedBy ? ` · Reviewed by ${leave.reviewedBy}` : ''}
                          </p>
                        </div>
                      </div>
                      <Badge variant={meta.variant} icon={StatusIcon} size="md" className="self-start">{meta.label}</Badge>
                    </motion.li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>

      {/* ------------------------------- Apply modal ------------------------------ */}
      <Modal
        open={formOpen} onClose={() => { if (!saving) setFormOpen(false); }}
        title="Apply for leave" description="Your request goes to the principal’s office. You’ll see the decision on this page once it is reviewed."
        size="lg" closeOnBackdrop={!saving}
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" form="leave-form" icon={Send} loading={saving}>{saving ? 'Submitting…' : 'Submit request'}</Button>
          </>
        }
      >
        <form id="leave-form" onSubmit={handleApply} noValidate className="space-y-4">
          {formError && (
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 px-3.5 py-3 text-xs font-medium leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" /> {formError}
            </div>
          )}
          <Field label="Leave type" htmlFor="lv-type" hint={`${selectedLeft} of ${ENTITLEMENT[form.type]} day${ENTITLEMENT[form.type] === 1 ? '' : 's'} remaining this year`} required>
            <Select id="lv-type" value={form.type} disabled={saving} onChange={(e) => setField('type', e.target.value as LeaveType)}>
              {LEAVE_TYPES.map((tp) => <option key={tp} value={tp}>{tp}</option>)}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="From date" htmlFor="lv-from" error={errors.fromDate} required>
              <Input id="lv-from" type="date" value={form.fromDate} error={Boolean(errors.fromDate)} disabled={saving} onChange={(e) => setField('fromDate', e.target.value)} />
            </Field>
            <Field label="To date" htmlFor="lv-to" error={errors.toDate} required>
              <Input id="lv-to" type="date" value={form.toDate} min={form.fromDate || undefined} error={Boolean(errors.toDate)} disabled={saving} onChange={(e) => setField('toDate', e.target.value)} />
            </Field>
          </div>
          {formDays > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-brand-50/70 px-3.5 py-2.5 text-xs font-semibold text-brand-700 dark:bg-brand-500/10 dark:text-brand-200">
              <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" aria-hidden="true" /> Duration: {formDays} day{formDays === 1 ? '' : 's'}</span>
              <span className={cn('text-[11px] font-bold', formDays > selectedLeft ? 'text-rose-600 dark:text-rose-400' : 'text-brand-600/80 dark:text-brand-300/80')}>
                {formDays > selectedLeft ? `Exceeds your indicative balance by ${formDays - selectedLeft} day${formDays - selectedLeft === 1 ? '' : 's'}` : `${selectedLeft - formDays} day${selectedLeft - formDays === 1 ? '' : 's'} would remain`}
              </span>
            </div>
          )}
          <Field label="Reason" htmlFor="lv-reason" error={errors.reason} hint={`${form.reason.trim().length} characters · minimum 10`} required>
            <Textarea
              id="lv-reason" rows={3} value={form.reason} error={Boolean(errors.reason)} disabled={saving}
              onChange={(e) => setField('reason', e.target.value)}
              placeholder="e.g. Attending a family function out of town / medical rest advised by doctor…"
            />
          </Field>
          <p className="flex items-start gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
            <Clock className="mt-px h-3.5 w-3.5 shrink-0 text-brand-500" aria-hidden="true" />
            Requests are usually reviewed within one working day. Please inform your class students about any planned absence once approved.
          </p>
        </form>
      </Modal>
    </div>
  );
}
