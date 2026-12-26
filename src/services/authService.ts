/**
 * Demo portal sign-in within the visitor's workspace.
 *
 * Every sign-in, password change and admin password reset is persisted in the
 * demo database, so a student
 * admitted by the admin can immediately sign in with the shared starter
 * password and later replace it with a personal one.
 */
import type { AuthCredential, AuthUser, Role } from '../types';
import { getDb, persistDb } from './mockDb';
import { institutionForClass } from '../lib/programmes';
import { ServiceError, delay, simulate } from './api';
import { credentialKey, DEFAULT_STUDENT_PASSWORD, DEFAULT_TEACHER_PASSWORD, hashPassword, validateNewPassword, verifyPassword } from '../lib/password';

interface DemoCredential {
  role: Role;
  label: string;
  identifier: string;
  password: string;
}

export interface CredentialSummary {
  identifier: string;
  email: string;
  isDefaultPassword: boolean;
  updatedAt: string;
  lastLoginAt?: string;
}

/** Seed demo accounts (one-click fill on the login screen). */
const DEMO_CREDENTIALS: Record<Role, DemoCredential> = {
  admin: { role: 'admin', label: 'Administrator', identifier: 'admin@sahilms.edu.in', password: 'admin123' },
  teacher: { role: 'teacher', label: 'Teacher', identifier: 'rohan.mehta@sahilms.edu.in', password: 'teacher123' },
  student: { role: 'student', label: 'Student', identifier: 'SAH-2026-1042', password: 'student123' },
};

/** Profile records behind each published demo account. */
const DEMO_LINKED_IDS: Record<Role, string> = {
  admin: 'admin-1',
  teacher: 't1',
  student: 's1',
};

function findCredential(role: Role, identifier: string): AuthCredential | undefined {
  const needle = identifier.trim().toLowerCase();
  return Object.values(getDb().credentials).find(
    (cred) => cred.role === role && (cred.identifier.toLowerCase() === needle || cred.email.toLowerCase() === needle),
  );
}

function buildUser(cred: AuthCredential): AuthUser {
  const db = getDb();
  if (cred.role === 'student') {
    const s = db.students.find((st) => st.id === cred.linkedId);
    if (!s) throw new ServiceError('The student record linked to this account no longer exists. Please contact the school office.');
    return {
      id: s.id, name: s.name, email: s.email, role: 'student', identifier: cred.identifier,
      subtitle: `${s.classSection.replace(' - ', ' · ')} · ${s.institution ?? institutionForClass(s.classSection)}`,
      avatarColor: s.avatarColor, linkedId: s.id, passwordIsDefault: cred.isDefaultPassword,
    };
  }
  if (cred.role === 'teacher') {
    const t = db.teachers.find((tc) => tc.id === cred.linkedId);
    if (!t) throw new ServiceError('The faculty record linked to this account no longer exists.');
    return {
      id: t.id, name: t.name, email: t.email, role: 'teacher', identifier: cred.identifier,
      subtitle: `${t.department} · ${t.designation}`,
      avatarColor: t.avatarColor, linkedId: t.id, passwordIsDefault: cred.isDefaultPassword,
    };
  }
  return {
    id: 'admin-1', name: cred.name, email: cred.email, role: 'admin', identifier: cred.identifier,
    subtitle: 'Principal · Sahi Higher Secondary School',
    avatarColor: 'saffron', linkedId: cred.linkedId, passwordIsDefault: cred.isDefaultPassword,
  };
}

/**
 * Sign in against the stored mock credentials.
 * Students may use either their roll number or their school email address.
 */
export async function login(role: Role, identifier: string, password: string): Promise<AuthUser> {
  return simulate(() => signInToDemoPortal(role, identifier, password), 650);
}

async function signInToDemoPortal(role: Role, identifier: string, password: string): Promise<AuthUser> {
  const id = identifier.trim();
  if (!id) throw new ServiceError('Please enter your email address or roll number.');
  if (role === 'student') {
    if (!/^[A-Za-z0-9._@-]{4,}$/.test(id)) {
      throw new ServiceError('Enter a valid roll number (e.g. SAH-2026-1042) or email address.');
    }
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(id)) {
    throw new ServiceError('Please enter a valid email address.');
  }
  if (password.length < 6) {
    throw new ServiceError('Password must be at least 6 characters long.');
  }

  const cred = findCredential(role, id);
  if (!cred) {
    throw new ServiceError(
      role === 'student'
        ? 'No student account was found for that roll number or email. Check the spelling or contact the school office.'
        : 'No account was found for this email address.',
    );
  }

  if (cred.role === 'student') {
    const student = getDb().students.find((s) => s.id === cred.linkedId);
    if (student && student.status === 'inactive') {
      throw new ServiceError('This student account is inactive. Please contact the school office.');
    }
  }

  const valid = await verifyPassword(password, cred.passwordHash);
  const account = getDb().credentials[credentialKey(cred.role, cred.linkedId)];
  if (!valid || account?.passwordHash !== cred.passwordHash) {
    throw new ServiceError(
      cred.isDefaultPassword
        ? `Incorrect password. New ${role === 'teacher' ? 'teachers' : 'students'} sign in with the starter password shared by the school office. Ask the admin to reset it if you have forgotten it.`
        : 'Incorrect password. Please try again.',
    );
  }

  if (cred.role === 'student' && getDb().students.find((student) => student.id === cred.linkedId)?.status !== 'active') {
    throw new ServiceError('This student account is inactive. Please contact the school office.');
  }
  account.lastLoginAt = new Date().toISOString();
  persistDb({ bookkeeping: true });
  return buildUser(account);
}

/**
 * Change the signed-in account's password. The new password is written to the
 * mock database immediately and is required the next time the user signs in.
 */
export async function changePassword(
  role: Role,
  linkedId: string,
  currentPassword: string,
  newPassword: string,
): Promise<{ updatedAt: string }> {
  return simulate(async () => {
    const db = getDb();
    const cred = db.credentials[credentialKey(role, linkedId)];
    if (!cred) throw new ServiceError('No sign-in account is linked to this profile yet. Contact the admin office.');
    const oldHash = cred.passwordHash;
    if (!await verifyPassword(currentPassword, oldHash)) throw new ServiceError('Current password is incorrect. Please try again.');
    const problem = validateNewPassword(newPassword, currentPassword);
    if (problem) throw new ServiceError(problem);

    const passwordHash = await hashPassword(newPassword);
    const current = getDb().credentials[credentialKey(role, linkedId)];
    if (current?.passwordHash !== oldHash) {
      throw new ServiceError('Your sign-in details changed. Please sign in again.');
    }
    current.passwordHash = passwordHash;
    current.isDefaultPassword = false;
    current.updatedAt = new Date().toISOString();
    if (role === 'student') {
      const student = getDb().students.find((s) => s.id === linkedId);
      if (student) {
        current.identifier = student.rollNo;
        current.email = student.email;
        current.name = student.name;
      }
    }
    persistDb();
    return { updatedAt: current.updatedAt };
  }, 620);
}

/** Reissue the shared starter password for a student, without returning it. */
export async function resetStudentPassword(studentId: string): Promise<{ identifier: string }> {
  return simulate(async () => {
    const passwordHash = await hashPassword(DEFAULT_STUDENT_PASSWORD);
    const db = getDb();
    const student = db.students.find((row) => row.id === studentId);
    if (!student) throw new ServiceError('Student not found. It may have been deleted.');
    const key = credentialKey('student', studentId);
    const now = new Date().toISOString();
    const existing = db.credentials[key];
    db.credentials[key] = {
      role: 'student', linkedId: studentId, identifier: student.rollNo, email: student.email, name: student.name,
      passwordHash, isDefaultPassword: true, createdAt: existing?.createdAt ?? now, updatedAt: now,
      lastLoginAt: existing?.lastLoginAt,
    };
    persistDb();
    return { identifier: student.rollNo };
  }, 520);
}

/** Reissue the shared starter password for a teacher, without returning it. */
export async function resetTeacherPassword(teacherId: string): Promise<{ identifier: string }> {
  return simulate(async () => {
    const passwordHash = await hashPassword(DEFAULT_TEACHER_PASSWORD);
    const db = getDb();
    const teacher = db.teachers.find((row) => row.id === teacherId);
    if (!teacher) throw new ServiceError('Teacher not found. It may have been deleted.');
    const key = credentialKey('teacher', teacherId);
    const now = new Date().toISOString();
    const existing = db.credentials[key];
    db.credentials[key] = {
      role: 'teacher', linkedId: teacherId, identifier: teacher.email, email: teacher.email, name: teacher.name,
      passwordHash, isDefaultPassword: true, createdAt: existing?.createdAt ?? now, updatedAt: now,
      lastLoginAt: existing?.lastLoginAt,
    };
    persistDb();
    return { identifier: teacher.email };
  }, 520);
}

/** Non-secret credential status for profile pages (never returns the password). */
export function getCredentialSummary(role: Role, linkedId: string): CredentialSummary | null {
  const cred = getDb().credentials[credentialKey(role, linkedId)];
  if (!cred) return null;
  return {
    identifier: cred.identifier, email: cred.email, isDefaultPassword: cred.isDefaultPassword,
    updatedAt: cred.updatedAt, lastLoginAt: cred.lastLoginAt,
  };
}

export function getDemoAccount(role: Role) {
  const { label, identifier } = DEMO_CREDENTIALS[role];
  return { label, identifier: getCredentialSummary(role, DEMO_LINKED_IDS[role])?.identifier ?? identifier };
}

export async function loginWithDemoAccount(role: Role): Promise<AuthUser> {
  const account = getDemoAccount(role);
  const current = getCredentialSummary(role, DEMO_LINKED_IDS[role]);
  const password = role !== 'admin' && current?.isDefaultPassword ? DEFAULT_STUDENT_PASSWORD : DEMO_CREDENTIALS[role].password;
  try {
    return await login(role, account.identifier, password);
  } catch (error) {
    if (error instanceof ServiceError && error.message.startsWith('Incorrect password')) {
      throw new ServiceError('This demo account password has changed. Sign in with the password you set.');
    }
    throw error;
  }
}

/** Recheck a persisted session against the current record before opening a portal. */
export function restoreSession(session: AuthUser): AuthUser | null {
  const db = getDb();
  const credential = db.credentials[credentialKey(session.role, session.linkedId)];
  if (!credential) return null;
  if (session.role === 'student' && !db.students.some((row) => row.id === session.linkedId && row.status === 'active')) return null;
  if (session.role === 'teacher' && !db.teachers.some((row) => row.id === session.linkedId)) return null;
  return buildUser(credential);
}

/** Simulated password reset email. */
export async function requestPasswordReset(email: string): Promise<{ message: string }> {
  await delay(550);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
    throw new ServiceError('Please enter a valid registered email address.');
  }
  return {
    message: `The demo recorded a password reset request for ${email.trim()}.`,
  };
}
