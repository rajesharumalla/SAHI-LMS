/** Shared helpers for the mock service layer. */

export class ServiceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ServiceError';
  }
}

export function clone<T>(value: T): T {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value)) as T;
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Simulates a network request: waits, runs the handler against the mock DB
 * and returns a deep clone so callers can never mutate the store directly.
 */
export function simulate<T>(handler: () => T | Promise<T>, ms = 320): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    setTimeout(async () => {
      try {
        const result = await handler();
        resolve(clone(result));
      } catch (error) {
        reject(error);
      }
    }, ms);
  });
}

let counter = 0;
export function uid(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}${counter.toString(36)}`;
}

export function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new ServiceError(message);
}
