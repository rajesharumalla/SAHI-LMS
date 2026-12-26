/**
 * Where the demo records are kept in local mode.
 *
 * Browser storage (localStorage) hands each tab its own copy and updates the others a moment later, so
 * a tab can read old records just after another tab has saved. IndexedDB does not have that gap: its
 * transactions run one after another across every tab. Each save therefore names the revision it
 * started from and is refused when another tab has saved since.
 */
export interface StoredText { rev: number; text: string }

export interface LocalStore {
  /** The saved records, or null when there is nothing newer than `known`. */
  readNewer(known: number): Promise<StoredText | null>;
  /** Saves only when revision `from` is still the latest. Returns false when another tab saved first. */
  replace(from: number, next: StoredText): Promise<boolean>;
}

const STORE = 'workspace';

function openDatabase(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open('sahilms', 1);
      const giveUp = window.setTimeout(() => resolve(null), 5000);
      const settle = (db: IDBDatabase | null) => { window.clearTimeout(giveUp); resolve(db); };
      request.onupgradeneeded = () => { request.result.createObjectStore(STORE); };
      request.onsuccess = () => settle(request.result);
      request.onerror = () => settle(null);
    } catch { resolve(null); }
  });
}

/** Opens the store, or returns null where the browser does not offer one. */
export async function openLocalStore(): Promise<LocalStore | null> {
  let db = await openDatabase();
  if (!db) return null;

  // The browser may close an idle connection. The next use opens a new one.
  const begin = async (mode: IDBTransactionMode) => {
    try {
      if (db) return db.transaction(STORE, mode);
    } catch { /* The connection was closed. */ }
    db = await openDatabase();
    if (!db) throw new Error('Browser storage is unavailable.');
    return db.transaction(STORE, mode);
  };
  const finished = (tx: IDBTransaction) => new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error('The save was stopped by the browser.'));
  });

  return {
    async readNewer(known) {
      const tx = await begin('readonly');
      const done = finished(tx);
      const store = tx.objectStore(STORE);
      let found: StoredText | null = null;
      const rev = store.get('rev');
      rev.onsuccess = () => {
        const latest = Number(rev.result ?? 0);
        if (latest <= known) return;
        const text = store.get('text');
        text.onsuccess = () => { found = { rev: latest, text: text.result as string }; };
      };
      await done;
      return found;
    },
    async replace(from, next) {
      const tx = await begin('readwrite');
      const done = finished(tx);
      const store = tx.objectStore(STORE);
      let saved = false;
      const rev = store.get('rev');
      rev.onsuccess = () => {
        if (Number(rev.result ?? 0) !== from) return;
        try {
          store.put(next.text, 'text');
          store.put(next.rev, 'rev');
          saved = true;
        } catch { tx.abort(); }
      };
      await done;
      return saved;
    },
  };
}
