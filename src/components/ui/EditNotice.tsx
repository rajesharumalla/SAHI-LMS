import { tr } from '../../lib/tr';
import { Button } from './Button';

/** Shown in an open form when the same record was changed or removed somewhere else. */
export function EditNotice({ newer, removed, onLoad }: { newer: boolean; removed: boolean; onLoad: () => void }) {
  if (!newer && !removed) return null;
  return (
    <div role="status" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100">
      <p className="min-w-0 flex-1 basis-60">{removed
        ? tr('This record was removed while you were editing, so it can no longer be saved.')
        : tr('This record was changed somewhere else while you were editing. Saving now replaces those changes.')}</p>
      {!removed && <Button type="button" size="sm" variant="outline" onClick={onLoad}>{tr('Load the newer details')}</Button>}
    </div>
  );
}
