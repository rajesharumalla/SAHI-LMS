import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle, BookMarked, BookOpen, CalendarClock, CheckCircle2, Clock, Filter, GraduationCap, History, Library, RotateCcw, Search, Star, X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import {
  issueBook, listBooks, listBorrows, listCategories, returnBook, type BorrowWithMeta,
} from '../../services/libraryService';
import type { Book } from '../../types';
import { COURSE_GRADIENTS, cn, formatDate, parseISODate, toISODate } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/Input';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import { tr } from '../../lib/tr';

const MAX_ACTIVE_LOANS = 4;

function coverGradient(color: string): string {
  return COURSE_GRADIENTS[color] ?? COURSE_GRADIENTS.indigo;
}

function daysFromToday(dateISO: string): number {
  const target = parseISODate(dateISO);
  target.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

function loanStatus(loan: BorrowWithMeta): { label: string; variant: 'sky' | 'rose' | 'emerald' | 'amber'; note: string } {
  if (loan.status === 'returned' || loan.returnedOn) return { label: tr('Returned'), variant: 'emerald', note: tr('Returned on {0}', formatDate(loan.returnedOn ?? loan.dueOn)) };
  const days = daysFromToday(loan.dueOn);
  if (loan.status === 'overdue' || days < 0) return { label: tr('Overdue'), variant: 'rose', note: tr('Overdue by {0} day{1}, return immediately', Math.abs(days), Math.abs(days) === 1 ? '' : 's') };
  if (days === 0) return { label: tr('Due today'), variant: 'amber', note: tr('Return today to avoid a late fine') };
  if (days <= 3) return { label: tr('Due soon'), variant: 'amber', note: tr('Due in {0} day{1} · {2}', days, days === 1 ? '' : 's', formatDate(loan.dueOn)) };
  return { label: tr('Borrowed'), variant: 'sky', note: tr('Due in {0} days: {1}', days, formatDate(loan.dueOn)) };
}

/** Student → Library: borrowed books, due dates, returns and a searchable catalogue with issue flow. */
export default function StudentLibrary() {
  useDocumentTitle('Library');
  const { user, toast, t } = useApp();
  const studentId = user?.linkedId ?? 's1';

  const { data, loading, error, refetch } = useApi(async () => {
    const [books, categories, borrows] = await Promise.all([
      listBooks(),
      listCategories(),
      listBorrows({ studentId }),
    ]);
    return { books, categories, borrows };
  }, [studentId]);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [availability, setAvailability] = useState<'all' | 'available'>('all');
  const [busyBook, setBusyBook] = useState<string | null>(null);
  const [returnTarget, setReturnTarget] = useState<BorrowWithMeta | null>(null);
  const [returning, setReturning] = useState(false);
  const [tab, setTab] = useState<'catalogue' | 'loans'>('catalogue');

  const books = data?.books ?? [];
  const categories = data?.categories ?? [];
  const borrows = data?.borrows ?? [];

  const activeLoans = useMemo(() => borrows.filter((b) => !b.returnedOn), [borrows]);
  const historyLoans = useMemo(() => borrows.filter((b) => b.returnedOn), [borrows]);
  const activeBookIds = useMemo(() => new Set(activeLoans.map((b) => b.bookId)), [activeLoans]);
  const overdueCount = activeLoans.filter((l) => loanStatus(l).variant === 'rose').length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return books.filter((b) => {
      const matchesCategory = category === 'all' || b.category === category;
      const matchesAvailability = availability === 'all' || b.availableCopies > 0;
      const matchesSearch = !q || b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q) || b.isbn.includes(q);
      return matchesCategory && matchesAvailability && matchesSearch;
    });
  }, [books, search, category, availability]);

  const hasFilters = search.trim().length > 0 || category !== 'all' || availability !== 'all';
  const clearFilters = () => { setSearch(''); setCategory('all'); setAvailability('all'); };

  const handleIssue = async (book: Book) => {
    setBusyBook(book.id);
    try {
      const loan = await issueBook(book.id, studentId);
      await refetch();
      toast(tr('Book issued'), {
        description: tr('“{0}” is yours until {1}. Pick it up from the library desk.', loan.bookTitle, formatDate(loan.dueOn)),
        variant: 'success',
      });
    } catch (err) {
      toast(tr('Could not issue this book'), { description: err instanceof Error ? err.message : tr('Please try again.'), variant: 'error' });
    } finally {
      setBusyBook(null);
    }
  };

  const handleReturn = async () => {
    if (!returnTarget) return;
    setReturning(true);
    try {
      const returned = await returnBook(returnTarget.id);
      setReturnTarget(null);
      await refetch();
      toast(tr('Book returned'), { description: tr('“{0}” was returned successfully.', returned.bookTitle), variant: 'success' });
    } catch (err) {
      toast(tr('Could not return this book'), { description: err instanceof Error ? err.message : tr('Please try again.'), variant: 'error' });
    } finally {
      setReturning(false);
    }
  };

  if (loading && !data) return <PageSkeleton cards={3} />;
  if (error || !data) {
    return (
      <Card className="p-6">
        <ErrorState title={tr('Couldn’t load the library')} message={error ?? tr('Please try again in a moment.')} onRetry={refetch} />
      </Card>
    );
  }

  return (
    <div>
      <PageHeader
        title={tr('Library')}
        description={tr('Browse the school library catalogue, borrow up to 4 books at a time and track your due dates and returns.')}
        actions={
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-card dark:border-slate-700 dark:bg-slate-900" role="group" aria-label={tr('Switch library view')}>
            {([
              { id: 'catalogue' as const, label: tr('Catalogue'), icon: Library },
              { id: 'loans' as const, label: tr('My books'), icon: BookMarked, count: activeLoans.length },
            ]).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id} type="button" onClick={() => setTab(item.id)} aria-pressed={active}
                  className={cn(
                    'focus-ring inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition',
                    active ? 'bg-brand-100 text-brand-800 dark:bg-brand-500/30 dark:text-brand-50' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" /> {tr(item.label)}
                  {item.count !== undefined && (
                    <span className={cn('rounded-full px-1.5 py-0.5 text-xs leading-none', active ? 'bg-white text-brand-800 dark:bg-slate-900 dark:text-brand-100' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300')}>{item.count}</span>
                  )}
                </button>
              );
            })}
          </div>
        }
      />

      {/* Loans strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="flex items-center gap-4 p-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Books borrowed')}</p>
            <p className="mt-0.5 font-display text-xl font-semibold text-slate-900 dark:text-white">{activeLoans.length} <span className="text-sm font-medium text-slate-600 dark:text-slate-300">{tr('of {0}', MAX_ACTIVE_LOANS)}</span></p>
            <div className="mt-2 flex gap-1" aria-hidden="true">
              {Array.from({ length: MAX_ACTIVE_LOANS }).map((_, i) => (
                <span key={i} className={cn('h-1.5 flex-1 rounded-full', i < activeLoans.length ? 'bg-brand-500' : 'bg-slate-200 dark:bg-slate-700')} />
              ))}
            </div>
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-4">
          <div>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Overdue')}</p>
            <p className="mt-0.5 font-display text-xl font-semibold text-slate-900 dark:text-white">{overdueCount}</p>
            <p className="text-xs text-slate-600 dark:text-slate-300">{overdueCount > 0 ? tr('Return soon to avoid fines') : tr('No overdue books')}</p>
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-4">
          <div>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Returned')}</p>
            <p className="mt-0.5 font-display text-xl font-semibold text-slate-900 dark:text-white">{historyLoans.length}</p>
            <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Books returned so far')}</p>
          </div>
        </Card>
      </div>

      {/* ------------------------------- My books ------------------------------- */}
      {tab === 'loans' && (
        <div className="mt-5 space-y-5">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
              <div className="flex items-center gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Currently borrowed')}</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Loan period is 14 days · return to the library desk before the due date')}</p>
                </div>
              </div>
              <Badge variant="slate">{activeLoans.length} / {MAX_ACTIVE_LOANS}</Badge>
            </div>
            {activeLoans.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title={tr('No books borrowed right now')}
                description={tr('Browse the catalogue and borrow a book, it will show up here with its due date and return button.')}
                action={<Button size="sm" icon={Library} onClick={() => setTab('catalogue')}>{tr('Browse catalogue')}</Button>}
              />
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {activeLoans.map((loan) => {
                  const status = loanStatus(loan);
                  return (
                    <motion.li key={loan.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
                      <div className={cn('relative flex h-20 w-14 shrink-0 items-end overflow-hidden rounded-lg p-1.5 shadow-card', coverGradient(loan.bookCoverColor))}>
                        <span className="absolute inset-y-0 left-0 w-1.5 bg-white/75 dark:bg-black/20" aria-hidden="true" />
                        <span className="text-xs font-semibold leading-tight">{loan.bookTitle.split(' ').slice(0, 3).join(' ')}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{loan.bookTitle}</h3>
                          <Badge variant={status.variant} dot>{tr(status.label)}</Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-300">{loan.bookAuthor} · {loan.bookCategory}</p>
                        <p className={cn('mt-1.5 flex items-center gap-1.5 text-xs font-medium', status.variant === 'rose' ? 'text-rose-600 dark:text-rose-400' : status.variant === 'amber' ? 'text-amber-600 dark:text-amber-400' : 'text-slate-600 dark:text-slate-300')}>
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" /> {status.note}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-300">{tr('Borrowed on {0}', formatDate(loan.borrowedOn))}</p>
                      </div>
                      <Button
                        size="sm" variant={status.variant === 'rose' ? 'danger' : 'outline'} icon={RotateCcw}
                        onClick={() => setReturnTarget(loan)}
                      >{tr('Return book')}</Button>
                    </motion.li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card className="overflow-hidden">
            <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Borrowing history')}</h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Books you’ve returned in the past')}</p>
              </div>
            </div>
            {historyLoans.length === 0 ? (
              <EmptyState compact icon={History} title={tr('No returned books yet')} description={tr('Once you return a borrowed book, it will be recorded here.')} />
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {historyLoans.map((loan) => (
                  <li key={loan.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div className="min-w-0">
                      <p className="line-clamp-2 break-words text-sm font-semibold text-slate-800 dark:text-slate-100">{loan.bookTitle}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{tr('{0} · Borrowed {1} · Due {2}', loan.bookAuthor, formatDate(loan.borrowedOn), formatDate(loan.dueOn))}</p>
                    </div>
                    <Badge variant="emerald" icon={CheckCircle2}>{tr('Returned {0}', loan.returnedOn ? formatDate(loan.returnedOn) : '')}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {/* ------------------------------- Catalogue ------------------------------ */}
      {tab === 'catalogue' && (
        <>
          {/* Toolbar */}
          <Card className="mt-5 flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" aria-hidden="true" />
              <input
                type="search" value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder={tr('Search by title, author or ISBN…')} aria-label={tr('Search library catalogue')}
                className="input-base pl-10"
              />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
              <Select aria-label={tr('Filter by category')} value={category} onChange={(e) => setCategory(e.target.value)} className="sm:w-[190px]">
                <option value="all">{tr('All categories')}</option>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
              <Select aria-label={tr('Filter by availability')} value={availability} onChange={(e) => setAvailability(e.target.value as 'all' | 'available')} className="sm:w-[160px]">
                <option value="all">{tr('All books')}</option>
                <option value="available">{tr('Available now')}</option>
              </Select>
              {hasFilters && (
                <Button variant="ghost" size="sm" icon={X} onClick={clearFilters} className="col-span-2 sm:col-span-1">{tr('Clear')}</Button>
              )}
            </div>
          </Card>

          {/* Category chips */}
          <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-1" role="group" aria-label={tr('Filter by category')}>
            {['all', ...categories].map((c) => {
              const active = category === c;
              return (
                <button
                  key={c} type="button" onClick={() => setCategory(c)} aria-pressed={active}
                  className={cn(
                    'focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition',
                    active
                      ? 'bg-brand-100 text-brand-800 dark:bg-brand-500/30 dark:text-brand-50'
                      : 'border border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-brand-500/50 dark:hover:text-brand-300',
                  )}
                >
                  {c === 'all' ? tr('All books') : c}
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5"><Filter className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('Showing')}{' '}<strong className="text-slate-800 dark:text-slate-200">{filtered.length}</strong>{' '}{tr('of {0} books', books.length)}</span>
            <span className="inline-flex items-center gap-1.5"><BookOpen className="h-3.5 w-3.5 text-saffron-500" aria-hidden="true" />{' '}{tr('New arrivals and e-books included')}</span>
          </div>

          {filtered.length === 0 ? (
            <Card className="mt-4 p-6">
              <EmptyState
                icon={Search} title={tr('No books match your search')}
                description={tr('Nothing found{0}. Try a different keyword or clear the filters.', search ? tr(' for “{0}”', search) : '')}
                action={<Button variant="outline" size="sm" onClick={clearFilters}>{tr('Clear all filters')}</Button>}
              />
            </Card>
          ) : (
            <div className="mt-4 grid gap-5 sm:grid-cols-2 2xl:grid-cols-3">
              {filtered.map((book, index) => {
                const available = book.availableCopies > 0;
                const borrowedByMe = activeBookIds.has(book.id);
                const atLimit = activeLoans.length >= MAX_ACTIVE_LOANS && !borrowedByMe;
                return (
                  <motion.article
                    key={book.id}
                    initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32, delay: Math.min(index * 0.04, 0.35) }}
                    className="card card-hover flex gap-4 p-4 sm:p-5"
                  >
                    {/* Cover */}
                    <div className={cn('relative flex h-[132px] w-[92px] shrink-0 flex-col justify-between overflow-hidden rounded-xl p-3 shadow-card-hover', coverGradient(book.coverColor))}>
                      <span className="absolute inset-y-0 left-0 w-2 bg-white/75 dark:bg-black/20" aria-hidden="true" />
                      <GraduationCap className="relative ml-1 h-5 w-5 opacity-80" aria-hidden="true" />
                      <div className="relative ml-1">
                        <p className="break-words text-xs font-semibold leading-tight line-clamp-3 [hyphens:auto]">{book.title}</p>
                        <p className="mt-1 break-words text-xs font-medium text-slate-600 dark:text-slate-300">{book.author.split(' ')[0]}</p>
                      </div>
                    </div>

                    {/* Info */}
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="indigo">{book.category}</Badge>
                        {book.isEbook && <Badge variant="violet">{tr('E-book')}</Badge>}
                      </div>
                      <h2 className="mt-1.5 line-clamp-2 font-display text-base font-semibold leading-snug tracking-tight text-slate-900 dark:text-white">{book.title}</h2>
                      <p className="mt-0.5 line-clamp-2 break-words text-xs text-slate-600 dark:text-slate-300">{tr('by {0}', book.author)}</p>
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{book.description}</p>

                      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium">
                        <span className="inline-flex items-center gap-1 text-amber-800 dark:text-amber-300"><Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" /> {book.rating.toFixed(1)}</span>
                        <span className={cn('inline-flex items-center gap-1', available ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400')}>
                          <span className={cn('h-1.5 w-1.5 rounded-full', available ? 'bg-emerald-500' : 'bg-rose-500')} aria-hidden="true" />
                          {available ? tr('{0} of {1} available', book.availableCopies, book.totalCopies) : tr('All copies issued')}
                        </span>
                      </div>

                      <div className="mt-auto pt-4">
                        {borrowedByMe ? (
                          <div className="flex items-center justify-between gap-2 rounded-xl bg-sky-50 px-3 py-2 dark:bg-sky-500/10">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300"><BookMarked className="h-4 w-4" aria-hidden="true" />{' '}{tr('Borrowed by you')}</span>
                            <button type="button" onClick={() => setTab('loans')} className="focus-ring rounded text-sm font-medium text-brand-600 hover:underline dark:text-brand-300">{tr('View loan')}</button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm" fullWidth
                              icon={BookOpen}
                              loading={busyBook === book.id}
                              disabled={!available || atLimit || (busyBook !== null && busyBook !== book.id)}
                              onClick={() => handleIssue(book)}
                              variant={available ? 'primary' : 'outline'}
                            >
                              {busyBook === book.id ? tr('Issuing…') : !available ? tr('Currently unavailable') : atLimit ? tr('Borrow limit reached') : tr('Borrow book')}
                            </Button>
                          </div>
                        )}
                        {!borrowedByMe && available && atLimit && (
                          <p className="mt-1.5 text-xs text-amber-600 dark:text-amber-400">{tr('Return a book to borrow another (limit {0}).', MAX_ACTIVE_LOANS)}</p>
                        )}
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}

          <p className="mt-5 flex items-start gap-2 rounded-2xl border border-dashed border-slate-300 bg-white/60 px-4 py-3 text-xs leading-relaxed text-slate-500 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-saffron-500" aria-hidden="true" />
            <span><strong className="text-slate-700 dark:text-slate-200">{tr('Library rules:')}</strong>{' '}{tr('up to {0} books at a time, 14-day loan period, and a fine applies for overdue books. Reference books and e-books are for in-library / online reading only.', MAX_ACTIVE_LOANS)}</span>
          </p>
        </>
      )}

      {/* Return confirmation */}
      <ConfirmDialog
        open={Boolean(returnTarget)}
        onClose={() => { if (!returning) setReturnTarget(null); }}
        onConfirm={handleReturn}
        title={tr('Return this book?')}
        message={returnTarget ? tr('“{0}” will be marked as returned today ({1}) and a copy will be added back to the library stock. Please hand the physical book to the librarian.', returnTarget.bookTitle, formatDate(toISODate(new Date()))) : ''}
        confirmLabel={returning ? tr('Returning…') : tr('Confirm return')}
        cancelLabel={tr('Keep book')}
        variant="primary"
        icon={RotateCcw}
        loading={returning}
      />
    </div>
  );
}
