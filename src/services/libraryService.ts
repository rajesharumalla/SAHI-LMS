/**
 * Library service — catalogue, issue/return and borrowing history.
 * Future Supabase replacement: tables `books`, `borrow_records`.
 */
import type { Book, BorrowRecord } from '../types';
import { addActivity, dateOnlyOffset, getDb, persistDb } from './mockDb';
import { ServiceError, assert, simulate, uid } from './api';

export interface BorrowWithMeta extends BorrowRecord {
  bookTitle: string;
  bookAuthor: string;
  bookCoverColor: string;
  bookCategory: string;
  studentName: string;
  studentRollNo: string;
  studentClass: string;
  studentAvatarColor: string;
}

export interface BookInput {
  title: string;
  author: string;
  isbn: string;
  category: string;
  totalCopies: number;
  description: string;
  coverColor: string;
  isEbook?: boolean;
}

function enrichBorrow(b: BorrowRecord): BorrowWithMeta {
  const db = getDb();
  const book = db.books.find((x) => x.id === b.bookId);
  const student = db.students.find((s) => s.id === b.studentId);
  return {
    ...b,
    bookTitle: book?.title ?? 'Unknown book', bookAuthor: book?.author ?? '—',
    bookCoverColor: book?.coverColor ?? 'indigo', bookCategory: book?.category ?? '—',
    studentName: student?.name ?? 'Unknown student', studentRollNo: student?.rollNo ?? '—',
    studentClass: student?.classSection ?? '—', studentAvatarColor: student?.avatarColor ?? 'indigo',
  };
}

/** Recalculate available copies from active loans so counts can never drift. */
function recalcAvailability(): void {
  const db = getDb();
  db.books.forEach((book) => {
    const active = db.borrows.filter((b) => b.bookId === book.id && !b.returnedOn).length;
    book.availableCopies = Math.max(0, book.totalCopies - active);
  });
}

export async function listBooks(query: { search?: string; category?: string } = {}): Promise<Book[]> {
  return simulate(() => {
    const needle = (query.search ?? '').trim().toLowerCase();
    return [...getDb().books]
      .filter((b) => (!query.category || b.category === query.category)
        && (!needle || b.title.toLowerCase().includes(needle) || b.author.toLowerCase().includes(needle) || b.isbn.includes(needle)))
      .sort((a, b) => a.title.localeCompare(b.title));
  });
}

export async function listCategories(): Promise<string[]> {
  return simulate(() => Array.from(new Set(getDb().books.map((b) => b.category))).sort(), 120);
}

export async function listBorrows(query: { studentId?: string } = {}): Promise<BorrowWithMeta[]> {
  return simulate(() => {
    recalcAvailability();
    const order = { borrowed: 0, overdue: 1, returned: 2 } as const;
    return getDb().borrows
      .filter((b) => !query.studentId || b.studentId === query.studentId)
      .map(enrichBorrow)
      .sort((a, b) => order[a.status] - order[b.status] || b.borrowedOn.localeCompare(a.borrowedOn));
  });
}

export async function issueBook(bookId: string, studentId: string): Promise<BorrowWithMeta> {
  return simulate(() => {
    const db = getDb();
    recalcAvailability();
    const book = db.books.find((b) => b.id === bookId);
    if (!book) throw new ServiceError('Book not found in the catalogue.');
    const student = db.students.find((s) => s.id === studentId);
    if (!student) throw new ServiceError('Student not found.');
    assert(book.availableCopies > 0, 'All copies of this book are currently issued. Please try again later.');
    const already = db.borrows.find((b) => b.bookId === bookId && b.studentId === studentId && !b.returnedOn);
    assert(!already, 'This student already has an active loan for this book.');
    const activeCount = db.borrows.filter((b) => b.studentId === studentId && !b.returnedOn).length;
    assert(activeCount < 4, 'Borrowing limit reached (4 books). Please return a book before issuing another.');
    const record: BorrowRecord = {
      id: uid('br'), bookId, studentId, borrowedOn: dateOnlyOffset(0), dueOn: dateOnlyOffset(14), status: 'borrowed',
    };
    db.borrows.unshift(record);
    recalcAvailability();
    addActivity(db, {
      type: 'library', title: 'Book issued',
      description: `${book.title} issued to ${student.name} (due in 14 days).`,
      timestamp: new Date().toISOString(), userId: student.id, userName: student.name, role: 'student',
    });
    persistDb();
    return enrichBorrow(record);
  });
}

export async function returnBook(borrowId: string): Promise<BorrowWithMeta> {
  return simulate(() => {
    const db = getDb();
    const record = db.borrows.find((b) => b.id === borrowId);
    if (!record) throw new ServiceError('Borrow record not found.');
    assert(!record.returnedOn, 'This book has already been returned.');
    record.returnedOn = dateOnlyOffset(0);
    record.status = 'returned';
    recalcAvailability();
    const enriched = enrichBorrow(record);
    addActivity(db, {
      type: 'library', title: 'Book returned',
      description: `${enriched.bookTitle} was returned by ${enriched.studentName}.`,
      timestamp: new Date().toISOString(), userId: record.studentId, userName: enriched.studentName, role: 'student',
    });
    persistDb();
    return enriched;
  });
}

export async function addBook(input: BookInput): Promise<Book> {
  return simulate(() => {
    assert(input.title.trim().length >= 2, 'Book title is required.');
    assert(input.author.trim().length >= 2, 'Author name is required.');
    assert(/^[\d-]{10,17}$/.test(input.isbn.trim()), 'Enter a valid ISBN (10–17 digits with optional hyphens).');
    assert(input.category.trim().length >= 2, 'Category is required.');
    assert(Number.isFinite(input.totalCopies) && input.totalCopies >= 1 && input.totalCopies <= 200, 'Copies must be between 1 and 200.');
    const db = getDb();
    const book: Book = {
      id: uid('b'), title: input.title.trim(), author: input.author.trim(), isbn: input.isbn.trim(),
      category: input.category.trim(), totalCopies: input.totalCopies, availableCopies: input.totalCopies,
      coverColor: input.coverColor || 'indigo', description: input.description.trim() || 'Newly added to the SAHI LMS library collection.',
      rating: 4.5, isEbook: input.isEbook,
    };
    db.books.unshift(book);
    addActivity(db, {
      type: 'library', title: 'New book added',
      description: `${book.title} by ${book.author} was added to the library catalogue.`,
      timestamp: new Date().toISOString(), role: 'admin',
    });
    persistDb();
    return book;
  });
}

export async function deleteBook(id: string): Promise<{ id: string }> {
  return simulate(() => {
    const db = getDb();
    const book = db.books.find((b) => b.id === id);
    if (!book) throw new ServiceError('Book not found.');
    const active = db.borrows.some((b) => b.bookId === id && !b.returnedOn);
    if (active) throw new ServiceError('This book has active loans. Please collect it back before removing it.');
    db.books = db.books.filter((b) => b.id !== id);
    db.borrows = db.borrows.filter((b) => b.bookId !== id);
    persistDb();
    return { id };
  });
}
