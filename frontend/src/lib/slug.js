// URL-friendly version of a business name: "Saffron Table & Café" → "saffron-table-and-cafe".
// Keep in sync with slugify() in backend/src/qrSystem.js (the page also corrects the URL itself).
const RESERVED = new Set(['admin', 'login', 'q', 'api', 'uploads', 'assets']);

export function slugify(name) {
  let s = String(name || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
  if (!s) s = 'business';
  return RESERVED.has(s) ? `${s}-page` : s;
}

/** Public page path for a business on a card, e.g. /saffron-table/K7M3P */
export const businessPath = (name, code) => `/${slugify(name)}/${code}`;
