import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft, BookOpen, CalendarCheck, CalendarDays, CheckCircle2, Clock, Download, Droplets, FileText,
  GraduationCap, KeyRound, Mail, MapPin, Phone, Receipt, RotateCcw, ShieldCheck, User, UserRound, Users, Wallet, XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getStudentProfile, type StudentProfileData } from '../../services/studentService';
import { getCredentialSummary, resetStudentPassword } from '../../services/authService';
import type { FeeInvoice, InvoiceStatus, Payment } from '../../types';
import {
  COURSE_GRADIENTS, cn, downloadMockPdf, formatClock, formatDate, formatINR, timeAgo,
} from '../../lib/utils';
import { courseIconFor } from '../../lib/courseVisuals';
import { Card } from '../../components/ui/Card';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { Tabs } from '../../components/ui/Tabs';
import { ProgressBar, ProgressRing } from '../../components/ui/Progress';
import { Table, type Column } from '../../components/ui/Table';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';

type TabId = 'personal' | 'academic' | 'fees' | 'attendance' | 'documents';

const INVOICE_META: Record<InvoiceStatus, { label: string; variant: BadgeVariant }> = {
  paid: { label: 'Paid', variant: 'emerald' },
  partial: { label: 'Partial', variant: 'amber' },
  due: { label: 'Due', variant: 'indigo' },
  overdue: { label: 'Overdue', variant: 'rose' },
};

function Detail({ icon: Icon, label, value }: { icon: typeof User; label: string; value: string }) {
  return (
    <div className="relative min-w-0 rounded-2xl border border-slate-100 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-800/40 pl-14">
      <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"><span className="absolute left-3.5 top-3.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-slate-500 shadow-sm dark:bg-slate-900 dark:text-slate-300"><Icon className="h-4 w-4" aria-hidden="true" /></span>{label}</dt>
      <dd className="mt-0.5 [overflow-wrap:anywhere] text-[13px] font-semibold text-slate-800 dark:text-slate-100">{value || '—'}</dd>
    </div>
  );
}

/** Admin → Student profile: personal, academic, fees, attendance and documents tabs. */
export default function AdminStudentProfile() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { toast, t } = useApp();
  const { data, loading, error, refetch } = useApi<StudentProfileData>(() => getStudentProfile(id), [id]);
  const [tab, setTab] = useState<TabId>('personal');
  const [credVersion, setCredVersion] = useState(0);
  const [resettingPw, setResettingPw] = useState(false);
  const [passwordReset, setPasswordReset] = useState(false);
  const credential = useMemo(
    () => getCredentialSummary('student', id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id, credVersion, data],
  );
  useDocumentTitle(data ? `${data.student.name} · Student Profile` : 'Student Profile');

  const handleResetPassword = async () => {
    setResettingPw(true);
    try {
      const res = await resetStudentPassword(id);
      setPasswordReset(true);
      setCredVersion((v) => v + 1);
      toast('Default password reset', { description: `${res.identifier} can now sign in with a fresh default password.`, variant: 'success' });
    } catch (err) {
      toast('Could not reset password', { description: err instanceof Error ? err.message : 'Please try again.', variant: 'error' });
    } finally {
      setResettingPw(false);
    }
  };



  if (loading && !data) return <PageSkeleton cards={3} />;
  if (error || !data) {
    return (
      <Card className="p-6">
        <ErrorState
          title="Couldn’t load this student"
          message={error ?? 'The student may have been removed or the link is invalid.'}
          onRetry={refetch}
        />
        <div className="flex justify-center"><Button variant="outline" size="sm" icon={ArrowLeft} onClick={() => navigate('/admin/students')}>Back to students</Button></div>
      </Card>
    );
  }

  const { student, enrollments, invoices, payments, attendance, attendanceSummary, assignments } = data;
  const dob = new Date(student.dob);
  const paidPercent = student.totalFee > 0 ? Math.round((student.paidFee / student.totalFee) * 100) : 0;
  const graded = assignments.filter((a) => a.status === 'graded');
  const pending = assignments.filter((a) => a.status === 'pending');
  const submitted = assignments.filter((a) => a.status === 'submitted');
  const overdue = assignments.filter((a) => a.status === 'overdue');
  const attTone = attendanceSummary.percent >= 90 ? 'emerald' : attendanceSummary.percent >= 75 ? 'amber' : 'rose';

  const invoiceColumns: Array<Column<FeeInvoice>> = [
    {
      key: 'title', header: 'Invoice',
      render: (inv) => (
        <div>
          <p className="text-[13px] font-bold text-slate-900 dark:text-white">{inv.title}</p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">{inv.term}</p>
        </div>
      ),
    },
    { key: 'due', header: 'Due date', render: (inv) => <span className="text-xs text-slate-600 dark:text-slate-300">{formatDate(inv.dueDate)}</span> },
    { key: 'amount', header: 'Amount', align: 'right', render: (inv) => <span className="text-xs font-bold tabular-nums text-slate-900 dark:text-white">{formatINR(inv.amount)}</span> },
    { key: 'paid', header: 'Paid', align: 'right', render: (inv) => <span className="text-xs font-bold tabular-nums text-emerald-600 dark:text-emerald-400">{formatINR(inv.paidAmount)}</span> },
    {
      key: 'balance', header: 'Balance', align: 'right',
      render: (inv) => {
        const bal = Math.max(0, inv.amount - inv.paidAmount);
        return <span className={cn('text-xs font-bold tabular-nums', bal > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-400')}>{formatINR(bal)}</span>;
      },
    },
    { key: 'status', header: t('status'), align: 'center', render: (inv) => <Badge variant={INVOICE_META[inv.status].variant} dot>{INVOICE_META[inv.status].label}</Badge> },
  ];

  const paymentColumns: Array<Column<Payment>> = [
    {
      key: 'receipt', header: 'Receipt',
      render: (p) => (
        <div>
          <p className="font-mono text-xs font-bold text-slate-800 dark:text-slate-100">{p.receiptNo}</p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">{formatDate(p.date)}</p>
        </div>
      ),
    },
    { key: 'txn', header: 'Transaction ID', render: (p) => <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{p.txnId}</span> },
    { key: 'method', header: 'Method', render: (p) => <Badge variant="slate">{p.method}</Badge> },
    { key: 'amount', header: 'Amount', align: 'right', render: (p) => <span className="text-xs font-extrabold tabular-nums text-slate-900 dark:text-white">{formatINR(p.amount)}</span> },
  ];

  const downloadDocument = (docName: string, type: string, sizeKb: number) => {
    downloadMockPdf(`sahilms-${docName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`, docName, [
      `Student: ${student.name} (${student.rollNo})`,
      `Class: ${student.classSection} · Academic Year ${student.academicYear}`,
      `Document: ${docName}`,
      `Type: ${type} · Size: ${sizeKb} KB`,
      '',
      'This is a mock document generated by SAHI LMS for demonstration purposes.',
    ]);
    toast('Document downloaded', { description: `${docName} saved as a mock PDF.`, variant: 'success' });
  };

  const recentAttendance = [...attendance].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12);

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Students', to: '/admin/students' }, { label: student.name }]}
        title={student.name}
        description={`${student.classSection} · Roll no. ${student.rollNo} · Admitted ${formatDate(new Date(student.admissionDate))}`}
        actions={
          <>
            <Button variant="outline" size="sm" icon={ArrowLeft} onClick={() => navigate('/admin/students')}>Back to list</Button>
            <a href={`mailto:${student.email}`}><Button size="sm" icon={Mail}>Email student</Button></a>
          </>
        }
      />

      {/* Profile card */}
      <motion.section
        initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}
        className="relative isolate overflow-hidden rounded-3xl border border-slate-200/70 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="relative h-24 bg-gradient-to-r from-navy-950 via-brand-700 to-indigo-500 sm:h-28">
          <div className="h-full w-full bg-dots opacity-30" aria-hidden="true" />
          <div className="absolute inset-x-0 bottom-0 h-1.5 bg-gradient-to-r from-saffron-500 via-white to-emerald-500" aria-hidden="true" />
        </div>
        <div className="relative px-5 pb-5 sm:px-6 sm:pb-6">
          <div className="-mt-11 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex min-w-0 items-start gap-4">
              <div className="shrink-0 rounded-3xl bg-white p-1.5 shadow-card-hover dark:bg-slate-900">
                <Avatar name={student.name} color={student.avatarColor} size="xl" />
              </div>
              <div className="min-w-0 pb-1 pt-12">
                <h2 className="break-words font-display text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">{student.name}</h2>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                  <span className="inline-flex min-w-0 items-center gap-1"><Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> <span className="[overflow-wrap:anywhere]">{student.email}</span></span>
                  <span className="hidden sm:inline" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5" aria-hidden="true" /> +91 {student.phone}</span>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant={student.status === 'active' ? 'emerald' : 'slate'} size="md" icon={student.status === 'active' ? CheckCircle2 : XCircle}>
                {student.status === 'active' ? 'Active student' : 'Inactive'}
              </Badge>
              <Badge variant={student.feeStatus === 'paid' ? 'emerald' : student.feeStatus === 'partial' ? 'amber' : 'rose'} size="md" icon={Wallet}>
                {student.feeStatus === 'paid' ? 'Fees cleared' : student.feeStatus === 'partial' ? 'Fees partial' : 'Fees due'}
              </Badge>
              <Badge variant="indigo" size="md" icon={GraduationCap}>{student.academicYear}</Badge>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: 'Overall GPA', value: student.gpa.toFixed(1), sub: 'out of 10', icon: GraduationCap, tile: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300' },
              { label: 'Attendance', value: `${attendanceSummary.percent}%`, sub: `${attendanceSummary.present}/${attendanceSummary.total} days`, icon: CalendarCheck, tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
              { label: 'Courses enrolled', value: String(enrollments.length), sub: `${enrollments.reduce((s, e) => s + e.progress, 0) / Math.max(1, enrollments.length) | 0}% avg progress`, icon: BookOpen, tile: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300' },
              { label: 'Fees paid', value: `${paidPercent}%`, sub: `${formatINR(student.paidFee)} of ${formatINR(student.totalFee)}`, icon: Wallet, tile: 'bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300' },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border border-slate-100 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">{s.label}</p>
                  <span className={cn('flex h-7 w-7 items-center justify-center rounded-lg', s.tile)}><s.icon className="h-3.5 w-3.5" aria-hidden="true" /></span>
                </div>
                <p className="mt-1.5 font-display text-xl font-extrabold leading-none text-slate-900 dark:text-white">{s.value}</p>
                <p className="mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400">{s.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </motion.section>

      <Tabs
        className="mt-6" ariaLabel="Student profile sections" active={tab} onChange={(value) => setTab(value as TabId)}
        tabs={[
          { id: 'personal', label: 'Personal', icon: User },
          { id: 'academic', label: 'Academic', icon: GraduationCap },
          { id: 'fees', label: 'Fees', icon: Wallet, count: invoices.length },
          { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
          { id: 'documents', label: 'Documents', icon: FileText, count: student.documents.length },
        ]}
      />

      {/* Personal */}
      {tab === 'personal' && (
        <div role="tabpanel" id="panel-personal" aria-labelledby="tab-personal" className="mt-5 grid gap-5 xl:grid-cols-12">
          <Card className="p-5 sm:p-6 xl:col-span-7">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><UserRound className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Personal information</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">Basic details and contact information</p>
              </div>
            </div>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              <Detail icon={User} label="Full name" value={student.name} />
              <Detail icon={User} label="Gender" value={student.gender} />
              <Detail icon={CalendarDays} label="Date of birth" value={Number.isNaN(dob.getTime()) ? student.dob : formatDate(dob)} />
              <Detail icon={Droplets} label="Blood group" value={student.bloodGroup} />
              <Detail icon={Mail} label="Email address" value={student.email} />
              <Detail icon={Phone} label="Mobile number" value={`+91 ${student.phone}`} />
              <Detail icon={MapPin} label="Address" value={`${student.address}, ${student.city}, ${student.state}`} />
              <Detail icon={FileText} label="Roll number" value={student.rollNo} />
            </dl>
          </Card>

          <div className="space-y-5 xl:col-span-5">
            {/* Sign-in account & password management */}
            <Card className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300"><KeyRound className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                  <div>
                    <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Student login &amp; password</h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400">Sign-in account linked to this profile</p>
                  </div>
                </div>
                {credential && (
                  credential.isDefaultPassword
                    ? <Badge variant="amber">Default password</Badge>
                    : <Badge variant="emerald" icon={ShieldCheck}>Personal password</Badge>
                )}
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3">
                {[
                  { label: 'Login ID (roll no.)', value: credential?.identifier ?? student.rollNo },
                  { label: 'Password updated', value: credential ? formatDate(new Date(credential.updatedAt)) : '—' },
                  { label: 'Last sign-in', value: credential?.lastLoginAt ? `${timeAgo(credential.lastLoginAt)}` : 'Never signed in' },
                  { label: 'Email login', value: credential?.email ?? student.email, wide: true },
                ].map((item) => (
                  <div key={item.label} className={cn('rounded-xl border border-slate-100 bg-slate-50/60 px-3.5 py-3 dark:border-slate-800 dark:bg-slate-800/40', item.wide && 'col-span-2')}>
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">{item.label}</dt>
                    <dd className="mt-1 break-all text-[13px] font-bold text-slate-800 dark:text-slate-100">{item.value}</dd>
                  </div>
                ))}
              </dl>
              {passwordReset ? (
                <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">
                  The starter password was restored. The student must change it at their next sign-in.
                </p>
              ) : (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-3 dark:bg-slate-800/50">
                  <p className="max-w-[200px] text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                    {credential?.isDefaultPassword ? 'Still using the default password. Reset it to issue a fresh one.' : 'Forgot password? Reset it to a fresh default password.'}
                  </p>
                  <Button size="xs" variant="outline" icon={RotateCcw} loading={resettingPw} onClick={handleResetPassword}>
                    {resettingPw ? 'Resetting…' : 'Reset password'}
                  </Button>
                </div>
              )}
            </Card>

            <Card className="p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300"><Users className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Parent / guardian</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Emergency and fee contact</p>
                </div>
              </div>
              <div className="mt-4 flex items-center gap-3 rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/50">
                <Avatar name={student.guardian.name} color={student.avatarColor} size="md" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{student.guardian.name}</p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">{student.guardian.relation} · {student.guardian.occupation || '—'}</p>
                </div>
              </div>
              <dl className="mt-3 grid gap-3">
                <Detail icon={Phone} label="Guardian mobile" value={`+91 ${student.guardian.phone}`} />
              </dl>
            </Card>
            <Card className="p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"><ShieldCheck className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Enrolment</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Academic record summary</p>
                </div>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3">
                {[
                  { label: 'Class / programme', value: student.classSection },
                  { label: 'Stream', value: student.stream },
                  { label: 'Academic year', value: student.academicYear },
                  { label: 'Admission date', value: formatDate(new Date(student.admissionDate)) },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl border border-slate-100 bg-slate-50/60 px-3.5 py-3 dark:border-slate-800 dark:bg-slate-800/40">
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">{item.label}</dt>
                    <dd className="mt-1 text-[13px] font-bold text-slate-800 dark:text-slate-100">{item.value}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          </div>
        </div>
      )}

      {/* Academic */}
      {tab === 'academic' && (
        <div role="tabpanel" id="panel-academic" aria-labelledby="tab-academic" className="mt-5 space-y-5">
          {/* Assignment stats */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: 'Graded', value: graded.length, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300', icon: CheckCircle2 },
              { label: 'Submitted — awaiting grade', value: submitted.length, tone: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300', icon: Clock },
              { label: 'Pending', value: pending.length, tone: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300', icon: FileText },
              { label: 'Overdue', value: overdue.length, tone: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300', icon: XCircle },
            ].map((s) => (
              <Card key={s.label} className="flex items-center gap-4 p-4">
                <span className={cn('icon-tile', s.tone)}><s.icon className="h-5 w-5" aria-hidden="true" /></span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">{s.label}</p>
                  <p className="mt-0.5 font-display text-2xl font-extrabold leading-none text-slate-900 dark:text-white">{s.value}</p>
                </div>
              </Card>
            ))}
          </div>

          {/* Enrolled courses */}
          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><BookOpen className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Enrolled courses</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">{enrollments.length} course{enrollments.length === 1 ? '' : 's'} · lesson completion progress</p>
              </div>
            </div>
            {enrollments.length === 0 ? (
              <EmptyState compact icon={BookOpen} title="Not enrolled in any course" description="Students enrolled in courses will show their progress here." />
            ) : (
              <ul className="mt-4 grid gap-3.5 md:grid-cols-2">
                {enrollments.map((e, i) => {
                  const Icon = courseIconFor(e.course.icon);
                  return (
                    <motion.li
                      key={e.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, delay: i * 0.05 }}
                      className="rounded-2xl border border-slate-100 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-800/40"
                    >
                      <div className="flex items-center gap-3">
                        <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm', COURSE_GRADIENTS[e.course.color] ?? COURSE_GRADIENTS.indigo)}>
                          <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{e.course.title}</p>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400">{e.course.code} · {e.course.credits} credits · {e.course.className}</p>
                        </div>
                        <span className="font-display text-lg font-extrabold text-brand-600 dark:text-brand-300">{e.progress}%</span>
                      </div>
                      <ProgressBar value={e.progress} className="mt-3" barClassName="bg-gradient-to-r from-brand-600 to-indigo-400" label={`${e.course.title} progress`} delay={0.1 + i * 0.05} />
                      <p className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span>Enrolled {formatDate(new Date(e.enrolledOn))}</span>
                        <span>{e.completedLessonIds.length} lessons completed</span>
                      </p>
                    </motion.li>
                  );
                })}
              </ul>
            )}
          </Card>

          {/* Graded assignments */}
          <Card className="overflow-hidden">
            <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"><GraduationCap className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Assignment performance</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">All assignments for this student, most recent first</p>
              </div>
            </div>
            {assignments.length === 0 ? (
              <EmptyState compact icon={FileText} title="No assignments yet" description="Assignments given to this student’s class will appear here." />
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {[...assignments].sort((a, b) => +new Date(b.dueDate) - +new Date(a.dueDate)).slice(0, 8).map((a) => {
                  const pct = a.grade && a.maxMarks > 0 ? Math.round((a.grade.marksObtained / a.maxMarks) * 100) : null;
                  return (
                    <li key={a.id} className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-bold text-slate-800 dark:text-slate-100">{a.title}</p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400">Due {formatDate(new Date(a.dueDate))} · {a.maxMarks} marks · {timeAgo(a.dueDate)}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {a.status === 'graded' && a.grade ? (
                          <>
                            <Badge variant={pct !== null && pct >= 80 ? 'emerald' : pct !== null && pct >= 60 ? 'indigo' : 'amber'}>{a.grade.marksObtained} / {a.maxMarks} · {pct}%</Badge>
                          </>
                        ) : (
                          <Badge variant={a.status === 'submitted' ? 'sky' : a.status === 'overdue' ? 'rose' : 'amber'} dot>
                            {a.status === 'submitted' ? 'Submitted' : a.status === 'overdue' ? 'Overdue' : 'Pending'}
                          </Badge>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      )}

      {/* Fees */}
      {tab === 'fees' && (
        <div role="tabpanel" id="panel-fees" aria-labelledby="tab-fees" className="mt-5 space-y-5">
          <div className="grid gap-5 xl:grid-cols-12">
            <Card className="p-5 sm:p-6 xl:col-span-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Fee collection</p>
                  <p className="mt-1 font-display text-3xl font-extrabold leading-none text-slate-900 dark:text-white">{paidPercent}%</p>
                </div>
                <ProgressRing value={paidPercent} size={84} strokeWidth={8} color="#4f46e5" colorEnd="#818cf8" label="Fees paid">
                  <Wallet className="h-5 w-5 text-brand-600 dark:text-brand-300" aria-hidden="true" />
                </ProgressRing>
              </div>
              <ProgressBar value={paidPercent} className="mt-4" barClassName="bg-gradient-to-r from-brand-600 to-saffron-400" label="Fee collection progress" />
              <dl className="mt-4 grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-xl bg-slate-50 px-2 py-2.5 dark:bg-slate-800/60">
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Total</dt>
                  <dd className="mt-1 text-xs font-extrabold text-slate-900 dark:text-white">{formatINR(student.totalFee)}</dd>
                </div>
                <div className="rounded-xl bg-emerald-50 px-2 py-2.5 dark:bg-emerald-500/10">
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-300">Paid</dt>
                  <dd className="mt-1 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">{formatINR(student.paidFee)}</dd>
                </div>
                <div className="rounded-xl bg-rose-50 px-2 py-2.5 dark:bg-rose-500/10">
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-300">Due</dt>
                  <dd className="mt-1 text-xs font-extrabold text-rose-700 dark:text-rose-300">{formatINR(Math.max(0, student.totalFee - student.paidFee))}</dd>
                </div>
              </dl>
            </Card>
            <Card className="overflow-hidden xl:col-span-8">
              <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300"><Receipt className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Fee invoices</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{invoices.length} invoice{invoices.length === 1 ? '' : 's'} for academic year {student.academicYear}</p>
                </div>
              </div>
              <Table columns={invoiceColumns} data={invoices} rowKey={(inv) => inv.id} caption="Fee invoices" empty={<EmptyState compact icon={Receipt} title="No invoices" description="No fee invoices have been raised for this student." />} />
            </Card>
          </div>

          <Card className="overflow-hidden">
            <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300"><Wallet className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Payment history</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">{payments.length} completed transaction{payments.length === 1 ? '' : 's'}</p>
              </div>
            </div>
            <Table
              columns={paymentColumns} data={payments} rowKey={(p) => p.id} caption="Payment history"
              empty={<EmptyState compact icon={Wallet} title="No payments yet" description="Payments made by this student will be listed here." />}
            />
          </Card>
        </div>
      )}

      {/* Attendance */}
      {tab === 'attendance' && (
        <div role="tabpanel" id="panel-attendance" aria-labelledby="tab-attendance" className="mt-5 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="flex items-center gap-4 p-5">
              <ProgressRing value={attendanceSummary.percent} size={84} strokeWidth={8} color={attTone === 'emerald' ? '#059669' : attTone === 'amber' ? '#d97706' : '#e11d48'} colorEnd={attTone === 'emerald' ? '#34d399' : attTone === 'amber' ? '#fbbf24' : '#fb7185'} label={`Attendance ${attendanceSummary.percent}%`}>
                <span className="font-display text-lg font-extrabold text-slate-900 dark:text-white">{attendanceSummary.percent}%</span>
              </ProgressRing>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Overall attendance</p>
                <p className={cn('mt-1 text-sm font-extrabold', attTone === 'emerald' ? 'text-emerald-700 dark:text-emerald-400' : attTone === 'amber' ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400')}>
                  {attTone === 'emerald' ? 'Excellent — above 90%' : attTone === 'amber' ? 'Above 75% minimum' : 'Below 75% — needs attention'}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Across {attendanceSummary.total} school days</p>
              </div>
            </Card>
            {[
              { label: 'Present', value: attendanceSummary.present - attendanceSummary.late, icon: CheckCircle2, tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
              { label: 'Late arrivals', value: attendanceSummary.late, icon: Clock, tile: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300' },
              { label: 'Absent', value: attendanceSummary.absent, icon: XCircle, tile: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300' },
            ].map((s) => (
              <Card key={s.label} className="flex items-center gap-4 p-5">
                <span className={cn('icon-tile', s.tile)}><s.icon className="h-5 w-5" aria-hidden="true" /></span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">{s.label}</p>
                  <p className="mt-1 font-display text-[26px] font-extrabold leading-none text-slate-900 dark:text-white">{s.value}<span className="ml-1 text-sm font-semibold text-slate-600 dark:text-slate-400">days</span></p>
                </div>
              </Card>
            ))}
          </div>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300"><CalendarCheck className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Recent attendance</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Latest 12 recorded school days</p>
                </div>
              </div>
              <Badge variant="slate">{attendance.length} total records</Badge>
            </div>
            {recentAttendance.length === 0 ? (
              <EmptyState compact icon={CalendarCheck} title="No attendance records" description="Attendance will appear here once the class register is marked." />
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 sm:grid sm:grid-cols-2 sm:gap-x-6 sm:divide-y-0 sm:px-6 sm:py-2">
                {recentAttendance.map((r) => {
                  const d = new Date(`${r.date}T00:00:00`);
                  const meta = r.status === 'present'
                    ? { label: 'Present', variant: 'emerald' as const, dot: 'bg-emerald-500' }
                    : r.status === 'late'
                      ? { label: 'Late', variant: 'amber' as const, dot: 'bg-amber-500' }
                      : { label: 'Absent', variant: 'rose' as const, dot: 'bg-rose-500' };
                  return (
                    <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-3 sm:px-0">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl bg-slate-50 text-slate-700 ring-1 ring-slate-200 dark:bg-slate-800/60 dark:text-slate-200 dark:ring-slate-700">
                          <span className="text-[8px] font-extrabold uppercase tracking-wider text-brand-600 dark:text-brand-300">{d.toLocaleDateString('en-IN', { month: 'short' })}</span>
                          <span className="font-display text-sm font-extrabold leading-none">{d.getDate()}</span>
                        </span>
                        <div>
                          <p className="text-[13px] font-bold text-slate-800 dark:text-slate-100">{d.toLocaleDateString('en-IN', { weekday: 'long' })}</p>
                          <p className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400"><span className={cn('h-1.5 w-1.5 rounded-full', meta.dot)} aria-hidden="true" /> {formatDate(d)}</p>
                        </div>
                      </div>
                      <Badge variant={meta.variant}>{meta.label}</Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      )}

      {/* Documents */}
      {tab === 'documents' && (
        <div role="tabpanel" id="panel-documents" aria-labelledby="tab-documents" className="mt-5">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"><FileText className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Uploaded documents</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Admission and identity records on file</p>
                </div>
              </div>
              <Badge variant="slate">{student.documents.length} file{student.documents.length === 1 ? '' : 's'}</Badge>
            </div>
            {student.documents.length === 0 ? (
              <EmptyState icon={FileText} title="No documents uploaded" description="Documents submitted during admission will be listed here." />
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {student.documents.map((doc) => (
                  <motion.li
                    key={doc.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}
                    className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-500 dark:bg-rose-500/15 dark:text-rose-300"><FileText className="h-5 w-5" aria-hidden="true" /></span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{doc.name}</p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400">{doc.type} · {doc.sizeKb} KB · Uploaded {formatDate(new Date(doc.uploadedOn))}</p>
                      </div>
                    </div>
                    <Button size="sm" variant="outline" icon={Download} onClick={() => downloadDocument(doc.name, doc.type, doc.sizeKb)}>Download</Button>
                  </motion.li>
                ))}
              </ul>
            )}
          </Card>
          <p className="mt-4 flex items-start gap-2 rounded-2xl border border-dashed border-slate-300 bg-white/60 px-4 py-3 text-xs leading-relaxed text-slate-500 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-400">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
            <span><strong className="text-slate-700 dark:text-slate-200">Privacy note:</strong> documents are stored as mock metadata only. In production, files would live in a private Supabase Storage bucket with row-level access policies.</span>
          </p>
        </div>
      )}
    </div>
  );
}
