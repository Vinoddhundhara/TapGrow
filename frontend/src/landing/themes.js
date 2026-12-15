/**
 * Category-based landing page themes.
 * Each theme drives palette, typography, hero layout, item layout,
 * section order and copy — so a restaurant page and a gym page are
 * genuinely different designs, not the same template recoloured.
 */

export const CATEGORIES = [
  { key: 'restaurant', label: 'Restaurant' },
  { key: 'cafe',       label: 'Café & Bakery' },
  { key: 'salon',      label: 'Salon & Beauty' },
  { key: 'gym',        label: 'Gym & Fitness' },
  { key: 'retail',     label: 'Retail Shop' },
  { key: 'clinic',     label: 'Doctor / Clinic' },
  { key: 'hotel',      label: 'Hotel & Stay' },
  { key: 'education',  label: 'Education & Coaching' },
  { key: 'automotive', label: 'Automotive' },
  { key: 'services',   label: 'Services / Other' },
];

export const categoryLabel = (key) => CATEGORIES.find(c => c.key === key)?.label || 'Business';

// Builds the decorative background used when a business has no photos yet.
const patterns = {
  embers: c => `radial-gradient(ellipse at 20% 15%, ${c.primary}55 0%, transparent 45%), radial-gradient(ellipse at 85% 80%, ${c.accent}55 0%, transparent 50%), radial-gradient(circle at 50% 50%, #2a1a12 0%, ${c.bg} 70%)`,
  latte:  c => `radial-gradient(circle at 15% 20%, ${c.accent}66 0%, transparent 40%), radial-gradient(circle at 90% 85%, ${c.primary}33 0%, transparent 45%), linear-gradient(160deg, ${c.surface2} 0%, ${c.bg} 100%)`,
  silk:   c => `radial-gradient(ellipse at 30% 20%, ${c.accent}55 0%, transparent 50%), radial-gradient(ellipse at 75% 75%, ${c.primary}40 0%, transparent 55%), linear-gradient(135deg, ${c.surface2}, ${c.bg})`,
  grid:   c => `linear-gradient(${c.primary}14 1px, transparent 1px), linear-gradient(90deg, ${c.primary}14 1px, transparent 1px), radial-gradient(circle at 70% 30%, ${c.primary}30 0%, transparent 45%), ${c.bg}`,
  prism:  c => `radial-gradient(circle at 20% 20%, ${c.primary}33 0%, transparent 40%), radial-gradient(circle at 80% 30%, ${c.accent}33 0%, transparent 40%), radial-gradient(circle at 50% 90%, #22d3ee33 0%, transparent 45%), ${c.bg}`,
  care:   c => `radial-gradient(circle at 85% 15%, ${c.primary}2e 0%, transparent 42%), radial-gradient(circle at 10% 90%, ${c.accent}22 0%, transparent 40%), linear-gradient(180deg, ${c.surface2} 0%, ${c.bg} 100%)`,
  gilded: c => `radial-gradient(ellipse at 50% 0%, ${c.primary}40 0%, transparent 55%), repeating-linear-gradient(45deg, ${c.primary}0d 0 2px, transparent 2px 22px), linear-gradient(180deg, #0f1a33 0%, ${c.bg} 100%)`,
  chalk:  c => `radial-gradient(circle at 10% 10%, ${c.accent}33 0%, transparent 35%), radial-gradient(circle at 90% 70%, ${c.primary}2a 0%, transparent 40%), radial-gradient(${c.primary}1a 1.5px, transparent 1.5px) 0 0/22px 22px, ${c.bg}`,
  carbon: c => `linear-gradient(120deg, ${c.primary}33 0%, transparent 40%), repeating-linear-gradient(-45deg, #ffffff08 0 6px, transparent 6px 12px), ${c.bg}`,
  aura:   c => `radial-gradient(circle at 20% 25%, ${c.primary}33 0%, transparent 42%), radial-gradient(circle at 80% 70%, ${c.accent}2e 0%, transparent 45%), linear-gradient(160deg, ${c.surface2}, ${c.bg})`,
};

const font = (family, weights) => `${family.replace(/ /g, '+')}:wght@${weights}`;

const make = (t) => ({
  ...t,
  pattern: patterns[t.patternKey](t.c),
  heroDark: t.mode === 'dark' || t.hero === 'cinematic',
});

export const THEMES = {
  restaurant: make({
    key: 'restaurant', mode: 'dark',
    c: { bg: '#120d0a', surface: '#1c1410', surface2: '#271c16', text: '#f6ede4', muted: '#b9a696', primary: '#d9a35b', primaryText: '#1a120c', accent: '#c2410c', border: 'rgba(255,255,255,0.09)', heroOverlay: 'linear-gradient(180deg, rgba(18,13,10,0.35) 0%, rgba(18,13,10,0.55) 50%, #120d0a 100%)' },
    fonts: { heading: "'Playfair Display', Georgia, serif", body: "'Lato', system-ui, sans-serif", google: [font('Playfair Display', '500;600;700;800'), font('Lato', '400;700')] },
    headingWeight: 600, upper: false, radius: 6,
    hero: 'cinematic', items: 'menu', highlightStyle: 'chips', offerStyle: 'card', patternKey: 'embers',
    labels: { kicker: 'Fine Taste · Warm Welcome', aboutTitle: 'Our Story', itemsKicker: 'Crafted with love', itemsTitle: 'Our Menu', highlightsTitle: 'Why guests love us', galleryTitle: 'From Our Kitchen', cta: 'Book a Table', hoursTitle: 'Opening Hours' },
    ctaTarget: ['whatsapp', 'call', 'website', 'directions'],
    order: ['offer', 'about', 'items', 'gallery', 'highlights', 'hours', 'contact', 'review'],
  }),
  cafe: make({
    key: 'cafe', mode: 'light',
    c: { bg: '#faf5ee', surface: '#fffdf9', surface2: '#f3e8da', text: '#3b2a20', muted: '#8a7262', primary: '#8b5a3c', primaryText: '#ffffff', accent: '#d4a373', border: 'rgba(59,42,32,0.10)' },
    fonts: { heading: "'Fraunces', Georgia, serif", body: "'Nunito', system-ui, sans-serif", google: [font('Fraunces', '500;600;700'), font('Nunito', '400;600;700')] },
    headingWeight: 600, upper: false, radius: 22,
    hero: 'split', items: 'menu', highlightStyle: 'chips', offerStyle: 'card', patternKey: 'latte',
    labels: { kicker: 'Freshly brewed · Freshly baked', aboutTitle: 'About Us', itemsKicker: 'Made fresh daily', itemsTitle: 'Menu', highlightsTitle: 'What makes us special', galleryTitle: 'Moments', cta: 'Order Now', hoursTitle: 'Opening Hours' },
    ctaTarget: ['whatsapp', 'call', 'website', 'directions'],
    order: ['offer', 'items', 'about', 'gallery', 'highlights', 'hours', 'contact', 'review'],
  }),
  salon: make({
    key: 'salon', mode: 'light',
    c: { bg: '#fbf6f3', surface: '#ffffff', surface2: '#f6ebe6', text: '#3d2c2e', muted: '#9b8285', primary: '#b76e79', primaryText: '#ffffff', accent: '#d8b48a', border: 'rgba(183,110,121,0.18)' },
    fonts: { heading: "'Cormorant Garamond', Georgia, serif", body: "'Jost', system-ui, sans-serif", google: [font('Cormorant Garamond', '400;500;600;700'), font('Jost', '300;400;500;600')] },
    headingWeight: 500, upper: false, radius: 28,
    hero: 'arch', items: 'cards', highlightStyle: 'chips', offerStyle: 'card', patternKey: 'silk',
    labels: { kicker: 'Beauty · Care · Confidence', aboutTitle: 'The Experience', itemsKicker: 'Curated for you', itemsTitle: 'Our Services', highlightsTitle: 'Specialities', galleryTitle: 'Our Work', cta: 'Book Appointment', hoursTitle: 'Salon Hours' },
    ctaTarget: ['whatsapp', 'call', 'website', 'directions'],
    order: ['offer', 'about', 'items', 'gallery', 'highlights', 'hours', 'contact', 'review'],
  }),
  gym: make({
    key: 'gym', mode: 'dark',
    c: { bg: '#0a0a0b', surface: '#141416', surface2: '#1c1c20', text: '#f5f5f5', muted: '#9a9aa3', primary: '#c6ff00', primaryText: '#0a0a0b', accent: '#ff3d00', border: 'rgba(255,255,255,0.08)', heroOverlay: 'linear-gradient(90deg, rgba(10,10,11,0.92) 0%, rgba(10,10,11,0.6) 55%, rgba(10,10,11,0.25) 100%)' },
    fonts: { heading: "'Bebas Neue', Impact, sans-serif", body: "'Inter', system-ui, sans-serif", google: [font('Bebas Neue', '400'), font('Inter', '400;500;600;700;800')] },
    headingWeight: 400, upper: true, radius: 4,
    hero: 'diagonal', items: 'plans', highlightStyle: 'tiles', offerStyle: 'banner', patternKey: 'grid',
    labels: { kicker: 'Train · Transform · Triumph', aboutTitle: 'About The Gym', itemsKicker: 'Pick your plan', itemsTitle: 'Membership Plans', highlightsTitle: 'Facilities', galleryTitle: 'Inside The Gym', cta: 'Join Now', hoursTitle: 'Gym Timings' },
    ctaTarget: ['whatsapp', 'call', 'website', 'directions'],
    order: ['offer', 'highlights', 'items', 'about', 'gallery', 'hours', 'contact', 'review'],
  }),
  retail: make({
    key: 'retail', mode: 'light',
    c: { bg: '#ffffff', surface: '#f7f7f9', surface2: '#eef0ff', text: '#111827', muted: '#6b7280', primary: '#4f46e5', primaryText: '#ffffff', accent: '#f43f5e', border: 'rgba(17,24,39,0.08)' },
    fonts: { heading: "'Poppins', system-ui, sans-serif", body: "'Inter', system-ui, sans-serif", google: [font('Poppins', '500;600;700;800'), font('Inter', '400;500;600')] },
    headingWeight: 700, upper: false, radius: 18,
    hero: 'showcase', items: 'grid', highlightStyle: 'chips', offerStyle: 'banner', patternKey: 'prism',
    labels: { kicker: 'Quality you can trust', aboutTitle: 'About The Store', itemsKicker: 'Shop the collection', itemsTitle: 'Products', highlightsTitle: 'Why shop with us', galleryTitle: 'In Store', cta: 'Visit Store', hoursTitle: 'Store Hours' },
    ctaTarget: ['directions', 'whatsapp', 'call', 'website'],
    order: ['offer', 'items', 'highlights', 'about', 'gallery', 'hours', 'contact', 'review'],
  }),
  clinic: make({
    key: 'clinic', mode: 'light',
    c: { bg: '#f5fbfb', surface: '#ffffff', surface2: '#e3f3f2', text: '#0f2e3a', muted: '#5c7a85', primary: '#0e9384', primaryText: '#ffffff', accent: '#2563eb', border: 'rgba(14,147,132,0.14)' },
    fonts: { heading: "'Nunito', system-ui, sans-serif", body: "'Inter', system-ui, sans-serif", google: [font('Nunito', '600;700;800'), font('Inter', '400;500;600')] },
    headingWeight: 800, upper: false, radius: 20,
    hero: 'clean', items: 'list', highlightStyle: 'chips', offerStyle: 'card', patternKey: 'care',
    labels: { kicker: 'Your health, our priority', aboutTitle: 'About The Clinic', itemsKicker: 'How we can help', itemsTitle: 'Treatments & Services', highlightsTitle: 'Specialities', galleryTitle: 'Our Clinic', cta: 'Book Appointment', hoursTitle: 'Consultation Timings' },
    ctaTarget: ['whatsapp', 'call', 'website', 'directions'],
    order: ['offer', 'hours', 'items', 'about', 'highlights', 'contact', 'gallery', 'review'],
  }),
  hotel: make({
    key: 'hotel', mode: 'dark',
    c: { bg: '#0b1324', surface: '#111c33', surface2: '#18253f', text: '#f3efe6', muted: '#a9b1c3', primary: '#c9a45c', primaryText: '#0b1324', accent: '#e8d5a8', border: 'rgba(201,164,92,0.18)', heroOverlay: 'linear-gradient(180deg, rgba(11,19,36,0.25) 0%, rgba(11,19,36,0.5) 55%, #0b1324 100%)' },
    fonts: { heading: "'Marcellus', Georgia, serif", body: "'Montserrat', system-ui, sans-serif", google: [font('Marcellus', '400'), font('Montserrat', '300;400;500;600')] },
    headingWeight: 400, upper: false, radius: 2,
    hero: 'cinematic', items: 'rooms', highlightStyle: 'tiles', offerStyle: 'card', patternKey: 'gilded',
    labels: { kicker: 'Comfort · Elegance · Hospitality', aboutTitle: 'Welcome', itemsKicker: 'Stay with us', itemsTitle: 'Rooms & Suites', highlightsTitle: 'Amenities', galleryTitle: 'Gallery', cta: 'Book a Room', hoursTitle: 'Front Desk' },
    ctaTarget: ['whatsapp', 'call', 'website', 'directions'],
    order: ['about', 'items', 'highlights', 'gallery', 'offer', 'contact', 'hours', 'review'],
  }),
  education: make({
    key: 'education', mode: 'light',
    c: { bg: '#f8faff', surface: '#ffffff', surface2: '#e8eeff', text: '#13213c', muted: '#64748b', primary: '#2952e3', primaryText: '#ffffff', accent: '#f59e0b', border: 'rgba(41,82,227,0.12)' },
    fonts: { heading: "'Outfit', system-ui, sans-serif", body: "'Inter', system-ui, sans-serif", google: [font('Outfit', '500;600;700;800'), font('Inter', '400;500;600')] },
    headingWeight: 700, upper: false, radius: 18,
    hero: 'split', items: 'cards', highlightStyle: 'tiles', offerStyle: 'banner', patternKey: 'chalk',
    labels: { kicker: 'Learn · Grow · Succeed', aboutTitle: 'About Us', itemsKicker: 'Programs', itemsTitle: 'Courses', highlightsTitle: 'Why choose us', galleryTitle: 'Campus Life', cta: 'Enquire Now', hoursTitle: 'Office Hours' },
    ctaTarget: ['whatsapp', 'call', 'website', 'directions'],
    order: ['offer', 'about', 'items', 'highlights', 'gallery', 'hours', 'contact', 'review'],
  }),
  automotive: make({
    key: 'automotive', mode: 'dark',
    c: { bg: '#0d0f12', surface: '#16191e', surface2: '#1f232a', text: '#f1f3f5', muted: '#98a1ad', primary: '#ef4444', primaryText: '#ffffff', accent: '#f97316', border: 'rgba(255,255,255,0.08)', heroOverlay: 'linear-gradient(90deg, rgba(13,15,18,0.94) 0%, rgba(13,15,18,0.6) 55%, rgba(13,15,18,0.2) 100%)' },
    fonts: { heading: "'Oswald', Impact, sans-serif", body: "'Inter', system-ui, sans-serif", google: [font('Oswald', '500;600;700'), font('Inter', '400;500;600')] },
    headingWeight: 600, upper: true, radius: 8,
    hero: 'diagonal', items: 'list', highlightStyle: 'tiles', offerStyle: 'banner', patternKey: 'carbon',
    labels: { kicker: 'Precision · Performance · Trust', aboutTitle: 'About Us', itemsKicker: 'What we do', itemsTitle: 'Services', highlightsTitle: 'Why us', galleryTitle: 'Workshop', cta: 'Book a Service', hoursTitle: 'Workshop Hours' },
    ctaTarget: ['whatsapp', 'call', 'website', 'directions'],
    order: ['offer', 'items', 'highlights', 'about', 'gallery', 'hours', 'contact', 'review'],
  }),
  services: make({
    key: 'services', mode: 'light',
    c: { bg: '#f7f7fb', surface: '#ffffff', surface2: '#efecfb', text: '#1c1830', muted: '#6b6785', primary: '#6d4aff', primaryText: '#ffffff', accent: '#14b8a6', border: 'rgba(109,74,255,0.12)' },
    fonts: { heading: "'Plus Jakarta Sans', system-ui, sans-serif", body: "'Plus Jakarta Sans', system-ui, sans-serif", google: [font('Plus Jakarta Sans', '400;500;600;700;800')] },
    headingWeight: 800, upper: false, radius: 20,
    hero: 'split', items: 'cards', highlightStyle: 'chips', offerStyle: 'card', patternKey: 'aura',
    labels: { kicker: 'Trusted local service', aboutTitle: 'About Us', itemsKicker: 'What we offer', itemsTitle: 'Services', highlightsTitle: 'Highlights', galleryTitle: 'Our Work', cta: 'Get in Touch', hoursTitle: 'Working Hours' },
    ctaTarget: ['whatsapp', 'call', 'website', 'directions'],
    order: ['offer', 'about', 'items', 'highlights', 'gallery', 'hours', 'contact', 'review'],
  }),
};

// Default overlay for themes that didn't set one (light heroes rarely use it).
Object.values(THEMES).forEach(t => {
  if (!t.c.heroOverlay) t.c.heroOverlay = `linear-gradient(180deg, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.45) 100%)`;
});

export const THEME_OPTIONS = [{ key: 'auto', label: 'Auto (match category)' }, ...CATEGORIES.map(c => ({ key: c.key, label: `${c.label} style` }))];

export function getTheme(business = {}) {
  const k = business?.themeKey;
  if (k && k !== 'auto' && THEMES[k]) return THEMES[k];
  return THEMES[business?.category] || THEMES.services;
}

const loadedFonts = new Set();
export function loadThemeFonts(theme) {
  if (typeof document === 'undefined' || !theme?.fonts?.google?.length) return;
  const id = `tg-fonts-${theme.key}`;
  if (loadedFonts.has(id) || document.getElementById(id)) { loadedFonts.add(id); return; }
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?${theme.fonts.google.map(f => `family=${f}`).join('&')}&display=swap`;
  document.head.appendChild(link);
  loadedFonts.add(id);
}
