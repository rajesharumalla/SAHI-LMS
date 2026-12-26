/** Tells open pages that the stored data changed, whether here or in another tab. */

type Listener = (fromOtherTab: boolean) => void;

const listeners = new Set<Listener>();
let version = 0;
let queued = false;
let remote = false;

/** Several changes made in one go reach the pages as a single update. */
export function announceChange(fromOtherTab = false): void {
  remote ||= fromOtherTab;
  if (queued) return;
  queued = true;
  queueMicrotask(() => {
    const other = remote;
    queued = false;
    remote = false;
    version += 1;
    [...listeners].forEach((listener) => listener(other));
  });
}

export function subscribeToChanges(listener: Listener): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function dataVersion(): number {
  return version;
}

const problemListeners = new Set<(message: string) => void>();

/** A save did not go through. Told to the reader even where the page itself stays quiet about it. */
export function announceSaveProblem(message: string): void {
  problemListeners.forEach((listener) => listener(message));
}

export function subscribeToSaveProblems(listener: (message: string) => void): () => void {
  problemListeners.add(listener);
  return () => { problemListeners.delete(listener); };
}

let settledAt = -Infinity;

/** Called just before a page shows data that another tab changed. */
export function noteQuietUpdate(): void {
  settledAt = performance.now();
}

/** True while such an update is being drawn, so lists do not play their filter animation for it. */
export function isQuietUpdate(): boolean {
  return performance.now() - settledAt < 120;
}
