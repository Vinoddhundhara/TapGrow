/**
 * Business data validation & normalisation.
 * Everything that reaches a public landing page passes through here, so URLs are
 * restricted to http(s) (blocks javascript:/data: links) and every field is length-capped.
 */

const CATEGORIES = [
  'restaurant', 'cafe', 'salon', 'gym', 'retail',
  'clinic', 'hotel', 'education', 'automotive', 'services',
];
const THEME_KEYS = ['auto', ...CATEGORIES];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

class ValidationError extends Error {
  constructor(errors) {
    super(Object.values(errors)[0] || 'Invalid data');
    this.errors = errors;
    this.status = 400;
  }
}

const str = (v, max) => (v === undefined || v === null ? '' : String(v)).trim().slice(0, max);

const isHttpUrl = (v) => {
  try {
    const u = new URL(v);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch { return false; }
};

// Accepts "instagram.com/x" and adds https:// — admins rarely type the scheme.
const normUrl = (v) => {
  const s = str(v, 500);
  if (!s) return '';
  return /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`;
};

/** If raw is a JSON string (multipart form fields), parse it. */
const parseMaybeJSON = (v, fallback) => {
  if (v === undefined || v === null || v === '') return fallback;
  if (typeof v !== 'string') return v;
  try { return JSON.parse(v); } catch { return fallback; }
};

/**
 * Validate a create/update payload. `partial` = only validate keys present.
 * Returns a clean object containing only known fields.
 */
function validateBusiness(raw, { partial = false } = {}) {
  const errors = {};
  const out = {};
  const has = (k) => !partial || raw[k] !== undefined;

  if (has('name')) {
    out.name = str(raw.name, 120);
    if (!out.name) errors.name = 'Business name is required';
  }
  if (has('category')) {
    out.category = str(raw.category, 40);
    if (!CATEGORIES.includes(out.category)) errors.category = 'Choose a valid category';
  }
  if (has('themeKey')) {
    out.themeKey = str(raw.themeKey, 40) || 'auto';
    if (!THEME_KEYS.includes(out.themeKey)) errors.themeKey = 'Invalid theme';
  }
  if (has('tagline')) out.tagline = str(raw.tagline, 160);
  if (has('description')) out.description = str(raw.description, 2000);
  if (has('offer')) out.offer = str(raw.offer, 240);
  if (has('address')) out.address = str(raw.address, 300);
  if (has('city')) out.city = str(raw.city, 80);

  for (const k of ['phone', 'whatsapp']) {
    if (!has(k)) continue;
    out[k] = str(raw[k], 20);
    if (out[k] && !/^\+?[0-9 ()-]{7,20}$/.test(out[k])) errors[k] = `Enter a valid ${k === 'phone' ? 'phone' : 'WhatsApp'} number`;
  }
  if (has('email')) {
    out.email = str(raw.email, 120).toLowerCase();
    if (out.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.email)) errors.email = 'Enter a valid email';
  }
  for (const k of ['website', 'mapUrl']) {
    if (!has(k)) continue;
    out[k] = normUrl(raw[k]);
    if (out[k] && !isHttpUrl(out[k])) errors[k] = 'Must be a valid http(s) link';
  }

  if (has('social')) {
    const s = parseMaybeJSON(raw.social, {}) || {};
    out.social = {};
    for (const k of ['instagram', 'facebook', 'youtube', 'googleReview']) {
      const v = normUrl(s[k]);
      if (v && !isHttpUrl(v)) errors[`social.${k}`] = `${k} must be a valid http(s) link`;
      out.social[k] = v;
    }
  }

  if (has('items')) {
    const items = parseMaybeJSON(raw.items, []);
    if (!Array.isArray(items)) errors.items = 'Invalid items';
    else {
      out.items = items.slice(0, 60)
        .map(i => ({ name: str(i?.name, 100), description: str(i?.description, 300), price: str(i?.price, 30) }))
        .filter(i => i.name);
    }
  }
  if (has('highlights')) {
    const h = parseMaybeJSON(raw.highlights, []);
    if (!Array.isArray(h)) errors.highlights = 'Invalid highlights';
    else out.highlights = h.map(x => str(x, 60)).filter(Boolean).slice(0, 30);
  }
  if (has('hours')) {
    const h = parseMaybeJSON(raw.hours, []);
    if (!Array.isArray(h)) errors.hours = 'Invalid hours';
    else {
      const time = /^([01]\d|2[0-3]):[0-5]\d$/;
      out.hours = DAYS.map(day => {
        const d = h.find(x => x?.day === day) || {};
        const row = { day, open: str(d.open, 5), close: str(d.close, 5), closed: d.closed === true || d.closed === 'true' };
        if (!row.closed && ((row.open && !time.test(row.open)) || (row.close && !time.test(row.close))))
          errors.hours = `Invalid time for ${day} (use HH:MM)`;
        return row;
      });
    }
  }

  if (Object.keys(errors).length) throw new ValidationError(errors);
  return out;
}

module.exports = { validateBusiness, ValidationError, CATEGORIES, THEME_KEYS, DAYS, isHttpUrl, parseMaybeJSON };
