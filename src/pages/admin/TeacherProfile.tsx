import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft, BookOpen, Briefcase, CalendarDays, CalendarOff, CheckCircle2, Clock, GraduationCap, Mail,
  MapPin, Phone, Users, XCircle,
} from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getTeacherProfile, type LeaveRequestWithTeacher } from '../../services/teacherService';
import { DAY_ORDER } from '../../services/courseService';
import type { EnrichedSlot } from '../../services/courseService';
import {
  COURSE_GRADIENTS, cn, formatClock, formatDate, timeToMinutes,
} from '../../lib/utils';
import { courseIconFor } from '../../lib/courseVisuals';
import { Card } from '../../components/ui/Card';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { Tabs } from '../../components/ui/Tabs';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';

type TabId = 'overview' | 'courses' | 'timetable' | 'leaves';

const LEAVE_STATUS: Record<LeaveRequestWithTeacher['status'], { label: string; variant: BadgeVariant }> = {
  pending: { label: 'Pending', variant: 'amber' },
  approved: { label: 'Approved', variant: 'emerald' },
  rejected: { label: 'Rejected', variant: 'rose' },
};

function Info({ icon: Icon, label, value }: { icon: typeof Mail; label: string; value: string }) {
  return (
    <div className="relative min-w-0 rounded-2xl border border-slate-100 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-800/40 pl-14">
      <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"><span className="absolute left-3.5 top-3.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-slate-500 shadow-sm dark:bg-slate-900 dark:text-slate-300"><Icon className="h-4 w-4" aria-hidden="true" /></span>{label}</dt>
      <dd className="mt-0.5 [overflow-wrap:anywhere] text-[13px] font-semibold text-slate-800 dark:text-slate-100">{value || '—'}</dd>
    </div>
  );
}

/** Admin → Teacher profile: overview, assigned courses, weekly timetable and leave history. */
export default function AdminTeacherProfile() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { data, loading, error, refetch } = useApi(() => getTeacherProfile(id), [id]);
  const [tab, setTab] = useState<TabId>('overview');
  useDocumentTitle(data ? `${data.teacher.name} · Teacher Profile` : 'Teacher Profile');

  if (loading && !data) return <PageSkeleton cards={4} />;
  if (error || !data) {
    return (
      <Card className="p-6">
        <ErrorState title="Couldn’t load this teacher" message={error ?? 'The teacher may have been removed or the link is invalid.'} onRetry={refetch} />
        <div className="flex justify-center"><Button variant="outline" size="sm" icon={ArrowLeft} onClick={() => navigate('/admin/teachers')}>Back to teachers</Button></div>
      </Card>
    );
  }

  const { teacher, courses, timetable, leaves, stats } = data;
  const byDay: Record<string, EnrichedSlot[]> = {};
  DAY_ORDER.forEach((d) => { byDay[d] = []; });
  timetable.forEach((slot) => { if (!byDay[slot.day]) byDay[slot.day] = []; byDay[slot.day].push(slot); });
  Object.values(byDay).forEach((list) => list.sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start)));
  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Teachers', to: '/admin/teachers' }, { label: teacher.name }]}
        title={teacher.name}
        description={`${teacher.designation} · ${teacher.department} department · Employee ID ${teacher.employeeId}`}
        actions={<Button variant="outline" size="sm" icon={ArrowLeft} onClick={() => navigate('/admin/teachers')}>Back to list</Button>}
      />

      {/* Hero */}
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
                <Avatar name={teacher.name} color={teacher.avatarColor} size="xl" />
              </div>
              <div className="min-w-0 pb-1 pt-12">
                <h2 className="break-words font-display text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">{teacher.name}</h2>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                  <span className="inline-flex min-w-0 items-center gap-1"><Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> <span className="[overflow-wrap:anywhere]">{teacher.email}</span></span>
                  <span className="hidden sm:inline" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5" aria-hidden="true" /> +91 {teacher.phone}</span>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant={teacher.status === 'active' ? 'emerald' : 'amber'} size="md" dot>{teacher.status === 'active' ? 'Active faculty' : 'On leave'}</Badge>
              <Badge variant="indigo" size="md" icon={Briefcase}>{teacher.designation}</Badge>
              <Badge variant="violet" size="md" icon={GraduationCap}>{teacher.qualification}</Badge>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: 'Students taught', value: stats.students, sub: 'across assigned classes', icon: Users, tile: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300' },
              { label: 'Courses', value: stats.courses, sub: 'currently teaching', icon: BookOpen, tile: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300' },
              { label: 'Experience', value: `${stats.experienceYears} yrs`, sub: `joined ${formatDate(new Date(teacher.joinDate))}`, icon: Briefcase, tile: 'bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300' },
              { label: 'Pending leaves', value: stats.pendingLeaves, sub: 'awaiting approval', icon: CalendarOff, tile: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300' },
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
        className="mt-6" ariaLabel="Teacher profile sections" active={tab} onChange={(v) => setTab(v as TabId)}
        tabs={[
          { id: 'overview', label: 'Overview', icon: GraduationCap },
          { id: 'courses', label: 'Courses', icon: BookOpen, count: courses.length },
          { id: 'timetable', label: 'Timetable', icon: CalendarDays, count: timetable.length },
          { id: 'leaves', label: 'Leave history', icon: CalendarOff, count: leaves.length },
        ]}
      />

      {/* Overview */}
      {tab === 'overview' && (
        <div role="tabpanel" id="panel-overview" aria-labelledby="tab-overview" className="mt-5 grid gap-5 xl:grid-cols-12">
          <Card className="p-5 sm:p-6 xl:col-span-7">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><Briefcase className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Professional details</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">Employment and qualification record</p>
              </div>
            </div>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              <Info icon={Briefcase} label="Designation" value={teacher.designation} />
              <Info icon={Users} label="Department" value={teacher.department} />
              <Info icon={GraduationCap} label="Qualification" value={teacher.qualification} />
              <Info icon={Clock} label="Experience" value={`${teacher.experienceYears} year${teacher.experienceYears === 1 ? '' : 's'}`} />
              <Info icon={CalendarDays} label="Joining date" value={formatDate(new Date(teacher.joinDate))} />
              <Info icon={Mail} label="Official email" value={teacher.email} />
              <Info icon={Phone} label="Mobile number" value={`+91 ${teacher.phone}`} />
              <Info icon={Users} label="Gender" value={teacher.gender} />
            </dl>
            {teacher.bio && (
              <div className="mt-4 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/50">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">About</p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">{teacher.bio}</p>
              </div>
            )}
          </Card>

          <div className="space-y-5 xl:col-span-5">
            <Card className="p-5 sm:p-6">
              <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Subjects taught</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {teacher.subjects.length === 0 ? <p className="text-xs text-slate-600 dark:text-slate-400">No subjects assigned yet.</p> : teacher.subjects.map((s) => (
                  <span key={s} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200">{s}</span>
                ))}
              </div>
              <h3 className="mt-5 text-[13px] font-bold text-slate-800 dark:text-slate-100">Classes assigned</h3>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {teacher.classes.length === 0 ? <p className="text-xs text-slate-600 dark:text-slate-400">Not a class teacher for any section.</p> : teacher.classes.map((c) => (
                  <Badge key={c} variant="indigo" size="md">{c}</Badge>
                ))}
              </div>
            </Card>

            <Card className="p-5 sm:p-6">
              <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Today’s schedule</h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{todayName}</p>
              {(byDay[todayName] ?? []).length === 0 ? (
                <p className="mt-3 rounded-xl bg-slate-50 px-3.5 py-3 text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">No classes scheduled for today.</p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {(byDay[todayName] ?? []).map((slot) => {
                    const Icon = courseIconFor(slot.courseIcon);
                    return (
                      <li key={slot.id} className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-800/40">
                        <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-white', COURSE_GRADIENTS[slot.courseColor] ?? COURSE_GRADIENTS.indigo)}><Icon className="h-4 w-4" aria-hidden="true" /></span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-bold text-slate-800 dark:text-slate-100">{slot.courseTitle}</p>
                          <p className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400"><MapPin className="h-3 w-3" aria-hidden="true" /> {slot.room} · {slot.className}</p>
                        </div>
                        <span className="shrink-0 rounded-lg bg-white px-2 py-1 text-[11px] font-bold text-brand-700 shadow-sm dark:bg-slate-900 dark:text-brand-300">{formatClock(slot.start)}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* Courses */}
      {tab === 'courses' && (
        <div role="tabpanel" id="panel-courses" aria-labelledby="tab-courses" className="mt-5">
          {courses.length === 0 ? (
            <Card className="p-6"><EmptyState icon={BookOpen} title="No courses assigned" description="Assign this teacher to a course from the Courses page." action={<Link to="/admin/courses"><Button size="sm" variant="outline">Go to courses</Button></Link>} /></Card>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {courses.map((course, i) => {
                const Icon = courseIconFor(course.icon);
                return (
                  <motion.article
                    key={course.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: i * 0.05 }}
                    className="card card-hover overflow-hidden"
                  >
                    <div className={cn('relative h-20 bg-gradient-to-br p-4', COURSE_GRADIENTS[course.color] ?? COURSE_GRADIENTS.indigo)}>
                      <div className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/15 blur-xl" aria-hidden="true" />
                      <span className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 text-white backdrop-blur"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                      <span className="absolute right-3 top-3 rounded-lg bg-black/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white backdrop-blur">{course.code}</span>
                    </div>
                    <div className="p-4">
                      <h3 className="font-display text-base font-extrabold leading-snug tracking-tight text-slate-900 dark:text-white">{course.title}</h3>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{course.className} · {course.credits} credits</p>
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{course.description}</p>
                      <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center dark:border-slate-800">
                        <div><p className="font-display text-lg font-extrabold leading-none text-slate-900 dark:text-white">{course.studentCount}</p><p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Students</p></div>
                        <div><p className="font-display text-lg font-extrabold leading-none text-slate-900 dark:text-white">{course.moduleCount}</p><p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Modules</p></div>
                        <div><p className="font-display text-lg font-extrabold leading-none text-slate-900 dark:text-white">{course.lessonCount}</p><p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Lessons</p></div>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Timetable */}
      {tab === 'timetable' && (
        <div role="tabpanel" id="panel-timetable" aria-labelledby="tab-timetable" className="mt-5">
          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300"><CalendarDays className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Weekly timetable</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{timetable.length} period{timetable.length === 1 ? '' : 's'} per week across {courses.length} course{courses.length === 1 ? '' : 's'}</p>
                </div>
              </div>
              <Link to="/admin/courses" className="focus-ring rounded-md text-xs font-bold text-brand-600 hover:underline dark:text-brand-300">Manage schedule →</Link>
            </div>
            {timetable.length === 0 ? (
              <EmptyState compact icon={CalendarDays} title="No periods scheduled" description="Add schedule slots to this teacher’s courses from the Courses page." />
            ) : (
              <div className="mt-5 grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
                {DAY_ORDER.map((day) => {
                  const slots = byDay[day] ?? [];
                  const isToday = day === todayName;
                  return (
                    <section key={day} aria-label={`${day} schedule`} className={cn('rounded-2xl border p-3', isToday ? 'border-brand-300 bg-brand-50/40 dark:border-brand-500/40 dark:bg-brand-500/[0.07]' : 'border-slate-200/70 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-900/40')}>
                      <header className="flex items-center justify-between px-1 pb-2.5 pt-1">
                        <h3 className={cn('text-sm font-extrabold', isToday ? 'text-brand-700 dark:text-brand-300' : 'text-slate-800 dark:text-slate-100')}>{day}</h3>
                        {isToday ? <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-white">Today</span> : <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">{slots.length} period{slots.length === 1 ? '' : 's'}</span>}
                      </header>
                      {slots.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-slate-300 px-3 py-4 text-center text-[11px] font-semibold text-slate-400 dark:border-slate-700">Free day</p>
                      ) : (
                        <ul className="space-y-2">
                          {slots.map((slot) => {
                            const Icon = courseIconFor(slot.courseIcon);
                            return (
                              <li key={slot.id} className="rounded-xl border border-slate-200/80 bg-white p-2.5 shadow-card dark:border-slate-700/80 dark:bg-slate-900">
                                <div className="flex items-center gap-2.5">
                                  <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-white', COURSE_GRADIENTS[slot.courseColor] ?? COURSE_GRADIENTS.indigo)}><Icon className="h-4 w-4" aria-hidden="true" /></span>
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{slot.courseTitle}</p>
                                    <p className="text-[10px] text-slate-500 dark:text-slate-400">{slot.className}</p>
                                  </div>
                                </div>
                                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-100 pt-2 text-[10px] font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                                  <span className="inline-flex items-center gap-1 text-brand-600 dark:text-brand-300"><Clock className="h-3 w-3" aria-hidden="true" /> {slot.start} – {slot.end}</span>
                                  <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" aria-hidden="true" /> {slot.room}</span>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </section>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Leaves */}
      {tab === 'leaves' && (
        <div role="tabpanel" id="panel-leaves" aria-labelledby="tab-leaves" className="mt-5">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300"><CalendarOff className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Leave history</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">All leave requests submitted by {teacher.name.split(' ').slice(-1)[0]}</p>
                </div>
              </div>
              <Link to="/admin/teachers"><Badge variant={stats.pendingLeaves > 0 ? 'amber' : 'slate'}>{stats.pendingLeaves} pending</Badge></Link>
            </div>
            {leaves.length === 0 ? (
              <EmptyState compact icon={CalendarOff} title="No leave requests" description="This teacher hasn’t applied for any leave yet." />
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {leaves.map((leave) => {
                  const meta = LEAVE_STATUS[leave.status];
                  const days = Math.max(1, Math.round((new Date(leave.toDate).getTime() - new Date(leave.fromDate).getTime()) / 86400000) + 1);
                  return (
                    <li key={leave.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-bold text-slate-900 dark:text-white">{leave.type}</p>
                          <Badge variant="slate">{days} day{days === 1 ? '' : 's'}</Badge>
                        </div>
                        <p className="mt-1 text-xs font-semibold text-slate-600 dark:text-slate-300">{formatDate(new Date(leave.fromDate))} → {formatDate(new Date(leave.toDate))}</p>
                        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{leave.reason}</p>
                        <p className="mt-1 text-[11px] text-slate-400">Applied {formatDate(new Date(leave.appliedOn))}{leave.reviewedBy ? ` · Reviewed by ${leave.reviewedBy}` : ''}</p>
                      </div>
                      <Badge variant={meta.variant} icon={leave.status === 'approved' ? CheckCircle2 : leave.status === 'rejected' ? XCircle : Clock}>{meta.label}</Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
