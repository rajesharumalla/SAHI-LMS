import { useMemo, useState, type FormEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle, Bell, Filter, Megaphone, Pencil, Pin, PinOff, Plus, Search, Send, Trash2, Users, X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import {
  createNotice, deleteNotice, listNotices, toggleNoticePin, type NoticeInput,
} from '../../services/noticeService';
import type { Notice, NoticeAudience, NoticeCategory } from '../../types';
import { AUDIENCE_LABEL, NOTICE_CATEGORY_META } from '../../lib/noticeMeta';
import { cn, formatDate, timeAgo } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Field, Input, Select, Textarea } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { PageHeader } from '../../components/ui/PageHeader';
import { tr } from '../../lib/tr';
import { CountUp } from '../../components/ui/AnimatedCounter';

const CATEGORIES: NoticeCategory[] = ['general', 'exam', 'event', 'holiday', 'fee'];
const AUDIENCES: NoticeAudience[] = ['all', 'students', 'teachers', 'parents'];

interface NoticeForm {
  title: string; content: string; category: NoticeCategory; audience: NoticeAudience; pinned: boolean;
}

const EMPTY_FORM: NoticeForm = { title: '', content: '', category: 'general', audience: 'all', pinned: false };

/** Admin → Notices: publish, pin, filter and delete circulars for students, teachers and parents. */
export default function AdminNotices() {
  useDocumentTitle('Notices');
  const { toast, user } = useApp();

  const { data, loading, error, refetch } = useApi(() => listNotices(), []);
  const notices = data ?? [];

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<NoticeCategory | ''>('');
  const [audience, setAudience] = useState<NoticeAudience | ''>('');
  const [onlyPinned, setOnlyPinned] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<NoticeForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof NoticeForm, string>>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Notice | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [pinningId, setPinningId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notices.filter((n) => {
      const matchQ = !q || n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q);
      return matchQ && (!category || n.category === category) && (!audience || n.audience === audience) && (!onlyPinned || n.pinned);
    });
  }, [notices, search, category, audience, onlyPinned]);

  const activeFilters = Boolean(search || category || audience || onlyPinned);
  const clearFilters = () => { setSearch(''); setCategory(''); setAudience(''); setOnlyPinned(false); };

  const pinnedCount = notices.filter((n) => n.pinned).length;
  const last7 = notices.filter((n) => Date.now() - new Date(n.date).getTime() < 7 * 86400000).length;

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setErrors({});
    setFormError('');
    setFormOpen(true);
  };

  const setField = <K extends keyof NoticeForm>(key: K, value: NoticeForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
    if (formError) setFormError('');
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    const errs: Partial<Record<keyof NoticeForm, string>> = {};
    if (form.title.trim().length < 5) errs.title = tr('Title must be at least 5 characters.');
    if (form.content.trim().length < 15) errs.content = tr('Content must be at least 15 characters.');
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      setFormError(tr('Please fix the highlighted fields before publishing.'));
      return;
    }
    setSaving(true);
    setFormError('');
    const payload: NoticeInput = {
      title: form.title.trim(), content: form.content.trim(), category: form.category, audience: form.audience, pinned: form.pinned,
    };
    try {
      const created = await createNotice(payload, `${user?.name ?? 'Admin'} · Admin Office`);
      await refetch();
      toast(tr('Notice published'), {
        description: tr('“{0}” is now visible to {1}.', created.title, tr(AUDIENCE_LABEL[created.audience]).toLowerCase()),
        variant: 'success',
      });
      setFormOpen(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The notice could not be published. Please try again.';
      setFormError(message);
      toast(tr('Could not publish notice'), { description: message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePin = async (notice: Notice) => {
    setPinningId(notice.id);
    try {
      const updated = await toggleNoticePin(notice.id);
      await refetch();
      toast(updated.pinned ? tr('Notice pinned') : tr('Notice unpinned'), {
        description: updated.pinned ? tr('“{0}” will appear at the top of everyone’s notice board.', updated.title) : tr('“{0}” is no longer pinned.', updated.title),
        variant: 'success',
      });
    } catch (err) {
      toast(tr('Could not update pin'), { description: err instanceof Error ? err.message : tr('Please try again.'), variant: 'error' });
    } finally {
      setPinningId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteNotice(deleteTarget.id);
      toast(tr('Notice deleted'), { description: tr('“{0}” was removed from the notice board.', deleteTarget.title), variant: 'success' });
      setDeleteTarget(null);
      await refetch();
    } catch (err) {
      toast(tr('Could not delete notice'), { description: err instanceof Error ? err.message : tr('Please try again.'), variant: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={tr('Notices & Announcements')}
        description={tr('Publish circulars, pin important updates and choose who sees them: students, teachers, parents or everyone.')}
        actions={<Button size="sm" icon={Plus} onClick={openCreate}>{tr('Publish notice')}</Button>}
      />

      {/* Summary strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: tr('Total notices'), value: notices.length, icon: Megaphone, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
          { label: tr('Pinned to top'), value: pinnedCount, icon: Pin, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
          { label: tr('Published in last 7 days'), value: last7, icon: Send, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
        ].map((s) => (
          <Card key={s.label} className="flex items-center gap-4 p-4">
            <div>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr(s.label)}</p>
              <p className="mt-0.5 font-display text-2xl font-semibold leading-none text-ink"><CountUp text={s.value} /></p>
            </div>
          </Card>
        ))}
      </div>

      {/* Toolbar */}
      <Card className="mt-5 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tr('Search notices by title or content…')} aria-label={tr('Search notices')} className="input-base pl-10" />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <Select aria-label={tr('Filter by category')} value={category} onChange={(e) => setCategory(e.target.value as NoticeCategory | '')} className="sm:w-[160px]">
              <option value="">{tr('All categories')}</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{tr(NOTICE_CATEGORY_META[c].label)}</option>)}
            </Select>
            <Select aria-label={tr('Filter by audience')} value={audience} onChange={(e) => setAudience(e.target.value as NoticeAudience | '')} className="sm:w-[140px]">
              <option value="">{tr('All audiences')}</option>
              {AUDIENCES.map((a) => <option key={a} value={a}>{tr(AUDIENCE_LABEL[a])}</option>)}
            </Select>
            <label className="col-span-2 inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-4 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300 sm:col-span-1 sm:h-10">
              <input type="checkbox" checked={onlyPinned} onChange={(e) => setOnlyPinned(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" />{tr('Pinned only')}</label>
            {activeFilters && <Button variant="ghost" size="sm" icon={X} onClick={clearFilters} className="col-span-2 sm:col-span-1">{tr('Clear')}</Button>}
          </div>
        </div>
        {data && (
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-300">
            <Filter className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('Showing')}{' '}<strong className="text-slate-800 dark:text-slate-200">{filtered.length}</strong>{' '}{tr('of {0} notice{1}{2}', notices.length, notices.length === 1 ? '' : 's', activeFilters ? tr(' matching your filters') : '')}</p>
        )}
      </Card>

      {/* Notice list */}
      {error ? (
        <Card className="mt-5 p-6"><ErrorState title={tr('Couldn’t load notices')} message={error} onRetry={refetch} /></Card>
      ) : loading && !data ? (
        <div className="mt-5"><PageSkeleton cards={0} /></div>
      ) : filtered.length === 0 ? (
        <Card className="mt-5 p-6">
          <EmptyState
            icon={Megaphone}
            title={activeFilters ? tr('No notices match your filters') : tr('No notices yet')}
            description={activeFilters ? tr('Try a different keyword or clear the filters to see all notices.') : tr('Publish your first circular to keep students, teachers and parents informed.')}
            action={activeFilters ? <Button size="sm" variant="outline" onClick={clearFilters}>{tr('Clear filters')}</Button> : <Button size="sm" icon={Plus} onClick={openCreate}>{tr('Publish notice')}</Button>}
          />
        </Card>
      ) : (
        <ul className="mt-5 space-y-4">
          <AnimatePresence initial={false}>
            {filtered.map((n, i) => {
              const meta = NOTICE_CATEGORY_META[n.category];
              const Icon = meta.icon;
              const busy = pinningId === n.id;
              return (
                <motion.li
                  key={n.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.28, delay: Math.min(i * 0.03, 0.25) }}
                >
                  <Card className={cn('overflow-hidden p-0', n.pinned && 'ring-1 ring-saffron-300/70 dark:ring-saffron-500/40')}>
                    <div className="flex flex-col gap-4 p-5 sm:p-6 xl:flex-row xl:items-start xl:justify-between">
                      <div className="flex min-w-0 flex-1 items-start gap-4">
                        <span className={cn('mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl', meta.tile)}><Icon className="h-5 w-5" aria-hidden="true" /></span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {n.pinned && <Badge variant="amber" icon={Pin}>{tr('Pinned')}</Badge>}
                            <Badge variant={meta.tone}>{tr(meta.label)}</Badge>
                            <Badge variant="slate" icon={Users}>{tr(AUDIENCE_LABEL[n.audience])}</Badge>
                          </div>
                          <h2 className="mt-2 font-display text-lg font-semibold leading-snug tracking-tight text-ink">{n.title}</h2>
                          <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-slate-300">{n.content}</p>
                          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                            <span>{n.author}</span><span aria-hidden="true">·</span>
                            <span>{formatDate(n.date)}</span><span aria-hidden="true">·</span>
                            <span>{timeAgo(n.date)}</span>
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-1.5 xl:flex-col xl:items-stretch">
                        <Button
                          size="xs" variant={n.pinned ? 'saffron' : 'outline'} icon={n.pinned ? PinOff : Pin}
                          loading={busy} disabled={pinningId !== null && !busy}
                          onClick={() => void handleTogglePin(n)}
                        >
                          {n.pinned ? tr('Unpin') : tr('Pin to top')}
                        </Button>
                        <Button size="xs" variant="ghost" icon={Trash2} onClick={() => setDeleteTarget(n)}>{tr('Delete')}</Button>
                      </div>
                    </div>
                  </Card>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}

      {/* Publish modal */}
      <Modal
        open={formOpen} onClose={() => { if (!saving) setFormOpen(false); }}
        title={tr('Publish a notice')} description={tr('Notices appear instantly on the relevant dashboards and notice boards.')}
        size="lg" closeOnBackdrop={!saving}
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={saving}>{tr('Cancel')}</Button>
            <Button type="submit" form="notice-form" loading={saving} icon={Send}>{saving ? tr('Publishing…') : tr('Publish notice')}</Button>
          </>
        }
      >
        <form id="notice-form" onSubmit={handleSave} noValidate className="space-y-4">
          {formError && (
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-3 text-xs font-medium leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" /> {tr(formError)}
            </div>
          )}
          <Field label={tr('Title')} htmlFor="nt-title" error={errors.title} required>
            <Input id="nt-title" value={form.title} error={Boolean(errors.title)} onChange={(e) => setField('title', e.target.value)} placeholder={tr('e.g. Half-yearly examination timetable released')} autoComplete="off" maxLength={120} />
          </Field>
          <Field label={tr('Notice content')} htmlFor="nt-content" error={errors.content} hint={tr('{0} characters · minimum 15', form.content.trim().length)} required>
            <Textarea id="nt-content" rows={5} value={form.content} error={Boolean(errors.content)} onChange={(e) => setField('content', e.target.value)} placeholder={tr('Write the full announcement. Line breaks are preserved.')} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={tr('Category')} htmlFor="nt-category" required>
              <Select id="nt-category" value={form.category} onChange={(e) => setField('category', e.target.value as NoticeCategory)}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{tr(NOTICE_CATEGORY_META[c].label)}</option>)}
              </Select>
            </Field>
            <Field label={tr('Audience')} htmlFor="nt-audience" required>
              <Select id="nt-audience" value={form.audience} onChange={(e) => setField('audience', e.target.value as NoticeAudience)}>
                {AUDIENCES.map((a) => <option key={a} value={a}>{tr(AUDIENCE_LABEL[a])}</option>)}
              </Select>
            </Field>
          </div>
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-700 dark:bg-slate-800/40">
            <input type="checkbox" checked={form.pinned} onChange={(e) => setField('pinned', e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
            <span>
              <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-100"><Bell className="h-3.5 w-3.5 text-saffron-500" aria-hidden="true" />{' '}{tr('Pin this notice to the top')}</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-slate-500 dark:text-slate-300">{tr('Pinned notices stay above all others on the dashboard and notice board until unpinned.')}</span>
            </span>
          </label>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => { if (!deleting) setDeleteTarget(null); }}
        onConfirm={handleDelete}
        title={tr('Delete this notice?')}
        message={deleteTarget ? tr('“{0}” will be permanently removed from every notice board. This action cannot be undone.', deleteTarget.title) : ''}
        confirmLabel={deleting ? tr('Deleting…') : tr('Delete notice')}
        cancelLabel={tr('Keep notice')}
        variant="danger"
        icon={Trash2}
        loading={deleting}
      />
    </div>
  );
}
