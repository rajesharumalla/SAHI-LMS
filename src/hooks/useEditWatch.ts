import { useApi } from './useApi';

/**
 * Watches the saved copy of a record while its form is open. The form itself is never touched; the
 * person decides whether to keep their entries or load the newer ones.
 */
export function useEditWatch<T extends { id: string }>(open: boolean, held: T | null, load: (id: string) => Promise<T>, fields: (record: T) => unknown) {
  const id = open && held ? held.id : null;
  const { data, error } = useApi<T | null>(() => (id ? load(id) : Promise.resolve(null)), [id]);
  const saved = data && data.id === id ? data : null;
  const newer = saved && held && JSON.stringify(fields(saved)) !== JSON.stringify(fields(held)) ? saved : null;
  return { newer, removed: Boolean(id && error) };
}
