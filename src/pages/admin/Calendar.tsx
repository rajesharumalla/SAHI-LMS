import { useMemo, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle, CalendarDays, ChevronLeft, ChevronRight, Clock, MapPin, Palmtree, Plus, Trash2, X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { createEvent, deleteEvent, listEvents, type EventInput } from '../../services/noticeService';
import type { EventType, SchoolEvent } from '../../types';
import { EVENT_TYPE_META, SPORTS_ICON, CULTURAL_ICON, GROUP_ICON } from '../../lib/noticeMeta';
import {
  cn, formatDate, getMonthGrid, MONTH_NAMES, parseISODate, toISODate,
} from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Field, Input, Select, Textarea } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { PageHeader } from '../../components/ui/PageHeader';
import { tr, dateLocale } from '../../lib/tr';

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const EVENT_TYPES: EventType[] = ['exam', 'holiday', 'cultural', 'sports', 'meeting'];

const TYPE_ICON: Record<EventType, typeof CalendarDays> = {
  exam: CalendarDays, holiday: Palmtree, cultural: CULTURAL_ICON, sports: SPORTS_ICON, meeting: GROUP_ICON,
};

const TYPE_DOT: Record<EventType, string> = {
  exam: 'bg-indigo-500', holiday: 'bg-emerald-500', cultural: 'bg-violet-500', sports: 'bg-amber-500', meeting: 'bg-sky-500',
};

const TYPE_CHIP: Record<EventType, string> = {
  exam: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200',
  holiday: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200',
  cultural: 'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-200',
  sports: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-200',
  meeting: 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-200',
};

interface EventForm {
  title: string; date: string; endDate: string; type: EventType; venue: string; description: string;
}

function emptyForm(iso: string): EventForm {
  return { title: '', date: iso, endDate: '', type: 'cultural', venue: '', description: '' };
}

/** Admin → Events calendar: month view, day details, add and remove school events. */
export default function AdminCalendar() {
  useDocumentTitle('Events Calendar');
  const { toast } = useApp();
  const { data, loading, error, refetch } = useApi(() => listEvents(), []);
  const events = data ?? [];

  const today = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }, []);
  const todayIso = toISODate(today);

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDay, setSelectedDay] = useState<string>(todayIso);
  const [typeFilter, setTypeFilter] = useState<EventType | ''>('');

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<EventForm>(() => emptyForm(todayIso));
  const [errors, setErrors] = useState<Partial<Record<keyof EventForm, string>>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [detailEvent, setDetailEvent] = useState<SchoolEvent | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SchoolEvent | null>(null);
  const [deleting, setDeleting] = useState(false);

  const cells = useMemo(() => getMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  // Map every covered date (including multi-day events) to its events.
  const eventsByDate = useMemo(() => {
    const map = new Map<string, SchoolEvent[]>();
    events.forEach((ev) => {
      if (typeFilter && ev.type !== typeFilter) return;
      const start = parseISODate(ev.date);
      const end = ev.endDate ? parseISODate(ev.endDate) : start;
      const cursor = new Date(start);
      let guard = 0;
      while (cursor <= end && guard < 60) {
        const key = toISODate(cursor);
        if (!map.has(key)) map.set(key, []);
        map.get(key)!.push(ev);
        cursor.setDate(cursor.getDate() + 1);
        guard += 1;
      }
    });
    return map;
  }, [events, typeFilter]);

  const upcoming = useMemo(
    () => events.filter((ev) => (ev.endDate || ev.date) >= todayIso).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6),
    [events, todayIso],
  );

  const monthEventCount = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
    return events.filter((ev) => ev.date.startsWith(prefix) || (ev.endDate && ev.date <= `${prefix}-31` && ev.endDate >= `${prefix}-01`)).length;
  }, [events, viewYear, viewMonth]);

  const selectedEvents = eventsByDate.get(selectedDay) ?? [];

  const goPrev = () => {
    if (viewMonth === 0) { setViewYear((y) => y - 1); setViewMonth(11); } else setViewMonth((m) => m - 1);
  };
  const goNext = () => {
    if (viewMonth === 11) { setViewYear((y) => y + 1); setViewMonth(0); } else setViewMonth((m) => m + 1);
  };
  const goToday = () => {
    setViewYear(today.getFullYear()); setViewMonth(today.getMonth()); setSelectedDay(todayIso);
  };

  const openAdd = (dateIso?: string) => {
    setForm(emptyForm(dateIso ?? selectedDay ?? todayIso));
    setErrors({});
    setFormError('');
    setFormOpen(true);
  };

  const setField = <K extends keyof EventForm>(key: K, value: EventForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
    if (formError) setFormError('');
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    const errs: Partial<Record<keyof EventForm, string>> = {};
    if (form.title.trim().length < 3) errs.title = tr('Event title must be at least 3 characters.');
    if (!form.date) errs.date = tr('Event date is required.');
    if (form.endDate && form.endDate < form.date) errs.endDate = tr('End date cannot be before the start date.');
    if (form.venue.trim().length < 2) errs.venue = tr('Venue is required.');
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      setFormError(tr('Please fix the highlighted fields before saving.'));
      return;
    }
    setSaving(true);
    setFormError('');
    const payload: EventInput = {
      title: form.title.trim(), date: form.date, endDate: form.endDate || undefined, type: form.type,
      venue: form.venue.trim(), description: form.description.trim(),
    };
    try {
      const created = await createEvent(payload);
      await refetch();
      const d = parseISODate(created.date);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
      setSelectedDay(created.date);
      toast(tr('Event added to calendar'), { description: tr('{0} is scheduled on {1} at {2}.', created.title, formatDate(created.date), created.venue), variant: 'success' });
      setFormOpen(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The event could not be saved. Please try again.';
      setFormError(message);
      toast(tr('Could not add event'), { description: message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteEvent(deleteTarget.id);
      toast(tr('Event removed'), { description: tr('“{0}” was removed from the calendar.', deleteTarget.title), variant: 'success' });
      if (detailEvent?.id === deleteTarget.id) setDetailEvent(null);
      setDeleteTarget(null);
      await refetch();
    } catch (err) {
      toast(tr('Could not delete event'), { description: err instanceof Error ? err.message : tr('Please try again.'), variant: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  const monthLabel = `${tr(MONTH_NAMES[viewMonth])} ${viewYear}`;

  return (
    <div>
      <PageHeader
        title={tr('Events Calendar')}
        description={tr('Plan exams, holidays, cultural fests, sports meets and parent-teacher meetings on a shared academic calendar.')}
        actions={<Button size="sm" icon={Plus} onClick={() => openAdd()}>{tr('Add event')}</Button>}
      />

      {/* Summary */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: tr('Upcoming events'), value: events.filter((ev) => (ev.endDate || ev.date) >= todayIso).length, icon: CalendarDays, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
          { label: tr('In {0}', tr(MONTH_NAMES[viewMonth])), value: monthEventCount, icon: Clock, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
          { label: tr('Holidays listed'), value: events.filter((ev) => ev.type === 'holiday').length, icon: Palmtree, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
          { label: tr('Total events'), value: events.length, icon: MapPin, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
        ].map((s) => (
          <Card key={s.label} className="flex items-center gap-4 p-4">
            <div>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr(s.label)}</p>
              <p className="mt-0.5 font-display text-2xl font-semibold leading-none text-slate-900 dark:text-white">{s.value}</p>
            </div>
          </Card>
        ))}
      </div>

      {error ? (
        <Card className="mt-5 p-6"><ErrorState title={tr('Couldn’t load the calendar')} message={error} onRetry={refetch} /></Card>
      ) : loading && !data ? (
        <div className="mt-5"><PageSkeleton cards={0} /></div>
      ) : (
        <div className="mt-5 grid gap-5 xl:grid-cols-12">
          {/* Calendar grid */}
          <Card className="overflow-hidden xl:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
              <div className="flex items-center gap-2">
                <button type="button" onClick={goPrev} aria-label={tr('Previous month')} className="focus-ring flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"><ChevronLeft className="h-4 w-4" aria-hidden="true" /></button>
                <h2 className="min-w-[150px] text-center font-display text-lg font-semibold tracking-tight text-slate-900 dark:text-white sm:min-w-[180px] sm:text-xl" aria-live="polite">{monthLabel}</h2>
                <button type="button" onClick={goNext} aria-label={tr('Next month')} className="focus-ring flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"><ChevronRight className="h-4 w-4" aria-hidden="true" /></button>
                <Button size="xs" variant="outline" onClick={goToday} className="ml-1">{tr('Today')}</Button>
              </div>
              <Select aria-label={tr('Filter calendar by event type')} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as EventType | '')} className="h-9 w-[150px] text-xs">
                <option value="">{tr('All event types')}</option>
                {EVENT_TYPES.map((t) => <option key={t} value={t}>{tr(EVENT_TYPE_META[t].label)}</option>)}
              </Select>
            </div>

            <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/30">
              {WEEKDAY_SHORT.map((d) => (
                <div key={d} className="px-1 py-2 text-center text-xs font-medium text-slate-600 dark:text-slate-300">{tr(d)}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-px bg-slate-100 dark:bg-slate-800">
              {cells.map(({ date, inMonth }) => {
                const iso = toISODate(date);
                const dayEvents = eventsByDate.get(iso) ?? [];
                const isToday = iso === todayIso;
                const isSelected = iso === selectedDay;
                return (
                  <button
                    key={iso} type="button" onClick={() => setSelectedDay(iso)} aria-pressed={isSelected}
                    className={cn(
                      'focus-ring relative flex min-h-[84px] flex-col items-stretch gap-1 bg-white p-1.5 text-left transition hover:bg-brand-50/50 sm:min-h-[112px] sm:p-2 dark:bg-slate-900 dark:hover:bg-brand-500/[0.07]',
                      !inMonth && 'bg-slate-50/70 dark:bg-slate-900/50',
                      isSelected && 'ring-2 ring-inset ring-brand-500 dark:ring-brand-400',
                    )}
                  >
                    <span className="flex items-center justify-between">
                      <span className={cn(
                        'flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold sm:h-7 sm:w-7 sm:text-xs',
                        isToday ? 'bg-brand-100 text-brand-800 dark:bg-brand-500/30 dark:text-brand-50' : inMonth ? 'text-slate-700 dark:text-slate-200' : 'text-slate-600 dark:text-slate-300',
                      )}>{date.getDate()}<span className="sr-only">, {formatDate(date)}</span></span>
                      {' '}{dayEvents.length > 0 && <span className="mr-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">+{dayEvents.length}</span>}
                    </span>
                    <span className="flex flex-1 flex-col gap-1 overflow-hidden">
                      {dayEvents.slice(0, 2).map((ev) => (
                        <span key={ev.id} className={cn('flex items-start justify-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium leading-tight sm:justify-start', TYPE_CHIP[ev.type])}>
                          <span className={cn('mt-1 h-1.5 w-1.5 shrink-0 rounded-full', TYPE_DOT[ev.type])} aria-hidden="true" />
                          <span className="sr-only sm:not-sr-only sm:line-clamp-2 sm:break-words">{ev.title}</span>
                        </span>
                      ))}
                      {dayEvents.length > 2 && (
                        <span className="px-1.5 text-xs font-medium text-slate-500 dark:text-slate-300 sm:text-xs">{tr('+{0} more', dayEvents.length - 2)}</span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-100 px-5 py-3 dark:border-slate-800 sm:px-6">
              {EVENT_TYPES.map((t) => (
                <span key={t} className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-300">
                  <span className={cn('h-2 w-2 rounded-full', TYPE_DOT[t])} aria-hidden="true" /> {tr(EVENT_TYPE_META[t].label)}
                </span>
              ))}
            </div>
          </Card>

          {/* Side panel */}
          <div className="space-y-5 xl:col-span-4">
            {/* Selected day */}
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
                <div>
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Selected day')}</p>
                  <h2 className="mt-0.5 font-display text-base font-semibold tracking-tight text-slate-900 dark:text-white">
                    {formatDate(selectedDay)} <span className="text-xs font-medium text-slate-600 dark:text-slate-300">· {parseISODate(selectedDay).toLocaleDateString(dateLocale(), { weekday: 'long' })}</span>
                  </h2>
                </div>
                <Button size="xs" icon={Plus} onClick={() => openAdd(selectedDay)}>{tr('Add')}</Button>
              </div>
              {selectedEvents.length === 0 ? (
                <div className="px-5 py-6 text-center">
                  <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-50 text-slate-300 dark:bg-slate-800 dark:text-slate-600"><CalendarDays className="h-5 w-5" aria-hidden="true" /></span>
                  <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">{tr('No events on this day')}</p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-300">{tr('No events. Regular classes run as usual.')}</p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {selectedEvents.map((ev) => {
                    const meta = EVENT_TYPE_META[ev.type];
                    const Icon = TYPE_ICON[ev.type];
                    return (
                      <li key={ev.id} className="px-5 py-4">
                        <div className="flex items-start gap-3">
                          <span className={cn('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', meta.chip)}><Icon className="h-4 w-4" aria-hidden="true" /></span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold leading-snug text-slate-900 dark:text-white">{ev.title}</p>
                            <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-300"><MapPin className="h-3 w-3 shrink-0" aria-hidden="true" /> {ev.venue}</p>
                            {ev.endDate && ev.endDate !== ev.date && (
                              <p className="mt-0.5 text-xs font-medium text-brand-600 dark:text-brand-300">{formatDate(ev.date)} – {formatDate(ev.endDate)}</p>
                            )}
                          </div>
                          <Badge variant={meta.tone}>{tr(meta.label)}</Badge>
                        </div>
                        {ev.description && <p className="mt-2 pl-11 text-xs leading-relaxed text-slate-500 dark:text-slate-300">{ev.description}</p>}
                        <div className="mt-2 flex justify-end gap-1 pl-11">
                          <Button size="xs" variant="ghost" icon={Trash2} onClick={() => setDeleteTarget(ev)}>{tr('Remove')}</Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>

            {/* Upcoming */}
            <Card className="overflow-hidden">
              <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Upcoming events')}</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Next on the academic calendar')}</p>
                </div>
              </div>
              {upcoming.length === 0 ? (
                <EmptyState compact icon={CalendarDays} title={tr('Nothing upcoming')} description={tr('Add an event to see it listed here.')} />
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {upcoming.map((ev) => {
                    const d = parseISODate(ev.date);
                    const meta = EVENT_TYPE_META[ev.type];
                    return (
                      <li key={ev.id}>
                        <button type="button" onClick={() => { setDetailEvent(ev); const pd = parseISODate(ev.date); setViewYear(pd.getFullYear()); setViewMonth(pd.getMonth()); setSelectedDay(ev.date); }} className="focus-ring flex w-full items-center gap-3 px-5 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/50">
                          <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-slate-50 text-slate-700 ring-1 ring-slate-200 dark:bg-slate-800/60 dark:text-slate-200 dark:ring-slate-700">
                            <span className={cn('text-[8px] font-semibold ', meta.tone === 'indigo' ? 'text-brand-600 dark:text-brand-300' : meta.tone === 'emerald' ? 'text-emerald-700 dark:text-emerald-400' : meta.tone === 'violet' ? 'text-violet-600 dark:text-violet-300' : meta.tone === 'amber' ? 'text-amber-800 dark:text-amber-400' : 'text-sky-700 dark:text-sky-300')}>{tr(MONTH_NAMES[d.getMonth()].slice(0, 3))}</span>
                            <span className="font-display text-sm font-semibold leading-none">{d.getDate()}</span>
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-slate-800 dark:text-slate-100">{ev.title}</span>
                            <span className="block truncate text-xs text-slate-500 dark:text-slate-300">{ev.venue}</span>
                          </span>
                          <Badge variant={meta.tone}>{tr(meta.label)}</Badge>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* Event detail modal */}
      <Modal
        open={Boolean(detailEvent)} onClose={() => setDetailEvent(null)}
        title={detailEvent?.title ?? tr('Event')} description={detailEvent ? `${formatDate(detailEvent.date)}${detailEvent.endDate && detailEvent.endDate !== detailEvent.date ? ` – ${formatDate(detailEvent.endDate)}` : ''}` : undefined}
        size="md"
        footer={detailEvent ? (
          <>
            <Button variant="outline" onClick={() => setDetailEvent(null)}>{tr('Close')}</Button>
            <Button variant="danger" icon={Trash2} onClick={() => setDeleteTarget(detailEvent)}>{tr('Remove event')}</Button>
          </>
        ) : undefined}
      >
        {detailEvent && (() => {
          const meta = EVENT_TYPE_META[detailEvent.type];
          const Icon = TYPE_ICON[detailEvent.type];
          return (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl', meta.chip)}><Icon className="h-5 w-5" aria-hidden="true" /></span>
                <div className="min-w-0">
                  <Badge variant={meta.tone}>{tr(meta.label)}</Badge>
                  <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300"><MapPin className="h-3.5 w-3.5" aria-hidden="true" /> {detailEvent.venue}</p>
                </div>
              </div>
              <p className="rounded-2xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
                {detailEvent.description || tr('No additional details were added for this event.')}
              </p>
            </div>
          );
        })()}
      </Modal>

      {/* Add event modal */}
      <Modal
        open={formOpen} onClose={() => { if (!saving) setFormOpen(false); }}
        title={tr('Add an event')} description={tr('The event will appear on the shared calendar for the selected date or date range.')}
        size="lg" closeOnBackdrop={!saving}
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={saving}>{tr('Cancel')}</Button>
            <Button type="submit" form="event-form" loading={saving} icon={Plus}>{saving ? tr('Saving…') : tr('Add event')}</Button>
          </>
        }
      >
        <form id="event-form" onSubmit={handleSave} noValidate className="space-y-4">
          {formError && (
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-3 text-xs font-medium leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" /> {tr(formError)}
            </div>
          )}
          <Field label={tr('Event title')} htmlFor="ev-title" error={errors.title} required>
            <Input id="ev-title" value={form.title} error={Boolean(errors.title)} onChange={(e) => setField('title', e.target.value)} placeholder={tr('e.g. Annual Sports Meet 2026')} autoComplete="off" maxLength={100} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={tr('Start date')} htmlFor="ev-date" error={errors.date} required>
              <Input id="ev-date" type="date" value={form.date} error={Boolean(errors.date)} onChange={(e) => setField('date', e.target.value)} />
            </Field>
            <Field label={tr('End date')} htmlFor="ev-end" error={errors.endDate} hint={tr('Optional, for multi-day events')}>
              <Input id="ev-end" type="date" value={form.endDate} error={Boolean(errors.endDate)} min={form.date || undefined} onChange={(e) => setField('endDate', e.target.value)} />
            </Field>
            <Field label={tr('Event type')} htmlFor="ev-type" required>
              <Select id="ev-type" value={form.type} onChange={(e) => setField('type', e.target.value as EventType)}>
                {EVENT_TYPES.map((tp) => <option key={tp} value={tp}>{tr(EVENT_TYPE_META[tp].label)}</option>)}
              </Select>
            </Field>
          </div>
          <Field label={tr('Venue')} htmlFor="ev-venue" error={errors.venue} required>
            <Input id="ev-venue" value={form.venue} error={Boolean(errors.venue)} onChange={(e) => setField('venue', e.target.value)} placeholder={tr('e.g. School Auditorium / Main Ground')} autoComplete="off" />
          </Field>
          <Field label={tr('Description')} htmlFor="ev-desc" hint={tr('Shown when someone opens the event from the calendar')}>
            <Textarea id="ev-desc" rows={3} value={form.description} onChange={(e) => setField('description', e.target.value)} placeholder={tr('Who is it for, what should participants bring, timings, chief guest…')} />
          </Field>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => { if (!deleting) setDeleteTarget(null); }}
        onConfirm={handleDelete}
        title={tr('Remove this event?')}
        message={deleteTarget ? tr('“{0}” scheduled on {1} will be removed from the calendar. This action cannot be undone.', deleteTarget.title, formatDate(deleteTarget.date)) : ''}
        confirmLabel={deleting ? tr('Removing…') : tr('Remove event')}
        cancelLabel={tr('Keep event')}
        variant="danger"
        icon={Trash2}
        loading={deleting}
      />
    </div>
  );
}
