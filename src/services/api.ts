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

type RunOperation = <T>(handler: () => T | Promise<T>) => Promise<T>;
let runHostedOperation: RunOperation | undefined;

export function configureHostedOperations(run: RunOperation) {
  runHostedOperation = run;
}

/**
 * Simulates a network request: waits, runs the handler against the mock DB
 * and returns a deep clone so callers can never mutate the store directly.
 */
export async function simulate<T>(handler: () => T | Promise<T>, ms = 320): Promise<T> {
  if (runHostedOperation) return runHostedOperation(handler);
  await delay(ms);
  return clone(await handler());
}

let counter = 0;
export function uid(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}${counter.toString(36)}`;
}

export function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new ServiceError(message);
}
