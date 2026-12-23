import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle, BookMarked, BookOpen, CheckCircle2, Clock, Filter, Library as LibraryIcon, Plus, RefreshCw,
  RotateCcw, Search, Send, Star, Trash2, X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import {
  addBook, deleteBook, issueBook, listBooks, listBorrows, listCategories, returnBook,
  type BookInput, type BorrowWithMeta,
} from '../../services/libraryService';
import { listStudents } from '../../services/studentService';
import type { Book } from '../../types';
import { COURSE_GRADIENTS, cn, formatDate, getMonthGrid, parseISODate, toISODate } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { Field, Input, Select, Textarea } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Table, type Column } from '../../components/ui/Table';
import { Tabs } from '../../components/ui/Tabs';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { PageHeader } from '../../components/ui/PageHeader';

const COVER_COLORS = ['indigo', 'sky', 'violet', 'emerald', 'rose', 'amber', 'teal', 'orange'] as const;
const SUGGESTED_CATEGORIES = ['Computer Science', 'Physics', 'Mathematics', 'Chemistry', 'Literature', 'Biography', 'Social Science', 'Competitive Exams', 'Reference'];

const LOAN_STATUS: Record<BorrowWithMeta['status'], { label: string; variant: BadgeVariant; dot: string }> = {
  borrowed: { label: 'Borrowed', variant: 'indigo', dot: 'bg-brand-500' },
  overdue: { label: 'Overdue', variant: 'rose', dot: 'bg-rose-500' },
  returned: { label: 'Returned', variant: 'emerald', dot: 'bg-emerald-500' },
};

const LOAN_FILTERS: Array<{ id: 'all' | BorrowWithMeta['status']; label: string }> = [
  { id: 'all', label: 'All loans' }, { id: 'borrowed', label: 'Borrowed' }, { id: 'overdue', label: 'Overdue' }, { id: 'returned', label: 'Returned' },
];

interface BookForm {
  title: string; author: string; isbn: string; category: string; totalCopies: string; coverColor: string; description: string; isEbook: boolean;
}

const EMPTY_BOOK_FORM: BookForm = {
  title: '', author: '', isbn: '', category: 'Computer Science', totalCopies: '5', coverColor: 'indigo', description: '', isEbook: false,
};

function validateBook(f: BookForm): Partial<Record<keyof BookForm, string>> {
  const e: Partial<Record<keyof BookForm, string>> = {};
  if (f.title.trim().length < 2) e.title = 'Book title is required.';
  if (f.author.trim().length < 2) e.author = 'Author name is required.';
  if (!/^[\d-]{10,17}$/.test(f.isbn.trim())) e.isbn = 'Enter a valid ISBN (10–17 digits, optional hyphens).';
  if (f.category.trim().length < 2) e.category = 'Category is required.';
  const copies = Number(f.totalCopies);
  if (!f.totalCopies.trim() || !Number.isFinite(copies) || copies < 1 || copies > 200) e.totalCopies = 'Copies must be between 1 and 200.';
  return e;
}

function dueDateLabel(): string {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  return formatDate(toISODate(d));
}

/** Admin → Library: catalogue management, issue books to students and track returns. */
export default function AdminLibrary() {
  useDocumentTitle('Library');
  const { toast, t } = useApp();

  const [tab, setTab] = useState<'catalogue' | 'loans'>('catalogue');

  // Catalogue query
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput), 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const booksApi = useApi(() => listBooks({ search, category }), [search, category]);
  const categoriesApi = useApi(() => listCategories(), []);
  const borrowsApi = useApi(() => listBorrows(), []);
  const studentsApi = useApi(() => listStudents({ pageSize: 500, sortBy: 'name', sortDir: 'asc' }), []);

  const books = booksApi.data ?? [];
  const borrows = borrowsApi.data ?? [];
  const students = studentsApi.data?.data ?? [];
  const categories = useMemo(() => Array.from(new Set([...(categoriesApi.data ?? []), ...SUGGESTED_CATEGORIES])).sort(), [categoriesApi.data]);

  // Loan filter
  const [loanFilter, setLoanFilter] = useState<'all' | BorrowWithMeta['status']>('all');
  const [loanSearch, setLoanSearch] = useState('');
  const [returningId, setReturningId] = useState<string | null>(null);
  const [returnError, setReturnError] = useState<string | null>(null);

  const refreshLibrary = async () => {
    await Promise.all([booksApi.refetch(), borrowsApi.refetch(), categoriesApi.refetch()]);
  };

  // Add book modal
  const [bookOpen, setBookOpen] = useState(false);
  const [form, setForm] = useState<BookForm>(EMPTY_BOOK_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof BookForm, string>>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const openAddBook = () => {
    setForm(EMPTY_BOOK_FORM);
    setErrors({});
    setFormError('');
    setBookOpen(true);
  };

  const setField = <K extends keyof BookForm>(key: K, value: BookForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
    if (formError) setFormError('');
  };

  const handleAddBook = async (event: FormEvent) => {
    event.preventDefault();
    const errs = validateBook(form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      setFormError('Please fix the highlighted fields before saving.');
      return;
    }
    setSaving(true);
    setFormError('');
    const payload: BookInput = {
      title: form.title.trim(), author: form.author.trim(), isbn: form.isbn.trim(), category: form.category.trim(),
      totalCopies: Number(form.totalCopies), coverColor: form.coverColor, description: form.description.trim(), isEbook: form.isEbook,
    };
    try {
      const created = await addBook(payload);
      await refreshLibrary();
      toast('Book added to catalogue 📚', { description: `${created.title} by ${created.author} (${created.totalCopies} copies) is now available.`, variant: 'success' });
      setBookOpen(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The book could not be added. Please try again.';
      setFormError(message);
      toast('Could not add book', { description: message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  // Delete book
  const [deleteTarget, setDeleteTarget] = useState<Book | null>(null);
  const [deleting, setDeleting] = useState(false);
  const handleDeleteBook = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteBook(deleteTarget.id);
      toast('Book removed', { description: `“${deleteTarget.title}” was removed from the catalogue.`, variant: 'success' });
      setDeleteTarget(null);
      await refreshLibrary();
    } catch (err) {
      toast('Could not remove book', { description: err instanceof Error ? err.message : 'Please try again.', variant: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  // Issue modal
  const [issueTarget, setIssueTarget] = useState<Book | null>(null);
  const [issueStudentId, setIssueStudentId] = useState('');
  const [issueError, setIssueError] = useState('');
  const [issuing, setIssuing] = useState(false);

  const openIssue = (book: Book) => {
    setIssueTarget(book);
    setIssueStudentId('');
    setIssueError('');
  };

  const handleIssue = async () => {
    if (!issueTarget) return;
    setIssueError('');
    if (!issueStudentId) { setIssueError('Please select a student to issue this book to.'); return; }
    setIssuing(true);
    try {
      const record = await issueBook(issueTarget.id, issueStudentId);
      await refreshLibrary();
      toast('Book issued ✅', { description: `“${record.bookTitle}” issued to ${record.studentName}. Due on ${formatDate(record.dueOn)}.`, variant: 'success' });
      setIssueTarget(null);
    } catch (err) {
      setIssueError(err instanceof Error ? err.message : 'The book could not be issued. Please try again.');
    } finally {
      setIssuing(false);
    }
  };

  // Return
  const handleReturn = async (loan: BorrowWithMeta) => {
    setReturningId(loan.id);
    setReturnError(null);
    try {
      await returnBook(loan.id);
      await refreshLibrary();
      toast('Book returned', { description: `“${loan.bookTitle}” was returned by ${loan.studentName}.`, variant: 'success' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The return could not be recorded.';
      setReturnError(message);
      toast('Could not record return', { description: message, variant: 'error' });
    } finally {
      setReturningId(null);
    }
  };

  // Derived
  const filteredLoans = useMemo(() => {
    const q = loanSearch.trim().toLowerCase();
    return borrows.filter((b) => {
      const matchQ = !q || b.studentName.toLowerCase().includes(q) || b.bookTitle.toLowerCase().includes(q) || b.studentRollNo.toLowerCase().includes(q);
      return matchQ && (loanFilter === 'all' || b.status === loanFilter);
    });
  }, [borrows, loanFilter, loanSearch]);

  const activeLoans = borrows.filter((b) => !b.returnedOn);
  const overdueLoans = borrows.filter((b) => b.status === 'overdue');
  const totalCopies = (booksApi.data ?? []).reduce((s, b) => s + b.totalCopies, 0);
  const totalAvailable = (booksApi.data ?? []).reduce((s, b) => s + b.availableCopies, 0);

  const loanColumns: Array<Column<BorrowWithMeta>> = [
    {
      key: 'student', header: 'Student',
      render: (b) => (
        <div className="flex items-center gap-3">
          <Avatar name={b.studentName} color={b.studentAvatarColor} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-bold text-slate-900 dark:text-white">{b.studentName}</p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">{b.studentRollNo} · {b.studentClass}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'book', header: 'Book',
      render: (b) => (
        <div className="flex items-center gap-3">
          <span className={cn('flex h-10 w-8 shrink-0 items-center justify-center rounded-md bg-gradient-to-br text-white shadow-sm', COURSE_GRADIENTS[b.bookCoverColor] ?? COURSE_GRADIENTS.indigo)}>
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-bold text-slate-900 dark:text-white">{b.bookTitle}</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{b.bookAuthor}</p>
          </div>
        </div>
      ),
    },
    { key: 'borrowedOn', header: 'Borrowed', render: (b) => <span className="text-xs text-slate-600 dark:text-slate-300">{formatDate(b.borrowedOn)}</span> },
    {
      key: 'dueOn', header: 'Due / returned',
      render: (b) => (
        <div>
          <p className={cn('text-xs font-semibold', b.status === 'overdue' ? 'text-rose-600 dark:text-rose-400' : 'text-slate-700 dark:text-slate-200')}>{formatDate(b.dueOn)}</p>
          {b.returnedOn && <p className="text-[11px] text-emerald-600 dark:text-emerald-400">Returned {formatDate(b.returnedOn)}</p>}
        </div>
      ),
    },
    {
      key: 'status', header: t('status'), align: 'center',
      render: (b) => {
        const meta = LOAN_STATUS[b.status];
        return <Badge variant={meta.variant} dot>{meta.label}</Badge>;
      },
    },
    {
      key: 'action', header: '', align: 'right',
      render: (b) => {
        if (b.returnedOn) return <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Closed</span>;
        const busy = returningId === b.id;
        return (
          <Button size="xs" variant="outline" icon={RotateCcw} loading={busy} disabled={returningId !== null && !busy} onClick={() => void handleReturn(b)}>
            {busy ? 'Returning…' : 'Mark returned'}
          </Button>
        );
      },
    },
  ];

  const hasFilters = Boolean(search || category);

  return (
    <div>
      <PageHeader
        title="Library"
        description="Manage the book catalogue, issue copies to students with a 14-day due date and track returns."
        actions={<Button size="sm" icon={Plus} onClick={openAddBook}>Add book</Button>}
      />

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Titles in catalogue', value: (booksApi.data ?? []).length, icon: LibraryIcon, tile: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300' },
          { label: 'Copies available', value: totalAvailable, sub: `of ${totalCopies} total copies`, icon: BookMarked, tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
          { label: 'Active loans', value: activeLoans.length, icon: BookOpen, tile: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300' },
          { label: 'Overdue loans', value: overdueLoans.length, icon: Clock, tile: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300' },
        ].map((s) => (
          <Card key={s.label} className="flex items-center gap-4 p-4">
            <span className={cn('icon-tile', s.tile)}><s.icon className="h-5 w-5" aria-hidden="true" /></span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">{s.label}</p>
              <p className="mt-0.5 font-display text-2xl font-extrabold leading-none text-slate-900 dark:text-white">{s.value}</p>
              {s.sub && <p className="mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400">{s.sub}</p>}
            </div>
          </Card>
        ))}
      </div>

      <Tabs
        className="mt-5" ariaLabel="Library sections" active={tab} onChange={(v) => setTab(v as 'catalogue' | 'loans')} variant="pill"
        tabs={[
          { id: 'catalogue', label: 'Catalogue', icon: LibraryIcon, count: booksApi.data?.length ?? 0 },
          { id: 'loans', label: 'Issue & returns', icon: BookOpen, count: activeLoans.length },
        ]}
      />

      {/* ------------------------------- Catalogue ------------------------------- */}
      {tab === 'catalogue' && (
        <div role="tabpanel" id="panel-catalogue" aria-labelledby="tab-catalogue" className="mt-4">
          <Card className="p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input type="search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search by title, author or ISBN…" aria-label="Search the catalogue" className="input-base pl-10" />
              </div>
              <div className="flex items-center gap-2">
                <Select aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value)} className="flex-1 sm:w-[190px]">
                  <option value="">All categories</option>
                  {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                </Select>
                {hasFilters && <Button variant="ghost" size="sm" icon={X} onClick={() => { setSearchInput(''); setSearch(''); setCategory(''); }}>Clear</Button>}
              </div>
            </div>
            {booksApi.data && (
              <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <Filter className="h-3.5 w-3.5" aria-hidden="true" /> Showing <strong className="text-slate-800 dark:text-slate-200">{books.length}</strong> title{books.length === 1 ? '' : 's'}
                {hasFilters ? ' matching your filters' : ''}
                {booksApi.loading && <RefreshCw className="h-3 w-3 animate-spin text-brand-500" aria-hidden="true" />}
              </p>
            )}
          </Card>

          {booksApi.error ? (
            <Card className="mt-5 p-6"><ErrorState title="Couldn’t load the catalogue" message={booksApi.error} onRetry={booksApi.refetch} /></Card>
          ) : booksApi.loading && !booksApi.data ? (
            <div className="mt-5"><PageSkeleton cards={0} /></div>
          ) : books.length === 0 ? (
            <Card className="mt-5 p-6">
              <EmptyState
                icon={LibraryIcon} title={hasFilters ? 'No books match your filters' : 'No books in the catalogue'}
                description={hasFilters ? 'Try a different search term or clear the filters.' : 'Add your first title to start issuing books to students.'}
                action={hasFilters ? <Button size="sm" variant="outline" onClick={() => { setSearchInput(''); setSearch(''); setCategory(''); }}>Clear filters</Button> : <Button size="sm" icon={Plus} onClick={openAddBook}>Add book</Button>}
              />
            </Card>
          ) : (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {books.map((book, i) => {
                const ratio = book.totalCopies > 0 ? Math.round((book.availableCopies / book.totalCopies) * 100) : 0;
                const out = book.availableCopies === 0;
                return (
                  <motion.article
                    key={book.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: Math.min(i * 0.04, 0.35) }}
                    className="card card-hover flex flex-col overflow-hidden"
                  >
                    <div className="flex gap-4 p-4 sm:p-5">
                      <div className={cn('relative flex h-[132px] w-[92px] shrink-0 flex-col justify-between overflow-hidden rounded-xl bg-gradient-to-br p-3 text-white shadow-card-hover', COURSE_GRADIENTS[book.coverColor] ?? COURSE_GRADIENTS.indigo)}>
                        <div className="pointer-events-none absolute inset-0 bg-dots opacity-25" aria-hidden="true" />
                        <div className="pointer-events-none absolute -right-5 -top-5 h-16 w-16 rounded-full bg-white/15 blur-lg" aria-hidden="true" />
                        <span className="relative h-1 w-6 rounded-full bg-white/50" aria-hidden="true" />
                        <div className="relative">
                          <p className="line-clamp-3 font-display text-[12px] font-extrabold leading-tight">{book.title}</p>
                          <p className="mt-1 line-clamp-1 text-[9px] font-semibold text-white/75">{book.author}</p>
                        </div>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="indigo">{book.category}</Badge>
                          {book.isEbook && <Badge variant="violet">eBook</Badge>}
                        </div>
                        <h2 className="mt-2 line-clamp-2 font-display text-[15px] font-extrabold leading-snug tracking-tight text-slate-900 dark:text-white">{book.title}</h2>
                        <p className="mt-0.5 truncate text-xs font-semibold text-slate-500 dark:text-slate-400">{book.author}</p>
                        <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                          <Star className="h-3 w-3 fill-saffron-400 text-saffron-400" aria-hidden="true" /> <span className="font-bold text-slate-700 dark:text-slate-200">{book.rating.toFixed(1)}</span>
                          <span aria-hidden="true">·</span> ISBN {book.isbn}
                        </p>
                        <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">{book.description}</p>
                      </div>
                    </div>
                    <div className="mt-auto border-t border-slate-100 px-4 py-3.5 dark:border-slate-800 sm:px-5">
                      <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Availability</span>
                        <span className={cn('font-extrabold', out ? 'text-rose-600 dark:text-rose-400' : book.availableCopies <= 2 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400')}>
                          {book.availableCopies} / {book.totalCopies} copies
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div className={cn('h-full rounded-full', out ? 'bg-rose-500' : book.availableCopies <= 2 ? 'bg-amber-500' : 'bg-emerald-500')} style={{ width: `${ratio}%` }} />
                      </div>
                      <div className="mt-3 flex items-center gap-2">
                        <Button size="sm" icon={Send} disabled={out} onClick={() => openIssue(book)} className="flex-1">{out ? 'All copies issued' : 'Issue book'}</Button>
                        <button type="button" aria-label={`Delete ${book.title}`} title="Remove from catalogue" onClick={() => setDeleteTarget(book)} className="focus-ring flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-300">
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* --------------------------------- Loans --------------------------------- */}
      {tab === 'loans' && (
        <div role="tabpanel" id="panel-loans" aria-labelledby="tab-loans" className="mt-4 space-y-5">
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300"><BookOpen className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Issue & returns ledger</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Every loan across the library · {activeLoans.length} active, {overdueLoans.length} overdue</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter loans">
                {LOAN_FILTERS.map((f) => {
                  const count = f.id === 'all' ? borrows.length : borrows.filter((b) => b.status === f.id).length;
                  return (
                    <button
                      key={f.id} type="button" onClick={() => setLoanFilter(f.id)} aria-pressed={loanFilter === f.id}
                      className={cn(
                        'focus-ring rounded-full px-3 py-1.5 text-[11px] font-bold transition',
                        loanFilter === f.id ? 'bg-brand-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700',
                      )}
                    >
                      {f.label} <span className="ml-0.5 opacity-70">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="px-5 py-4 sm:px-6">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input type="search" value={loanSearch} onChange={(e) => setLoanSearch(e.target.value)} placeholder="Search by student name, roll number or book title…" aria-label="Search loans" className="input-base pl-10" />
              </div>
            </div>
            {returnError && (
              <p role="alert" className="mx-5 mb-4 flex items-start gap-2 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300 sm:mx-6">
                <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" /> {returnError}
              </p>
            )}
            {borrowsApi.error ? (
              <ErrorState title="Couldn’t load loans" message={borrowsApi.error} onRetry={borrowsApi.refetch} />
            ) : (
              <Table
                columns={loanColumns} data={filteredLoans} rowKey={(b) => b.id} loading={borrowsApi.loading && !borrowsApi.data}
                caption="Library loans"
                empty={<EmptyState icon={BookOpen} title="No loans found" description="Issue a book from the catalogue tab to see it listed here." action={<Button size="sm" variant="outline" icon={LibraryIcon} onClick={() => setTab('catalogue')}>Browse catalogue</Button>} />}
              />
            )}
          </Card>
        </div>
      )}

      {/* ------------------------------ Add book modal ---------------------------- */}
      <Modal
        open={bookOpen} onClose={() => { if (!saving) setBookOpen(false); }}
        title="Add a book to the catalogue" description="New titles become available for issue immediately across all user portals."
        size="lg" closeOnBackdrop={!saving}
        footer={
          <>
            <Button variant="outline" onClick={() => setBookOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" form="book-form" loading={saving} icon={Plus}>{saving ? 'Saving…' : 'Add to catalogue'}</Button>
          </>
        }
      >
        <form id="book-form" onSubmit={handleAddBook} noValidate className="space-y-4">
          {formError && (
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 px-3.5 py-3 text-xs font-medium leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" /> {formError}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Book title" htmlFor="bk-title" error={errors.title} required className="sm:col-span-2">
              <Input id="bk-title" value={form.title} error={Boolean(errors.title)} onChange={(e) => setField('title', e.target.value)} placeholder="e.g. Fundamentals of Physics" autoComplete="off" />
            </Field>
            <Field label="Author" htmlFor="bk-author" error={errors.author} required>
              <Input id="bk-author" value={form.author} error={Boolean(errors.author)} onChange={(e) => setField('author', e.target.value)} placeholder="e.g. Halliday, Resnick & Walker" autoComplete="off" />
            </Field>
            <Field label="ISBN" htmlFor="bk-isbn" error={errors.isbn} hint="10–17 digits, hyphens allowed" required>
              <Input id="bk-isbn" value={form.isbn} error={Boolean(errors.isbn)} onChange={(e) => setField('isbn', e.target.value)} placeholder="978-…" autoComplete="off" />
            </Field>
            <Field label="Category" htmlFor="bk-category" error={errors.category} required>
              <Input id="bk-category" list="library-categories" value={form.category} error={Boolean(errors.category)} onChange={(e) => setField('category', e.target.value)} placeholder="e.g. Physics" />
              <datalist id="library-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
            </Field>
            <Field label="Total copies" htmlFor="bk-copies" error={errors.totalCopies} hint="1 – 200" required>
              <Input id="bk-copies" type="number" min={1} max={200} value={form.totalCopies} error={Boolean(errors.totalCopies)} onChange={(e) => setField('totalCopies', e.target.value)} />
            </Field>
            <Field label="Description" htmlFor="bk-desc" hint="Optional — a short blurb shown on the catalogue card" className="sm:col-span-2">
              <Textarea id="bk-desc" rows={2} value={form.description} onChange={(e) => setField('description', e.target.value)} placeholder="What is this book about?" />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="label-base">Cover colour</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Cover colour">
                {COVER_COLORS.map((c) => (
                  <button
                    key={c} type="button" onClick={() => setField('coverColor', c)} aria-label={`Cover colour ${c}`} aria-pressed={form.coverColor === c}
                    className={cn('focus-ring h-9 w-9 rounded-xl bg-gradient-to-br transition', COURSE_GRADIENTS[c], form.coverColor === c ? 'ring-2 ring-brand-500 ring-offset-2 ring-offset-white dark:ring-offset-slate-900' : 'opacity-70 hover:opacity-100')}
                  />
                ))}
              </div>
            </div>
            <div className="flex items-end">
              <label className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 px-3.5 py-3 dark:border-slate-700 dark:bg-slate-800/40">
                <input type="checkbox" checked={form.isEbook} onChange={(e) => setField('isEbook', e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
                <span>
                  <span className="block text-[13px] font-bold text-slate-800 dark:text-slate-100">Available as eBook</span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">Shows an eBook badge on the catalogue</span>
                </span>
              </label>
            </div>
          </div>
        </form>
      </Modal>

      {/* ------------------------------ Issue modal ------------------------------- */}
      <Modal
        open={Boolean(issueTarget)} onClose={() => { if (!issuing) setIssueTarget(null); }}
        title="Issue book to a student" description={issueTarget ? `“${issueTarget.title}” · ${issueTarget.availableCopies} of ${issueTarget.totalCopies} copies available` : undefined}
        size="md" closeOnBackdrop={!issuing}
        footer={
          <>
            <Button variant="outline" onClick={() => setIssueTarget(null)} disabled={issuing}>Cancel</Button>
            <Button icon={Send} loading={issuing} onClick={() => void handleIssue()}>{issuing ? 'Issuing…' : 'Issue book'}</Button>
          </>
        }
      >
        {issueTarget && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
              <span className={cn('flex h-14 w-11 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-white shadow-sm', COURSE_GRADIENTS[issueTarget.coverColor] ?? COURSE_GRADIENTS.indigo)}><BookOpen className="h-4 w-4" aria-hidden="true" /></span>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{issueTarget.title}</p>
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{issueTarget.author} · {issueTarget.category}</p>
                <p className="mt-1 inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"><Clock className="h-3 w-3" aria-hidden="true" /> Due on {dueDateLabel()} (14 days)</p>
              </div>
            </div>
            <Field label="Issue to student" htmlFor="issue-student" required hint="Students can hold up to 4 active loans at a time.">
              <Select id="issue-student" value={issueStudentId} error={Boolean(issueError)} onChange={(e) => { setIssueStudentId(e.target.value); if (issueError) setIssueError(''); }}>
                <option value="">Select a student…</option>
                {students.map((s) => <option key={s.id} value={s.id}>{s.name} — {s.rollNo} · {s.classSection}</option>)}
              </Select>
            </Field>
            <p className="flex items-start gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
              <BookMarked className="mt-px h-3.5 w-3.5 shrink-0 text-brand-500" aria-hidden="true" />
              The student will see this loan in <strong className="font-bold text-slate-700 dark:text-slate-200">My books</strong> and receive a due-date reminder in their portal.
            </p>
            {issueError && (
              <p role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" /> {issueError}
              </p>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => { if (!deleting) setDeleteTarget(null); }}
        onConfirm={handleDeleteBook}
        title="Remove this book?"
        message={deleteTarget ? `“${deleteTarget.title}” will be permanently removed from the catalogue along with its loan history. Books with active loans cannot be removed.` : ''}
        confirmLabel={deleting ? 'Removing…' : 'Remove book'}
        cancelLabel="Keep book"
        variant="danger"
        icon={Trash2}
        loading={deleting}
      />
    </div>
  );
}
