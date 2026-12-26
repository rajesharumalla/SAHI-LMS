/** Shared helpers for the service layer. */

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

let runLocalOperation: RunOperation = async (handler) => clone(await handler());

export function configureLocalOperations(run: RunOperation) {
  runLocalOperation = run;
}

/**
 * Runs one operation on the saved records, online or in this browser, and returns a copy so callers
 * can never change the store directly.
 */
export async function request<T>(handler: () => T | Promise<T>): Promise<T> {
  return runHostedOperation ? runHostedOperation(handler) : runLocalOperation(handler);
}

let counter = 0;
export function uid(prefix: string): string {
  counter += 1;
  // The random part keeps IDs apart when two tabs add something in the same moment.
  return `${prefix}-${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new ServiceError(message);
}
