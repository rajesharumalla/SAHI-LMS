import { useMemo } from 'react';
import { CalendarDays, Download, Printer } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getTeacherTimetable } from '../../services/teacherService';
import { listEvents } from '../../services/noticeService';
import { DAY_ORDER, type EnrichedSlot } from '../../services/courseService';
import { downloadTextFile, formatClock, timeToMinutes } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { PageHeader } from '../../components/ui/PageHeader';
import { TimetableBoard } from '../../components/timetable/TimetableBoard';
import { tr } from '../../lib/tr';

const linkFor = (slot: EnrichedSlot) => ({ to: `/teacher/classes?search=${encodeURIComponent(slot.courseCode)}`, label: tr('Open class') });

/** Teacher → Timetable: the teaching week, today on a phone, with rooms and classes. */
export default function TeacherTimetable() {
  useDocumentTitle('Timetable');
  const { user, toast } = useApp();
  const teacherId = user?.linkedId ?? 't1';
  const { data, loading, error, refetch } = useApi(async () => {
    const [slots, events] = await Promise.all([getTeacherTimetable(teacherId), listEvents()]);
    return { slots, events };
  }, [teacherId]);

  const slots = useMemo(() => data?.slots ?? [], [data]);

  const byDay = useMemo(() => {
    const map: Record<string, EnrichedSlot[]> = {};
    DAY_ORDER.forEach((d) => { map[d] = []; });
    slots.forEach((slot) => {
      if (!map[slot.day]) map[slot.day] = [];
      map[slot.day].push(slot);
    });
    Object.values(map).forEach((list) => list.sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start)));
    return map;
  }, [slots]);

  const teachingDays = DAY_ORDER.filter((d) => (byDay[d] ?? []).length > 0).length;
  const uniqueCourses = new Set(slots.map((s) => s.courseId)).size;

  const handleExport = () => {
    const rows = [['Day', 'Start', 'End', 'Course', 'Code', 'Class', 'Room']];
    DAY_ORDER.forEach((day) => (byDay[day] ?? []).forEach((s) => rows.push([day, formatClock(s.start), formatClock(s.end), s.courseTitle, s.courseCode, s.className, s.room])));
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    downloadTextFile('sahilms-teacher-timetable.csv', csv);
    toast(tr('Timetable exported'), { description: tr('sahilms-teacher-timetable.csv has been downloaded.'), variant: 'success' });
  };

  if (loading && !data) return <PageSkeleton cards={4} />;
  if (error || !data) {
    return (
      <div>
        <PageHeader title={tr('Timetable')} description={tr('Your weekly teaching schedule at a glance.')} />
        <Card className="p-6"><ErrorState title={tr('Couldn’t load your timetable')} message={error ?? tr('Please try again in a moment.')} onRetry={refetch} /></Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={tr('Timetable')}
        description={tr('Your weekly teaching schedule: {0} teaching day{1} across {2} course{3}.', teachingDays, teachingDays === 1 ? '' : 's', uniqueCourses, uniqueCourses === 1 ? '' : 's')}
        actions={(
          <>
            <Button variant="outline" size="sm" icon={Printer} onClick={() => window.print()} disabled={slots.length === 0}>{tr('Print')}</Button>
            <Button variant="outline" size="sm" icon={Download} onClick={handleExport} disabled={slots.length === 0}>{tr('Export CSV')}</Button>
          </>
        )}
      />

      {slots.length === 0 ? (
        <Card className="p-6">
          <EmptyState icon={CalendarDays} title={tr('No periods scheduled')} description={tr('You don’t have any teaching periods on the timetable yet. The admin office can add schedule slots to your courses.')} />
        </Card>
      ) : (
        <TimetableBoard slots={slots} events={data.events} person="class" owner={user?.name ?? ''} linkFor={linkFor} overview />
      )}
    </div>
  );
}
