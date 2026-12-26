import type { AuthCredential, MockDatabase } from '../types';
import { DEFAULT_STUDENT_PASSWORD, DEFAULT_TEACHER_PASSWORD, credentialKey, hashPassword } from '../lib/password';
import { institutionForClass } from '../lib/programmes';
import { clone, configureHostedOperations, configureLocalOperations, delay, ServiceError, simulate } from './api';
import { announceChange, announceSaveProblem } from './liveData';
import { openLocalStore, type LocalStore } from './localStore';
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
/** True when the running operation holds something the reader asked to save, not only bookkeeping. */
let important = false;
/** Local mode: the records as last saved or read, and their revision. */
let savedText: string | undefined;
let savedRevision = 0;
let store: LocalStore | null = null;
/** True when this browser offers no storage at all; records then last until the page is closed. */
let temporary = false;
let tabs: BroadcastChannel | undefined;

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
  announceChange(true);
}

/** Another tab saved first. The latest workspace has been loaded. */
class WorkspaceConflict extends ServiceError {}

/** Identifies every record that differs between two snapshots. */
function changedRecords(before: StoredDatabase, after: StoredDatabase): Set<string> {
  const index = (snapshot: StoredDatabase) => new Map(Object.entries(snapshot.tables).flatMap(([table, rows]) =>
    (rows as Array<Record<string, unknown>>).map((row) => [
      `${table}:${row.id ?? `${row.role ?? row.user_id}:${row.linked_id ?? row.notice_id}`}`, JSON.stringify(row),
    ] as const)));
  const old = index(before);
  const now = index(after);
  return new Set([...old.keys(), ...now.keys()].filter((key) => old.get(key) !== now.get(key)));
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
    if (previousOwner) throw new ServiceError('Your demo workspace changed in another tab. Please try again.');
    if (workspace?.revision != null) throw new WorkspaceConflict('Your demo workspace changed in another tab. Please try again.');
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
    throw new WorkspaceConflict('Your demo workspace changed in another tab. Please try again.');
  }
  workspace = { ownerId, revision: data.revision };
  committed = snapshot;
  cache = deserialize(snapshot);
  announceChange();
  tabs?.postMessage(workspace);
}

function runHostedOperation<T>(handler: () => T | Promise<T>): Promise<T> {
  const operation = pendingOperation.then(async () => {
    for (let attempt = 1; ; attempt += 1) {
      dirty = false;
      const before = committed;
      let mine: StoredDatabase | undefined;
      try {
        const result = clone(await handler());
        if (dirty && cache) { mine = serialize(cache); await saveWorkspace(mine); }
        return result;
      } catch (error) {
        if (committed) cache = deserialize(committed);
        if (error instanceof WorkspaceConflict && attempt < 6 && before && mine && committed) {
          // Different records: run again on the latest ones. The same record: tell the reader instead of overwriting it.
          const theirs = changedRecords(before, committed);
          if (![...changedRecords(before, mine)].some((record) => theirs.has(record))) continue;
        }
        if (mine && error instanceof Error) announceSaveProblem(error.message);
        throw error;
      }
    }
  });
  pendingOperation = operation.then(() => undefined, () => undefined);
  return operation;
}

/** Another tab of this browser saved the shared workspace, so read it again after any work in progress. */
function followOtherTabs() {
  if (tabs || typeof BroadcastChannel === 'undefined') return;
  tabs = new BroadcastChannel('sahilms-workspace');
  tabs.onmessage = ({ data }: MessageEvent<{ ownerId: string; revision: number }>) => {
    pendingOperation = pendingOperation.then(async () => {
      if (!supabase || (workspace?.ownerId === data.ownerId && workspace.revision === data.revision)) return;
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user.id === data.ownerId) await loadWorkspace(data.ownerId);
    }).catch(() => undefined);
  };
}

function isCurrent(saved: unknown): saved is StoredDatabase {
  const stored = saved as StoredDatabase | null;
  return Boolean(stored) && typeof stored === 'object' && stored?.version === DB_VERSION && Array.isArray(stored.tables?.students);
}

const SAVE_FAILED = 'Your change was not saved because this browser’s storage is full or blocked. Free some space, then try again.';
const SAVE_BUSY = 'Your change was not saved because other tabs are saving at the same time. Please try again.';

/** The copy in localStorage ends with its revision. Copies made by older versions have none. */
const REVISION = /,"rev":(\d+)}$/;

function readCopy(): { rev: number | null; text: string } | null {
  try {
    const raw = localStorage.getItem(MOCK_STORAGE_KEY);
    if (!raw) return null;
    const rev = REVISION.exec(raw);
    return { rev: rev ? Number(rev[1]) : null, text: rev ? raw.replace(REVISION, '}') : raw };
  } catch { return null; }
}

function writeCopy(text: string, rev: number): boolean {
  try {
    localStorage.setItem(MOCK_STORAGE_KEY, `${text.slice(0, -1)},"rev":${rev}}`);
    return true;
  } catch { return false; }
}

/** Reads the records again if another tab has saved newer ones. */
async function takeNewer(): Promise<boolean> {
  if (temporary) return false;
  const copy = store ? await store.readNewer(savedRevision) : readCopy();
  if (!copy || (copy.rev ?? 0) <= savedRevision) return false;
  const saved: unknown = JSON.parse(copy.text);
  if (!isCurrent(saved)) return false;
  cache = deserialize(saved);
  savedText = copy.text;
  savedRevision = copy.rev ?? 0;
  announceChange(true);
  return true;
}

/** Puts back the last saved records after an operation that did not finish. */
function undo() {
  if (savedText) cache = deserialize(JSON.parse(savedText) as StoredDatabase);
}

/** Saves the records as the next revision. False means another tab saved first and nothing was written. */
async function commit(text: string): Promise<boolean> {
  let rev = savedRevision + 1;
  if (store) {
    // A copy can be ahead only when the browser cleared the main store.
    rev = Math.max(savedRevision, readCopy()?.rev ?? 0) + 1;
    if (!await store.replace(savedRevision, { rev, text })) return false;
    writeCopy(text, rev);
  } else if (!temporary) {
    if ((readCopy()?.rev ?? 0) > savedRevision) return false;
    if (!writeCopy(text, rev)) throw new Error('Browser storage refused the save.');
  }
  savedText = text;
  savedRevision = rev;
  announceChange();
  tabs?.postMessage(rev);
  return true;
}

/** Only one tab at a time saves. Where the browser has no such lock, the revision check alone decides. */
async function takeTurn<T>(save: () => Promise<T>): Promise<T> {
  if (!navigator.locks || temporary) return save();
  let started = false;
  try {
    return await navigator.locks.request('sahilms-data', () => { started = true; return save(); }) as T;
  } catch (error) {
    if (started) throw error;
    return save();
  }
}

/**
 * Runs one operation. Reading, changing and saving count as one step: if another tab saved in between,
 * nothing is written, the newer records are read, and the operation runs again on them.
 */
async function runLocalOperation<T>(handler: () => T | Promise<T>): Promise<T> {
  const attempt = async () => {
    dirty = false;
    important = false;
    try { return clone(await handler()); } catch (error) { undo(); throw error; }
  };
  const unsaved = () => {
    if (!dirty || !cache) return null;
    const text = JSON.stringify(serialize(cache));
    return text === savedText ? null : text;
  };

  let result: T;
  try {
    result = await attempt();
  } catch (error) {
    // The refusal may rest on records another tab has just changed.
    if (!await takeNewer().catch(() => false)) throw error;
    result = await attempt();
  }
  if (!unsaved()) return result;

  return takeTurn(async () => {
    for (let round = 0; round < 40; round += 1) {
      const text = unsaved();
      if (!text) return result;
      let saved = false;
      try {
        saved = await commit(text);
        if (!saved) {
          if (!navigator.locks) await delay(Math.random() * 40);
          // The operation runs again below, always from saved records and never on top of its own first try.
          if (!await takeNewer()) undo();
        }
      } catch {
        if (!important) return result;
        undo();
        announceChange();
        announceSaveProblem(SAVE_FAILED);
        throw new ServiceError(SAVE_FAILED);
      }
      if (saved) {
        // Without IndexedDB the other tabs need a moment before they can see this save.
        if (!store && !temporary) await delay(120);
        return result;
      }
      result = await attempt();
    }
    undo();
    announceSaveProblem(SAVE_BUSY);
    throw new ServiceError(SAVE_BUSY);
  });
}

/** Operations of one tab run one after another, so none sees records another has not saved yet. */
function queueLocalOperation<T>(handler: () => T | Promise<T>): Promise<T> {
  const operation = pendingOperation.then(() => runLocalOperation(handler));
  pendingOperation = operation.then(() => undefined, () => undefined);
  return operation;
}

function followLocalStorage() {
  configureLocalOperations(queueLocalOperation);
  const follow = () => { pendingOperation = pendingOperation.then(takeNewer).then(() => undefined, () => undefined); };
  window.addEventListener('storage', (event) => { if (event.key === MOCK_STORAGE_KEY) follow(); });
  if (typeof BroadcastChannel !== 'undefined') {
    tabs = new BroadcastChannel('sahilms-local');
    tabs.onmessage = follow;
  }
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
    followOtherTabs();
    return;
  }
  await loadLocal();
  followLocalStorage();
}

async function loadLocal() {
  store = await openLocalStore();
  let stored = null;
  try { stored = await store?.readNewer(0) ?? null; } catch { store = null; }
  const copy = readCopy();
  let saved: StoredDatabase | LegacyDatabase | null = null;
  // A copy without a revision was saved by an older version of the app, so it is the latest.
  const useCopy = copy && (copy.rev === null || copy.rev > (stored?.rev ?? 0));
  try { saved = JSON.parse((useCopy ? copy : stored)?.text ?? 'null') as StoredDatabase | LegacyDatabase | null; } catch { /* Unreadable records start a fresh demo. */ }
  savedRevision = store ? stored?.rev ?? 0 : copy?.rev ?? 0;

  let changed = Boolean(store && useCopy);
  if (isCurrent(saved)) {
    cache = deserialize(saved);
    savedText = (useCopy ? copy : stored)?.text;
    changed = await ensureTeacherCredentials(cache) || changed;
  } else {
    cache = saved && typeof saved === 'object' && 'students' in saved && Array.isArray(saved.students) && [1, 2].includes(saved.version)
      ? await migrate(saved)
      : createSeedDatabase();
    changed = true;
  }
  if (!changed) return;
  const text = JSON.stringify(serialize(cache));
  try {
    // Another tab may be opening at the same time; the first one to save decides.
    if (!await takeTurn(() => commit(text))) await takeNewer();
  } catch {
    savedText ??= text;
    // Nothing was ever saved here and nothing can be: the demo works from memory.
    temporary = !stored && !copy;
  }
}

/** True when this browser cannot keep any changes after the page is closed. */
export function isTemporary(): boolean {
  return temporary;
}

export function getDb(): MockDatabase {
  if (!cache) throw new ServiceError('The local database is still loading.');
  return cache;
}

/**
 * Marks the records as changed. The whole operation is then saved as one step when it ends.
 * `bookkeeping` is for changes nobody asked for, such as the last sign-in time: if they cannot be
 * saved, the operation still succeeds.
 */
export function persistDb({ bookkeeping = false } = {}): void {
  dirty = true;
  if (!bookkeeping) important = true;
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
