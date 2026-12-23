import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertCircle, CalendarOff, Check, CheckCircle2, Clock, Eye, Filter, Mail, Pencil, Phone, Plus, RefreshCw,
  Search, Trash2, UserCog, UserRoundCheck, Users, X, XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import {
  createTeacher, deleteTeacher, getDepartments, listLeaveRequests, listTeachers, reviewLeaveRequest, updateTeacher,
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
  if (f.name.trim().length < 3) e.name = 'Full name must be at least 3 characters.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = 'Enter a valid email address.';
  if (!/^[6-9]\d{9}$/.test(f.phone.replace(/\D/g, ''))) e.phone = 'Enter a valid 10-digit Indian mobile number.';
  if (f.qualification.trim().length < 2) e.qualification = 'Qualification is required (e.g. M.Sc, B.Ed).';
  const exp = Number(f.experienceYears);
  if (!f.experienceYears.trim() || !Number.isFinite(exp) || exp < 0 || exp > 50) e.experienceYears = 'Enter experience between 0 and 50 years.';
  if (f.department.trim().length < 2) e.department = 'Department is required.';
  if (f.designation.trim().length < 2) e.designation = 'Designation is required.';
  if (f.subjects.split(',').map((s) => s.trim()).filter(Boolean).length === 0) e.subjects = 'Add at least one subject (comma separated).';
  if (!f.joinDate) e.joinDate = 'Joining date is required.';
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

  const departments = useMemo(() => Array.from(new Set([...getDepartments(), ...DEPARTMENTS])).sort(), []);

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
      setFormError('Please fix the highlighted fields before saving.');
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
        toast('Teacher updated', { description: `${updated.name}’s profile was saved successfully.`, variant: 'success' });
      } else {
        const created = await createTeacher(payload);
        toast('Teacher added! 🎉', { description: `${created.name} joined the ${created.department} department (${created.employeeId}).`, variant: 'success' });
        setPage(1);
      }
      setFormOpen(false);
      await refetch();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The record could not be saved. Please try again.';
      setFormError(message);
      toast(editing ? 'Could not update teacher' : 'Could not add teacher', { description: message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteTeacher(deleteTarget.id);
      toast('Teacher removed', { description: `${deleteTarget.name} was removed from the faculty directory.`, variant: 'success' });
      setDeleteTarget(null);
      await refetch();
    } catch (err) {
      toast('Could not remove teacher', { description: err instanceof Error ? err.message : 'Please try again.', variant: 'error' });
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
      toast(decision === 'approved' ? 'Leave approved' : 'Leave rejected', {
        description: `${leave.teacherName}’s ${leave.type.toLowerCase()} request (${formatDate(new Date(leave.fromDate))} – ${formatDate(new Date(leave.toDate))}) was ${decision}.`,
        variant: decision === 'approved' ? 'success' : 'info',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not update the leave request.';
      setLeaveError(message);
      toast('Could not review leave request', { description: message, variant: 'error' });
    } finally {
      setReviewing(null);
    }
  };

  const activeFilters = Boolean(search || department || status);
  const clearFilters = () => { setSearchInput(''); setSearch(''); setDepartment(''); setStatus(''); setPage(1); };

  const columns: Array<Column<Teacher>> = [
    {
      key: 'name', header: 'Teacher', sortKey: 'name',
      render: (tc) => (
        <div className="flex items-center gap-3">
          <Avatar name={tc.name} color={tc.avatarColor} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-bold text-slate-900 dark:text-white">{tc.name}</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{tc.email}</p>
          </div>
        </div>
      ),
    },
    { key: 'employeeId', header: 'Employee ID', render: (tc) => <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300">{tc.employeeId}</span> },
    {
      key: 'department', header: 'Department', sortKey: 'department',
      render: (tc) => (
        <div>
          <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-100">{tc.department}</p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">{tc.designation}</p>
        </div>
      ),
    },
    {
      key: 'subjects', header: 'Subjects',
      render: (tc) => (
        <div className="flex max-w-[220px] flex-wrap gap-1">
          {tc.subjects.slice(0, 2).map((s) => <Badge key={s} variant="slate">{s}</Badge>)}
          {tc.subjects.length > 2 && <Badge variant="indigo">+{tc.subjects.length - 2}</Badge>}
        </div>
      ),
    },
    {
      key: 'experience', header: 'Experience', sortKey: 'experienceYears', align: 'center',
      render: (tc) => <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{tc.experienceYears} yr{tc.experienceYears === 1 ? '' : 's'}</span>,
    },
    {
      key: 'status', header: t('status'),
      render: (tc) => <Badge variant={tc.status === 'active' ? 'emerald' : 'amber'} dot>{tc.status === 'active' ? 'Active' : 'On leave'}</Badge>,
    },
    {
      key: 'actions', header: '', align: 'right',
      render: (tc) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <button type="button" aria-label={`View ${tc.name}`} title="View profile" onClick={() => navigate(`/admin/teachers/${tc.id}`)} className="focus-ring flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-brand-50 hover:text-brand-600 dark:hover:bg-brand-500/15 dark:hover:text-brand-300"><Eye className="h-4 w-4" aria-hidden="true" /></button>
          <button type="button" aria-label={`Edit ${tc.name}`} title="Edit teacher" onClick={() => openEdit(tc)} className="focus-ring flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-sky-50 hover:text-sky-600 dark:hover:bg-sky-500/15 dark:hover:text-sky-300"><Pencil className="h-4 w-4" aria-hidden="true" /></button>
          <button type="button" aria-label={`Remove ${tc.name}`} title="Remove teacher" onClick={() => setDeleteTarget(tc)} className="focus-ring flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={t('navTeachers')}
        description="Manage faculty records, assign departments and review leave requests — all from one place."
        actions={<Button size="sm" icon={UserRoundCheck} onClick={openAdd}>Add teacher</Button>}
      />

      <Tabs
        ariaLabel="Teachers sections" active={tab} onChange={(id) => setTab(id as 'teachers' | 'leaves')} variant="pill"
        tabs={[
          { id: 'teachers', label: 'Faculty directory', icon: Users },
          { id: 'leaves', label: 'Leave requests', icon: CalendarOff, count: pendingCount },
        ]}
      />

      {/* -------------------------------- Teachers ------------------------------- */}
      {tab === 'teachers' && (
        <div role="tabpanel" id="panel-teachers" aria-labelledby="tab-teachers" className="mt-4">
          <Card className="p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  type="search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search by name, email, employee ID or subject…" aria-label="Search teachers"
                  className="input-base pl-10"
                />
              </div>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                <Select aria-label="Filter by department" value={department} onChange={(e) => { setDepartment(e.target.value); setPage(1); }} className="sm:w-[170px]">
                  <option value="">All departments</option>
                  {departments.map((d) => <option key={d} value={d}>{d}</option>)}
                </Select>
                <Select aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value as '' | 'active' | 'on_leave'); setPage(1); }} className="sm:w-[135px]">
                  <option value="">All status</option>
                  <option value="active">Active</option>
                  <option value="on_leave">On leave</option>
                </Select>
                <Select
                  aria-label="Sort teachers" className="col-span-2 sm:w-[175px]" value={`${sort.key}:${sort.dir}`}
                  onChange={(e) => { const [key, dir] = e.target.value.split(':'); setSort({ key, dir: dir as 'asc' | 'desc' }); setPage(1); }}
                >
                  <option value="name:asc">Name (A–Z)</option>
                  <option value="name:desc">Name (Z–A)</option>
                  <option value="experienceYears:desc">Experience (high → low)</option>
                  <option value="department:asc">Department (A–Z)</option>
                </Select>
                {activeFilters && <Button variant="ghost" size="sm" icon={X} onClick={clearFilters} className="col-span-2 sm:col-span-1">Clear</Button>}
              </div>
            </div>
            {data && (
              <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <Filter className="h-3.5 w-3.5" aria-hidden="true" />
                Showing <strong className="text-slate-800 dark:text-slate-200">{data.total}</strong> teacher{data.total === 1 ? '' : 's'}
                {activeFilters ? ' matching your filters' : ' in total'}
                {loading && <RefreshCw className="h-3 w-3 animate-spin text-brand-500" aria-hidden="true" />}
              </p>
            )}
          </Card>

          <Card className="mt-5 overflow-hidden">
            {error ? (
              <ErrorState title="Couldn’t load teachers" message={error} onRetry={refetch} />
            ) : (
              <>
                <Table
                  columns={columns} data={data?.data ?? []} rowKey={(tc) => tc.id} loading={loading && !data}
                  sort={sort} onSortChange={(next) => { setSort(next); setPage(1); }}
                  onRowClick={(tc) => navigate(`/admin/teachers/${tc.id}`)} caption="Faculty directory"
                  empty={
                    <div className="py-8 text-center">
                      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-50 to-saffron-50 text-brand-500 dark:from-brand-500/15 dark:to-saffron-500/10 dark:text-brand-300"><UserRoundCheck className="h-6 w-6" aria-hidden="true" /></span>
                      <h3 className="mt-3 text-sm font-bold text-slate-900 dark:text-white">{activeFilters ? 'No teachers match your filters' : 'No teachers yet'}</h3>
                      <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-400">{activeFilters ? 'Try a different search term or clear the filters.' : 'Add your first faculty member to get started.'}</p>
                      <div className="mt-4">{activeFilters ? <Button size="sm" variant="outline" onClick={clearFilters}>Clear filters</Button> : <Button size="sm" icon={Plus} onClick={openAdd}>Add teacher</Button>}</div>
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
              { label: 'Pending review', value: leaves.filter((l) => l.status === 'pending').length, icon: Clock, tile: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300' },
              { label: 'Approved', value: leaves.filter((l) => l.status === 'approved').length, icon: CheckCircle2, tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
              { label: 'Rejected', value: leaves.filter((l) => l.status === 'rejected').length, icon: XCircle, tile: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300' },
            ].map((s) => (
              <Card key={s.label} className="flex items-center gap-4 p-4">
                <span className={cn('icon-tile', s.tile)}><s.icon className="h-5 w-5" aria-hidden="true" /></span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">{s.label}</p>
                  <p className="mt-0.5 font-display text-2xl font-extrabold leading-none text-slate-900 dark:text-white">{s.value}</p>
                </div>
              </Card>
            ))}
          </div>

          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300"><CalendarOff className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Leave requests</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Approve or reject requests submitted by faculty</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter leave requests">
                {(['all', 'pending', 'approved', 'rejected'] as const).map((f) => (
                  <button
                    key={f} type="button" onClick={() => setLeaveFilter(f)} aria-pressed={leaveFilter === f}
                    className={cn(
                      'focus-ring rounded-full px-3 py-1.5 text-[11px] font-bold capitalize transition',
                      leaveFilter === f ? 'bg-brand-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700',
                    )}
                  >
                    {f} {f !== 'all' && <span className="ml-0.5 opacity-70">{leaves.filter((l) => l.status === f).length}</span>}
                  </button>
                ))}
              </div>
            </div>

            {leavesApi.error && (
              <div className="px-5 py-4"><ErrorState compact title="Couldn’t load leave requests" message={leavesApi.error} onRetry={leavesApi.refetch} /></div>
            )}
            {leavesApi.loading && !leavesApi.data && <div className="p-5"><TableSkeleton rows={3} cols={5} /></div>}
            {leaveError && (
              <p role="alert" className="mx-5 mt-4 flex items-start gap-2 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" /> {leaveError}
              </p>
            )}

            {leavesApi.data && filteredLeaves.length === 0 ? (
              <EmptyState
                icon={CalendarOff} title={leaveFilter === 'all' ? 'No leave requests yet' : `No ${leaveFilter} requests`}
                description={leaveFilter === 'all' ? 'When teachers apply for leave, their requests will show up here for review.' : 'Try a different filter to see other requests.'}
              />
            ) : leavesApi.data && (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredLeaves.map((leave, i) => {
                  const days = Math.max(1, Math.round((new Date(leave.toDate).getTime() - new Date(leave.fromDate).getTime()) / 86400000) + 1);
                  const meta = LEAVE_STATUS_META[leave.status];
                  const busy = reviewing?.id === leave.id;
                  const anyBusy = reviewing !== null;
                  return (
                    <motion.li
                      key={leave.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: Math.min(i * 0.04, 0.3) }}
                      className="flex flex-col gap-4 px-5 py-4 sm:px-6 xl:flex-row xl:items-center"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3.5">
                        <Avatar name={leave.teacherName} color={leave.teacherAvatarColor} size="md" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-slate-900 dark:text-white">{leave.teacherName}</p>
                            <Badge variant={LEAVE_TYPE_TONE[leave.type]}>{leave.type}</Badge>
                            <Badge variant={meta.variant} dot>{meta.label}</Badge>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{leave.department} · {leave.employeeId} · Applied {formatDate(new Date(leave.appliedOn))}</p>
                          <p className="mt-2 inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
                            <span>{formatDate(new Date(leave.fromDate))}</span>
                            <span className="text-slate-600 dark:text-slate-400" aria-hidden="true">→</span>
                            <span>{formatDate(new Date(leave.toDate))}</span>
                            <span className="rounded-md bg-brand-50 px-1.5 py-0.5 text-[10px] text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">{days} day{days === 1 ? '' : 's'}</span>
                          </p>
                          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300"><span className="font-semibold text-slate-500 dark:text-slate-400">Reason:</span> {leave.reason}</p>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-2 xl:justify-end">
                        {leave.status === 'pending' ? (
                          <>
                            <Button size="sm" variant="outline" icon={X} loading={busy && reviewing?.decision === 'rejected'} disabled={anyBusy && !(busy && reviewing?.decision === 'rejected')} onClick={() => void handleReview(leave, 'rejected')}>Reject</Button>
                            <Button size="sm" variant="success" icon={Check} loading={busy && reviewing?.decision === 'approved'} disabled={anyBusy && !(busy && reviewing?.decision === 'approved')} onClick={() => void handleReview(leave, 'approved')}>Approve</Button>
                          </>
                        ) : (
                          <Badge variant={meta.variant} icon={leave.status === 'approved' ? CheckCircle2 : XCircle} size="md">
                            {leave.status === 'approved' ? 'Approved' : 'Rejected'}{leave.reviewedBy ? ` · ${leave.reviewedBy.split(' (')[0]}` : ''}
                          </Badge>
                        )}
                      </div>
                    </motion.li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      )}

      {/* ----------------------------- Add/edit modal ---------------------------- */}
      <Modal
        open={formOpen} onClose={() => { if (!saving) setFormOpen(false); }}
        title={editing ? `Edit teacher — ${editing.name}` : 'Add new teacher'}
        description={editing ? 'Update personal, professional or assignment details.' : 'Add a faculty member to the directory. Employee ID is generated automatically if left blank.'}
        size="xl" closeOnBackdrop={!saving}
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" form="teacher-form" loading={saving} icon={editing ? undefined : UserRoundCheck}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Add teacher'}</Button>
          </>
        }
      >
        <form id="teacher-form" onSubmit={handleSave} noValidate className="space-y-6">
          {formError && (
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 px-3.5 py-3 text-xs font-medium leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" /> {formError}
            </div>
          )}

          <fieldset>
            <legend className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-400">
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-brand-50 text-[10px] text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">1</span> Personal details
            </legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" htmlFor="tc-name" error={errors.name} required className="sm:col-span-2">
                <Input id="tc-name" value={form.name} error={Boolean(errors.name)} onChange={(e) => setField('name', e.target.value)} placeholder="e.g. Dr. Meera Krishnan" autoComplete="off" />
              </Field>
              <Field label="Email address" htmlFor="tc-email" error={errors.email} required>
                <Input id="tc-email" type="email" value={form.email} error={Boolean(errors.email)} onChange={(e) => setField('email', e.target.value)} placeholder="name@sahilms.edu.in" autoComplete="off" />
              </Field>
              <Field label="Mobile number" htmlFor="tc-phone" error={errors.phone} required>
                <Input id="tc-phone" inputMode="numeric" value={form.phone} error={Boolean(errors.phone)} onChange={(e) => setField('phone', e.target.value)} placeholder="10-digit mobile number" autoComplete="off" />
              </Field>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Gender" htmlFor="tc-gender">
                  <Select id="tc-gender" value={form.gender} onChange={(e) => setField('gender', e.target.value as Teacher['gender'])}>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                  </Select>
                </Field>
                <Field label="Employee ID" htmlFor="tc-emp" hint="Auto if blank">
                  <Input id="tc-emp" value={form.employeeId} onChange={(e) => setField('employeeId', e.target.value)} placeholder="e.g. SAH-T-019" autoComplete="off" />
                </Field>
              </div>
              <Field label="Joining date" htmlFor="tc-join" error={errors.joinDate} required>
                <Input id="tc-join" type="date" value={form.joinDate} error={Boolean(errors.joinDate)} onChange={(e) => setField('joinDate', e.target.value)} />
              </Field>
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-400">
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-brand-50 text-[10px] text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">2</span> Professional details
            </legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Qualification" htmlFor="tc-qual" error={errors.qualification} required>
                <Input id="tc-qual" value={form.qualification} error={Boolean(errors.qualification)} onChange={(e) => setField('qualification', e.target.value)} placeholder="e.g. M.Sc Physics, B.Ed" />
              </Field>
              <Field label="Experience (years)" htmlFor="tc-exp" error={errors.experienceYears} required>
                <Input id="tc-exp" type="number" min={0} max={50} value={form.experienceYears} error={Boolean(errors.experienceYears)} onChange={(e) => setField('experienceYears', e.target.value)} placeholder="e.g. 8" />
              </Field>
              <Field label="Department" htmlFor="tc-dept" error={errors.department} required>
                <Select id="tc-dept" value={form.department} error={Boolean(errors.department)} onChange={(e) => setField('department', e.target.value)}>
                  {departments.map((d) => <option key={d} value={d}>{d}</option>)}
                </Select>
              </Field>
              <Field label="Designation" htmlFor="tc-desig" error={errors.designation} required>
                <Select id="tc-desig" value={form.designation} error={Boolean(errors.designation)} onChange={(e) => setField('designation', e.target.value)}>
                  {Array.from(new Set([form.designation, ...DESIGNATIONS])).filter(Boolean).map((d) => <option key={d} value={d}>{d}</option>)}
                </Select>
              </Field>
              <Field label="Subjects taught" htmlFor="tc-subjects" error={errors.subjects} hint="Separate multiple subjects with commas" required className="sm:col-span-2">
                <Input id="tc-subjects" value={form.subjects} error={Boolean(errors.subjects)} onChange={(e) => setField('subjects', e.target.value)} placeholder="e.g. Physics, Lab Practicals" list="subject-suggestions" />
                <datalist id="subject-suggestions">{SUBJECT_SUGGESTIONS.map((s) => <option key={s} value={s} />)}</datalist>
              </Field>
              <Field label="Classes assigned" htmlFor="tc-classes" hint="Comma separated · leave blank if not a class teacher" className="sm:col-span-2">
                <Input id="tc-classes" value={form.classes} onChange={(e) => setField('classes', e.target.value)} placeholder="e.g. Class 11 - Science, Class 12 - Science" list="class-suggestions" />
                <datalist id="class-suggestions">{CLASS_OPTIONS.map((c) => <option key={c} value={c} />)}</datalist>
              </Field>
              <Field label="Employment status" htmlFor="tc-status">
                <Select id="tc-status" value={form.status} onChange={(e) => setField('status', e.target.value as Teacher['status'])}>
                  <option value="active">Active</option>
                  <option value="on_leave">On leave</option>
                </Select>
              </Field>
              <Field label="Short bio" htmlFor="tc-bio" hint="Shown on the teacher profile" className="sm:col-span-2">
                <Textarea id="tc-bio" rows={3} value={form.bio} onChange={(e) => setField('bio', e.target.value)} placeholder="Teaching philosophy, achievements, research interests…" />
              </Field>
            </div>
          </fieldset>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => { if (!deleting) setDeleteTarget(null); }}
        onConfirm={handleDelete}
        title="Remove this teacher?"
        message={deleteTarget ? `${deleteTarget.name} (${deleteTarget.employeeId}) will be removed from the faculty directory. Courses assigned to them will need to be reassigned. This action cannot be undone.` : ''}
        confirmLabel={deleting ? 'Removing…' : 'Remove teacher'}
        cancelLabel="Keep teacher"
        variant="danger"
        icon={Trash2}
        loading={deleting}
      />
    </div>
  );
}
