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
    if (form.title.trim().length < 5) errs.title = 'Title must be at least 5 characters.';
    if (form.content.trim().length < 15) errs.content = 'Content must be at least 15 characters.';
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      setFormError('Please fix the highlighted fields before publishing.');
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
      toast('Notice published 🎉', {
        description: `“${created.title}” is now visible to ${AUDIENCE_LABEL[created.audience].toLowerCase()}.`,
        variant: 'success',
      });
      setFormOpen(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The notice could not be published. Please try again.';
      setFormError(message);
      toast('Could not publish notice', { description: message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePin = async (notice: Notice) => {
    setPinningId(notice.id);
    try {
      const updated = await toggleNoticePin(notice.id);
      await refetch();
      toast(updated.pinned ? 'Notice pinned' : 'Notice unpinned', {
        description: updated.pinned ? `“${updated.title}” will appear at the top of everyone’s notice board.` : `“${updated.title}” is no longer pinned.`,
        variant: 'success',
      });
    } catch (err) {
      toast('Could not update pin', { description: err instanceof Error ? err.message : 'Please try again.', variant: 'error' });
    } finally {
      setPinningId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteNotice(deleteTarget.id);
      toast('Notice deleted', { description: `“${deleteTarget.title}” was removed from the notice board.`, variant: 'success' });
      setDeleteTarget(null);
      await refetch();
    } catch (err) {
      toast('Could not delete notice', { description: err instanceof Error ? err.message : 'Please try again.', variant: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Notices & Announcements"
        description="Publish circulars, pin important updates and target the right audience — students, teachers, parents or everyone."
        actions={<Button size="sm" icon={Plus} onClick={openCreate}>Publish notice</Button>}
      />

      {/* Summary strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: 'Total notices', value: notices.length, icon: Megaphone, tile: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300' },
          { label: 'Pinned to top', value: pinnedCount, icon: Pin, tile: 'bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300' },
          { label: 'Published in last 7 days', value: last7, icon: Send, tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
        ].map((s) => (
          <Card key={s.label} className="flex items-center gap-4 p-4">
            <span className={cn('icon-tile', s.tile)}><s.icon className="h-5 w-5" aria-hidden="true" /></span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">{s.label}</p>
              <p className="mt-0.5 font-display text-2xl font-extrabold leading-none text-slate-900 dark:text-white">{s.value}</p>
            </div>
          </Card>
        ))}
      </div>

      {/* Toolbar */}
      <Card className="mt-5 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search notices by title or content…" aria-label="Search notices" className="input-base pl-10" />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <Select aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value as NoticeCategory | '')} className="sm:w-[160px]">
              <option value="">All categories</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{NOTICE_CATEGORY_META[c].label}</option>)}
            </Select>
            <Select aria-label="Filter by audience" value={audience} onChange={(e) => setAudience(e.target.value as NoticeAudience | '')} className="sm:w-[140px]">
              <option value="">All audiences</option>
              {AUDIENCES.map((a) => <option key={a} value={a}>{AUDIENCE_LABEL[a]}</option>)}
            </Select>
            <label className="col-span-2 inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3.5 text-xs font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300 sm:col-span-1 sm:h-10">
              <input type="checkbox" checked={onlyPinned} onChange={(e) => setOnlyPinned(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
              Pinned only
            </label>
            {activeFilters && <Button variant="ghost" size="sm" icon={X} onClick={clearFilters} className="col-span-2 sm:col-span-1">Clear</Button>}
          </div>
        </div>
        {data && (
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <Filter className="h-3.5 w-3.5" aria-hidden="true" /> Showing <strong className="text-slate-800 dark:text-slate-200">{filtered.length}</strong> of {notices.length} notice{notices.length === 1 ? '' : 's'}
            {activeFilters ? ' matching your filters' : ''}
          </p>
        )}
      </Card>

      {/* Notice list */}
      {error ? (
        <Card className="mt-5 p-6"><ErrorState title="Couldn’t load notices" message={error} onRetry={refetch} /></Card>
      ) : loading && !data ? (
        <div className="mt-5"><PageSkeleton cards={0} /></div>
      ) : filtered.length === 0 ? (
        <Card className="mt-5 p-6">
          <EmptyState
            icon={Megaphone}
            title={activeFilters ? 'No notices match your filters' : 'No notices yet'}
            description={activeFilters ? 'Try a different keyword or clear the filters to see all notices.' : 'Publish your first circular to keep students, teachers and parents informed.'}
            action={activeFilters ? <Button size="sm" variant="outline" onClick={clearFilters}>Clear filters</Button> : <Button size="sm" icon={Plus} onClick={openCreate}>Publish notice</Button>}
          />
        </Card>
      ) : (
        <ul className="mt-5 space-y-3.5">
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
                            {n.pinned && <Badge variant="amber" icon={Pin}>Pinned</Badge>}
                            <Badge variant={meta.tone}>{meta.label}</Badge>
                            <Badge variant="slate" icon={Users}>{AUDIENCE_LABEL[n.audience]}</Badge>
                          </div>
                          <h2 className="mt-2 font-display text-lg font-extrabold leading-snug tracking-tight text-slate-900 dark:text-white">{n.title}</h2>
                          <p className="mt-1.5 whitespace-pre-line text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">{n.content}</p>
                          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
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
                          {n.pinned ? 'Unpin' : 'Pin to top'}
                        </Button>
                        <Button size="xs" variant="ghost" icon={Trash2} onClick={() => setDeleteTarget(n)}>Delete</Button>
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
        title="Publish a notice" description="Notices appear instantly on the relevant dashboards and notice boards."
        size="lg" closeOnBackdrop={!saving}
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" form="notice-form" loading={saving} icon={Send}>{saving ? 'Publishing…' : 'Publish notice'}</Button>
          </>
        }
      >
        <form id="notice-form" onSubmit={handleSave} noValidate className="space-y-4">
          {formError && (
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 px-3.5 py-3 text-xs font-medium leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" /> {formError}
            </div>
          )}
          <Field label="Title" htmlFor="nt-title" error={errors.title} required>
            <Input id="nt-title" value={form.title} error={Boolean(errors.title)} onChange={(e) => setField('title', e.target.value)} placeholder="e.g. Half-yearly examination timetable released" autoComplete="off" maxLength={120} />
          </Field>
          <Field label="Notice content" htmlFor="nt-content" error={errors.content} hint={`${form.content.trim().length} characters · minimum 15`} required>
            <Textarea id="nt-content" rows={5} value={form.content} error={Boolean(errors.content)} onChange={(e) => setField('content', e.target.value)} placeholder="Write the full announcement. Line breaks are preserved." />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" htmlFor="nt-category" required>
              <Select id="nt-category" value={form.category} onChange={(e) => setField('category', e.target.value as NoticeCategory)}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{NOTICE_CATEGORY_META[c].label}</option>)}
              </Select>
            </Field>
            <Field label="Audience" htmlFor="nt-audience" required>
              <Select id="nt-audience" value={form.audience} onChange={(e) => setField('audience', e.target.value as NoticeAudience)}>
                {AUDIENCES.map((a) => <option key={a} value={a}>{AUDIENCE_LABEL[a]}</option>)}
              </Select>
            </Field>
          </div>
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 dark:border-slate-700 dark:bg-slate-800/40">
            <input type="checkbox" checked={form.pinned} onChange={(e) => setField('pinned', e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
            <span>
              <span className="flex items-center gap-1.5 text-[13px] font-bold text-slate-800 dark:text-slate-100"><Bell className="h-3.5 w-3.5 text-saffron-500" aria-hidden="true" /> Pin this notice to the top</span>
              <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">Pinned notices stay above all others on the dashboard and notice board until unpinned.</span>
            </span>
          </label>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => { if (!deleting) setDeleteTarget(null); }}
        onConfirm={handleDelete}
        title="Delete this notice?"
        message={deleteTarget ? `“${deleteTarget.title}” will be permanently removed from every notice board. This action cannot be undone.` : ''}
        confirmLabel={deleting ? 'Deleting…' : 'Delete notice'}
        cancelLabel="Keep notice"
        variant="danger"
        icon={Trash2}
        loading={deleting}
      />
    </div>
  );
}
