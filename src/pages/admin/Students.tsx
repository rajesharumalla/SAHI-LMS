import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertCircle, ArrowUpDown, CheckCircle2, ChevronRight, Copy, Download, Eye, Filter, GraduationCap, Pencil, Plus,
  RefreshCw, Search, Trash2, UserPlus, Users, Wallet, X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import {
  CLASS_OPTIONS, createStudent, deleteStudent, listStudents, streamForClass, updateStudent,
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
  if (f.name.trim().length < 3) e.name = 'Full name must be at least 3 characters.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = 'Enter a valid email address.';
  if (!/^[6-9]\d{9}$/.test(f.phone.replace(/\D/g, ''))) e.phone = 'Enter a valid 10-digit Indian mobile number.';
  if (!isValidBirthDate(f.dob)) e.dob = 'Enter a valid date of birth on or before today.';
  if (f.address.trim().length < 5) e.address = 'Enter a residential address.';
  if (!f.city.trim()) e.city = 'City is required.';
  if (!f.state.trim()) e.state = 'State is required.';
  if (!/^[1-9]\d{5}$/.test(f.pinCode.trim())) e.pinCode = 'Enter a valid 6-digit Indian PIN code.';
  if (!f.classSection) e.classSection = 'Select a class / programme.';
  if (f.guardianName.trim().length < 3) e.guardianName = 'Guardian name is required.';
  if (!/^[6-9]\d{9}$/.test(f.guardianPhone.replace(/\D/g, ''))) e.guardianPhone = 'Enter a valid 10-digit guardian mobile number.';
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
  const [classSection, setClassSection] = useState('');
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
      setFormError('Please fix the highlighted fields before saving.');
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
        toast('Student updated', { description: `${updated.name}’s record was saved successfully.`, variant: 'success' });
      } else {
        const result = await createStudent(payload);
        setAdmitted(result);
        setCopied(false);
          toast('Student admitted! 🎉', { description: `${result.student.name} was added with roll number ${result.student.rollNo}. A default password has been created.`, variant: 'success' });
        setPage(1);
      }
      setFormOpen(false);
      await refetch();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The record could not be saved. Please try again.';
      setFormError(message);
      toast(editing ? 'Could not update student' : 'Could not add student', { description: message, variant: 'error' });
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
      toast('Login details copied', { description: 'Share them with the student or guardian.', variant: 'success' });
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      toast('Could not copy automatically', { description: 'Please select and copy the details manually.', variant: 'warning' });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteStudent(deleteTarget.id);
      toast('Student removed', { description: `${deleteTarget.name} and all related records were removed.`, variant: 'success' });
      setDeleteTarget(null);
      await refetch();
    } catch (err) {
      toast('Could not delete student', { description: err instanceof Error ? err.message : 'Please try again.', variant: 'error' });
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
    toast('Students exported', { description: `${data.data.length} student record${data.data.length === 1 ? '' : 's'} saved as CSV (current page).`, variant: 'success' });
  };

  const columns: Array<Column<Student>> = [
    {
      key: 'name', header: 'Student', sortKey: 'name',
      render: (s) => (
        <div className="flex items-center gap-3">
          <Avatar name={s.name} color={s.avatarColor} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-bold text-slate-900 dark:text-white">{s.name}</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{s.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'rollNo', header: 'Roll no.', sortKey: 'rollNo',
      render: (s) => <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300">{s.rollNo}</span>,
    },
    {
      key: 'classSection', header: 'Class', sortKey: 'classSection',
      render: (s) => (
        <div>
          <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-100">{s.classSection}</p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">{s.stream}</p>
        </div>
      ),
    },
    {
      key: 'gpa', header: 'GPA', sortKey: 'gpa', align: 'center',
      render: (s) => (
        <span className={cn('inline-flex min-w-[44px] justify-center rounded-lg px-2 py-1 text-xs font-extrabold', s.gpa >= 9 ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' : s.gpa >= 8 ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300' : s.gpa >= 6.5 ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300' : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300')}>
          {s.gpa.toFixed(1)}
        </span>
      ),
    },
    {
      key: 'attendance', header: 'Attendance', sortKey: 'attendancePercent', align: 'center',
      render: (s) => (
        <div className="inline-flex flex-col items-center gap-1">
          <span className={cn('text-xs font-bold tabular-nums', s.attendancePercent >= 90 ? 'text-emerald-700 dark:text-emerald-400' : s.attendancePercent >= 75 ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400')}>{s.attendancePercent}%</span>
          <span className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <span className={cn('block h-full rounded-full', s.attendancePercent >= 90 ? 'bg-emerald-500' : s.attendancePercent >= 75 ? 'bg-amber-500' : 'bg-rose-500')} style={{ width: `${s.attendancePercent}%` }} />
          </span>
        </div>
      ),
    },
    {
      key: 'fees', header: 'Fees',
      render: (s) => (
        <div>
          <Badge variant={FEE_META[s.feeStatus].variant} dot>{FEE_META[s.feeStatus].label}</Badge>
          <p className="mt-1 text-[10px] text-slate-400">{formatINR(s.paidFee)} / {formatINR(s.totalFee)}</p>
        </div>
      ),
    },
    {
      key: 'status', header: t('status'),
      render: (s) => <Badge variant={s.status === 'active' ? 'emerald' : 'slate'}>{s.status === 'active' ? 'Active' : 'Inactive'}</Badge>,
    },
    {
      key: 'actions', header: '', align: 'right',
      render: (s) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <button type="button" aria-label={`View ${s.name}`} title="View profile" onClick={() => navigate(`/admin/students/${s.id}`)} className="focus-ring flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-brand-50 hover:text-brand-600 dark:hover:bg-brand-500/15 dark:hover:text-brand-300">
            <Eye className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" aria-label={`Edit ${s.name}`} title="Edit student" onClick={() => openEdit(s)} className="focus-ring flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-sky-50 hover:text-sky-600 dark:hover:bg-sky-500/15 dark:hover:text-sky-300">
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" aria-label={`Delete ${s.name}`} title="Delete student" onClick={() => setDeleteTarget(s)} className="focus-ring flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-300">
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
        description="Manage student admissions and records. Search, filter by class or status, and open a profile for full details."
        actions={
          <>
            <Button variant="outline" size="sm" icon={Download} onClick={exportCsv} disabled={!data || data.data.length === 0}>Export CSV</Button>
            <Button size="sm" icon={UserPlus} onClick={openAdd}>Add student</Button>
          </>
        }
      />

      {/* Toolbar */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by name, roll number, email or class…" aria-label="Search students"
              className="input-base pl-10"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <Select aria-label="Filter by class" value={classSection} onChange={(e) => { setClassSection(e.target.value); setPage(1); }} className="sm:w-[190px]">
              <option value="">All classes</option>
              {CLASS_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
            <Select aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value as '' | 'active' | 'inactive'); setPage(1); }} className="sm:w-[140px]">
              <option value="">All status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
            <Select
              aria-label="Sort students" className="col-span-2 sm:w-[175px]"
              value={`${sort.key}:${sort.dir}`}
              onChange={(e) => {
                const [key, dir] = e.target.value.split(':');
                setSort({ key, dir: dir as 'asc' | 'desc' });
                setPage(1);
              }}
            >
              <option value="name:asc">Name (A–Z)</option>
              <option value="name:desc">Name (Z–A)</option>
              <option value="rollNo:asc">Roll number (asc)</option>
              <option value="gpa:desc">GPA (high → low)</option>
              <option value="attendancePercent:desc">Attendance (high → low)</option>
              <option value="classSection:asc">Class (A–Z)</option>
            </Select>
            {activeFilters && (
              <Button variant="ghost" size="sm" icon={X} onClick={clearFilters} className="col-span-2 sm:col-span-1">Clear</Button>
            )}
          </div>
        </div>
        {data && (
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <Filter className="h-3.5 w-3.5" aria-hidden="true" />
            Showing <strong className="text-slate-800 dark:text-slate-200">{data.total}</strong> student{data.total === 1 ? '' : 's'}
            {activeFilters ? ' matching your filters' : ' in total'}
            {data.totalPages > 1 && <span>· page {data.page} of {data.totalPages}</span>}
            {loading && <RefreshCw className="h-3 w-3 animate-spin text-brand-500" aria-hidden="true" />}
          </p>
        )}
      </Card>

      {/* Table */}
      <Card className="mt-5 overflow-hidden">
        {error ? (
          <ErrorState title="Couldn’t load students" message={error} onRetry={refetch} />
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
              caption="Students directory"
              empty={
                <div className="py-8 text-center">
                  <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-50 to-saffron-50 text-brand-500 dark:from-brand-500/15 dark:to-saffron-500/10 dark:text-brand-300"><Users className="h-6 w-6" aria-hidden="true" /></span>
                  <h3 className="mt-3 text-sm font-bold text-slate-900 dark:text-white">{activeFilters ? 'No students match your filters' : 'No students yet'}</h3>
                  <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {activeFilters ? 'Try a different search term or clear the filters to see everyone.' : 'Admit your first student to get started.'}
                  </p>
                  <div className="mt-4">
                    {activeFilters ? <Button size="sm" variant="outline" onClick={clearFilters}>Clear filters</Button> : <Button size="sm" icon={Plus} onClick={openAdd}>Add student</Button>}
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
        title={editing ? `Edit student — ${editing.name}` : 'Add new student'}
        description={editing ? 'Update the student’s personal, academic or guardian details.' : 'Fill in the details to admit a new student. Roll number is generated automatically if left blank.'}
        size="xl"
        closeOnBackdrop={!saving}
        footer={
          <>
            <Button variant="outline" onClick={closeForm} disabled={saving}>Cancel</Button>
            <Button type="submit" form="student-form" loading={saving} icon={editing ? undefined : UserPlus}>
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Admit student'}
            </Button>
          </>
        }
      >
        <form id="student-form" onSubmit={handleSave} noValidate className="space-y-6">
          {formError && (
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 px-3.5 py-3 text-xs font-medium leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" /> {formError}
            </div>
          )}

          {/* Personal */}
          <fieldset>
            <legend className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-400">
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-brand-50 text-[10px] text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">1</span> Personal details
            </legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" htmlFor="st-name" error={errors.name} required className="sm:col-span-2">
                <Input id="st-name" value={form.name} error={Boolean(errors.name)} onChange={(e) => setField('name', e.target.value)} placeholder="e.g. Ananya Iyer" autoComplete="off" />
              </Field>
              <Field label="Email address" htmlFor="st-email" error={errors.email} required>
                <Input id="st-email" type="email" value={form.email} error={Boolean(errors.email)} onChange={(e) => setField('email', e.target.value)} placeholder="student@example.com" autoComplete="off" />
              </Field>
              <Field label="Mobile number" htmlFor="st-phone" error={errors.phone} required>
                <Input id="st-phone" inputMode="numeric" value={form.phone} error={Boolean(errors.phone)} onChange={(e) => setField('phone', e.target.value)} placeholder="10-digit mobile number" autoComplete="off" />
              </Field>
              <Field label="Date of birth" htmlFor="st-dob" error={errors.dob} required>
                <Input id="st-dob" type="date" value={form.dob} error={Boolean(errors.dob)} onChange={(e) => setField('dob', e.target.value)} max={toISODate(new Date())} />
              </Field>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Gender" htmlFor="st-gender">
                  <Select id="st-gender" value={form.gender} onChange={(e) => setField('gender', e.target.value as Student['gender'])}>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </Select>
                </Field>
                <Field label="Blood group" htmlFor="st-blood">
                  <Select id="st-blood" value={form.bloodGroup} onChange={(e) => setField('bloodGroup', e.target.value)}>
                    {BLOOD_GROUPS.map((b) => <option key={b} value={b}>{b}</option>)}
                  </Select>
                </Field>
              </div>
            </div>
          </fieldset>

          {/* Academic */}
          <fieldset>
            <legend className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-400">
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-brand-50 text-[10px] text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">2</span> Academic details
            </legend>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Class / programme" htmlFor="st-class" error={errors.classSection} required>
                <Select id="st-class" value={form.classSection} error={Boolean(errors.classSection)} onChange={(e) => setField('classSection', e.target.value)}>
                  {CLASS_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                </Select>
              </Field>
              <Field label="Roll number" htmlFor="st-roll" hint="Leave blank to auto-generate">
                <Input id="st-roll" value={form.rollNo} onChange={(e) => setField('rollNo', e.target.value)} placeholder="e.g. SAH-2026-1100" autoComplete="off" />
              </Field>
              <Field label="Enrolment status" htmlFor="st-status">
                <Select id="st-status" value={form.status} onChange={(e) => setField('status', e.target.value as Student['status'])}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </Select>
              </Field>
              <div className="rounded-xl bg-brand-50/70 px-3.5 py-2.5 text-[11px] leading-relaxed text-brand-700 dark:bg-brand-500/10 dark:text-brand-200 sm:col-span-3">
                Stream is set automatically from the class: <strong>{streamForClass(form.classSection)}</strong>.
              </div>
            </div>
          </fieldset>

          {/* Address */}
          <fieldset>
            <legend className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-400">
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-brand-50 text-[10px] text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">3</span> Address
            </legend>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Residential address" htmlFor="st-address" error={errors.address} required className="sm:col-span-3">
                <Textarea id="st-address" rows={2} value={form.address} error={Boolean(errors.address)} onChange={(e) => setField('address', e.target.value)} placeholder="House no., street, locality" />
              </Field>
              <Field label="City" htmlFor="st-city" error={errors.city} required>
                <Input id="st-city" value={form.city} error={Boolean(errors.city)} onChange={(e) => setField('city', e.target.value)} placeholder="e.g. Pune" />
              </Field>
              <Field label="State" htmlFor="st-state" error={errors.state} required>
                <Input id="st-state" value={form.state} error={Boolean(errors.state)} onChange={(e) => setField('state', e.target.value)} placeholder="e.g. Maharashtra" />
              </Field>
              <Field label="PIN code" htmlFor="st-pin" error={errors.pinCode} required>
                <Input id="st-pin" inputMode="numeric" autoComplete="postal-code" maxLength={6} value={form.pinCode} error={Boolean(errors.pinCode)} onChange={(e) => setField('pinCode', e.target.value)} />
              </Field>
            </div>
          </fieldset>

          {/* Guardian */}
          <fieldset>
            <legend className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-400">
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-brand-50 text-[10px] text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">4</span> Parent / guardian
            </legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Guardian name" htmlFor="st-g-name" error={errors.guardianName} required>
                <Input id="st-g-name" value={form.guardianName} error={Boolean(errors.guardianName)} onChange={(e) => setField('guardianName', e.target.value)} placeholder="Full name" />
              </Field>
              <Field label="Relationship" htmlFor="st-g-rel">
                <Select id="st-g-rel" value={form.guardianRelation} onChange={(e) => setField('guardianRelation', e.target.value)}>
                  {RELATIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </Select>
              </Field>
              <Field label="Guardian mobile" htmlFor="st-g-phone" error={errors.guardianPhone} required>
                <Input id="st-g-phone" inputMode="numeric" value={form.guardianPhone} error={Boolean(errors.guardianPhone)} onChange={(e) => setField('guardianPhone', e.target.value)} placeholder="10-digit mobile number" />
              </Field>
              <Field label="Occupation" htmlFor="st-g-occ">
                <Input id="st-g-occ" value={form.guardianOccupation} onChange={(e) => setField('guardianOccupation', e.target.value)} placeholder="e.g. Business" />
              </Field>
            </div>
          </fieldset>
        </form>
      </Modal>

      {/* Admission success — one-time default credentials */}
      <Modal
        open={Boolean(admitted)}
        onClose={() => setAdmitted(null)}
        title="Student admitted! 🎉"
        description="Their sign-in account is ready. Share the roll number and email with the student."
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setAdmitted(null)}>Done</Button>
            <Button icon={copied ? CheckCircle2 : Copy} onClick={copyAdmittedCredentials}>
              {copied ? 'Copied!' : 'Copy login details'}
            </Button>
          </>
        }
      >
        {admitted && (
          <div>
            <div className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-brand-50 via-indigo-50 to-orange-50 p-4 dark:from-brand-500/10 dark:via-indigo-500/10 dark:to-orange-500/10">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-saffron-500 text-white shadow-indigo">
                <GraduationCap className="h-6 w-6" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-base font-extrabold text-slate-900 dark:text-white">{admitted.student.name}</p>
                <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">
                  {admitted.student.classSection} · {admitted.student.stream}
                </p>
              </div>
            </div>

            <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700">
              <dl className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
                <div className="flex items-center justify-between gap-3 px-4 py-3">
                  <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">Roll number · Login ID</dt>
                  <dd className="font-mono text-[13px] font-bold text-slate-900 dark:text-white">{admitted.credential.identifier}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 px-4 py-3">
                  <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">Email</dt>
                  <dd className="truncate font-mono text-[12px] font-semibold text-slate-800 dark:text-slate-100">{admitted.credential.email}</dd>
                </div>
              </dl>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              The student signs in with their roll number and starter password. They must choose a personal password before entering the portal.
            </p>

            <button
              type="button"
              onClick={() => { const id = admitted.student.id; setAdmitted(null); navigate(`/admin/students/${id}`); }}
              className="focus-ring mt-4 inline-flex items-center gap-1 rounded-lg text-xs font-bold text-brand-600 transition hover:text-brand-700 dark:text-brand-300"
            >
              Open student profile <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </Modal>

      {/* Delete confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => { if (!deleting) setDeleteTarget(null); }}
        onConfirm={handleDelete}
        title="Remove this student?"
        message={deleteTarget ? `${deleteTarget.name} (${deleteTarget.rollNo}) will be permanently removed along with their enrolments, attendance, fee records, submissions and library loans. This action cannot be undone.` : ''}
        confirmLabel={deleting ? 'Removing…' : 'Remove student'}
        cancelLabel="Keep student"
        variant="danger"
        icon={Trash2}
        loading={deleting}
      />
    </div>
  );
}
