/** Small shared helpers used across the SAHI LMS UI. */

/** Join truthy class names. */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

/** Format a number as Indian Rupees, e.g. ₹1,23,456. */
export function formatINR(value: number, decimals = Number.isInteger(Math.round(value * 100) / 100) ? 0 : 2): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

/** Compact Indian currency, e.g. ₹4.8L or ₹1.2Cr. */
export function formatCompactINR(value: number): string {
  if (Math.abs(value) >= 1_00_00_000) return `₹${(value / 1_00_00_000).toFixed(2)}Cr`;
  if (Math.abs(value) >= 1_00_000) return `₹${(value / 1_00_000).toFixed(2)}L`;
  if (Math.abs(value) >= 1_000) return `₹${(value / 1_000).toFixed(1)}K`;
  return formatINR(value);
}

/** Format number with Indian digit grouping. */
export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-IN').format(value);
}

function asDate(input: string | number | Date): Date {
  return input instanceof Date ? input : new Date(input);
}

/** DD/MM/YYYY — the date format used everywhere in SAHI LMS. */
export function formatDate(input: string | number | Date): string {
  const d = asDate(input);
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}

/** DD/MM/YYYY, hh:mm AM/PM */
export function formatDateTime(input: string | number | Date): string {
  const d = asDate(input);
  if (Number.isNaN(d.getTime())) return '—';
  return `${formatDate(d)}, ${formatTime(d)}`;
}

/** hh:mm AM/PM */
export function formatTime(input: string | number | Date): string {
  const d = asDate(input);
  if (Number.isNaN(d.getTime())) return '—';
  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const suffix = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${String(hours).padStart(2, '0')}:${minutes} ${suffix}`;
}

/** Convert a Date to local YYYY-MM-DD (safe for calendar keys). */
export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Parse YYYY-MM-DD as a local date (avoids UTC off-by-one bugs). */
export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function isValidBirthDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && toISODate(parseISODate(value)) === value && value <= toISODate(new Date());
}

/** 24h "HH:mm" -> "hh:mm AM/PM" */
export function formatClock(time: string): string {
  const [h, m] = time.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 || 12;
  return `${String(hour).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

/** "HH:mm" in minutes since midnight. */
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

/** Academic year runs April → March. Returns e.g. "2026-27". */
export function getAcademicYear(date = new Date()): string {
  const year = date.getFullYear();
  const start = date.getMonth() >= 3 ? year : year - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

/** Current academic term label based on the Indian academic calendar. */
export function getAcademicTerm(date = new Date()): string {
  const m = date.getMonth();
  if (m >= 3 && m <= 8) return 'Term 1';
  return 'Term 2';
}

export function getInitials(name: string): string {
  return name
    .replace(/^(Dr\.|Mr\.|Ms\.|Mrs\.|Prof\.)\s*/i, '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

/** Deterministic colour for avatars based on a string. */
export function avatarColorFor(name: string): string {
  const palette = ['indigo', 'saffron', 'emerald', 'rose', 'sky', 'violet', 'amber', 'teal'];
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return palette[hash % palette.length];
}

/** Tailwind classes for the avatar colour keys. */
export const AVATAR_COLORS: Record<string, string> = {
  indigo: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200',
  saffron: 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-200',
  emerald: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200',
  rose: 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200',
  sky: 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-200',
  violet: 'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-200',
  amber: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-200',
  teal: 'bg-teal-100 text-teal-700 dark:bg-teal-500/20 dark:text-teal-200',
};

/** Gradient presets for courses. */
export const COURSE_GRADIENTS: Record<string, string> = {
  indigo: 'from-indigo-500 via-indigo-600 to-blue-600',
  sky: 'from-sky-400 via-sky-500 to-blue-600',
  violet: 'from-violet-500 via-purple-600 to-fuchsia-600',
  emerald: 'from-emerald-400 via-emerald-500 to-teal-600',
  rose: 'from-rose-400 via-rose-500 to-pink-600',
  amber: 'from-amber-400 via-orange-500 to-saffron-600',
  teal: 'from-teal-400 via-teal-500 to-cyan-600',
  orange: 'from-orange-400 via-saffron-500 to-rose-500',
};

export const COURSE_SOFT_BG: Record<string, string> = {
  indigo: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-200',
  sky: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-200',
  violet: 'bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-200',
  emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200',
  rose: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-200',
  amber: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-200',
  teal: 'bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-200',
  orange: 'bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-200',
};

export function percent(part: number, total: number): number {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

/** Validate email in forms. */
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

/** Validate an Indian mobile number (10 digits, optional +91). */
export function isValidPhone(phone: string): boolean {
  return /^(\+91[\s-]?)?[6-9]\d{9}$/.test(phone.replace(/\s/g, ''));
}

/** Human readable relative time, e.g. "2 hours ago". */
export function timeAgo(input: string | number | Date): string {
  const diff = Date.now() - asDate(input).getTime();
  const abs = Math.abs(diff);
  const mins = Math.round(abs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hr${hours > 1 ? 's' : ''} ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} day${days > 1 ? 's' : ''} ago`;
  return formatDate(input);
}

/** First day of month grid (Sunday start) for calendars. */
export function getMonthGrid(year: number, month: number): Array<{ date: Date; inMonth: boolean }> {
  const first = new Date(year, month, 1);
  const start = new Date(year, month, 1 - first.getDay());
  const cells: Array<{ date: Date; inMonth: boolean }> = [];
  for (let i = 0; i < 42; i += 1) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    cells.push({ date: d, inMonth: d.getMonth() === month });
  }
  return cells;
}

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Trigger a browser download for text/CSV content. */
export function downloadTextFile(filename: string, content: string, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** Escape text for a tiny, dependency-free mock PDF generator. */
function pdfEscape(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function pdfText(text: string): string {
  return text
    .replace(/₹/g, 'INR ')
    .replace(/[–—]/g, '-')
    .replace(/·/g, '|')
    .normalize('NFKD')
    .replace(/\p{Mark}/gu, '')
    .replace(/[^\x20-\x7E]/g, '');
}

/**
 * Builds and downloads a small valid PDF (Helvetica, A4). This is intentionally
 * lightweight — it powers the "Download receipt / PDF" buttons in the demo.
 */
export function downloadMockPdf(filename: string, title: string, lines: string[]) {
  const safeTitle = pdfEscape(pdfText(title).slice(0, 60));
  const wrapped = lines.flatMap((line) => pdfText(line).match(/.{1,86}(?:\s|$)|.{1,86}/g) ?? ['']);
  const linesPerPage = 42;
  const pageCount = Math.max(1, Math.ceil(wrapped.length / linesPerPage));
  const pageIds = Array.from({ length: pageCount }, (_, index) => 4 + 2 * index);
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageCount} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  pageIds.forEach((id, page) => {
    const contentLines = wrapped.slice(page * linesPerPage, (page + 1) * linesPerPage).map((line, row) =>
      `BT /F1 10 Tf 0.12 0.15 0.25 rg 48 ${748 - row * 16} Td (${pdfEscape(line)}) Tj ET`,
    );
    const stream = [
      'q 0.26 0.22 0.79 rg 0 812 595 30 re f Q',
      'BT /F1 12 Tf 1 1 1 rg 48 823 Td (SAHI LMS  |  School & College LMS) Tj ET',
      `BT /F1 16 Tf 0.12 0.1 0.29 rg 48 778 Td (${safeTitle}) Tj ET`,
      'q 0.98 0.49 0.09 RG 2 w 48 768 m 547 768 l S Q',
      ...contentLines,
      `BT /F1 8 Tf 0.45 0.48 0.55 rg 48 34 Td (SAHI LMS demo | Page ${page + 1} of ${pageCount}) Tj ET`,
    ].join('\n');
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${id + 1} 0 R >>`,
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    );
  });

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  objects.forEach((body, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  const blob = new Blob([pdf], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
