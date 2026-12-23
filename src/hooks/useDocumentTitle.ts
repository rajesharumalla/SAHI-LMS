import { useEffect } from 'react';

/** Sets a per-page document title, e.g. "Dashboard · SAHI LMS". */
export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · SAHI LMS` : 'SAHI LMS — Learn Today, Build Tomorrow';
  }, [title]);
}
