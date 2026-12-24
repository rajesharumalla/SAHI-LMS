/**
 * Demo-only password helpers.
 *
 * Authentication in SAHI LMS is simulated entirely in the browser, so mock
 * credentials live in localStorage alongside the rest of the mock database.
 * When you move to Supabase these helpers are replaced by Supabase Auth —
 * never store or hash passwords in client-side code in production.
 */
import type { Role } from '../types';

export const DEFAULT_STUDENT_PASSWORD = 'SahiLMS@2026';
/** Teachers start with the same shared password and must also replace it at first sign-in. */
export const DEFAULT_TEACHER_PASSWORD = DEFAULT_STUDENT_PASSWORD;
const PASSWORD_ALGORITHM = 'pbkdf2-sha256';
const PASSWORD_ITERATIONS = 600_000;
const SALT_BYTES = 16;
const HASH_BYTES = 32;

/** Minimum password length for a self-chosen password. */
export const MIN_PASSWORD_LENGTH = 8;

/** Composite key used inside `MockDatabase.credentials`. */
export function credentialKey(role: Role, linkedId: string): string {
  return `${role}:${linkedId}`;
}

const toHex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

async function derivePassword(password: string, salt: Uint8Array): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Password sign-in requires a secure browser context. Open the demo through localhost or HTTPS.');
  }
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-256', iterations: PASSWORD_ITERATIONS, salt,
  }, key, HASH_BYTES * 8);
  return toHex(new Uint8Array(bits));
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  return `${PASSWORD_ALGORITHM}$${PASSWORD_ITERATIONS}$${toHex(salt)}$${await derivePassword(password, salt)}`;
}

export async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  const [algorithm, iterations, salt, digest, extra] = encoded.split('$');
  if (algorithm !== PASSWORD_ALGORITHM || iterations !== String(PASSWORD_ITERATIONS) || extra !== undefined
    || !/^[0-9a-f]{32}$/.test(salt) || !/^[0-9a-f]{64}$/.test(digest)) return false;
  const saltBytes = Uint8Array.from(salt.match(/../g) ?? [], (byte) => Number.parseInt(byte, 16));
  const actual = await derivePassword(password, saltBytes);
  let difference = 0;
  for (let index = 0; index < digest.length; index++) {
    difference |= digest.charCodeAt(index) ^ actual.charCodeAt(index);
  }
  return difference === 0;
}

/** Returns an error message when the new password is not acceptable, else null. */
export function validateNewPassword(password: string, currentPassword?: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Use at least one letter and one number.';
  }
  if (/\s/.test(password)) {
    return 'Password cannot contain spaces.';
  }
  if (currentPassword && password === currentPassword) {
    return 'New password must be different from the current one.';
  }
  if (password === DEFAULT_STUDENT_PASSWORD) {
    return 'Choose a personal password instead of the shared default.';
  }
  return null;
}

export interface PasswordStrength {
  /** 0 (empty) to 4 (strong). */
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
}

/** Lightweight strength estimate used only for the UI meter. */
export function passwordStrength(password: string): PasswordStrength {
  if (!password) return { score: 0, label: 'Enter a password' };
  let score = 0;
  if (password.length >= MIN_PASSWORD_LENGTH) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Za-z]/.test(password) && /\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  if (password.length < MIN_PASSWORD_LENGTH) score = Math.min(score, 1);
  const labels = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'] as const;
  return { score: Math.min(score, 4) as PasswordStrength['score'], label: labels[Math.min(score, 4)] };
}
