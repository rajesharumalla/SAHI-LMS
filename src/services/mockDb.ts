import type { AuthCredential, MockDatabase } from '../types';
import { DEFAULT_STUDENT_PASSWORD, DEFAULT_TEACHER_PASSWORD, credentialKey, hashPassword } from '../lib/password';
import { institutionForClass } from '../lib/programmes';
import { clone, configureHostedOperations, ServiceError, simulate } from './api';
import { createSeedDatabase as buildSeed } from './mockSeed';
import seedHashes from './mockSeedHashes.json';
import { supabase } from './supabaseClient';

export { ACADEMIC_YEAR, addActivity, dateOnlyOffset, hoursFromNow } from './mockSeed';

export const MOCK_STORAGE_KEY = 'sahilms_mock_db_v1';
export const DB_VERSION = 3;

type ArrayTable = { [K in keyof MockDatabase]: MockDatabase[K] extends unknown[] ? K : never }[keyof MockDatabase];
type Row<K extends ArrayTable> = MockDatabase[K][number];

// Browser data uses the proposed Postgres table and column names. Domain
// services keep their existing TypeScript shapes at the storage boundary.
export const MOCK_TABLES = {
  students: 'students', teachers: 'teachers', courses: 'courses', timetable: 'timetable_slots',
  enrollments: 'enrollments', assignments: 'assignments', feeInvoices: 'fee_invoices',
  payments: 'payments', feeStructures: 'fee_structures', expenses: 'expenses',
  attendance: 'attendance_records', exams: 'exams', examResults: 'exam_results',
  notices: 'notices', events: 'events', books: 'books', borrows: 'borrow_records',
  busRoutes: 'bus_routes', transportAllocations: 'transport_allocations', hostelBlocks: 'hostel_blocks',
  hostelAllocations: 'hostel_allocations', leaveRequests: 'leave_requests',
  activities: 'activities', discussions: 'discussion_posts',
} as const satisfies Record<ArrayTable, string>;

type SnakeCase<K extends string> = K extends `${infer First}${infer Rest}`
  ? First extends Lowercase<First> ? `${First}${SnakeCase<Rest>}` : `_${Lowercase<First>}${SnakeCase<Rest>}`
  : K;

type TableFields<T> = T extends Array<infer Item> ? TableFields<Item>[]
  : T extends object ? { [K in keyof T as K extends string ? SnakeCase<K> : K]: TableFields<T[K]> }
    : T;

export type MockTableRows = {
  [K in ArrayTable as (typeof MOCK_TABLES)[K]]: TableFields<Row<K>>[];
} & {
  notice_reads: Array<{ user_id: string; notice_id: string }>;
};

type LegacyCredential = Omit<AuthCredential, 'passwordHash'> & { password: string };
type LegacyDatabase = Omit<MockDatabase, 'credentials'> & { credentials?: Record<string, LegacyCredential> };
type StoredDatabase = { version: typeof DB_VERSION; tables: Record<string, unknown[]> };
const tableKeys = Object.keys(MOCK_TABLES) as ArrayTable[];

function mapKeys(value: unknown, translate: (key: string) => string): unknown {
  if (Array.isArray(value)) return value.map((item) => mapKeys(item, translate));
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [translate(key), mapKeys(item, translate)]));
}

const toSnake = (key: string) => key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
const toCamel = (key: string) => key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());

function serialize(db: MockDatabase): StoredDatabase {
  const tables = Object.fromEntries(tableKeys.map((key) => [MOCK_TABLES[key], db[key]]));
  return {
    version: DB_VERSION,
    tables: mapKeys({
      ...tables,
      mock_auth_credentials: Object.values(db.credentials),
      notice_reads: Object.entries(db.readNotices).flatMap(([userId, notices]) => notices.map((noticeId) => ({ userId, noticeId }))),
    }, toSnake) as StoredDatabase['tables'],
  };
}

function deserialize(snapshot: StoredDatabase): MockDatabase {
  const tables = Object.fromEntries(tableKeys.map((key) => [key, mapKeys(snapshot.tables[MOCK_TABLES[key]] ?? [], toCamel)]));
  const credentials = mapKeys(snapshot.tables.mock_auth_credentials ?? [], toCamel) as AuthCredential[];
  const reads = mapKeys(snapshot.tables.notice_reads ?? [], toCamel) as Array<{ userId: string; noticeId: string }>;
  const readNotices: MockDatabase['readNotices'] = Object.create(null);
  for (const { userId, noticeId } of reads) (readNotices[userId] ??= []).push(noticeId);
  return {
    ...tables, version: DB_VERSION, readNotices,
    credentials: Object.fromEntries(credentials.map((row) => [credentialKey(row.role, row.linkedId), row])),
  } as MockDatabase;
}

export function createSeedDatabase(): MockDatabase {
  return buildSeed(DB_VERSION);
}

/**
 * Give every teacher a sign-in account. Workspaces saved before teacher logins
 * existed only hold the demo teacher's account. Nothing else is changed.
 * Returns true when an account was added or its login email was corrected.
 */
async function ensureTeacherCredentials(db: MockDatabase): Promise<boolean> {
  const starterHashes: Record<string, string> = seedHashes;
  const now = new Date().toISOString();
  const changes = await Promise.all(db.teachers.map(async (teacher) => {
    const key = credentialKey('teacher', teacher.id);
    const existing = db.credentials[key];
    if (existing) {
      if (existing.email === teacher.email && existing.identifier === teacher.email && existing.name === teacher.name) return false;
      Object.assign(existing, { identifier: teacher.email, email: teacher.email, name: teacher.name });
      return true;
    }
    const seeded = teacher.id === 't1' ? undefined : starterHashes[teacher.id];
    db.credentials[key] = {
      role: 'teacher', linkedId: teacher.id, identifier: teacher.email, email: teacher.email, name: teacher.name,
      passwordHash: seeded ?? await hashPassword(DEFAULT_TEACHER_PASSWORD), isDefaultPassword: true, createdAt: now, updatedAt: now,
    };
    return true;
  }));
  return changes.some(Boolean);
}

async function migrate(original: LegacyDatabase): Promise<MockDatabase> {
  const seed = createSeedDatabase();
  const db: MockDatabase = { ...seed, ...original, version: DB_VERSION, credentials: {} };
  const originalIds = new Set(original.students.map((student) => student.id));
  const newStudents = seed.students.filter((student) => Number(student.id.slice(1)) > 35 && !originalIds.has(student.id));
  const newStudentIds = new Set(newStudents.map((student) => student.id));
  const addedCourses = seed.courses.filter((course) => Number(course.id.slice(1)) > 8 && !db.courses.some((row) => row.id === course.id));
  const addedCourseIds = new Set(addedCourses.map((course) => course.id));

  db.students = [...original.students.map((student) => ({
    ...student, institution: student.institution ?? institutionForClass(student.classSection),
  })), ...newStudents];
  const studentIds = new Set(db.students.map((student) => student.id));
  db.teachers = [...db.teachers, ...seed.teachers.filter((teacher) => Number(teacher.id.slice(1)) > 8 && !db.teachers.some((row) => row.id === teacher.id))];
  const teacherIds = new Set(db.teachers.map((teacher) => teacher.id));
  db.courses = [...db.courses, ...addedCourses.map((course) => ({
    ...course, teacherId: teacherIds.has(course.teacherId) ? course.teacherId : '',
    enrolledStudentIds: course.enrolledStudentIds.filter((id) => studentIds.has(id)),
  }))];
  db.timetable = [...db.timetable, ...seed.timetable.filter((slot) => addedCourseIds.has(slot.courseId) && teacherIds.has(slot.teacherId))];
  db.enrollments = [...db.enrollments, ...seed.enrollments.filter((row) => addedCourseIds.has(row.courseId) && studentIds.has(row.studentId))];
  db.attendance = [...db.attendance, ...seed.attendance.filter((row) => newStudentIds.has(row.studentId))];
  db.feeInvoices = [...db.feeInvoices, ...seed.feeInvoices.filter((row) => newStudentIds.has(row.studentId))];
  db.payments = [...db.payments, ...seed.payments.filter((row) => newStudentIds.has(row.studentId))];
  db.examResults = [...db.examResults, ...seed.examResults.filter((row) => addedCourseIds.has(row.courseId) && studentIds.has(row.studentId))];
  db.assignments = [...db.assignments, ...seed.assignments.filter((row) => addedCourseIds.has(row.courseId) && studentIds.has(row.studentId) && teacherIds.has(row.teacherId))];

  const credentials = Object.values(seed.credentials).filter((row) =>
    row.role === 'student' ? studentIds.has(row.linkedId) : row.role !== 'teacher' || teacherIds.has(row.linkedId),
  );
  db.credentials = Object.fromEntries(credentials.map((row) => [credentialKey(row.role, row.linkedId), row]));
  await Promise.all(Object.entries(original.credentials ?? {}).map(async ([key, previous]) => {
    const { password, ...record } = previous;
    if (typeof password !== 'string') return;
    const starter = seed.credentials[key];
    const passwordHash = previous.role === 'student' && previous.isDefaultPassword
      ? starter?.isDefaultPassword ? starter.passwordHash : await hashPassword(DEFAULT_STUDENT_PASSWORD)
      : await hashPassword(password);
    db.credentials[key] = { ...record, passwordHash };
  }));
  await Promise.all(db.students.filter((student) => !db.credentials[credentialKey('student', student.id)]).map(async (student) => {
    const now = new Date().toISOString();
    db.credentials[credentialKey('student', student.id)] = {
      role: 'student', linkedId: student.id, identifier: student.rollNo, email: student.email, name: student.name,
      passwordHash: await hashPassword(DEFAULT_STUDENT_PASSWORD), isDefaultPassword: true, createdAt: now, updatedAt: now,
    };
  }));
  await ensureTeacherCredentials(db);
  return db;
}

let cache: MockDatabase | undefined;
let initializing: Promise<void> | undefined;
let committed: StoredDatabase | undefined;
let workspace: { ownerId: string; revision: number | null } | undefined;
let pendingOperation = Promise.resolve();
let dirty = false;

function parseSnapshot(snapshot: unknown): StoredDatabase {
  const saved = snapshot as StoredDatabase | null;
  if (saved?.version !== DB_VERSION || !Array.isArray(saved.tables?.students)) {
    throw new ServiceError('This demo workspace uses an unsupported data version.');
  }
  return saved;
}

async function loadWorkspace(ownerId: string) {
  if (!supabase) return;
  const { data, error } = await supabase.from('sahi_demo_workspaces')
    .select('revision, snapshot').eq('owner_id', ownerId).maybeSingle();
  if (error) throw new ServiceError('Could not load your demo workspace from Supabase. Please try again.');
  const snapshot = data ? parseSnapshot(data.snapshot) : serialize(createSeedDatabase());
  workspace = { ownerId, revision: data?.revision ?? null };
  const loaded = deserialize(snapshot);
  committed = await ensureTeacherCredentials(loaded) ? serialize(loaded) : snapshot;
  cache = loaded;
}

async function saveWorkspace(snapshot: StoredDatabase) {
  const client = supabase;
  if (!client) return;
  const { data: { session }, error: sessionError } = await client.auth.getSession();
  if (sessionError) throw new ServiceError('Could not restore your demo session. Please reload the page.');
  let ownerId = session?.user.id;
  if (!ownerId) {
    const { data, error } = await client.auth.signInAnonymously();
    if (error || !data.user) throw new ServiceError('Could not start a demo session in Supabase. Please try again.');
    ownerId = data.user.id;
  }
  if (workspace?.ownerId !== ownerId) {
    const previousOwner = workspace?.ownerId;
    await loadWorkspace(ownerId);
    if (previousOwner || workspace?.revision != null) {
      throw new ServiceError('Your demo workspace changed in another tab. Please try again.');
    }
  }

  const revision = workspace?.revision ?? null;
  const table = client.from('sahi_demo_workspaces');
  const write = revision === null
    ? table.upsert({ owner_id: ownerId, snapshot }, { onConflict: 'owner_id', ignoreDuplicates: true })
    : table.update({ revision: revision + 1, snapshot }).eq('owner_id', ownerId).eq('revision', revision);
  const { data, error } = await write.select('revision').maybeSingle();
  if (error || !data) {
    await loadWorkspace(ownerId);
    if (error) throw new ServiceError('Could not save your changes to Supabase. Please check the workspace before retrying.');
    throw new ServiceError('Your demo workspace changed in another tab. Please try again.');
  }
  workspace = { ownerId, revision: data.revision };
  committed = snapshot;
  cache = deserialize(snapshot);
}

function runHostedOperation<T>(handler: () => T | Promise<T>): Promise<T> {
  const operation = pendingOperation.then(async () => {
    dirty = false;
    try {
      const result = await handler();
      if (dirty && cache) await saveWorkspace(serialize(cache));
      return clone(result);
    } catch (error) {
      if (committed) cache = deserialize(committed);
      throw error;
    }
  });
  pendingOperation = operation.then(() => undefined, () => undefined);
  return operation;
}

export function initializeMockDb(): Promise<void> {
  if (cache) return Promise.resolve();
  initializing ??= load().finally(() => { initializing = undefined; });
  return initializing;
}

async function load() {
  if (supabase) {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error) throw new ServiceError('Could not restore your demo session. Please try again.');
    if (session) await loadWorkspace(session.user.id);
    else {
      cache = createSeedDatabase();
      committed = serialize(cache);
    }
    configureHostedOperations(runHostedOperation);
    return;
  }
  let saved: StoredDatabase | LegacyDatabase | null = null;
  try {
    const raw = localStorage.getItem(MOCK_STORAGE_KEY);
    if (raw) saved = JSON.parse(raw) as StoredDatabase | LegacyDatabase;
  } catch { /* Corrupt or unavailable browser storage starts a fresh demo. */ }

  if (saved && typeof saved === 'object' && 'tables' in saved && saved.version === DB_VERSION && Array.isArray(saved.tables?.students)) {
    const loaded = deserialize(saved);
    const upgraded = await ensureTeacherCredentials(loaded);
    cache = loaded;
    if (upgraded) persistDb();
    return;
  }
  cache = saved && typeof saved === 'object' && 'students' in saved && Array.isArray(saved.students) && [1, 2].includes(saved.version)
    ? await migrate(saved)
    : createSeedDatabase();
  persistDb();
}

export function getDb(): MockDatabase {
  if (!cache) throw new ServiceError('The local database is still loading.');
  return cache;
}

/** Commit all changes in a domain operation as a single snapshot. */
export function persistDb(): void {
  if (!cache) return;
  if (supabase) {
    dirty = true;
    return;
  }
  try {
    localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(serialize(cache)));
  } catch { /* Demo data remains usable in memory when browser storage is unavailable. */ }
}

export function resetDb(): Promise<void> {
  return simulate(() => {
    cache = createSeedDatabase();
    persistDb();
  }, 0);
}

export function readRecords<K extends ArrayTable>(table: K): Row<K>[] {
  return clone(getDb()[table]) as Row<K>[];
}

export function createRecord<K extends ArrayTable>(table: K, record: Row<K>): Row<K> {
  const rows = getDb()[table] as Row<K>[];
  if (rows.some(({ id }) => id === record.id)) throw new ServiceError('A record with this ID already exists.');
  rows.push(clone(record));
  persistDb();
  return clone(record);
}

export function updateRecord<K extends ArrayTable>(table: K, id: string, changes: Partial<Omit<Row<K>, 'id'>>): Row<K> {
  const rows = getDb()[table] as Row<K>[];
  const index = rows.findIndex((row) => row.id === id);
  if (index < 0) throw new ServiceError('Record not found.');
  rows[index] = { ...rows[index], ...clone(changes), id };
  persistDb();
  return clone(rows[index]);
}

export function deleteRecord<K extends ArrayTable>(table: K, id: string): void {
  const rows = getDb()[table] as Row<K>[];
  const index = rows.findIndex((row) => row.id === id);
  if (index < 0) throw new ServiceError('Record not found.');
  rows.splice(index, 1);
  persistDb();
}
