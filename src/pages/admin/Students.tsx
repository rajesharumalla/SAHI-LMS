import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle, ArrowUpDown, CheckCircle2, ChevronRight, Copy, Download, Eye, Filter, GraduationCap, Pencil, Plus,
  RefreshCw, Search, Trash2, UserPlus, Users, Wallet, X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useEditWatch } from '../../hooks/useEditWatch';
import { EditNotice } from '../../components/ui/EditNotice';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import {
  CLASS_OPTIONS, createStudent, deleteStudent, getStudentById, listStudents, streamForClass, updateStudent,
  type CreateStudentResult, type StudentInput, type StudentQuery,
} from '../../services/studentService';
import type { FeeStatus, Student } from '../../types';
import { cn, downloadTextFile, formatDate, formatINR, isValidBirthDate, toISODate } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { Field, Input, Select, Textarea } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Table, type Column, type SortState } from '../../components/ui/Table';
import { Pagination } from '../../components/ui/Pagination';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { ErrorState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import { tr } from '../../lib/tr';

const PAGE_SIZE = 10;

const FEE_META: Record<FeeStatus, { label: string; variant: BadgeVariant }> = {
  paid: { label: 'Paid', variant: 'emerald' },
  partial: { label: 'Partial', variant: 'amber' },
  due: { label: 'Due', variant: 'rose' },
};

const SORT_KEYS = ['name', 'rollNo', 'classSection', 'gpa', 'attendancePercent'] as const;
type SortKey = (typeof SORT_KEYS)[number];

interface FormState {
  name: string; email: string; phone: string; gender: Student['gender']; dob: string; bloodGroup: string;
  address: string; city: string; state: string; pinCode: string; classSection: string; rollNo: string; status: Student['status'];
  guardianName: string; guardianRelation: string; guardianPhone: string; guardianOccupation: string;
}

const EMPTY_FORM: FormState = {
  name: '', email: '', phone: '', gender: 'Male', dob: '', bloodGroup: 'O+',
  address: '', city: '', state: '', pinCode: '', classSection: CLASS_OPTIONS[0], rollNo: '', status: 'active',
  guardianName: '', guardianRelation: 'Father', guardianPhone: '', guardianOccupation: '',
};

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const RELATIONS = ['Father', 'Mother', 'Guardian', 'Uncle', 'Aunt', 'Elder Sibling'];

function formFromStudent(s: Student): FormState {
  return {
    name: s.name, email: s.email, phone: s.phone, gender: s.gender, dob: s.dob.slice(0, 10), bloodGroup: s.bloodGroup,
    address: s.address, city: s.city, state: s.state, pinCode: s.pinCode ?? '', classSection: s.classSection, rollNo: s.rollNo, status: s.status,
    guardianName: s.guardian.name, guardianRelation: s.guardian.relation, guardianPhone: s.guardian.phone, guardianOccupation: s.guardian.occupation,
  };
}

function validateForm(f: FormState): Partial<Record<keyof FormState, string>> {
  const e: Partial<Record<keyof FormState, string>> = {};
  if (f.name.trim().length < 3) e.name = tr('Full name must be at least 3 characters.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = tr('Enter a valid email address.');
  if (!/^[6-9]\d{9}$/.test(f.phone.replace(/\D/g, ''))) e.phone = tr('Enter a valid 10-digit Indian mobile number.');
  if (!isValidBirthDate(f.dob)) e.dob = tr('Enter a valid date of birth on or before today.');
  if (f.address.trim().length < 5) e.address = tr('Enter a residential address.');
  if (!f.city.trim()) e.city = tr('City is required.');
  if (!f.state.trim()) e.state = tr('State is required.');
  if (!/^[1-9]\d{5}$/.test(f.pinCode.trim())) e.pinCode = tr('Enter a valid 6-digit Indian PIN code.');
  if (!f.classSection) e.classSection = tr('Select a class / programme.');
  if (f.guardianName.trim().length < 3) e.guardianName = tr('Guardian name is required.');
  if (!/^[6-9]\d{9}$/.test(f.guardianPhone.replace(/\D/g, ''))) e.guardianPhone = tr('Enter a valid 10-digit guardian mobile number.');
  return e;
}

/** Admin → Students: searchable, filterable, sortable and paginated directory with add/edit/delete. */
export default function AdminStudents() {
  useDocumentTitle('Students');
  const { toast, t } = useApp();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Query state
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [classSection, setClassSection] = useState(() => searchParams.get('class') ?? '');
  const [status, setStatus] = useState<'' | 'active' | 'inactive'>('');
  const [sort, setSort] = useState<SortState>({ key: 'name', dir: 'asc' });
  const [page, setPage] = useState(1);

  // Modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [admitted, setAdmitted] = useState<CreateStudentResult | null>(null);
  const [copied, setCopied] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Debounce search input
  useEffect(() => {
    const timer = window.setTimeout(() => { setSearch(searchInput); setPage(1); }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const query = useMemo<StudentQuery>(() => ({
    search, classSection, status,
    sortBy: (SORT_KEYS as readonly string[]).includes(sort.key) ? (sort.key as SortKey) : 'name',
    sortDir: sort.dir === 'desc' ? 'desc' : 'asc',
    page, pageSize: PAGE_SIZE,
  }), [search, classSection, status, sort, page]);

  const { data, loading, error, refetch } = useApi(() => listStudents(query), [query]);

  const openAdd = useCallback(() => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setFormError('');
    setFormOpen(true);
  }, []);

  // Deep-link: /admin/students?new=1 opens the add modal then cleans the URL.
  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openAdd();
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams, openAdd]);

  const openEdit = (student: Student) => {
    setEditing(student);
    setForm(formFromStudent(student));
    setErrors({});
    setFormError('');
    setFormOpen(true);
  };

  const watch = useEditWatch(formOpen, editing, getStudentById, formFromStudent);

  const closeForm = () => {
    if (saving) return;
    setFormOpen(false);
  };

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
    if (formError) setFormError('');
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    const nextErrors = validateForm(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setFormError(tr('Please fix the highlighted fields before saving.'));
      return;
    }
    setSaving(true);
    setFormError('');
    const payload: StudentInput = {
      name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(), gender: form.gender, dob: form.dob,
      bloodGroup: form.bloodGroup, address: form.address.trim(), city: form.city.trim(), state: form.state.trim(), pinCode: form.pinCode.trim(),
      classSection: form.classSection, stream: streamForClass(form.classSection), rollNo: form.rollNo.trim() || undefined,
      status: form.status,
      guardian: {
        name: form.guardianName.trim(), relation: form.guardianRelation, phone: form.guardianPhone.trim(), occupation: form.guardianOccupation.trim(),
      },
    };
    try {
      if (editing) {
        const updated = await updateStudent(editing.id, payload);
        toast(tr('Student updated'), { description: tr('{0}’s record was saved successfully.', updated.name), variant: 'success' });
      } else {
        const result = await createStudent(payload);
        setAdmitted(result);
        setCopied(false);
          toast(tr('Student admitted'), { description: tr('{0} was added with roll number {1}. A default password has been created.', result.student.name, result.student.rollNo), variant: 'success' });
        setPage(1);
      }
      setFormOpen(false);
      await refetch();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The record could not be saved. Please try again.';
      setFormError(message);
      toast(editing ? tr('Could not update student') : tr('Could not add student'), { description: message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const copyAdmittedCredentials = async () => {
    if (!admitted) return;
    const text = [
      'SAHI LMS student login',
      `Name: ${admitted.student.name}`,
      `Roll number / login ID: ${admitted.credential.identifier}`,
      `Email: ${admitted.credential.email}`,
      'The student must set a personal password before entering the student portal.',
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast(tr('Login details copied'), { description: tr('Share them with the student or guardian.'), variant: 'success' });
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      toast(tr('Could not copy automatically'), { description: tr('Please select and copy the details manually.'), variant: 'warning' });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteStudent(deleteTarget.id);
      toast(tr('Student removed'), { description: tr('{0} and all related records were removed.', deleteTarget.name), variant: 'success' });
      setDeleteTarget(null);
      await refetch();
    } catch (err) {
      toast(tr('Could not delete student'), { description: err instanceof Error ? err.message : tr('Please try again.'), variant: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  const activeFilters = Boolean(search || classSection || status);
  const clearFilters = () => { setSearchInput(''); setSearch(''); setClassSection(''); setStatus(''); setPage(1); };

  const exportCsv = () => {
    if (!data || data.data.length === 0) return;
    const header = ['Roll No', 'Name', 'Email', 'Phone', 'Class', 'Stream', 'Status', 'GPA', 'Attendance %', 'Fee Status'];
    const rows = data.data.map((s) => [s.rollNo, s.name, s.email, s.phone, s.classSection, s.stream, s.status, s.gpa.toFixed(1), String(s.attendancePercent), s.feeStatus]);
    const csv = [header, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    downloadTextFile('sahilms-students.csv', csv);
    toast(tr('Students exported'), { description: tr('{0} student record{1} saved as CSV (current page).', data.data.length, data.data.length === 1 ? '' : 's'), variant: 'success' });
  };

  const columns: Array<Column<Student>> = [
    {
      key: 'name', header: tr('Student'), sortKey: 'name',
      render: (s) => (
        <div className="flex items-center gap-3">
          <Avatar name={s.name} color={s.avatarColor} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">{s.name}</p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-300">{s.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'rollNo', header: tr('Roll no.'), sortKey: 'rollNo',
      render: (s) => <span className="font-mono text-xs font-medium text-slate-600 dark:text-slate-300">{s.rollNo}</span>,
    },
    {
      key: 'classSection', header: tr('Class'), sortKey: 'classSection',
      render: (s) => (
        <div>
          <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{s.classSection}</p>
          <p className="text-xs text-slate-600 dark:text-slate-300">{s.stream}</p>
        </div>
      ),
    },
    {
      key: 'gpa', header: tr('GPA'), sortKey: 'gpa', align: 'right',
      render: (s) => (
        <span className={cn('inline-flex min-w-[44px] justify-center rounded-lg px-2 py-1 text-xs font-semibold', s.gpa >= 9 ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' : s.gpa >= 8 ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300' : s.gpa >= 6.5 ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300' : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300')}>
          {s.gpa.toFixed(1)}
        </span>
      ),
    },
    {
      key: 'attendance', header: tr('Attendance'), sortKey: 'attendancePercent', align: 'right',
      render: (s) => (
        <div className="inline-flex flex-col items-end gap-1">
          <span className={cn('text-xs font-semibold tabular-nums', s.attendancePercent >= 90 ? 'text-emerald-700 dark:text-emerald-400' : s.attendancePercent >= 75 ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400')}>{s.attendancePercent}%</span>
          <span className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <span className={cn('block h-full rounded-full', s.attendancePercent >= 90 ? 'bg-emerald-500' : s.attendancePercent >= 75 ? 'bg-amber-500' : 'bg-rose-500')} style={{ width: `${s.attendancePercent}%` }} />
          </span>
        </div>
      ),
    },
    {
      key: 'fees', header: tr('Fees'),
      render: (s) => (
        <div>
          <Badge variant={FEE_META[s.feeStatus].variant} dot>{tr(FEE_META[s.feeStatus].label)}</Badge>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-300">{formatINR(s.paidFee)} / {formatINR(s.totalFee)}</p>
        </div>
      ),
    },
    {
      key: 'status', header: t('status'),
      render: (s) => <Badge variant={s.status === 'active' ? 'emerald' : 'slate'}>{s.status === 'active' ? tr('Active') : tr('Inactive')}</Badge>,
    },
    {
      key: 'actions', header: '', align: 'right',
      render: (s) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <button type="button" aria-label={tr('View {0}', s.name)} title={tr('View profile')} onClick={() => navigate(`/admin/students/${s.id}`)} className="focus-ring flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 transition hover:bg-brand-50 hover:text-brand-600 dark:hover:bg-brand-500/15 dark:hover:text-brand-300">
            <Eye className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" aria-label={tr('Edit {0}', s.name)} title={tr('Edit student')} onClick={() => openEdit(s)} className="focus-ring flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 transition hover:bg-sky-50 hover:text-sky-600 dark:hover:bg-sky-500/15 dark:hover:text-sky-300">
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" aria-label={tr('Delete {0}', s.name)} title={tr('Delete student')} onClick={() => setDeleteTarget(s)} className="focus-ring flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-300">
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={t('navStudents')}
        description={tr('Manage student admissions and records. Search, filter by class or status, and open a profile for full details.')}
        actions={
          <>
            <Button variant="outline" size="sm" icon={Download} onClick={exportCsv} disabled={!data || data.data.length === 0}>{tr('Export CSV')}</Button>
            <Button size="sm" icon={UserPlus} onClick={openAdd}>{tr('Add student')}</Button>
          </>
        }
      />

      {/* Toolbar */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <input
              type="search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)}
              placeholder={tr('Search by name, roll number, email or class…')} aria-label={tr('Search students')}
              className="input-base pl-10"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <Select aria-label={tr('Filter by class')} value={classSection} onChange={(e) => { setClassSection(e.target.value); setPage(1); }} className="sm:w-[190px]">
              <option value="">{tr('All classes')}</option>
              {CLASS_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
            <Select aria-label={tr('Filter by status')} value={status} onChange={(e) => { setStatus(e.target.value as '' | 'active' | 'inactive'); setPage(1); }} className="sm:w-[140px]">
              <option value="">{tr('All status')}</option>
              <option value="active">{tr('Active')}</option>
              <option value="inactive">{tr('Inactive')}</option>
            </Select>
            <Select
              aria-label={tr('Sort students')} className="col-span-2 sm:w-[175px]"
              value={`${sort.key}:${sort.dir}`}
              onChange={(e) => {
                const [key, dir] = e.target.value.split(':');
                setSort({ key, dir: dir as 'asc' | 'desc' });
                setPage(1);
              }}
            >
              <option value="name:asc">{tr('Name (A–Z)')}</option>
              <option value="name:desc">{tr('Name (Z–A)')}</option>
              <option value="rollNo:asc">{tr('Roll number (asc)')}</option>
              <option value="gpa:desc">{tr('GPA (high → low)')}</option>
              <option value="attendancePercent:desc">{tr('Attendance (high → low)')}</option>
              <option value="classSection:asc">{tr('Class (A–Z)')}</option>
            </Select>
            {activeFilters && (
              <Button variant="ghost" size="sm" icon={X} onClick={clearFilters} className="col-span-2 sm:col-span-1">{tr('Clear')}</Button>
            )}
          </div>
        </div>
        {data && (
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-300">
            <Filter className="h-3.5 w-3.5" aria-hidden="true" />{tr('Showing')}{' '}<strong className="text-slate-800 dark:text-slate-200">{data.total}</strong>{' '}{tr('student{0}{1}', data.total === 1 ? '' : 's', activeFilters ? tr(' matching your filters') : tr(' in total'))}{data.totalPages > 1 && <span>{tr('· page {0} of {1}', data.page, data.totalPages)}</span>}
            {loading && <RefreshCw className="h-3 w-3 animate-spin text-brand-500" aria-hidden="true" />}
          </p>
        )}
      </Card>

      {/* Table */}
      <Card className="mt-5 overflow-hidden">
        {error ? (
          <ErrorState title={tr('Couldn’t load students')} message={error} onRetry={refetch} />
        ) : (
          <>
            <Table
              columns={columns}
              data={data?.data ?? []}
              rowKey={(s) => s.id}
              loading={loading && !data}
              sort={sort}
              onSortChange={(next) => { setSort(next); setPage(1); }}
              onRowClick={(s) => navigate(`/admin/students/${s.id}`)}
              caption={tr('Students directory')}
              empty={
                <div className="py-8 text-center">
                  <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"><Users className="h-6 w-6" aria-hidden="true" /></span>
                  <h3 className="mt-3 text-sm font-semibold text-ink">{activeFilters ? tr('No students match your filters') : tr('No students yet')}</h3>
                  <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-300">
                    {activeFilters ? tr('Try a different search term or clear the filters to see everyone.') : tr('Admit your first student to get started.')}
                  </p>
                  <div className="mt-4">
                    {activeFilters ? <Button size="sm" variant="outline" onClick={clearFilters}>{tr('Clear filters')}</Button> : <Button size="sm" icon={Plus} onClick={openAdd}>{tr('Add student')}</Button>}
                  </div>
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

      {/* Add / Edit modal */}
      <Modal
        open={formOpen}
        onClose={closeForm}
        title={editing ? tr('Edit student: {0}', editing.name) : tr('Add new student')}
        description={editing ? tr('Update the student’s personal, academic or guardian details.') : tr('Fill in the details to admit a new student. Roll number is generated automatically if left blank.')}
        size="xl"
        closeOnBackdrop={!saving}
        footer={
          <>
            <Button variant="outline" onClick={closeForm} disabled={saving}>{tr('Cancel')}</Button>
            <Button type="submit" form="student-form" loading={saving} icon={editing ? undefined : UserPlus}>
              {saving ? tr('Saving…') : editing ? tr('Save changes') : tr('Admit student')}
            </Button>
          </>
        }
      >
        <form id="student-form" onSubmit={handleSave} noValidate className="space-y-6">
          <EditNotice newer={Boolean(watch.newer)} removed={watch.removed} onLoad={() => { if (watch.newer) openEdit(watch.newer); }} />
          {formError && (
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-3 text-xs font-medium leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" /> {tr(formError)}
            </div>
          )}

          {/* Personal */}
          <fieldset>
            <legend className="mb-3 flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-300">
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-brand-50 text-xs text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">1</span>{' '}{tr('Personal details')}</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={tr('Full name')} htmlFor="st-name" error={errors.name} required className="sm:col-span-2">
                <Input id="st-name" value={form.name} error={Boolean(errors.name)} onChange={(e) => setField('name', e.target.value)} placeholder={tr('e.g. Ananya Iyer')} autoComplete="off" />
              </Field>
              <Field label={tr('Email address')} htmlFor="st-email" error={errors.email} required>
                <Input id="st-email" type="email" value={form.email} error={Boolean(errors.email)} onChange={(e) => setField('email', e.target.value)} placeholder="student@example.com" autoComplete="off" />
              </Field>
              <Field label={tr('Mobile number')} htmlFor="st-phone" error={errors.phone} required>
                <Input id="st-phone" inputMode="numeric" value={form.phone} error={Boolean(errors.phone)} onChange={(e) => setField('phone', e.target.value)} placeholder={tr('10-digit mobile number')} autoComplete="off" />
              </Field>
              <Field label={tr('Date of birth')} htmlFor="st-dob" error={errors.dob} required>
                <Input id="st-dob" type="date" value={form.dob} error={Boolean(errors.dob)} onChange={(e) => setField('dob', e.target.value)} max={toISODate(new Date())} />
              </Field>
              <div className="grid grid-cols-2 gap-4">
                <Field label={tr('Gender')} htmlFor="st-gender">
                  <Select id="st-gender" value={form.gender} onChange={(e) => setField('gender', e.target.value as Student['gender'])}>
                    <option value="Male">{tr('Male')}</option>
                    <option value="Female">{tr('Female')}</option>
                    <option value="Other">{tr('Other')}</option>
                  </Select>
                </Field>
                <Field label={tr('Blood group')} htmlFor="st-blood">
                  <Select id="st-blood" value={form.bloodGroup} onChange={(e) => setField('bloodGroup', e.target.value)}>
                    {BLOOD_GROUPS.map((b) => <option key={b} value={b}>{b}</option>)}
                  </Select>
                </Field>
              </div>
            </div>
          </fieldset>

          {/* Academic */}
          <fieldset>
            <legend className="mb-3 flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-300">
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-brand-50 text-xs text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">2</span>{' '}{tr('Academic details')}</legend>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label={tr('Class / programme')} htmlFor="st-class" error={errors.classSection} required>
                <Select id="st-class" value={form.classSection} error={Boolean(errors.classSection)} onChange={(e) => setField('classSection', e.target.value)}>
                  {CLASS_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                </Select>
              </Field>
              <Field label={tr('Roll number')} htmlFor="st-roll" hint={tr('Leave blank to auto-generate')}>
                <Input id="st-roll" value={form.rollNo} onChange={(e) => setField('rollNo', e.target.value)} placeholder={tr('e.g. SAH-2026-1100')} autoComplete="off" />
              </Field>
              <Field label={tr('Enrolment status')} htmlFor="st-status">
                <Select id="st-status" value={form.status} onChange={(e) => setField('status', e.target.value as Student['status'])}>
                  <option value="active">{tr('Active')}</option>
                  <option value="inactive">{tr('Inactive')}</option>
                </Select>
              </Field>
              <div className="rounded-xl bg-brand-50/70 px-4 py-2 text-xs leading-relaxed text-brand-700 dark:bg-brand-500/10 dark:text-brand-200 sm:col-span-3">{tr('Stream is set automatically from the class:')}{' '}<strong>{streamForClass(form.classSection)}</strong>.
              </div>
            </div>
          </fieldset>

          {/* Address */}
          <fieldset>
            <legend className="mb-3 flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-300">
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-brand-50 text-xs text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">3</span>{' '}{tr('Address')}</legend>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label={tr('Residential address')} htmlFor="st-address" error={errors.address} required className="sm:col-span-3">
                <Textarea id="st-address" rows={2} value={form.address} error={Boolean(errors.address)} onChange={(e) => setField('address', e.target.value)} placeholder={tr('House no., street, locality')} />
              </Field>
              <Field label={tr('City')} htmlFor="st-city" error={errors.city} required>
                <Input id="st-city" value={form.city} error={Boolean(errors.city)} onChange={(e) => setField('city', e.target.value)} placeholder={tr('e.g. Pune')} />
              </Field>
              <Field label={tr('State')} htmlFor="st-state" error={errors.state} required>
                <Input id="st-state" value={form.state} error={Boolean(errors.state)} onChange={(e) => setField('state', e.target.value)} placeholder={tr('e.g. Maharashtra')} />
              </Field>
              <Field label={tr('PIN code')} htmlFor="st-pin" error={errors.pinCode} required>
                <Input id="st-pin" inputMode="numeric" autoComplete="postal-code" maxLength={6} value={form.pinCode} error={Boolean(errors.pinCode)} onChange={(e) => setField('pinCode', e.target.value)} />
              </Field>
            </div>
          </fieldset>

          {/* Guardian */}
          <fieldset>
            <legend className="mb-3 flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-300">
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-brand-50 text-xs text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">4</span>{' '}{tr('Parent / guardian')}</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={tr('Guardian name')} htmlFor="st-g-name" error={errors.guardianName} required>
                <Input id="st-g-name" value={form.guardianName} error={Boolean(errors.guardianName)} onChange={(e) => setField('guardianName', e.target.value)} placeholder={tr('Full name')} />
              </Field>
              <Field label={tr('Relationship')} htmlFor="st-g-rel">
                <Select id="st-g-rel" value={form.guardianRelation} onChange={(e) => setField('guardianRelation', e.target.value)}>
                  {RELATIONS.map((r) => <option key={r} value={r}>{tr(r)}</option>)}
                </Select>
              </Field>
              <Field label={tr('Guardian mobile')} htmlFor="st-g-phone" error={errors.guardianPhone} required>
                <Input id="st-g-phone" inputMode="numeric" value={form.guardianPhone} error={Boolean(errors.guardianPhone)} onChange={(e) => setField('guardianPhone', e.target.value)} placeholder={tr('10-digit mobile number')} />
              </Field>
              <Field label={tr('Occupation')} htmlFor="st-g-occ">
                <Input id="st-g-occ" value={form.guardianOccupation} onChange={(e) => setField('guardianOccupation', e.target.value)} placeholder={tr('e.g. Business')} />
              </Field>
            </div>
          </fieldset>
        </form>
      </Modal>

      {/* Admission success — one-time default credentials */}
      <Modal
        open={Boolean(admitted)}
        onClose={() => setAdmitted(null)}
        title={tr('Student admitted')}
        description={tr('Their sign-in account is ready. Share the roll number and email with the student.')}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setAdmitted(null)}>{tr('Done')}</Button>
            <Button icon={copied ? CheckCircle2 : Copy} onClick={copyAdmittedCredentials}>
              {copied ? tr('Copied') : tr('Copy login details')}
            </Button>
          </>
        }
      >
        {admitted && (
          <div>
            <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-100 dark:bg-brand-500/25 text-slate-800 dark:text-white">
                <GraduationCap className="h-6 w-6" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-ink">{admitted.student.name}</p>
                <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-300">
                  {admitted.student.classSection} · {admitted.student.stream}
                </p>
              </div>
            </div>

            <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700">
              <dl className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
                <div className="flex items-center justify-between gap-3 px-4 py-3">
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-300">{tr('Roll number · Login ID')}</dt>
                  <dd className="font-mono text-sm font-semibold text-ink">{admitted.credential.identifier}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 px-4 py-3">
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-300">{tr('Email')}</dt>
                  <dd className="truncate font-mono text-[12px] font-medium text-slate-800 dark:text-slate-100">{admitted.credential.email}</dd>
                </div>
              </dl>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{tr('The student signs in with their roll number and starter password. They must choose a personal password before entering the portal.')}</p>

            <button
              type="button"
              onClick={() => { const id = admitted.student.id; setAdmitted(null); navigate(`/admin/students/${id}`); }}
              className="focus-ring mt-4 inline-flex items-center gap-1 rounded-lg text-sm font-medium text-brand-600 transition hover:text-brand-700 dark:text-brand-300"
            >{tr('Open student profile')}{' '}<ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </Modal>

      {/* Delete confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => { if (!deleting) setDeleteTarget(null); }}
        onConfirm={handleDelete}
        title={tr('Remove this student?')}
        message={deleteTarget ? tr('{0} ({1}) will be permanently removed along with their enrolments, attendance, fee records, submissions and library loans. This action cannot be undone.', deleteTarget.name, deleteTarget.rollNo) : ''}
        confirmLabel={deleting ? tr('Removing…') : tr('Remove student')}
        cancelLabel={tr('Keep student')}
        variant="danger"
        icon={Trash2}
        loading={deleting}
      />
    </div>
  );
}
