export const STATUSES = [
  { value: 'to-read', label: 'To read' },
  { value: 'reading', label: 'Reading' },
  { value: 'read', label: 'Finished' },
];

// Status marks read as a progression: hollow ring = not started, amber =
// in progress (the only colour, so current reads stand out), solid ink = done.
const STATUS_META = {
  'to-read': { label: 'To read', dot: 'border-[1.5px] border-stone-400 dark:border-stone-500' },
  reading: { label: 'Reading', dot: 'bg-amber-500' },
  read: { label: 'Finished', dot: 'bg-stone-800 dark:bg-stone-300' },
};

export const statusMeta = (status) => STATUS_META[status] || STATUS_META['to-read'];

export const enc = encodeURIComponent;

// API dates look like "2025-07-21T00:00:00Z": take the date part as-is so the
// day never shifts with the browser's timezone.
export function isoDate(d) {
  if (!d) return '';
  if (typeof d === 'string') return d.slice(0, 10);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const today = () => isoDate(new Date());

const dateFormat = new Intl.DateTimeFormat(undefined, {
  year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC',
});

export function prettyDate(d) {
  const s = isoDate(d);
  return s ? dateFormat.format(new Date(`${s}T00:00:00Z`)) : '';
}

export function yearOf(d) {
  const s = isoDate(d);
  return s ? Number(s.slice(0, 4)) : null;
}

export function daysBetween(start, end) {
  return Math.round((Date.parse(isoDate(end)) - Date.parse(isoDate(start))) / 86400000) + 1;
}

const compareText = (a, b) => (a || '').localeCompare(b || '', undefined, { sensitivity: 'base' });
const time = (d) => (d ? Date.parse(d) : 0);

export function sortBooks(list, by) {
  const books = [...list];
  switch (by) {
    case 'author':
      return books.sort((a, b) => compareText(a.author, b.author) || compareText(a.title, b.title));
    case 'finished':
      return books.sort((a, b) => time(b.finished_at) - time(a.finished_at) || compareText(a.title, b.title));
    case 'added':
      return books.sort((a, b) => time(b.created_at) - time(a.created_at));
    default:
      return books.sort((a, b) => compareText(a.title, b.title));
  }
}
