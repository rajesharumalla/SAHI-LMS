import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { Bell, CalendarCheck, CheckCheck, Clock3, ReceiptIndianRupee, type LucideIcon } from 'lucide-react';
import { LogoMark } from '../ui/Logo';
import { Avatar } from '../ui/Avatar';
import { useApp } from '../../context/AppContext';
import { useLanguage, tr } from '../../lib/tr';
import { courseIconFor } from '../../lib/courseVisuals';
import { COURSE_GRADIENTS, cn, formatDate, formatINR } from '../../lib/utils';
import { getHomeFigures } from '../../lib/homeFigures';
import { isDbReady } from '../../services/mockDb';
import { useDataVersion } from '../../hooks/useDataVersion';
import { animateEl, prefersReducedMotion } from '../../lib/motion';

/**
 * Optional picture of a student for the opening of the home page. To use one, put a cut-out picture
 * (transparent background, about 900 px tall, WebP) in `public/` and write its path here, for example
 * '/student.webp'. It then stands in front of the layers, to the right of the app view.
 */
const STUDENT_PHOTO: string | null = null;

type Tone = 'cap' | 'middle' | 'base' | 'ink';

function FloatCard({ icon: Icon, tone, title, line, className, open, delay }: { icon: LucideIcon; tone: Tone; title: string; line: ReactNode; className: string; open: number; delay: number }) {
  return (
    <div className={cn('absolute z-20', className)}>
      <div data-open={open} data-from="settle" data-record>
        <div className="hero-drift" style={{ animationDelay: `${delay}s` }}>
          <div className="hero-card flex items-center gap-2.5 rounded-2xl p-2.5 sm:gap-3 sm:p-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white sm:h-10 sm:w-10" style={{ background: `var(--tile-${tone})` }}>
              <Icon className="h-[18px] w-[18px] sm:h-5 sm:w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 pr-1">
              <span className="block text-[13px] font-semibold leading-tight text-ink sm:text-sm">{title}</span>
              <span className="mt-0.5 line-clamp-2 block text-xs leading-snug text-slate-600 dark:text-slate-300">{line}</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The logo at full size with the student portal resting inside it, and five parts of the app around it. */
export function HeroVisual({ className }: { className?: string }) {
  useLanguage();
  const { backgroundMotion } = useApp();
  const stage = useRef<HTMLDivElement>(null);
  useDataVersion();
  const ready = isDbReady();
  const data = ready ? getHomeFigures() : null;
  const shownAt = useRef(ready ? null : performance.now());

  // The records can arrive a moment after the page. Their cards then join the opening where it is.
  useLayoutEffect(() => {
    if (!ready || shownAt.current === null) return;
    const passed = (performance.now() - shownAt.current) / 1000;
    shownAt.current = null;
    stage.current?.querySelectorAll('[data-record]').forEach((el) => {
      const small = el.getAttribute('data-from') === 'settle';
      animateEl(el, [{ opacity: 0, transform: small ? 'translateY(10px) scale(0.98)' : 'translateY(14px)' }, { opacity: 1, transform: 'none' }], 0.55, Math.max(0, Number(el.getAttribute('data-open')) * 0.06 - passed));
    });
  }, [ready]);

  // The layers follow the pointer by a few pixels. Mouse only, and never when motion is off.
  useEffect(() => {
    const el = stage.current;
    const area = el?.closest('section');
    if (!el || !area || !backgroundMotion || prefersReducedMotion() || !window.matchMedia('(hover: hover) and (min-width: 1024px)').matches) return;
    const move = (e: PointerEvent) => {
      const r = area.getBoundingClientRect();
      el.style.setProperty('--px', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
      el.style.setProperty('--py', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
    };
    const rest = () => { el.style.removeProperty('--px'); el.style.removeProperty('--py'); };
    area.addEventListener('pointermove', move, { passive: true });
    area.addEventListener('pointerleave', rest);
    return () => { area.removeEventListener('pointermove', move); area.removeEventListener('pointerleave', rest); rest(); };
  }, [backgroundMotion]);

  const [lead, ...others] = data?.courses ?? [];
  const LeadIcon = lead ? courseIconFor(lead.icon) : null;

  return (
    <div ref={stage} role="img" aria-label={tr('The student portal showing courses, attendance, a graded assignment, the next class, a fee receipt and a notice')} className={cn('hero-stage relative mx-auto aspect-[10/13] w-full max-w-[640px] sm:aspect-square', className)}>
      <div aria-hidden="true" className="absolute inset-0">
        {/* The three layers and the tassel, in the logo's own proportions. */}
        <svg viewBox="0 0 640 640" preserveAspectRatio="xMidYMax meet" className="hero-layers absolute inset-0 h-full w-full overflow-visible max-sm:hidden">
          <g data-open="2" data-from="above"><path d="M46 452L320 588L594 452" fill="none" stroke="var(--logo-base)" strokeWidth="64" strokeLinecap="round" strokeLinejoin="round" /></g>
          <g data-open="4" data-from="above"><path d="M46 316L320 452L594 316" fill="none" stroke="var(--logo-middle)" strokeWidth="64" strokeLinecap="round" strokeLinejoin="round" /></g>
          <g data-open="6" data-from="above">
            <path d="M320 40L600 180L320 320L40 180Z" fill="var(--logo-cap)" stroke="var(--logo-cap)" strokeWidth="46" strokeLinejoin="round" />
            <path d="M606 188V292" fill="none" stroke="var(--logo-ink)" strokeWidth="10" strokeLinecap="round" />
            <circle cx="606" cy="304" r="14" fill="var(--logo-ink)" />
          </g>
        </svg>

        {/* On a phone the layers stand further apart, so all three still show around the app view. */}
        <svg viewBox="0 0 640 832" className="absolute inset-0 h-full w-full overflow-visible sm:hidden">
          <g data-open="2" data-from="above"><path d="M46 640L320 776L594 640" fill="none" stroke="var(--logo-base)" strokeWidth="64" strokeLinecap="round" strokeLinejoin="round" /></g>
          <g data-open="4" data-from="above"><path d="M46 410L320 546L594 410" fill="none" stroke="var(--logo-middle)" strokeWidth="64" strokeLinecap="round" strokeLinejoin="round" /></g>
          <g data-open="6" data-from="above"><path d="M320 40L600 180L320 320L40 180Z" fill="var(--logo-cap)" stroke="var(--logo-cap)" strokeWidth="46" strokeLinejoin="round" /></g>
        </svg>

        {/* The student portal, filled from the saved records. */}
        {data && lead && (
          <div className="absolute left-[8%] right-[8%] top-[17%] z-10 sm:left-[12%] sm:right-[24%] sm:top-[20%] lg:max-xl:left-[9%] lg:max-xl:right-[16%]">
            <div data-open="7" data-record className="hero-window overflow-hidden rounded-2xl">
              <div className="flex items-center gap-2.5 border-b border-[color:var(--hairline)] px-4 py-3">
                <LogoMark className="h-6 w-6" />
                <span className="text-[13px] font-semibold text-ink">{tr('Student portal')}</span>
                <span className="ml-auto text-xs text-slate-600 dark:text-slate-300 lg:max-xl:hidden">{data.name}</span>
                <Avatar name={data.name} size="xs" className="lg:max-xl:ml-auto" />
              </div>
              {LeadIcon && (
                <div className="px-4 pb-4 pt-4 sm:px-5">
                  <p className="flex items-center gap-2 text-[13px] font-medium text-slate-600 dark:text-slate-300"><LeadIcon className="h-4 w-4 shrink-0" />{lead.title}</p>
                  <p className="mt-1 text-lg font-semibold leading-snug tracking-tight text-ink sm:text-xl">{lead.next ?? tr('Every lesson finished')}</p>
                  <div className="mt-3 flex items-center gap-3">
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-[color:var(--track)]"><span className="block h-full rounded-full bg-[color:var(--chart-accent)]" style={{ width: `${lead.progress}%` }} /></span>
                    <span className="text-xs tabular-nums text-slate-600 dark:text-slate-300">{tr('{0} of {1} lessons', lead.done, lead.total)}</span>
                  </div>
                </div>
              )}
              <ul className="divide-y divide-[color:var(--hairline)] border-t border-[color:var(--hairline)] px-4 pb-8 sm:px-5 sm:pb-10">
                {others.slice(0, 3).map((course, i) => {
                  const Icon = courseIconFor(course.icon);
                  return (
                    <li key={course.id} className={cn('flex items-center gap-2.5 py-2.5', i === 2 && 'max-sm:hidden lg:max-xl:hidden')}>
                      <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', COURSE_GRADIENTS[course.color])}><Icon className="h-4 w-4" /></span>
                      <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-slate-800 dark:text-slate-100">{course.title}</span>
                      <span className="hidden h-1.5 w-8 overflow-hidden rounded-full bg-[color:var(--track)] sm:block lg:max-xl:hidden"><span className="block h-full rounded-full bg-[color:var(--chart-accent)]" style={{ width: `${course.progress}%` }} /></span>
                      <span className="w-9 text-right text-xs font-medium tabular-nums text-slate-700 dark:text-slate-200">{course.progress}%</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        )}

        {STUDENT_PHOTO && <img src={STUDENT_PHOTO} alt="" className="absolute bottom-0 right-0 z-10 h-[78%] w-auto max-w-[62%] object-contain object-bottom" />}

        <div className="hero-cards absolute inset-0 z-20">
          {data?.attendance && (
            <FloatCard icon={CalendarCheck} tone="base" open={9} delay={0} title={tr('{0}% attendance', data.attendance.percent)} line={tr('Last {0} school days', data.attendance.days)}
              className="left-0 top-[2%] sm:-left-[1%] sm:top-[8%]" />
          )}
          {data?.graded && (
            <FloatCard icon={CheckCheck} tone="middle" open={9.5} delay={-3} title={tr('Graded {0}/{1}', data.graded.marks, data.graded.max)} line={data.graded.title}
              className="right-0 top-[80%] w-[62%] sm:-right-[4%] sm:top-[47%] sm:w-[174px] lg:max-xl:right-0 lg:max-xl:top-[3%] lg:max-xl:w-[210px]" />
          )}
          {data?.nextClass && (
            <FloatCard icon={Clock3} tone="cap" open={10} delay={-5} title={data.nextClass.today ? tr('Class today') : tr('Next class')} line={<>{data.nextClass.title}<br />{data.nextClass.when}</>}
              className="-left-[3%] top-[73%] hidden w-[218px] sm:block lg:max-xl:hidden" />
          )}
          {data?.payment && (
            <FloatCard icon={ReceiptIndianRupee} tone="base" open={10.5} delay={-7} title={tr('Fee receipt')} line={tr('{0} on {1}', formatINR(data.payment.amount), formatDate(data.payment.date))}
              className="right-0 top-[82%] hidden sm:block" />
          )}
          {data?.notice && (
            <FloatCard icon={Bell} tone="cap" open={11} delay={-2} title={tr('Notice')} line={data.notice}
              className="right-0 top-[2%] hidden w-[224px] sm:block lg:max-xl:hidden" />
          )}
        </div>
      </div>
    </div>
  );
}
