import { CalendarDays, Download, Printer } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getStudentCourses, getStudentTimetable, type EnrichedSlot } from '../../services/courseService';
import { listEvents } from '../../services/noticeService';
import { downloadTextFile, formatClock } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import { TimetableBoard } from '../../components/timetable/TimetableBoard';
import { tr } from '../../lib/tr';

const WEEK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Student → Timetable: the week at a glance, today on a phone, with rooms and teachers. */
export default function StudentTimetable() {
  useDocumentTitle('Timetable');
  const { user, toast, t } = useApp();
  const studentId = user?.linkedId ?? 's1';

  const { data, loading, error, refetch } = useApi(async () => {
    const [timetable, events, courses] = await Promise.all([getStudentTimetable(studentId), listEvents(), getStudentCourses(studentId)]);
    // Staff and parent meetings do not change a student's classes. They stay listed under Notices.
    return { slots: timetable, events: events.filter((e) => e.type !== 'meeting'), enrolled: new Set(courses.map((c) => c.id)) };
  }, [studentId]);
  const slots = data?.slots;

  const exportCsv = () => {
    if (!slots || slots.length === 0) return;
    const header = ['Day', 'Start', 'End', 'Course', 'Code', 'Teacher', 'Room'];
    const rows = [...slots]
      .sort((a, b) => WEEK_DAYS.indexOf(a.day as (typeof WEEK_DAYS)[number]) - WEEK_DAYS.indexOf(b.day as (typeof WEEK_DAYS)[number]) || a.start.localeCompare(b.start))
      .map((s) => [s.day, formatClock(s.start), formatClock(s.end), s.courseTitle, s.courseCode, s.teacherName, s.room]);
    const csv = [header, ...rows].map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
    downloadTextFile('sahilms-timetable.csv', csv);
    toast(tr('Timetable exported'), { description: tr('Your weekly timetable was saved as a CSV file.'), variant: 'success' });
  };

  if (loading && !data) return <PageSkeleton cards={3} />;
  if (error || !data || !slots) {
    return (
      <Card className="p-6">
        <ErrorState title={tr('Couldn’t load your timetable')} message={error ?? tr('Please try again in a moment.')} onRetry={refetch} />
      </Card>
    );
  }

  const linkFor = (slot: EnrichedSlot) => (data.enrolled.has(slot.courseId) ? { to: `/student/courses/${slot.courseId}`, label: tr('Open course') } : null);

  return (
    <div>
      <PageHeader
        title={t('navTimetable')}
        description={tr('Your classes, rooms and teachers for the week.')}
        actions={(
          <>
            <Button variant="outline" size="sm" icon={Printer} onClick={() => window.print()} disabled={slots.length === 0}>{tr('Print')}</Button>
            <Button variant="outline" size="sm" icon={Download} onClick={exportCsv} disabled={slots.length === 0}>{tr('Export CSV')}</Button>
          </>
        )}
      />

      {slots.length === 0 ? (
        <Card className="p-6">
          <EmptyState icon={CalendarDays} title={tr('No timetable published yet')} description={tr('Once your school publishes the class timetable, your periods will appear here day by day.')} />
        </Card>
      ) : (
        <>
          <TimetableBoard slots={slots} events={data.events} person="teacher" owner={user?.name ?? ''} linkFor={linkFor} overview />
          <p className="mt-4 text-center text-xs text-slate-600 dark:text-slate-300">{tr('Timings are shown in IST · Periods may change on exam days or events, check Notices for updates.')}</p>
        </>
      )}
    </div>
  );
}
