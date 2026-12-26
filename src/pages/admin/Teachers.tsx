import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle, CalendarOff, Check, CheckCircle2, Clock, Eye, Filter, Mail, Pencil, Phone, Plus, RefreshCw,
  Search, Trash2, UserCog, UserRoundCheck, Users, X, XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDataVersion } from '../../hooks/useDataVersion';
import { useEditWatch } from '../../hooks/useEditWatch';
import { EditNotice } from '../../components/ui/EditNotice';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import {
  createTeacher, deleteTeacher, getDepartments, getTeacherById, listLeaveRequests, listTeachers, reviewLeaveRequest, updateTeacher,
  type LeaveRequestWithTeacher, type TeacherInput, type TeacherQuery,
} from '../../services/teacherService';
import { CLASS_OPTIONS } from '../../services/studentService';
import type { LeaveRequest, Teacher } from '../../types';
import { cn, formatDate } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { Field, Input, Select, Textarea } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Table, type Column, type SortState } from '../../components/ui/Table';
import { Pagination } from '../../components/ui/Pagination';
import { Tabs } from '../../components/ui/Tabs';
import { PageSkeleton, TableSkeleton } from '../../components/ui/PageSkeleton';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import { tr } from '../../lib/tr';
import { CountUp } from '../../components/ui/AnimatedCounter';
import { RefreshList } from '../../components/ui/RefreshList';

const PAGE_SIZE = 8;

interface TeacherForm {
  employeeId: string; name: string; email: string; phone: string; gender: Teacher['gender'];
  qualification: string; experienceYears: string; department: string; designation: string;
  subjects: string; classes: string; joinDate: string; status: Teacher['status']; bio: string;
}

const EMPTY_TEACHER_FORM: TeacherForm = {
  employeeId: '', name: '', email: '', phone: '', gender: 'Female', qualification: '', experienceYears: '',
  department: 'Science', designation: 'Assistant Teacher', subjects: '', classes: '', joinDate: '', status: 'active', bio: '',
};

const DEPARTMENTS = ['Science', 'Mathematics', 'English', 'Computer Science', 'Commerce', 'Humanities', 'Physical Education', 'Arts'];
const DESIGNATIONS = ['Principal', 'Vice Principal', 'Head of Department', 'Senior Teacher', 'Assistant Teacher', 'Lab Assistant', 'Visiting Faculty'];
const SUBJECT_SUGGESTIONS = ['Physics', 'Chemistry', 'Biology', 'Mathematics', 'English', 'Computer Science', 'Accountancy', 'Business Studies', 'Economics', 'History', 'Geography', 'Hindi', 'Physical Education'];

function teacherToForm(t: Teacher): TeacherForm {
  return {
    employeeId: t.employeeId, name: t.name, email: t.email, phone: t.phone, gender: t.gender, qualification: t.qualification,
    experienceYears: String(t.experienceYears), department: t.department, designation: t.designation,
    subjects: t.subjects.join(', '), classes: t.classes.join(', '), joinDate: t.joinDate.slice(0, 10), status: t.status, bio: t.bio,
  };
}

function validateTeacher(f: TeacherForm): Partial<Record<keyof TeacherForm, string>> {
  const e: Partial<Record<keyof TeacherForm, string>> = {};
  if (f.name.trim().length < 3) e.name = tr('Full name must be at least 3 characters.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = tr('Enter a valid email address.');
  if (!/^[6-9]\d{9}$/.test(f.phone.replace(/\D/g, ''))) e.phone = tr('Enter a valid 10-digit Indian mobile number.');
  if (f.qualification.trim().length < 2) e.qualification = tr('Qualification is required (e.g. M.Sc, B.Ed).');
  const exp = Number(f.experienceYears);
  if (!f.experienceYears.trim() || !Number.isFinite(exp) || exp < 0 || exp > 50) e.experienceYears = tr('Enter experience between 0 and 50 years.');
  if (f.department.trim().length < 2) e.department = tr('Department is required.');
  if (f.designation.trim().length < 2) e.designation = tr('Designation is required.');
  if (f.subjects.split(',').map((s) => s.trim()).filter(Boolean).length === 0) e.subjects = tr('Add at least one subject (comma separated).');
  if (!f.joinDate) e.joinDate = tr('Joining date is required.');
  return e;
}

const LEAVE_STATUS_META: Record<LeaveRequest['status'], { label: string; variant: BadgeVariant }> = {
  pending: { label: 'Pending review', variant: 'amber' },
  approved: { label: 'Approved', variant: 'emerald' },
  rejected: { label: 'Rejected', variant: 'rose' },
};

const LEAVE_TYPE_TONE: Record<LeaveRequest['type'], BadgeVariant> = {
  'Casual Leave': 'sky', 'Sick Leave': 'rose', 'Earned Leave': 'violet', 'Compensatory Off': 'teal',
};

/** Admin → Teachers: directory with CRUD, plus leave request approvals. */
export default function AdminTeachers() {
  useDocumentTitle('Teachers');
  const { toast, t } = useApp();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [tab, setTab] = useState<'teachers' | 'leaves'>('teachers');

  // Teacher directory query
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [status, setStatus] = useState<'' | 'active' | 'on_leave'>('');
  const [sort, setSort] = useState<SortState>({ key: 'name', dir: 'asc' });
  const [page, setPage] = useState(1);

  // Teacher form
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Teacher | null>(null);
  const [form, setForm] = useState<TeacherForm>(EMPTY_TEACHER_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof TeacherForm, string>>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Teacher | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Leaves
  const [leaveFilter, setLeaveFilter] = useState<'all' | LeaveRequest['status']>('all');
  const [reviewing, setReviewing] = useState<{ id: string; decision: 'approved' | 'rejected' } | null>(null);
  const [leaveError, setLeaveError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => { setSearch(searchInput); setPage(1); }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const dataVersion = useDataVersion();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const departments = useMemo(() => Array.from(new Set([...getDepartments(), ...DEPARTMENTS])).sort(), [dataVersion]);

  const query = useMemo<TeacherQuery>(() => ({
    search, department, status,
    sortBy: sort.key === 'experienceYears' || sort.key === 'department' ? sort.key : 'name',
    sortDir: sort.dir === 'desc' ? 'desc' : 'asc', page, pageSize: PAGE_SIZE,
  }), [search, department, status, sort, page]);

  const { data, loading, error, refetch } = useApi(() => listTeachers(query), [query]);
  const leavesApi = useApi(() => listLeaveRequests(), []);

  const leaves = leavesApi.data ?? [];
  const pendingCount = leaves.filter((l) => l.status === 'pending').length;
  const filteredLeaves = useMemo(() => (leaveFilter === 'all' ? leaves : leaves.filter((l) => l.status === leaveFilter)), [leaves, leaveFilter]);

  const openAdd = useCallback(() => {
    setEditing(null);
    setForm({ ...EMPTY_TEACHER_FORM, joinDate: new Date().toISOString().slice(0, 10) });
    setErrors({});
    setFormError('');
    setFormOpen(true);
  }, []);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openAdd();
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams, openAdd]);

  const openEdit = (teacher: Teacher) => {
    setEditing(teacher);
    setForm(teacherToForm(teacher));
    setErrors({});
    setFormError('');
    setFormOpen(true);
  };

  const watch = useEditWatch(formOpen, editing, getTeacherById, teacherToForm);

  const setField = <K extends keyof TeacherForm>(key: K, value: TeacherForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
    if (formError) setFormError('');
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    const nextErrors = validateTeacher(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setFormError(tr('Please fix the highlighted fields before saving.'));
      return;
    }
    setSaving(true);
    setFormError('');
    const payload: TeacherInput = {
      employeeId: form.employeeId.trim() || undefined, name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(),
      gender: form.gender, qualification: form.qualification.trim(), experienceYears: Number(form.experienceYears),
      department: form.department.trim(), designation: form.designation.trim(),
      subjects: form.subjects.split(',').map((s) => s.trim()).filter(Boolean),
      classes: form.classes.split(',').map((s) => s.trim()).filter(Boolean),
      joinDate: form.joinDate, status: form.status, bio: form.bio.trim(),
    };
    try {
      if (editing) {
        const updated = await updateTeacher(editing.id, payload);
        toast(tr('Teacher updated'), { description: tr('{0}’s profile was saved successfully.', updated.name), variant: 'success' });
      } else {
        const created = await createTeacher(payload);
        toast(tr('Teacher added'), { description: tr('{0} can sign in with {1} and the starter password.', created.name, created.email), variant: 'success' });
        setPage(1);
      }
      setFormOpen(false);
      await refetch();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The record could not be saved. Please try again.';
      setFormError(message);
      toast(editing ? tr('Could not update teacher') : tr('Could not add teacher'), { description: message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteTeacher(deleteTarget.id);
      toast(tr('Teacher removed'), { description: tr('{0} was removed from the faculty directory.', deleteTarget.name), variant: 'success' });
      setDeleteTarget(null);
      await refetch();
    } catch (err) {
      toast(tr('Could not remove teacher'), { description: err instanceof Error ? err.message : tr('Please try again.'), variant: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  const handleReview = async (leave: LeaveRequestWithTeacher, decision: 'approved' | 'rejected') => {
    setReviewing({ id: leave.id, decision });
    setLeaveError(null);
    try {
      await reviewLeaveRequest(leave.id, decision);
      await leavesApi.refetch();
      toast(decision === 'approved' ? tr('Leave approved') : tr('Leave rejected'), {
        description: tr('{0}’s {1} request ({2} – {3}) was {4}.', leave.teacherName, tr(leave.type).toLowerCase(), formatDate(new Date(leave.fromDate)), formatDate(new Date(leave.toDate)), decision),
        variant: decision === 'approved' ? 'success' : 'info',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not update the leave request.';
      setLeaveError(message);
      toast(tr('Could not review leave request'), { description: message, variant: 'error' });
    } finally {
      setReviewing(null);
    }
  };

  const activeFilters = Boolean(search || department || status);
  const clearFilters = () => { setSearchInput(''); setSearch(''); setDepartment(''); setStatus(''); setPage(1); };

  const columns: Array<Column<Teacher>> = [
    {
      key: 'name', header: tr('Teacher'), sortKey: 'name',
      render: (tc) => (
        <div className="flex items-center gap-3">
          <Avatar name={tc.name} color={tc.avatarColor} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">{tc.name}</p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-300">{tc.email}</p>
          </div>
        </div>
      ),
    },
    { key: 'employeeId', header: tr('Employee ID'), render: (tc) => <span className="font-mono text-xs font-medium text-slate-600 dark:text-slate-300">{tc.employeeId}</span> },
    {
      key: 'department', header: tr('Department'), sortKey: 'department',
      render: (tc) => (
        <div>
          <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{tc.department}</p>
          <p className="text-xs text-slate-600 dark:text-slate-300">{tc.designation}</p>
        </div>
      ),
    },
    {
      key: 'subjects', header: tr('Subjects'),
      render: (tc) => (
        <div className="flex max-w-[220px] flex-wrap gap-1">
          {tc.subjects.slice(0, 2).map((s) => <Badge key={s} variant="slate">{s}</Badge>)}
          {tc.subjects.length > 2 && <Badge variant="indigo">+{tc.subjects.length - 2}</Badge>}
        </div>
      ),
    },
    {
      key: 'experience', header: tr('Experience'), sortKey: 'experienceYears', align: 'right',
      render: (tc) => <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">{tr('{0} yr{1}', tc.experienceYears, tc.experienceYears === 1 ? '' : 's')}</span>,
    },
    {
      key: 'status', header: t('status'),
      render: (tc) => <Badge variant={tc.status === 'active' ? 'emerald' : 'amber'} dot>{tc.status === 'active' ? tr('Active') : tr('On leave')}</Badge>,
    },
    {
      key: 'actions', header: '', align: 'right',
      render: (tc) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <button type="button" aria-label={tr('View {0}', tc.name)} title={tr('View profile')} onClick={() => navigate(`/admin/teachers/${tc.id}`)} className="focus-ring flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 transition hover:bg-brand-50 hover:text-brand-600 dark:hover:bg-brand-500/15 dark:hover:text-brand-300"><Eye className="h-4 w-4" aria-hidden="true" /></button>
          <button type="button" aria-label={tr('Edit {0}', tc.name)} title={tr('Edit teacher')} onClick={() => openEdit(tc)} className="focus-ring flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 transition hover:bg-sky-50 hover:text-sky-600 dark:hover:bg-sky-500/15 dark:hover:text-sky-300"><Pencil className="h-4 w-4" aria-hidden="true" /></button>
          <button type="button" aria-label={tr('Remove {0}', tc.name)} title={tr('Remove teacher')} onClick={() => setDeleteTarget(tc)} className="focus-ring flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={t('navTeachers')}
        description={tr('Manage faculty records, assign departments and review leave requests.')}
        actions={<Button size="sm" icon={UserRoundCheck} onClick={openAdd}>{tr('Add teacher')}</Button>}
      />

      <Tabs
        ariaLabel={tr('Teachers sections')} active={tab} onChange={(id) => setTab(id as 'teachers' | 'leaves')} variant="pill"
        tabs={[
          { id: 'teachers', label: tr('Faculty directory'), icon: Users },
          { id: 'leaves', label: tr('Leave requests'), icon: CalendarOff, count: pendingCount },
        ]}
      />

      {/* -------------------------------- Teachers ------------------------------- */}
      {tab === 'teachers' && (
        <div role="tabpanel" id="panel-teachers" aria-labelledby="tab-teachers" className="mt-4">
          <Card className="p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                <input
                  type="search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)}
                  placeholder={tr('Search by name, email, employee ID or subject…')} aria-label={tr('Search teachers')}
                  className="input-base pl-10"
                />
              </div>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                <Select aria-label={tr('Filter by department')} value={department} onChange={(e) => { setDepartment(e.target.value); setPage(1); }} className="sm:w-[170px]">
                  <option value="">{tr('All departments')}</option>
                  {departments.map((d) => <option key={d} value={d}>{tr(d)}</option>)}
                </Select>
                <Select aria-label={tr('Filter by status')} value={status} onChange={(e) => { setStatus(e.target.value as '' | 'active' | 'on_leave'); setPage(1); }} className="sm:w-[135px]">
                  <option value="">{tr('All status')}</option>
                  <option value="active">{tr('Active')}</option>
                  <option value="on_leave">{tr('On leave')}</option>
                </Select>
                <Select
                  aria-label={tr('Sort teachers')} className="col-span-2 sm:w-[175px]" value={`${sort.key}:${sort.dir}`}
                  onChange={(e) => { const [key, dir] = e.target.value.split(':'); setSort({ key, dir: dir as 'asc' | 'desc' }); setPage(1); }}
                >
                  <option value="name:asc">{tr('Name (A–Z)')}</option>
                  <option value="name:desc">{tr('Name (Z–A)')}</option>
                  <option value="experienceYears:desc">{tr('Experience (high → low)')}</option>
                  <option value="department:asc">{tr('Department (A–Z)')}</option>
                </Select>
                {activeFilters && <Button variant="ghost" size="sm" icon={X} onClick={clearFilters} className="col-span-2 sm:col-span-1">{tr('Clear')}</Button>}
              </div>
            </div>
            {data && (
              <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-300">
                <Filter className="h-3.5 w-3.5" aria-hidden="true" />{tr('Showing')}{' '}<strong className="text-slate-800 dark:text-slate-200">{data.total}</strong>{' '}{tr('teacher{0}{1}', data.total === 1 ? '' : 's', activeFilters ? tr(' matching your filters') : tr(' in total'))}{loading && <RefreshCw className="h-3 w-3 animate-spin text-brand-500" aria-hidden="true" />}
              </p>
            )}
          </Card>

          <Card className="mt-5 overflow-hidden">
            {error ? (
              <ErrorState title={tr('Couldn’t load teachers')} message={error} onRetry={refetch} />
            ) : (
              <>
                <Table
                  columns={columns} data={data?.data ?? []} rowKey={(tc) => tc.id} loading={loading && !data}
                  sort={sort} onSortChange={(next) => { setSort(next); setPage(1); }}
                  onRowClick={(tc) => navigate(`/admin/teachers/${tc.id}`)} caption={tr('Faculty directory')}
                  empty={
                    <div className="py-8 text-center">
                      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"><UserRoundCheck className="h-6 w-6" aria-hidden="true" /></span>
                      <h3 className="mt-3 text-sm font-semibold text-ink">{activeFilters ? tr('No teachers match your filters') : tr('No teachers yet')}</h3>
                      <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-300">{activeFilters ? tr('Try a different search term or clear the filters.') : tr('Add your first faculty member to get started.')}</p>
                      <div className="mt-4">{activeFilters ? <Button size="sm" variant="outline" onClick={clearFilters}>{tr('Clear filters')}</Button> : <Button size="sm" icon={Plus} onClick={openAdd}>{tr('Add teacher')}</Button>}</div>
                    </div>
                  }
                />
                {data && data.total > 0 && (
                  <div className="border-t border-slate-100 px-5 py-4 dark:border-slate-800">
                    <Pagination page={data.page} totalPages={data.totalPages} total={data.total} pageSize={data.pageSize} onPageChange={setPage} />
                  </div>
                )}
              </>
            )}
          </Card>
        </div>
      )}

      {/* --------------------------------- Leaves -------------------------------- */}
      {tab === 'leaves' && (
        <div role="tabpanel" id="panel-leaves" aria-labelledby="tab-leaves" className="mt-4 space-y-5">
          {/* Summary */}
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { label: tr('Pending review'), value: leaves.filter((l) => l.status === 'pending').length, icon: Clock, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
              { label: tr('Approved'), value: leaves.filter((l) => l.status === 'approved').length, icon: CheckCircle2, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
              { label: tr('Rejected'), value: leaves.filter((l) => l.status === 'rejected').length, icon: XCircle, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
            ].map((s) => (
              <Card key={s.label} className="flex items-center gap-4 p-4">
                <div>
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr(s.label)}</p>
                  <p className="mt-0.5 font-display text-2xl font-semibold leading-none text-ink"><CountUp text={s.value} /></p>
                </div>
              </Card>
            ))}
          </div>

          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
              <div className="flex items-center gap-3">
                <div>
                  <h2 className="text-base font-semibold text-ink">{tr('Leave requests')}</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Approve or reject requests submitted by faculty')}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={tr('Filter leave requests')}>
                {(['all', 'pending', 'approved', 'rejected'] as const).map((f) => (
                  <button
                    key={f} type="button" onClick={() => setLeaveFilter(f)} aria-pressed={leaveFilter === f}
                    className={cn(
                      'focus-ring rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition',
                      leaveFilter === f ? 'bg-brand-100 text-brand-800 dark:bg-brand-500/30 dark:text-brand-50' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700',
                    )}
                  >
                    {tr(f)} {f !== 'all' && <span className="ml-0.5">{leaves.filter((l) => l.status === f).length}</span>}
                  </button>
                ))}
              </div>
            </div>

            {leavesApi.error && (
              <div className="px-5 py-4"><ErrorState compact title={tr('Couldn’t load leave requests')} message={leavesApi.error} onRetry={leavesApi.refetch} /></div>
            )}
            {leavesApi.loading && !leavesApi.data && <div className="p-5"><TableSkeleton rows={3} cols={5} /></div>}
            {leaveError && (
              <p role="alert" className="mx-5 mt-4 flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-2 text-xs font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" /> {tr(leaveError)}
              </p>
            )}

            {leavesApi.data && filteredLeaves.length === 0 ? (
              <EmptyState
                icon={CalendarOff} title={leaveFilter === 'all' ? tr('No leave requests yet') : tr('No {0} requests', leaveFilter)}
                description={leaveFilter === 'all' ? tr('When teachers apply for leave, their requests will show up here for review.') : tr('Try a different filter to see other requests.')}
              />
            ) : leavesApi.data && (
              <RefreshList items={filteredLeaves} as="ul" className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredLeaves.map((leave, i) => {
                  const days = Math.max(1, Math.round((new Date(leave.toDate).getTime() - new Date(leave.fromDate).getTime()) / 86400000) + 1);
                  const meta = LEAVE_STATUS_META[leave.status];
                  const busy = reviewing?.id === leave.id;
                  const anyBusy = reviewing !== null;
                  return (
                    <li
                      key={leave.id}
                      className="flex flex-col gap-4 px-5 py-4 sm:px-6 xl:flex-row xl:items-center"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-4">
                        <Avatar name={leave.teacherName} color={leave.teacherAvatarColor} size="md" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-ink">{leave.teacherName}</p>
                            <Badge variant={LEAVE_TYPE_TONE[leave.type]}>{tr(leave.type)}</Badge>
                            <Badge variant={meta.variant} dot>{tr(meta.label)}</Badge>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-300">{tr('{0} · {1} · Applied {2}', leave.department, leave.employeeId, formatDate(new Date(leave.appliedOn)))}</p>
                          <p className="mt-2 inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
                            <span>{formatDate(new Date(leave.fromDate))}</span>
                            <span className="text-slate-600 dark:text-slate-300" aria-hidden="true">→</span>
                            <span>{formatDate(new Date(leave.toDate))}</span>
                            <span className="rounded-md bg-brand-50 px-1.5 py-0.5 text-xs text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">{tr('{0} day{1}', days, days === 1 ? '' : 's')}</span>
                          </p>
                          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300"><span className="font-medium text-slate-500 dark:text-slate-300">{tr('Reason:')}</span> {leave.reason}</p>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-2 xl:justify-end">
                        {leave.status === 'pending' ? (
                          <>
                            <Button size="sm" variant="outline" icon={X} loading={busy && reviewing?.decision === 'rejected'} disabled={anyBusy && !(busy && reviewing?.decision === 'rejected')} onClick={() => void handleReview(leave, 'rejected')}>{tr('Reject')}</Button>
                            <Button size="sm" variant="success" icon={Check} loading={busy && reviewing?.decision === 'approved'} disabled={anyBusy && !(busy && reviewing?.decision === 'approved')} onClick={() => void handleReview(leave, 'approved')}>{tr('Approve')}</Button>
                          </>
                        ) : (
                          <Badge variant={meta.variant} icon={leave.status === 'approved' ? CheckCircle2 : XCircle} size="md">
                            {leave.status === 'approved' ? tr('Approved') : tr('Rejected')}{leave.reviewedBy ? ` · ${leave.reviewedBy.split(' (')[0]}` : ''}
                          </Badge>
                        )}
                      </div>
                    </li>
                  );
                })}
              </RefreshList>
            )}
          </Card>
        </div>
      )}

      {/* ----------------------------- Add/edit modal ---------------------------- */}
      <Modal
        open={formOpen} onClose={() => { if (!saving) setFormOpen(false); }}
        title={editing ? tr('Edit teacher: {0}', editing.name) : tr('Add new teacher')}
        description={editing ? tr('Update personal, professional or assignment details.') : tr('Add a faculty member to the directory. Employee ID is generated automatically if left blank.')}
        size="xl" closeOnBackdrop={!saving}
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={saving}>{tr('Cancel')}</Button>
            <Button type="submit" form="teacher-form" loading={saving} icon={editing ? undefined : UserRoundCheck}>{saving ? tr('Saving…') : editing ? tr('Save changes') : tr('Add teacher')}</Button>
          </>
        }
      >
        <form id="teacher-form" onSubmit={handleSave} noValidate className="space-y-6">
          <EditNotice newer={Boolean(watch.newer)} removed={watch.removed} onLoad={() => { if (watch.newer) openEdit(watch.newer); }} />
          {formError && (
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-3 text-xs font-medium leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" /> {tr(formError)}
            </div>
          )}

          <fieldset>
            <legend className="mb-3 flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-300">
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-brand-50 text-xs text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">1</span>{' '}{tr('Personal details')}</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={tr('Full name')} htmlFor="tc-name" error={errors.name} required className="sm:col-span-2">
                <Input id="tc-name" value={form.name} error={Boolean(errors.name)} onChange={(e) => setField('name', e.target.value)} placeholder={tr('e.g. Dr. Meera Krishnan')} autoComplete="off" />
              </Field>
              <Field label={tr('Email address')} htmlFor="tc-email" error={errors.email} required>
                <Input id="tc-email" type="email" value={form.email} error={Boolean(errors.email)} onChange={(e) => setField('email', e.target.value)} placeholder="name@sahilms.edu.in" autoComplete="off" />
              </Field>
              <Field label={tr('Mobile number')} htmlFor="tc-phone" error={errors.phone} required>
                <Input id="tc-phone" inputMode="numeric" value={form.phone} error={Boolean(errors.phone)} onChange={(e) => setField('phone', e.target.value)} placeholder={tr('10-digit mobile number')} autoComplete="off" />
              </Field>
              <div className="grid grid-cols-2 gap-4">
                <Field label={tr('Gender')} htmlFor="tc-gender">
                  <Select id="tc-gender" value={form.gender} onChange={(e) => setField('gender', e.target.value as Teacher['gender'])}>
                    <option value="Female">{tr('Female')}</option>
                    <option value="Male">{tr('Male')}</option>
                  </Select>
                </Field>
                <Field label={tr('Employee ID')} htmlFor="tc-emp" hint={tr('Auto if blank')}>
                  <Input id="tc-emp" value={form.employeeId} onChange={(e) => setField('employeeId', e.target.value)} placeholder={tr('e.g. SAH-T-019')} autoComplete="off" />
                </Field>
              </div>
              <Field label={tr('Joining date')} htmlFor="tc-join" error={errors.joinDate} required>
                <Input id="tc-join" type="date" value={form.joinDate} error={Boolean(errors.joinDate)} onChange={(e) => setField('joinDate', e.target.value)} />
              </Field>
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-3 flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-300">
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-brand-50 text-xs text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">2</span>{' '}{tr('Professional details')}</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={tr('Qualification')} htmlFor="tc-qual" error={errors.qualification} required>
                <Input id="tc-qual" value={form.qualification} error={Boolean(errors.qualification)} onChange={(e) => setField('qualification', e.target.value)} placeholder={tr('e.g. M.Sc Physics, B.Ed')} />
              </Field>
              <Field label={tr('Experience (years)')} htmlFor="tc-exp" error={errors.experienceYears} required>
                <Input id="tc-exp" type="number" min={0} max={50} value={form.experienceYears} error={Boolean(errors.experienceYears)} onChange={(e) => setField('experienceYears', e.target.value)} placeholder="e.g. 8" />
              </Field>
              <Field label={tr('Department')} htmlFor="tc-dept" error={errors.department} required>
                <Select id="tc-dept" value={form.department} error={Boolean(errors.department)} onChange={(e) => setField('department', e.target.value)}>
                  {departments.map((d) => <option key={d} value={d}>{tr(d)}</option>)}
                </Select>
              </Field>
              <Field label={tr('Designation')} htmlFor="tc-desig" error={errors.designation} required>
                <Select id="tc-desig" value={form.designation} error={Boolean(errors.designation)} onChange={(e) => setField('designation', e.target.value)}>
                  {Array.from(new Set([form.designation, ...DESIGNATIONS])).filter(Boolean).map((d) => <option key={d} value={d}>{tr(d)}</option>)}
                </Select>
              </Field>
              <Field label={tr('Subjects taught')} htmlFor="tc-subjects" error={errors.subjects} hint={tr('Separate multiple subjects with commas')} required className="sm:col-span-2">
                <Input id="tc-subjects" value={form.subjects} error={Boolean(errors.subjects)} onChange={(e) => setField('subjects', e.target.value)} placeholder={tr('e.g. Physics, Lab Practicals')} list="subject-suggestions" />
                <datalist id="subject-suggestions">{SUBJECT_SUGGESTIONS.map((s) => <option key={s} value={s} />)}</datalist>
              </Field>
              <Field label={tr('Classes assigned')} htmlFor="tc-classes" hint={tr('Comma separated · leave blank if not a class teacher')} className="sm:col-span-2">
                <Input id="tc-classes" value={form.classes} onChange={(e) => setField('classes', e.target.value)} placeholder={tr('e.g. Class 11 - Science, Class 12 - Science')} list="class-suggestions" />
                <datalist id="class-suggestions">{CLASS_OPTIONS.map((c) => <option key={c} value={c} />)}</datalist>
              </Field>
              <Field label={tr('Employment status')} htmlFor="tc-status">
                <Select id="tc-status" value={form.status} onChange={(e) => setField('status', e.target.value as Teacher['status'])}>
                  <option value="active">{tr('Active')}</option>
                  <option value="on_leave">{tr('On leave')}</option>
                </Select>
              </Field>
              <Field label={tr('Short bio')} htmlFor="tc-bio" hint={tr('Shown on the teacher profile')} className="sm:col-span-2">
                <Textarea id="tc-bio" rows={3} value={form.bio} onChange={(e) => setField('bio', e.target.value)} placeholder={tr('Teaching philosophy, achievements, research interests…')} />
              </Field>
            </div>
          </fieldset>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => { if (!deleting) setDeleteTarget(null); }}
        onConfirm={handleDelete}
        title={tr('Remove this teacher?')}
        message={deleteTarget ? tr('{0} ({1}) will be removed from the faculty directory. Courses assigned to them will need to be reassigned. This action cannot be undone.', deleteTarget.name, deleteTarget.employeeId) : ''}
        confirmLabel={deleting ? tr('Removing…') : tr('Remove teacher')}
        cancelLabel={tr('Keep teacher')}
        variant="danger"
        icon={Trash2}
        loading={deleting}
      />
    </div>
  );
}
