import { useEffect } from 'react';

const DESCRIPTION = 'Attendance, assignments, fees, exams and reports for schools and colleges in India.';

/** Sets the page title, e.g. "Dashboard · SAHI LMS", and the description search engines show. */
export function useDocumentTitle(title?: string, description = DESCRIPTION) {
  useEffect(() => {
    document.title = title ? `${title} · SAHI LMS` : 'SAHI LMS: Smart Academic Hub of India';
    document.querySelector('meta[name="description"]')?.setAttribute('content', description);
  }, [title, description]);
}
