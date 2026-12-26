import {
  Bus, CalendarCheck, CalendarDays, CalendarRange, ClipboardCheck, FileBarChart, GraduationCap, LibraryBig, Megaphone, PlayCircle, UsersRound, Wallet, type LucideIcon,
} from 'lucide-react';
import { LogoPart } from '../ui/Logo';
import { useApp } from '../../context/AppContext';
import { tr } from '../../lib/tr';

type Layer = 'cap' | 'middle' | 'base';
interface Module { icon: LucideIcon; title: string; desc: string }

/** What the product does, grouped the way the logo is built: three layers, one for each kind of work. */
export function ModuleLayers() {
  const { t } = useApp();
  const layers: Array<{ part: Layer; title: string; modules: Module[] }> = [
    {
      part: 'cap', title: tr('Teaching and learning'), modules: [
        { icon: PlayCircle, title: t('landingFeature1Title'), desc: t('landingFeature1Desc') },
        { icon: ClipboardCheck, title: t('landingFeature2Title'), desc: t('landingFeature2Desc') },
        { icon: CalendarRange, title: tr('Timetable'), desc: tr('The week for each class and teacher, with school holidays taken out.') },
        { icon: GraduationCap, title: tr('Exams and results'), desc: tr('Set a date sheet, then publish marks when they are ready.') },
      ],
    },
    {
      part: 'middle', title: tr('School office'), modules: [
        { icon: UsersRound, title: tr('Student and teacher records'), desc: tr('Admissions, profiles, classes and sign-in details in one place.') },
        { icon: CalendarCheck, title: tr('Attendance'), desc: tr('See it by class, by month and for each student.') },
        { icon: Wallet, title: tr('Fees and expenses'), desc: tr('Record payments, issue receipts and follow what is still due.') },
        { icon: FileBarChart, title: tr('Reports'), desc: tr('Attendance, fees and results, ready to download.') },
      ],
    },
    {
      part: 'base', title: tr('Campus life'), modules: [
        { icon: Megaphone, title: tr('Notices'), desc: tr('Post to students, teachers or the whole school.') },
        { icon: CalendarDays, title: tr('School calendar'), desc: tr('Holidays, exams, meetings and events in one view.') },
        { icon: LibraryBig, title: tr('Library'), desc: tr('Books, copies, loans and return dates.') },
        { icon: Bus, title: tr('Transport and hostel'), desc: tr('Bus routes, seats, rooms and who is in them.') },
      ],
    },
  ];

  return (
    <div data-reveal="items" className="grid gap-6 lg:grid-cols-3">
      {layers.map(({ part, title, modules }) => (
        <section key={part} className="card overflow-hidden" aria-label={title}>
          <div className="flex items-center gap-4 border-b border-[color:var(--hairline)] px-6 py-5">
            <svg viewBox="8 12 184 178" className="h-14 w-14 shrink-0" aria-hidden="true">
              {(['cap', 'middle', 'base'] as Layer[]).map((p) => <g key={p} opacity={p === part ? 1 : 0.16}><LogoPart part={p} /></g>)}
            </svg>
            <h3 className="text-xl font-bold leading-tight tracking-tight text-ink">{title}</h3>
          </div>
          <dl className="divide-y divide-[color:var(--hairline)] px-6">
            {modules.map(({ icon: Icon, title: name, desc }) => (
              <div key={name} className="grid grid-cols-[auto_1fr] gap-x-4 py-4">
                <Icon className="row-span-2 mt-0.5 h-5 w-5" style={{ color: `var(--tone-${part})` }} aria-hidden="true" />
                <dt className="text-[15px] font-semibold text-ink">{name}</dt>
                <dd className="mt-0.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{desc}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
