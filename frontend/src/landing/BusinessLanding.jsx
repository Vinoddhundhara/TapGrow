import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'framer-motion';
import {
  Phone, MessageCircle, MapPin, Star, Mail, Globe, Instagram, Facebook, Youtube,
  Clock, ChevronLeft, ChevronRight, X, Sparkles, Navigation, ArrowRight, Check,
  Tag, Share2, Stethoscope, HeartPulse, Activity, Wrench, Gauge, ShieldCheck,
  ShoppingBag, Dumbbell, Zap
} from 'lucide-react';
import { getTheme, loadThemeFonts, categoryLabel } from './themes';

// ─── Helpers ──────────────────────────────────────────────────────────────────
const isHttp = u => typeof u === 'string' && /^https?:\/\//i.test(u.trim());
const safeHref = u => (isHttp(u) ? u.trim() : null);
const safeImg = u => (typeof u === 'string' && (/^(https?:\/\/|\/|blob:)/i.test(u) || /^data:image\//i.test(u)) ? u : null);
const digits = s => String(s || '').replace(/\D/g, '');
const str = v => (v == null ? '' : String(v)).trim();
const fmtPrice = p => { const s = str(p); if (!s) return ''; return /^\d+(\.\d+)?$/.test(s) ? `₹${s}` : s; };

const DAY_IDX = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY_FULL = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
const toMin = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(str(t)); return m ? (+m[1]) * 60 + (+m[2]) : null; };
const fmt12 = t => {
  const m = toMin(t); if (m == null) return str(t);
  let hh = Math.floor(m / 60) % 24; const mm = m % 60; const ap = hh >= 12 ? 'PM' : 'AM'; hh = hh % 12 || 12;
  return `${hh}:${String(mm).padStart(2, '0')} ${ap}`;
};
function openStatus(hours, now = new Date()) {
  if (!Array.isArray(hours) || !hours.length) return null;
  const h = hours.find(x => x?.day === DAY_IDX[now.getDay()]);
  if (!h) return null;
  if (h.closed) return { open: false, label: 'Closed today', today: h };
  const o = toMin(h.open), c = toMin(h.close);
  if (o == null || c == null) return null;
  const n = now.getHours() * 60 + now.getMinutes();
  const open = c > o ? n >= o && n < c : (n >= o || n < c);
  if (open) return { open: true, label: `Open now · until ${fmt12(h.close)}`, today: h };
  return { open: false, label: n < o ? `Closed · opens ${fmt12(h.open)}` : 'Closed now', today: h };
}
const splitFeatures = d => str(d).split(/\n|•|;|,/).map(s => s.trim()).filter(Boolean).slice(0, 6);
const EASE = [0.22, 1, 0.36, 1];

// ─── Context ──────────────────────────────────────────────────────────────────
const Ctx = createContext(null);
const useL = () => useContext(Ctx);

function useContainerWidth(ref, initial) {
  const [w, setW] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    setW(el.getBoundingClientRect().width);
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

function useSlider(n, ms = 6000) {
  const [i, setI] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (n < 2 || reduce) return;
    const id = setInterval(() => setI(v => (v + 1) % n), ms);
    return () => clearInterval(id);
  }, [n, ms, reduce]);
  return [n ? Math.min(i, n - 1) : 0, setI];
}

// ─── Primitives ───────────────────────────────────────────────────────────────
function headingStyle(t, size, extra = {}) {
  return {
    fontFamily: t.fonts.heading, fontWeight: t.headingWeight, fontSize: size,
    textTransform: t.upper ? 'uppercase' : 'none', letterSpacing: t.upper ? '0.02em' : '-0.01em',
    lineHeight: t.upper ? 0.98 : 1.08, margin: 0, ...extra,
  };
}

function Reveal({ children, delay = 0, y = 26, style, as = 'div' }) {
  const M = motion[as] || motion.div;
  return (
    <M initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.7, delay, ease: EASE }} style={style}>
      {children}
    </M>
  );
}

function Section({ id, children, bg, tight }) {
  const { wide } = useL();
  return (
    <section id={id} style={{ background: bg, padding: wide ? (tight ? '56px 48px' : '96px 48px') : (tight ? '36px 20px' : '64px 20px') }}>
      <div style={{ maxWidth: 1140, margin: '0 auto' }}>{children}</div>
    </section>
  );
}

function SectionHead({ kicker, title, align = 'center' }) {
  const { t, wide } = useL();
  return (
    <Reveal style={{ textAlign: align, marginBottom: wide ? 44 : 30 }}>
      {kicker && (
        <p style={{ color: t.c.primary, letterSpacing: '0.24em', textTransform: 'uppercase', fontSize: 11.5, fontWeight: 600, margin: '0 0 12px', display: 'inline-flex', alignItems: 'center', gap: 10 }}>
          <span style={{ width: 22, height: 1, background: t.c.primary, display: 'inline-block' }} />
          {kicker}
          {align === 'center' && <span style={{ width: 22, height: 1, background: t.c.primary, display: 'inline-block' }} />}
        </p>
      )}
      <h2 style={headingStyle(t, wide ? (t.upper ? 64 : 46) : (t.upper ? 44 : 34), { color: t.c.text })}>{title}</h2>
    </Reveal>
  );
}

function Btn({ href, children, variant = 'primary', icon: Icon, onDark, small, newTab = true }) {
  const { t } = useL();
  if (!href) return null;
  const base = {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 9,
    padding: small ? '10px 18px' : '14px 26px', borderRadius: Math.max(t.radius, 4) >= 20 ? 999 : t.radius,
    fontWeight: 600, fontSize: small ? 13.5 : 15, textDecoration: 'none', whiteSpace: 'nowrap',
    letterSpacing: t.upper ? '0.06em' : '0.01em', textTransform: t.upper ? 'uppercase' : 'none',
    fontFamily: t.fonts.body, cursor: 'pointer',
  };
  const styles = {
    primary: { ...base, background: t.c.primary, color: t.c.primaryText, boxShadow: `0 10px 30px -10px ${t.c.primary}` },
    ghost: { ...base, background: 'transparent', color: onDark ? '#fff' : t.c.text, border: `1.5px solid ${onDark ? 'rgba(255,255,255,0.45)' : t.c.border}` },
  };
  const external = /^https?:/i.test(href);
  return (
    <motion.a href={href} target={external && newTab ? '_blank' : undefined} rel={external ? 'noopener noreferrer' : undefined}
      whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.97 }} transition={{ type: 'spring', stiffness: 400, damping: 25 }}
      style={styles[variant]}>
      {Icon && <Icon size={small ? 15 : 17} />}{children}
    </motion.a>
  );
}

function LogoMark({ size = 72, ring }) {
  const { t, biz } = useL();
  const logo = safeImg(biz.logo);
  const initial = str(biz.name)[0]?.toUpperCase() || '★';
  return (
    <div style={{
      width: size, height: size, borderRadius: t.radius >= 20 ? '30%' : Math.max(t.radius, 6), overflow: 'hidden', flexShrink: 0,
      background: logo ? '#fff' : `linear-gradient(135deg, ${t.c.primary}, ${t.c.accent})`,
      border: ring ? `3px solid ${ring}` : 'none', boxShadow: '0 12px 35px -12px rgba(0,0,0,0.45)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      {logo
        ? <img src={logo} alt={`${str(biz.name)} logo`} width={size} height={size} decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        : <span style={{ ...headingStyle(t, size * 0.46), color: t.c.primaryText }}>{initial}</span>}
    </div>
  );
}

function HeroCTAs({ onDark, center }) {
  const { actions, t } = useL();
  const secondary = actions.primary?.key !== 'call' ? actions.call : actions.directions;
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: center ? 'center' : 'flex-start', marginTop: 28 }}>
      {actions.primary && <Btn href={actions.primary.href} icon={actions.primary.icon}>{t.labels.cta}</Btn>}
      {secondary && <Btn href={secondary.href} icon={secondary.icon} variant="ghost" onDark={onDark}>{secondary.label}</Btn>}
    </div>
  );
}

function StatusPill({ onDark }) {
  const { status } = useL();
  if (!status) return null;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 8, padding: '7px 14px', borderRadius: 999, fontSize: 12.5, fontWeight: 600,
      background: onDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.04)', color: onDark ? '#fff' : 'inherit',
      border: `1px solid ${onDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.06)'}`, backdropFilter: 'blur(8px)',
    }}>
      <span style={{ width: 8, height: 8, borderRadius: 99, background: status.open ? '#22c55e' : '#ef4444', boxShadow: `0 0 0 4px ${status.open ? '#22c55e33' : '#ef444433'}` }} />
      {status.label}
    </span>
  );
}

function SlideImg({ src, eager, kenBurns = true, style }) {
  return (
    <motion.img key={src} src={src} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async"
      initial={{ opacity: 0, scale: kenBurns ? 1.12 : 1.02 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
      transition={{ opacity: { duration: 1.3, ease: 'easeInOut' }, scale: { duration: kenBurns ? 9 : 1.3, ease: 'linear' } }}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', ...style }} />
  );
}

function Dots({ n, i, setI, onDark }) {
  const { t } = useL();
  if (n < 2) return null;
  return (
    <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
      {Array.from({ length: n }, (_, k) => (
        <button key={k} aria-label={`Show slide ${k + 1}`} onClick={() => setI(k)}
          style={{ width: k === i ? 26 : 8, height: 8, borderRadius: 99, border: 'none', padding: 0, cursor: 'pointer', transition: 'all .4s', background: k === i ? t.c.primary : (onDark ? 'rgba(255,255,255,0.45)' : `${t.c.text}33`) }} />
      ))}
    </div>
  );
}

// ─── Heroes ───────────────────────────────────────────────────────────────────
function HeroCinematic() {
  const { t, biz, wide, embedded, imgs, catLabel } = useL();
  const slides = imgs.slice(0, 5);
  const [i, setI] = useSlider(slides.length, 6500);
  return (
    <header style={{ position: 'relative', minHeight: embedded ? 660 : '100svh', overflow: 'hidden', display: 'flex', alignItems: 'flex-end', background: t.c.bg }}>
      <div style={{ position: 'absolute', inset: 0 }}>
        {slides.length
          ? <AnimatePresence initial={false}><SlideImg src={slides[i]} eager={i === 0} /></AnimatePresence>
          : <div style={{ position: 'absolute', inset: 0, background: t.pattern }} />}
        <div style={{ position: 'absolute', inset: 0, background: t.c.heroOverlay }} />
      </div>
      <div style={{ position: 'relative', width: '100%', maxWidth: 980, margin: '0 auto', padding: wide ? '140px 48px 72px' : '120px 22px 52px', textAlign: 'center', color: '#fff' }}>
        <motion.div initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, ease: EASE }} style={{ display: 'flex', justifyContent: 'center', marginBottom: 22 }}>
          <LogoMark size={wide ? 88 : 74} ring="rgba(255,255,255,0.35)" />
        </motion.div>
        <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.7 }}
          style={{ color: t.c.primary, letterSpacing: '0.32em', textTransform: 'uppercase', fontSize: 11.5, fontWeight: 600, margin: '0 0 16px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <span style={{ width: 30, height: 1, background: t.c.primary }} />{catLabel}<span style={{ width: 30, height: 1, background: t.c.primary }} />
        </motion.p>
        <motion.h1 initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25, duration: 0.9, ease: EASE }}
          style={headingStyle(t, wide ? 84 : 48, { color: '#fff', textShadow: '0 4px 30px rgba(0,0,0,0.35)' })}>
          {str(biz.name) || 'Your Business'}
        </motion.h1>
        {str(biz.tagline) && (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 0.9 }} transition={{ delay: 0.45, duration: 0.9 }}
            style={{ fontFamily: t.fonts.heading, fontStyle: 'italic', fontSize: wide ? 24 : 19, margin: '18px auto 0', maxWidth: 640, color: t.c.text, opacity: 0.92 }}>
            {biz.tagline}
          </motion.p>
        )}
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6, duration: 0.7 }}>
          <div style={{ marginTop: 22, display: 'flex', justifyContent: 'center' }}><StatusPill onDark /></div>
          <HeroCTAs onDark center />
        </motion.div>
        <div style={{ marginTop: 36 }}><Dots n={slides.length} i={i} setI={setI} onDark /></div>
      </div>
    </header>
  );
}

function HeroSplit() {
  const { t, biz, wide, imgs, catLabel } = useL();
  const slides = imgs.slice(0, 5);
  const [i, setI] = useSlider(slides.length, 5500);
  return (
    <header style={{ position: 'relative', overflow: 'hidden', background: t.pattern }}>
      <div style={{ maxWidth: 1140, margin: '0 auto', padding: wide ? '120px 48px 90px' : '92px 20px 48px', display: 'grid', gridTemplateColumns: wide ? '1.05fr 1fr' : '1fr', gap: wide ? 64 : 36, alignItems: 'center' }}>
        <div style={{ order: wide ? 0 : 1 }}>
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 22 }}>
            <LogoMark size={56} />
            <span style={{ padding: '7px 14px', borderRadius: 999, background: t.c.surface, border: `1px solid ${t.c.border}`, fontSize: 12.5, fontWeight: 600, color: t.c.primary }}>{catLabel}</span>
          </motion.div>
          <motion.h1 initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1, duration: 0.85, ease: EASE }}
            style={headingStyle(t, wide ? 68 : 44, { color: t.c.text })}>
            {str(biz.name) || 'Your Business'}
          </motion.h1>
          {str(biz.tagline) && (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3, duration: 0.8 }}
              style={{ fontSize: wide ? 20 : 17, lineHeight: 1.55, color: t.c.muted, margin: '18px 0 0', maxWidth: 520 }}>
              {biz.tagline}
            </motion.p>
          )}
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }}>
            <HeroCTAs />
            <div style={{ marginTop: 22, display: 'flex', flexWrap: 'wrap', gap: 10, color: t.c.text }}>
              <StatusPill />
              {str(biz.city) && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: t.c.muted }}><MapPin size={14} />{biz.city}</span>}
            </div>
          </motion.div>
        </div>
        <motion.div initial={{ opacity: 0, scale: 0.94, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: 1, ease: EASE }}
          style={{ position: 'relative', order: wide ? 1 : 0 }}>
          <div style={{ position: 'relative', aspectRatio: wide ? '4 / 5' : '4 / 3.4', borderRadius: Math.max(t.radius + 10, 18), overflow: 'hidden', boxShadow: '0 40px 80px -30px rgba(0,0,0,0.35)', background: `linear-gradient(135deg, ${t.c.primary}, ${t.c.accent})` }}>
            {slides.length
              ? <AnimatePresence initial={false}><SlideImg src={slides[i]} eager={i === 0} kenBurns={false} /></AnimatePresence>
              : <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><LogoMark size={120} ring="rgba(255,255,255,0.5)" /></div>}
          </div>
          {slides.length > 1 && <div style={{ position: 'absolute', left: 0, right: 0, bottom: 16 }}><Dots n={slides.length} i={i} setI={setI} onDark /></div>}
          {wide && str(biz.offer) && (
            <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.8 }}
              style={{ position: 'absolute', left: -34, bottom: 46, maxWidth: 240, padding: '14px 18px', borderRadius: 16, background: t.c.surface, boxShadow: '0 20px 50px -20px rgba(0,0,0,0.35)', border: `1px solid ${t.c.border}`, fontSize: 13.5, fontWeight: 600, color: t.c.text, display: 'flex', gap: 10 }}>
              <Sparkles size={18} color={t.c.primary} style={{ flexShrink: 0 }} />{biz.offer}
            </motion.div>
          )}
        </motion.div>
      </div>
    </header>
  );
}

function HeroArch() {
  const { t, biz, wide, imgs, catLabel } = useL();
  const slides = imgs.slice(0, 5);
  const [i] = useSlider(slides.length, 5000);
  const archW = wide ? 400 : 280;
  return (
    <header style={{ position: 'relative', overflow: 'hidden', background: t.pattern }}>
      <div style={{ maxWidth: 1140, margin: '0 auto', padding: wide ? '120px 48px 96px' : '92px 22px 56px', display: 'grid', gridTemplateColumns: wide ? '1fr 1fr' : '1fr', gap: wide ? 70 : 40, alignItems: 'center', textAlign: wide ? 'left' : 'center' }}>
        <div>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }} style={{ display: 'flex', justifyContent: wide ? 'flex-start' : 'center', marginBottom: 20 }}>
            <LogoMark size={64} />
          </motion.div>
          <motion.p initial={{ opacity: 0, letterSpacing: '0.1em' }} animate={{ opacity: 1, letterSpacing: '0.34em' }} transition={{ duration: 1.2 }}
            style={{ textTransform: 'uppercase', fontSize: 11.5, color: t.c.primary, fontWeight: 500, margin: '0 0 16px' }}>{catLabel}</motion.p>
          <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 1, ease: EASE }}
            style={headingStyle(t, wide ? 80 : 52, { color: t.c.text, fontWeight: 500 })}>
            {str(biz.name) || 'Your Salon'}
          </motion.h1>
          <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.5, duration: 0.9, ease: EASE }}
            style={{ height: 1, width: 110, background: `linear-gradient(90deg, ${t.c.accent}, ${t.c.primary})`, margin: wide ? '24px 0' : '24px auto', transformOrigin: wide ? 'left' : 'center' }} />
          {str(biz.tagline) && (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.55, duration: 0.9 }}
              style={{ fontFamily: t.fonts.heading, fontStyle: 'italic', fontSize: wide ? 26 : 21, color: t.c.muted, margin: 0, lineHeight: 1.4 }}>
              {biz.tagline}
            </motion.p>
          )}
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }}>
            <HeroCTAs center={!wide} />
            <div style={{ marginTop: 20, display: 'flex', justifyContent: wide ? 'flex-start' : 'center' }}><StatusPill /></div>
          </motion.div>
        </div>
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 1.1, ease: EASE }}
          style={{ position: 'relative', width: archW, maxWidth: '100%', margin: '0 auto' }}>
          <div style={{ position: 'absolute', inset: 0, transform: 'translate(16px, 16px)', borderRadius: '999px 999px 26px 26px', border: `1px solid ${t.c.accent}` }} />
          <div style={{ position: 'relative', aspectRatio: '3 / 4.1', borderRadius: '999px 999px 26px 26px', overflow: 'hidden', background: `linear-gradient(160deg, ${t.c.accent}, ${t.c.primary})`, boxShadow: '0 40px 80px -35px rgba(120,60,70,0.55)' }}>
            {slides.length
              ? <AnimatePresence initial={false}><SlideImg src={slides[i]} eager={i === 0} /></AnimatePresence>
              : <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Sparkles size={64} color="#fff" strokeWidth={1} /></div>}
          </div>
          <motion.div initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.9, type: 'spring' }}
            style={{ position: 'absolute', top: '12%', left: -18, width: 54, height: 54, borderRadius: 99, background: t.c.surface, boxShadow: '0 12px 30px -10px rgba(0,0,0,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Sparkles size={22} color={t.c.primary} />
          </motion.div>
        </motion.div>
      </div>
    </header>
  );
}

function HeroDiagonal() {
  const { t, biz, wide, embedded, imgs, catLabel } = useL();
  const slides = imgs.slice(0, 5);
  const [i, setI] = useSlider(slides.length, 5000);
  const words = (str(biz.name) || 'Your Gym').split(/\s+/);
  const last = words.length > 1 ? words.pop() : null;
  const imgLayer = (
    <>
      {slides.length
        ? <AnimatePresence initial={false}><SlideImg src={slides[i]} eager={i === 0} kenBurns={false} style={{ filter: 'grayscale(0.25) contrast(1.1)' }} /></AnimatePresence>
        : <div style={{ position: 'absolute', inset: 0, background: t.pattern, backgroundSize: '40px 40px, 40px 40px, auto, auto' }} />}
    </>
  );
  return (
    <header style={{ position: 'relative', minHeight: embedded ? 640 : (wide ? '92svh' : '88svh'), overflow: 'hidden', background: t.c.bg, display: 'flex', alignItems: 'center' }}>
      <div style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: wide ? '62%' : '100%', clipPath: wide ? 'polygon(22% 0, 100% 0, 100% 100%, 0 100%)' : 'polygon(0 0, 100% 0, 100% 86%, 0 100%)', overflow: 'hidden' }}>
        {imgLayer}
        <div style={{ position: 'absolute', inset: 0, background: wide ? 'linear-gradient(90deg, rgba(0,0,0,0.55), rgba(0,0,0,0.1))' : t.c.heroOverlay }} />
      </div>
      <motion.div initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.9, ease: EASE }}
        style={{ position: 'absolute', left: wide ? '37%' : 'auto', right: wide ? 'auto' : 26, top: 0, bottom: 0, width: 6, background: t.c.primary, transform: 'skewX(-12deg)', transformOrigin: 'top', boxShadow: `0 0 30px ${t.c.primary}`, opacity: wide ? 1 : 0.85 }} />
      <div style={{ position: 'relative', width: '100%', maxWidth: 1140, margin: '0 auto', padding: wide ? '120px 48px 90px' : '110px 22px 90px', color: '#fff' }}>
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6 }} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
          <LogoMark size={50} />
          <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: '0.24em', textTransform: 'uppercase', color: t.c.primary }}>{catLabel}</span>
        </motion.div>
        <motion.h1 initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1, duration: 0.8, ease: EASE }}
          style={headingStyle(t, wide ? 120 : 76, { color: '#fff', maxWidth: wide ? 620 : '100%' })}>
          {words.join(' ')}{last && <><br /><span style={{ color: t.c.primary }}>{last}</span></>}
        </motion.h1>
        {str(biz.tagline) && (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 0.85 }} transition={{ delay: 0.35 }}
            style={{ fontSize: wide ? 19 : 16, maxWidth: 460, margin: '18px 0 0', lineHeight: 1.5, fontWeight: 500 }}>{biz.tagline}</motion.p>
        )}
        {(biz.highlights || []).filter(Boolean).length > 0 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 22, maxWidth: 520 }}>
            {biz.highlights.filter(Boolean).slice(0, 3).map(h => (
              <span key={h} style={{ padding: '6px 12px', border: `1px solid ${t.c.primary}66`, color: t.c.primary, fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', background: 'rgba(0,0,0,0.35)' }}>{h}</span>
            ))}
          </motion.div>
        )}
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.55 }}>
          <HeroCTAs onDark />
          <div style={{ marginTop: 20 }}><StatusPill onDark /></div>
        </motion.div>
        <div style={{ marginTop: 28, display: 'flex' }}><Dots n={slides.length} i={i} setI={setI} onDark /></div>
      </div>
    </header>
  );
}

function HeroShowcase() {
  const { t, biz, wide, imgs, catLabel } = useL();
  const tiles = imgs.slice(0, 4);
  const itemTiles = (biz.items || []).filter(x => str(x?.name)).slice(0, 4);
  const hues = [t.c.primary, t.c.accent, '#0ea5e9', '#f59e0b'];
  return (
    <header style={{ position: 'relative', overflow: 'hidden', background: t.pattern }}>
      <div style={{ maxWidth: 1140, margin: '0 auto', padding: wide ? '120px 48px 80px' : '92px 20px 44px', display: 'grid', gridTemplateColumns: wide ? '1fr 1.1fr' : '1fr', gap: wide ? 56 : 32, alignItems: 'center' }}>
        <div>
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 22 }}>
            <LogoMark size={52} />
            <span style={{ fontSize: 13, fontWeight: 600, color: t.c.muted }}>{catLabel}</span>
          </motion.div>
          {str(biz.offer) && (
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.1 }}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 14px', borderRadius: 999, background: `${t.c.accent}18`, color: t.c.accent, fontSize: 13, fontWeight: 700, marginBottom: 18 }}>
              <Tag size={14} />{biz.offer}
            </motion.div>
          )}
          <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12, duration: 0.8, ease: EASE }}
            style={headingStyle(t, wide ? 64 : 42, { color: t.c.text, letterSpacing: '-0.03em' })}>
            {str(biz.name) || 'Your Store'}
          </motion.h1>
          {str(biz.tagline) && <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} style={{ fontSize: wide ? 19 : 16.5, color: t.c.muted, margin: '16px 0 0', lineHeight: 1.55, maxWidth: 480 }}>{biz.tagline}</motion.p>}
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
            <HeroCTAs />
            <div style={{ marginTop: 20 }}><StatusPill /></div>
          </motion.div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: wide ? '210px 210px' : '150px 150px', gap: wide ? 16 : 10 }}>
          {[0, 1, 2, 3].map(k => {
            const src = tiles[k];
            const item = itemTiles[k];
            const span = k === 0 ? { gridRow: 'span 2' } : {};
            if (k === 3 && !src && !item) return null;
            return (
              <motion.div key={k} initial={{ opacity: 0, y: 30, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.15 + k * 0.1, duration: 0.8, ease: EASE }}
                whileHover={{ y: -4 }}
                style={{ ...span, position: 'relative', borderRadius: t.radius + 4, overflow: 'hidden', background: src ? t.c.surface : `linear-gradient(140deg, ${hues[k]}, ${hues[(k + 1) % 4]}cc)`, boxShadow: '0 24px 50px -28px rgba(17,24,39,0.45)' }}>
                {src
                  ? <img src={src} alt="" loading={k === 0 ? 'eager' : 'lazy'} decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  : (
                    <div style={{ position: 'absolute', inset: 0, padding: 18, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', color: '#fff' }}>
                      {k === 0 && !item && <ShoppingBag size={48} strokeWidth={1.3} style={{ marginBottom: 'auto', opacity: 0.9 }} />}
                      {item && <><span style={{ fontWeight: 700, fontSize: 16 }}>{item.name}</span>{fmtPrice(item.price) && <span style={{ fontSize: 13, opacity: 0.9 }}>{fmtPrice(item.price)}</span>}</>}
                    </div>
                  )}
              </motion.div>
            );
          })}
        </div>
      </div>
    </header>
  );
}

function HeroClean() {
  const { t, biz, wide, imgs, catLabel, status } = useL();
  const slides = imgs.slice(0, 5);
  const [i] = useSlider(slides.length, 6000);
  const today = status?.today;
  return (
    <header style={{ position: 'relative', overflow: 'hidden', background: t.pattern }}>
      <div style={{ maxWidth: 1140, margin: '0 auto', padding: wide ? '120px 48px 80px' : '90px 20px 44px', display: 'grid', gridTemplateColumns: wide && slides.length ? '1.1fr 1fr' : '1fr', gap: wide ? 56 : 30, alignItems: 'center' }}>
        <div style={{ textAlign: wide && slides.length ? 'left' : 'center' }}>
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'flex', justifyContent: wide && slides.length ? 'flex-start' : 'center', marginBottom: 20 }}>
            <LogoMark size={wide ? 80 : 72} ring="#fff" />
          </motion.div>
          <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '6px 13px', borderRadius: 999, background: `${t.c.primary}14`, color: t.c.primary, fontSize: 12.5, fontWeight: 700 }}>
            <ShieldCheck size={14} />{catLabel}
          </motion.span>
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.7, ease: EASE }}
            style={headingStyle(t, wide ? 58 : 38, { color: t.c.text, margin: '16px 0 0' })}>
            {str(biz.name) || 'Your Clinic'}
          </motion.h1>
          {str(biz.tagline) && <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} style={{ fontSize: wide ? 19 : 16, color: t.c.muted, margin: '14px auto 0', lineHeight: 1.55, maxWidth: 520, marginLeft: wide && slides.length ? 0 : 'auto' }}>{biz.tagline}</motion.p>}
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
            <HeroCTAs center={!(wide && slides.length)} />
          </motion.div>
          {(status || str(biz.city)) && (
            <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.55 }}
              style={{ marginTop: 26, display: 'grid', gridTemplateColumns: status && str(biz.city) ? '1fr 1fr' : '1fr', gap: 10, maxWidth: 460, marginLeft: wide && slides.length ? 0 : 'auto', marginRight: wide && slides.length ? 0 : 'auto' }}>
              {status && (
                <div style={{ padding: '14px 16px', borderRadius: 16, background: t.c.surface, border: `1px solid ${t.c.border}`, textAlign: 'left' }}>
                  <p style={{ margin: 0, fontSize: 12, color: t.c.muted, display: 'flex', alignItems: 'center', gap: 6 }}><Clock size={13} />Today</p>
                  <p style={{ margin: '4px 0 0', fontWeight: 700, fontSize: 14, color: status.open ? '#059669' : '#dc2626' }}>{status.open ? 'Open now' : 'Closed'}</p>
                  {today && !today.closed && <p style={{ margin: '2px 0 0', fontSize: 12.5, color: t.c.muted }}>{fmt12(today.open)} – {fmt12(today.close)}</p>}
                </div>
              )}
              {str(biz.city) && (
                <div style={{ padding: '14px 16px', borderRadius: 16, background: t.c.surface, border: `1px solid ${t.c.border}`, textAlign: 'left' }}>
                  <p style={{ margin: 0, fontSize: 12, color: t.c.muted, display: 'flex', alignItems: 'center', gap: 6 }}><MapPin size={13} />Location</p>
                  <p style={{ margin: '4px 0 0', fontWeight: 700, fontSize: 14, color: t.c.text }}>{biz.city}</p>
                </div>
              )}
            </motion.div>
          )}
        </div>
        {slides.length > 0 && (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.9, ease: EASE }}
            style={{ position: 'relative', aspectRatio: wide ? '1 / 1.05' : '4 / 3', borderRadius: 32, overflow: 'hidden', boxShadow: `0 40px 80px -40px ${t.c.primary}`, border: '6px solid #fff' }}>
            <AnimatePresence initial={false}><SlideImg src={slides[i]} eager={i === 0} kenBurns={false} /></AnimatePresence>
          </motion.div>
        )}
      </div>
    </header>
  );
}

const HEROES = { cinematic: HeroCinematic, split: HeroSplit, arch: HeroArch, diagonal: HeroDiagonal, showcase: HeroShowcase, clean: HeroClean };

// ─── Top bar ──────────────────────────────────────────────────────────────────
function TopBar() {
  const { t, biz, wide, embedded, shareUrl, actions } = useL();
  const [copied, setCopied] = useState(false);
  const onDark = t.heroDark || t.hero === 'diagonal';
  const share = async () => {
    const url = shareUrl || (typeof window !== 'undefined' ? window.location.href : '');
    try {
      if (navigator.share) await navigator.share({ title: str(biz.name), url });
      else { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2200); }
    } catch { /* user cancelled */ }
  };
  return (
    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 20, padding: wide ? '22px 48px' : '16px 18px' }}>
      <div style={{ maxWidth: 1140, margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: onDark ? '#fff' : t.c.text }}>
        <span style={{ fontFamily: t.fonts.heading, fontWeight: t.headingWeight, fontSize: wide ? 20 : 16, textTransform: t.upper ? 'uppercase' : 'none', letterSpacing: t.upper ? '0.06em' : 0, opacity: wide ? 1 : 0 }}>
          {str(biz.name)}
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {wide && <Btn href={actions.primary?.href} small>{t.labels.cta}</Btn>}
          {!embedded && (
            <motion.button whileTap={{ scale: 0.9 }} onClick={share} aria-label="Share this page"
              style={{ position: 'relative', width: 42, height: 42, borderRadius: 999, border: `1px solid ${onDark ? 'rgba(255,255,255,0.25)' : t.c.border}`, background: onDark ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.7)', backdropFilter: 'blur(10px)', color: 'inherit', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
              <Share2 size={17} />
              <AnimatePresence>{copied && (
                <motion.span initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                  style={{ position: 'absolute', top: 48, right: 0, whiteSpace: 'nowrap', fontSize: 12, padding: '5px 10px', borderRadius: 99, background: '#111', color: '#fff' }}>Link copied</motion.span>
              )}</AnimatePresence>
            </motion.button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Sections ─────────────────────────────────────────────────────────────────
function OfferSection() {
  const { t, biz, wide } = useL();
  if (!str(biz.offer)) return null;
  if (t.hero === 'showcase' || (t.hero === 'split' && wide)) return null; // already shown in hero
  if (t.offerStyle === 'banner') {
    return (
      <div style={{ background: t.c.primary, color: t.c.primaryText, overflow: 'hidden' }}>
        <Reveal y={0} style={{ maxWidth: 1140, margin: '0 auto', padding: wide ? '20px 48px' : '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, textAlign: 'center' }}>
          <Zap size={20} style={{ flexShrink: 0 }} />
          <span style={{ fontFamily: t.fonts.heading, fontSize: t.upper ? (wide ? 30 : 24) : (wide ? 20 : 17), fontWeight: t.upper ? t.headingWeight : 700, textTransform: t.upper ? 'uppercase' : 'none', letterSpacing: t.upper ? '0.04em' : 0 }}>{biz.offer}</span>
        </Reveal>
      </div>
    );
  }
  return (
    <Section tight bg={t.c.bg}>
      <Reveal>
        <div style={{ position: 'relative', overflow: 'hidden', borderRadius: Math.max(t.radius, 14), padding: wide ? '28px 36px' : '22px 22px', background: `linear-gradient(120deg, ${t.c.primary}22, ${t.c.accent}22)`, border: `1px solid ${t.c.primary}40`, display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 48, height: 48, borderRadius: 14, background: t.c.primary, color: t.c.primaryText, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Sparkles size={22} /></div>
          <div>
            <p style={{ margin: 0, fontSize: 11.5, fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase', color: t.c.primary }}>Special Offer</p>
            <p style={{ margin: '4px 0 0', fontFamily: t.fonts.heading, fontSize: wide ? 24 : 19, fontWeight: t.headingWeight, color: t.c.text, lineHeight: 1.3 }}>{biz.offer}</p>
          </div>
        </div>
      </Reveal>
    </Section>
  );
}

function AboutSection() {
  const { t, biz, wide, imgs } = useL();
  if (!str(biz.description)) return null;
  const side = imgs[1] || imgs[0];
  const dark = t.mode === 'dark';
  return (
    <Section bg={dark ? t.c.bg : t.c.surface}>
      <div style={{ display: 'grid', gridTemplateColumns: wide && side ? '1fr 1fr' : '1fr', gap: wide ? 64 : 32, alignItems: 'center' }}>
        <div style={{ textAlign: wide && side ? 'left' : (wide ? 'center' : 'left') }}>
          <SectionHead kicker={t.labels.kicker} title={t.labels.aboutTitle} align={wide && side ? 'left' : (wide ? 'center' : 'left')} />
          <Reveal delay={0.1}>
            <p style={{ fontSize: wide ? 18 : 16, lineHeight: 1.85, color: t.c.muted, whiteSpace: 'pre-line', margin: 0, maxWidth: wide && !side ? 760 : 'none', marginLeft: wide && !side ? 'auto' : 0, marginRight: wide && !side ? 'auto' : 0 }}>
              {biz.description}
            </p>
          </Reveal>
        </div>
        {side && (
          <Reveal delay={0.15}>
            <div style={{ position: 'relative', aspectRatio: '4 / 3.2', borderRadius: t.radius + 6, overflow: 'hidden', boxShadow: '0 40px 70px -40px rgba(0,0,0,0.5)' }}>
              <motion.img src={side} alt="" loading="lazy" decoding="async" whileHover={{ scale: 1.05 }} transition={{ duration: 0.8 }} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>
          </Reveal>
        )}
      </div>
    </Section>
  );
}

const ITEM_ICONS = { clinic: [Stethoscope, HeartPulse, Activity, ShieldCheck], automotive: [Wrench, Gauge, ShieldCheck, Zap] };

function ItemsMenu({ items }) {
  const { t, wide } = useL();
  return (
    <div style={{ display: 'grid', gridTemplateColumns: wide ? '1fr 1fr' : '1fr', gap: wide ? '34px 64px' : '26px' }}>
      {items.map((it, k) => (
        <Reveal key={k} delay={Math.min(k * 0.05, 0.4)} y={16}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
            <span style={{ fontFamily: t.fonts.heading, fontSize: wide ? 22 : 19, fontWeight: t.headingWeight, color: t.c.text }}>{it.name}</span>
            <span style={{ flex: 1, borderBottom: `1.5px dotted ${t.c.muted}`, opacity: 0.55, transform: 'translateY(-5px)', minWidth: 20 }} />
            {fmtPrice(it.price) && <span style={{ fontFamily: t.fonts.heading, fontSize: wide ? 21 : 18, color: t.c.primary, fontWeight: 600 }}>{fmtPrice(it.price)}</span>}
          </div>
          {str(it.description) && <p style={{ margin: '6px 0 0', color: t.c.muted, fontSize: 14.5, lineHeight: 1.6, fontStyle: t.mode === 'dark' ? 'italic' : 'normal' }}>{it.description}</p>}
        </Reveal>
      ))}
    </div>
  );
}

function ItemsCards({ items }) {
  const { t, w } = useL();
  const cols = w >= 960 ? 3 : w >= 600 ? 2 : 1;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 18 }}>
      {items.map((it, k) => (
        <Reveal key={k} delay={Math.min((k % cols) * 0.08, 0.3)}>
          <motion.div whileHover={{ y: -6, boxShadow: `0 30px 60px -30px ${t.c.primary}88` }} transition={{ type: 'spring', stiffness: 300, damping: 24 }}
            style={{ height: '100%', padding: '28px 26px', borderRadius: t.radius, background: t.c.surface, border: `1px solid ${t.c.border}`, boxShadow: '0 10px 30px -24px rgba(0,0,0,0.3)' }}>
            <span style={{ fontFamily: t.fonts.heading, fontSize: 34, color: t.c.accent, fontWeight: 500, lineHeight: 1, fontStyle: t.key === 'salon' ? 'italic' : 'normal' }}>{String(k + 1).padStart(2, '0')}</span>
            <h3 style={headingStyle(t, 24, { color: t.c.text, margin: '14px 0 0', lineHeight: 1.2 })}>{it.name}</h3>
            {str(it.description) && <p style={{ margin: '10px 0 0', color: t.c.muted, fontSize: 14.5, lineHeight: 1.65 }}>{it.description}</p>}
            {fmtPrice(it.price) && (
              <p style={{ margin: '18px 0 0', paddingTop: 16, borderTop: `1px solid ${t.c.border}`, color: t.c.primary, fontWeight: 700, fontSize: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                {fmtPrice(it.price)}<ArrowRight size={16} />
              </p>
            )}
          </motion.div>
        </Reveal>
      ))}
    </div>
  );
}

function ItemsPlans({ items }) {
  const { t, w, actions } = useL();
  const cols = w >= 960 ? Math.min(items.length, 3) : w >= 600 ? 2 : 1;
  const featured = items.length >= 3 ? 1 : -1;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 18, alignItems: 'stretch' }}>
      {items.map((it, k) => {
        const hot = k === featured;
        const feats = splitFeatures(it.description);
        return (
          <Reveal key={k} delay={Math.min((k % Math.max(cols, 1)) * 0.1, 0.3)}>
            <motion.div whileHover={{ y: -8 }} transition={{ type: 'spring', stiffness: 300, damping: 22 }}
              style={{ position: 'relative', height: '100%', padding: '32px 26px', borderRadius: t.radius, background: hot ? t.c.primary : t.c.surface, color: hot ? t.c.primaryText : t.c.text, border: `1px solid ${hot ? t.c.primary : t.c.border}`, boxShadow: hot ? `0 30px 70px -30px ${t.c.primary}` : 'none', display: 'flex', flexDirection: 'column' }}>
              {hot && <span style={{ position: 'absolute', top: 16, right: 16, fontSize: 11, fontWeight: 800, letterSpacing: '0.14em', textTransform: 'uppercase', padding: '5px 10px', background: t.c.primaryText, color: t.c.primary }}>Popular</span>}
              <h3 style={headingStyle(t, 34, { color: 'inherit' })}>{it.name}</h3>
              {fmtPrice(it.price) && <p style={{ ...headingStyle(t, 56, { color: hot ? t.c.primaryText : t.c.primary }), marginTop: 14 }}>{fmtPrice(it.price)}</p>}
              {feats.length > 0 && (
                <ul style={{ listStyle: 'none', padding: 0, margin: '20px 0 0', display: 'grid', gap: 10, flex: 1 }}>
                  {feats.map(f => (
                    <li key={f} style={{ display: 'flex', gap: 10, fontSize: 14.5, lineHeight: 1.45, opacity: 0.92 }}>
                      <Check size={17} style={{ flexShrink: 0, marginTop: 1, color: hot ? t.c.primaryText : t.c.primary }} />{f}
                    </li>
                  ))}
                </ul>
              )}
              {actions.primary && (
                <a href={actions.primary.href} target={/^https?:/.test(actions.primary.href) ? '_blank' : undefined} rel="noopener noreferrer"
                  style={{ marginTop: 24, display: 'block', textAlign: 'center', padding: '13px 0', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', fontSize: 13, textDecoration: 'none', background: hot ? t.c.primaryText : 'transparent', color: hot ? t.c.primary : t.c.text, border: `1.5px solid ${hot ? t.c.primaryText : t.c.border}` }}>
                  {t.labels.cta}
                </a>
              )}
            </motion.div>
          </Reveal>
        );
      })}
    </div>
  );
}

function ItemsList({ items }) {
  const { t, wide } = useL();
  const icons = ITEM_ICONS[t.key] || ITEM_ICONS.clinic;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: wide ? '1fr 1fr' : '1fr', gap: 14 }}>
      {items.map((it, k) => {
        const Icon = icons[k % icons.length];
        return (
          <Reveal key={k} delay={Math.min(k * 0.05, 0.35)} y={18}>
            <motion.div whileHover={{ x: 4 }} style={{ display: 'flex', gap: 16, alignItems: 'flex-start', padding: '20px 20px', borderRadius: t.radius, background: t.c.surface, border: `1px solid ${t.c.border}`, height: '100%' }}>
              <div style={{ width: 48, height: 48, borderRadius: t.radius >= 16 ? 14 : t.radius, background: `${t.c.primary}18`, color: t.c.primary, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon size={22} /></div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'baseline' }}>
                  <h3 style={{ ...headingStyle(t, t.upper ? 24 : 18, { color: t.c.text, lineHeight: 1.25 }) }}>{it.name}</h3>
                  {fmtPrice(it.price) && <span style={{ color: t.c.primary, fontWeight: 700, fontSize: 15, whiteSpace: 'nowrap' }}>{fmtPrice(it.price)}</span>}
                </div>
                {str(it.description) && <p style={{ margin: '6px 0 0', color: t.c.muted, fontSize: 14.5, lineHeight: 1.6 }}>{it.description}</p>}
              </div>
            </motion.div>
          </Reveal>
        );
      })}
    </div>
  );
}

function ItemsGrid({ items }) {
  const { t, w, biz } = useL();
  const cols = w >= 960 ? 4 : w >= 600 ? 3 : 2;
  const hues = [t.c.primary, t.c.accent, '#0ea5e9', '#f59e0b', '#10b981', '#8b5cf6'];
  const wa = digits(biz.whatsapp);
  const waNum = wa.length === 10 ? `91${wa}` : wa;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: w >= 600 ? 18 : 12 }}>
      {items.map((it, k) => (
        <Reveal key={k} delay={Math.min((k % cols) * 0.07, 0.3)}>
          <motion.div whileHover={{ y: -6 }} transition={{ type: 'spring', stiffness: 300, damping: 22 }}
            style={{ borderRadius: t.radius, overflow: 'hidden', background: t.c.surface, border: `1px solid ${t.c.border}`, height: '100%', display: 'flex', flexDirection: 'column' }}>
            <div style={{ aspectRatio: '1 / 0.85', background: `linear-gradient(145deg, ${hues[k % hues.length]}, ${hues[(k + 2) % hues.length]})`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', position: 'relative', overflow: 'hidden' }}>
              <span style={{ fontFamily: t.fonts.heading, fontWeight: 800, fontSize: w >= 600 ? 64 : 48, opacity: 0.9 }}>{str(it.name)[0]?.toUpperCase()}</span>
              <span style={{ position: 'absolute', width: '70%', height: '70%', borderRadius: 999, border: '1px solid rgba(255,255,255,0.3)' }} />
            </div>
            <div style={{ padding: w >= 600 ? 18 : 13, display: 'flex', flexDirection: 'column', gap: 4, flex: 1 }}>
              <h3 style={{ margin: 0, fontFamily: t.fonts.heading, fontWeight: 600, fontSize: w >= 600 ? 16.5 : 14.5, color: t.c.text, lineHeight: 1.3 }}>{it.name}</h3>
              {str(it.description) && <p style={{ margin: 0, color: t.c.muted, fontSize: 13, lineHeight: 1.5 }}>{it.description}</p>}
              <div style={{ marginTop: 'auto', paddingTop: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontWeight: 700, color: t.c.text, fontSize: 15 }}>{fmtPrice(it.price)}</span>
                {waNum && (
                  <a href={`https://wa.me/${waNum}?text=${encodeURIComponent(`Hi, is "${str(it.name)}" available?`)}`} target="_blank" rel="noopener noreferrer"
                    style={{ fontSize: 12, fontWeight: 700, color: t.c.primary, textDecoration: 'none', padding: '6px 10px', borderRadius: 99, background: `${t.c.primary}14` }}>Enquire</a>
                )}
              </div>
            </div>
          </motion.div>
        </Reveal>
      ))}
    </div>
  );
}

function ItemsRooms({ items }) {
  const { t, w, imgs, actions } = useL();
  const cols = w >= 960 ? 3 : w >= 600 ? 2 : 1;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 22 }}>
      {items.map((it, k) => {
        const img = imgs.length ? imgs[(k + 1) % imgs.length] : null;
        return (
          <Reveal key={k} delay={Math.min((k % cols) * 0.1, 0.3)}>
            <motion.div whileHover="hover" style={{ background: t.c.surface, border: `1px solid ${t.c.border}`, height: '100%', display: 'flex', flexDirection: 'column' }}>
              <div style={{ aspectRatio: '4 / 3', overflow: 'hidden', position: 'relative', background: t.pattern }}>
                {img && <motion.img src={img} alt="" loading="lazy" decoding="async" variants={{ hover: { scale: 1.07 } }} transition={{ duration: 0.9, ease: EASE }} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
                {fmtPrice(it.price) && <span style={{ position: 'absolute', bottom: 0, left: 0, padding: '9px 16px', background: t.c.primary, color: t.c.primaryText, fontWeight: 600, fontSize: 14 }}>{fmtPrice(it.price)}</span>}
              </div>
              <div style={{ padding: '24px 22px', flex: 1, display: 'flex', flexDirection: 'column' }}>
                <h3 style={headingStyle(t, 26, { color: t.c.text, lineHeight: 1.2 })}>{it.name}</h3>
                {str(it.description) && <p style={{ margin: '10px 0 0', color: t.c.muted, fontSize: 14, lineHeight: 1.7 }}>{it.description}</p>}
                {actions.primary && (
                  <a href={actions.primary.href} target={/^https?:/.test(actions.primary.href) ? '_blank' : undefined} rel="noopener noreferrer"
                    style={{ marginTop: 'auto', paddingTop: 18, color: t.c.primary, textDecoration: 'none', fontSize: 12.5, letterSpacing: '0.2em', textTransform: 'uppercase', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    {t.labels.cta}<ArrowRight size={14} />
                  </a>
                )}
              </div>
            </motion.div>
          </Reveal>
        );
      })}
    </div>
  );
}

const ITEM_VARIANTS = { menu: ItemsMenu, cards: ItemsCards, plans: ItemsPlans, list: ItemsList, grid: ItemsGrid, rooms: ItemsRooms };

function ItemsSection() {
  const { t, biz } = useL();
  const items = (biz.items || []).filter(x => str(x?.name));
  if (!items.length) return null;
  const V = ITEM_VARIANTS[t.items] || ItemsCards;
  const alt = t.items === 'menu' || t.mode === 'dark';
  return (
    <Section id="items" bg={alt ? t.c.surface : t.c.bg}>
      <SectionHead kicker={t.labels.itemsKicker} title={t.labels.itemsTitle} />
      <V items={items} />
    </Section>
  );
}

function HighlightsSection() {
  const { t, biz, w } = useL();
  const hs = (biz.highlights || []).map(str).filter(Boolean);
  if (!hs.length) return null;
  if (t.highlightStyle === 'tiles') {
    const cols = w >= 960 ? 4 : w >= 600 ? 3 : 2;
    return (
      <Section bg={t.c.bg}>
        <SectionHead kicker={t.labels.kicker} title={t.labels.highlightsTitle} />
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 12 }}>
          {hs.map((h, k) => (
            <Reveal key={h + k} delay={Math.min(k * 0.05, 0.35)} y={18}>
              <motion.div whileHover={{ y: -4, borderColor: t.c.primary }}
                style={{ height: '100%', padding: '22px 18px', borderRadius: t.radius, background: t.c.surface, border: `1px solid ${t.c.border}`, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <span style={{ width: 38, height: 38, borderRadius: t.radius >= 12 ? 12 : t.radius, background: `${t.c.primary}1f`, color: t.c.primary, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {t.key === 'gym' ? <Dumbbell size={18} /> : <Check size={18} />}
                </span>
                <span style={{ fontWeight: 600, fontSize: 15, color: t.c.text, lineHeight: 1.35, letterSpacing: t.upper ? '0.03em' : 0 }}>{h}</span>
              </motion.div>
            </Reveal>
          ))}
        </div>
      </Section>
    );
  }
  return (
    <Section tight bg={t.c.bg}>
      <SectionHead title={t.labels.highlightsTitle} />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
        {hs.map((h, k) => (
          <motion.span key={h + k} initial={{ opacity: 0, scale: 0.85 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ delay: Math.min(k * 0.05, 0.4), type: 'spring', stiffness: 260, damping: 20 }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '11px 18px', borderRadius: 999, background: t.c.surface, border: `1px solid ${t.c.border}`, fontSize: 14.5, fontWeight: 500, color: t.c.text }}>
            <Check size={15} color={t.c.primary} />{h}
          </motion.span>
        ))}
      </div>
    </Section>
  );
}

function Lightbox({ imgs, index, onClose, setIndex, embedded }) {
  const go = useCallback(d => setIndex(i => (i + d + imgs.length) % imgs.length), [imgs.length, setIndex]);
  useEffect(() => {
    const fn = e => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, [go, onClose]);
  const btn = { position: 'absolute', top: '50%', transform: 'translateY(-50%)', width: 46, height: 46, borderRadius: 99, border: 'none', background: 'rgba(255,255,255,0.12)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' };
  const node = (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} role="dialog" aria-modal="true"
      style={{ position: embedded ? 'absolute' : 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,0.92)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.img key={imgs[index]} src={imgs[index]} alt="" onClick={e => e.stopPropagation()}
          drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.6}
          onDragEnd={(_, info) => { if (info.offset.x < -70) go(1); else if (info.offset.x > 70) go(-1); }}
          initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.3 }}
          style={{ maxWidth: '100%', maxHeight: '86%', objectFit: 'contain', borderRadius: 8, touchAction: 'pan-y', cursor: 'grab' }} />
      </AnimatePresence>
      <button aria-label="Close" onClick={onClose} style={{ ...btn, top: 22, right: 18, transform: 'none' }}><X size={20} /></button>
      {imgs.length > 1 && <>
        <button aria-label="Previous image" onClick={e => { e.stopPropagation(); go(-1); }} style={{ ...btn, left: 14 }}><ChevronLeft size={22} /></button>
        <button aria-label="Next image" onClick={e => { e.stopPropagation(); go(1); }} style={{ ...btn, right: 14 }}><ChevronRight size={22} /></button>
      </>}
      <span style={{ position: 'absolute', bottom: 22, left: 0, right: 0, textAlign: 'center', color: 'rgba(255,255,255,0.7)', fontSize: 13 }}>{index + 1} / {imgs.length}</span>
    </motion.div>
  );
  if (embedded || typeof document === 'undefined') return node;
  return createPortal(node, document.body);
}

function GallerySection() {
  const { t, imgs, w, embedded } = useL();
  const [open, setOpen] = useState(null);
  if (!imgs.length) return null;
  const cols = w >= 960 ? 3 : 2;
  return (
    <Section id="gallery" bg={t.mode === 'dark' ? t.c.bg : t.c.surface}>
      <SectionHead kicker="Gallery" title={t.labels.galleryTitle} />
      <div style={{ columnCount: cols, columnGap: w >= 600 ? 16 : 10 }}>
        {imgs.map((src, k) => (
          <motion.button key={src + k} onClick={() => setOpen(k)} aria-label={`Open image ${k + 1}`}
            initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.1 }} transition={{ duration: 0.6, delay: Math.min((k % cols) * 0.08, 0.3), ease: EASE }}
            whileHover="hover"
            style={{ display: 'block', width: '100%', padding: 0, border: 'none', cursor: 'zoom-in', marginBottom: w >= 600 ? 16 : 10, breakInside: 'avoid', borderRadius: Math.min(t.radius, 18), overflow: 'hidden', background: t.c.surface2, aspectRatio: k % 3 === 0 ? '3 / 4' : k % 3 === 1 ? '1 / 1' : '4 / 3' }}>
            <motion.img src={src} alt="" loading="lazy" decoding="async" variants={{ hover: { scale: 1.06 } }} transition={{ duration: 0.7, ease: EASE }}
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          </motion.button>
        ))}
      </div>
      <AnimatePresence>
        {open != null && <Lightbox imgs={imgs} index={open} setIndex={setOpen} onClose={() => setOpen(null)} embedded={embedded} />}
      </AnimatePresence>
    </Section>
  );
}

function HoursSection() {
  const { t, biz, wide, status } = useL();
  const hours = (biz.hours || []).filter(h => h && DAY_ORDER.includes(h.day));
  // Only show the section once at least one day actually has timings (or is marked closed)
  if (!hours.some(h => h.closed || (toMin(h.open) != null && toMin(h.close) != null))) return null;
  const sorted = DAY_ORDER.map(d => hours.find(h => h.day === d)).filter(Boolean);
  const todayKey = DAY_IDX[new Date().getDay()];
  return (
    <Section bg={t.mode === 'dark' ? t.c.surface : t.c.bg}>
      <div style={{ display: 'grid', gridTemplateColumns: wide ? '0.9fr 1.1fr' : '1fr', gap: wide ? 48 : 26, alignItems: 'center' }}>
        <Reveal>
          <p style={{ color: t.c.primary, letterSpacing: '0.24em', textTransform: 'uppercase', fontSize: 11.5, fontWeight: 600, margin: '0 0 12px' }}>Visit us</p>
          <h2 style={headingStyle(t, wide ? (t.upper ? 60 : 44) : (t.upper ? 42 : 32), { color: t.c.text })}>{t.labels.hoursTitle}</h2>
          {status && (
            <div style={{ marginTop: 22, display: 'inline-flex', alignItems: 'center', gap: 12, padding: '14px 18px', borderRadius: Math.max(t.radius, 12), background: status.open ? '#16a34a1a' : '#dc26261a', color: status.open ? '#16a34a' : '#dc2626', fontWeight: 700 }}>
              <Clock size={20} />{status.label}
            </div>
          )}
        </Reveal>
        <Reveal delay={0.1}>
          <div style={{ borderRadius: Math.max(t.radius, 8), background: t.mode === 'dark' ? t.c.surface2 : t.c.surface, border: `1px solid ${t.c.border}`, overflow: 'hidden' }}>
            {sorted.map((h, k) => {
              const today = h.day === todayKey;
              return (
                <div key={h.day} style={{ display: 'flex', justifyContent: 'space-between', padding: '14px 20px', borderTop: k ? `1px solid ${t.c.border}` : 'none', background: today ? `${t.c.primary}14` : 'transparent', fontWeight: today ? 700 : 500, color: t.c.text, fontSize: 15 }}>
                  <span>{DAY_FULL[h.day]}{today && <span style={{ marginLeft: 8, fontSize: 11, color: t.c.primary, letterSpacing: '0.1em', textTransform: 'uppercase' }}>Today</span>}</span>
                  <span style={{ color: h.closed ? '#ef4444' : (today ? t.c.text : t.c.muted) }}>{h.closed ? 'Closed' : `${fmt12(h.open)} – ${fmt12(h.close)}`}</span>
                </div>
              );
            })}
          </div>
        </Reveal>
      </div>
    </Section>
  );
}

function ContactSection() {
  const { t, biz, wide, actions } = useL();
  const addr = [str(biz.address), str(biz.city)].filter(Boolean).join(', ');
  const rows = [
    addr && { icon: MapPin, label: 'Address', value: addr, href: actions.directions?.href },
    str(biz.phone) && { icon: Phone, label: 'Phone', value: biz.phone, href: actions.call?.href },
    actions.whatsapp && { icon: MessageCircle, label: 'WhatsApp', value: biz.whatsapp, href: actions.whatsapp.href },
    actions.email && { icon: Mail, label: 'Email', value: biz.email, href: actions.email.href },
    actions.website && { icon: Globe, label: 'Website', value: actions.website.href.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, ''), href: actions.website.href },
  ].filter(Boolean);
  if (!rows.length) return null;
  const mapSrc = addr ? `https://www.google.com/maps?q=${encodeURIComponent(addr)}&output=embed` : null;
  return (
    <Section id="contact" bg={t.mode === 'dark' ? t.c.bg : t.c.surface}>
      <SectionHead kicker="Get in touch" title="Contact & Location" />
      <div style={{ display: 'grid', gridTemplateColumns: wide && mapSrc ? '1fr 1.15fr' : '1fr', gap: 22, alignItems: 'stretch' }}>
        <div style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
          {rows.map((r, k) => (
            <Reveal key={r.label} delay={k * 0.06} y={16}>
              <motion.a href={r.href || undefined} target={r.href && /^https?:/.test(r.href) ? '_blank' : undefined} rel="noopener noreferrer" whileHover={{ x: 4 }}
                style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '16px 18px', borderRadius: Math.max(t.radius, 10), background: t.mode === 'dark' ? t.c.surface : t.c.bg, border: `1px solid ${t.c.border}`, textDecoration: 'none', color: t.c.text }}>
                <span style={{ width: 44, height: 44, borderRadius: Math.min(Math.max(t.radius, 8), 14), background: `${t.c.primary}1c`, color: t.c.primary, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><r.icon size={19} /></span>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <span style={{ display: 'block', fontSize: 12, color: t.c.muted, letterSpacing: '0.06em', textTransform: 'uppercase' }}>{r.label}</span>
                  <span style={{ display: 'block', fontWeight: 600, fontSize: 15, overflowWrap: 'anywhere' }}>{r.value}</span>
                </span>
                {r.href && <ChevronRight size={17} style={{ opacity: 0.45, flexShrink: 0 }} />}
              </motion.a>
            </Reveal>
          ))}
        </div>
        {mapSrc && (
          <Reveal delay={0.1} style={{ minHeight: wide ? 380 : 260 }}>
            <div style={{ height: '100%', minHeight: wide ? 380 : 260, borderRadius: Math.max(t.radius, 12), overflow: 'hidden', border: `1px solid ${t.c.border}`, position: 'relative', background: t.c.surface2 }}>
              <iframe title="Map" src={mapSrc} loading="lazy" referrerPolicy="no-referrer-when-downgrade"
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0, filter: t.mode === 'dark' ? 'grayscale(0.4) invert(0.9) hue-rotate(180deg)' : 'none' }} />
              {actions.directions && (
                <div style={{ position: 'absolute', left: 14, bottom: 14 }}><Btn href={actions.directions.href} icon={Navigation} small>Get Directions</Btn></div>
              )}
            </div>
          </Reveal>
        )}
      </div>
    </Section>
  );
}

function ReviewSection() {
  const { t, biz, wide, actions } = useL();
  const social = biz.social || {};
  const links = [
    { key: 'instagram', icon: Instagram, label: 'Instagram', href: safeHref(social.instagram) },
    { key: 'facebook', icon: Facebook, label: 'Facebook', href: safeHref(social.facebook) },
    { key: 'youtube', icon: Youtube, label: 'YouTube', href: safeHref(social.youtube) },
    { key: 'website', icon: Globe, label: 'Website', href: actions.website?.href },
  ].filter(l => l.href);
  const review = actions.review;
  if (!review && !links.length) return null;
  return (
    <Section bg={t.mode === 'dark' ? t.c.surface : t.c.bg}>
      <Reveal>
        <div style={{ position: 'relative', overflow: 'hidden', borderRadius: Math.max(t.radius, 8) + 8, padding: wide ? '60px 48px' : '40px 22px', textAlign: 'center', background: `linear-gradient(135deg, ${t.c.primary}, ${t.c.accent})`, color: t.c.primaryText }}>
          <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(circle at 15% 20%, rgba(255,255,255,0.25), transparent 45%)', pointerEvents: 'none' }} />
          <div style={{ position: 'relative' }}>
            {review && (
              <>
                <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginBottom: 16 }}>
                  {[0, 1, 2, 3, 4].map(s => (
                    <motion.span key={s} initial={{ opacity: 0, scale: 0, rotate: -30 }} whileInView={{ opacity: 1, scale: 1, rotate: 0 }} viewport={{ once: true }} transition={{ delay: 0.1 + s * 0.08, type: 'spring', stiffness: 300, damping: 14 }}>
                      <Star size={wide ? 30 : 26} fill="currentColor" strokeWidth={0} />
                    </motion.span>
                  ))}
                </div>
                <h2 style={headingStyle(t, wide ? (t.upper ? 56 : 40) : (t.upper ? 40 : 29), { color: 'inherit' })}>Loved your experience?</h2>
                <p style={{ margin: '12px auto 0', maxWidth: 460, opacity: 0.88, fontSize: wide ? 17 : 15, lineHeight: 1.6 }}>Your review helps {str(biz.name) || 'us'} grow. It only takes a moment.</p>
                <motion.a href={review.href} target="_blank" rel="noopener noreferrer" whileHover={{ y: -2, scale: 1.03 }} whileTap={{ scale: 0.97 }}
                  style={{ marginTop: 24, display: 'inline-flex', alignItems: 'center', gap: 10, padding: '15px 28px', borderRadius: 999, background: '#fff', color: '#111', fontWeight: 700, fontSize: 15, textDecoration: 'none', boxShadow: '0 16px 40px -14px rgba(0,0,0,0.45)' }}>
                  <Star size={18} fill="#f59e0b" color="#f59e0b" />Rate us on Google
                </motion.a>
              </>
            )}
            {links.length > 0 && (
              <div style={{ marginTop: review ? 30 : 0 }}>
                {!review && <h2 style={headingStyle(t, wide ? 40 : 29, { color: 'inherit', marginBottom: 20 })}>Follow us</h2>}
                <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
                  {links.map(l => (
                    <motion.a key={l.key} href={l.href} target="_blank" rel="noopener noreferrer" aria-label={l.label} whileHover={{ y: -4, scale: 1.08 }} whileTap={{ scale: 0.92 }}
                      style={{ width: 50, height: 50, borderRadius: 999, background: 'rgba(255,255,255,0.18)', border: '1px solid rgba(255,255,255,0.3)', color: 'inherit', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <l.icon size={20} />
                    </motion.a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </Reveal>
    </Section>
  );
}

function Footer() {
  const { t, biz, branding, wide } = useL();
  const text = str(branding.poweredByText) || 'Powered by TapGrow';
  const href = safeHref(branding.poweredByUrl);
  return (
    <footer style={{ background: t.mode === 'dark' ? '#00000055' : t.c.surface2, padding: wide ? '48px 48px 40px' : '40px 20px 30px', textAlign: 'center', borderTop: `1px solid ${t.c.border}` }}>
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}><LogoMark size={46} /></div>
      <p style={headingStyle(t, t.upper ? 30 : 22, { color: t.c.text })}>{str(biz.name)}</p>
      {str(biz.city) && <p style={{ margin: '6px 0 0', color: t.c.muted, fontSize: 14 }}>{biz.city}</p>}
      {str(branding.footerNote) && <p style={{ margin: '16px auto 0', color: t.c.muted, fontSize: 13, maxWidth: 520 }}>{branding.footerNote}</p>}
      <div style={{ marginTop: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 12.5, color: t.c.muted }}>
        <Sparkles size={12} color={t.c.primary} />
        {href ? <a href={href} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'none', fontWeight: 600 }}>{text}</a> : <span style={{ fontWeight: 600 }}>{text}</span>}
      </div>
      {str(biz.qrCode) && <p style={{ margin: '8px 0 0', fontSize: 11, color: t.c.muted, opacity: 0.7, letterSpacing: '0.08em' }}>Card {biz.qrCode}</p>}
    </footer>
  );
}

function ActionBar() {
  const { t, actions, wide } = useL();
  if (wide) return null;
  const list = [
    actions.call && { ...actions.call, label: 'Call' },
    actions.whatsapp && { ...actions.whatsapp, label: 'WhatsApp', strong: true },
    actions.directions && { ...actions.directions, label: 'Directions' },
    actions.review && { ...actions.review, label: 'Review' },
  ].filter(Boolean);
  if (!list.length) return null;
  const dark = t.mode === 'dark';
  return (
    <div style={{ position: 'sticky', bottom: 0, zIndex: 40, padding: '10px 12px calc(10px + env(safe-area-inset-bottom))', background: dark ? 'rgba(10,10,12,0.82)' : 'rgba(255,255,255,0.88)', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)', borderTop: `1px solid ${t.c.border}` }}>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${list.length}, 1fr)`, gap: 8 }}>
        {list.map(a => (
          <motion.a key={a.label} href={a.href} target={/^https?:/.test(a.href) ? '_blank' : undefined} rel="noopener noreferrer" whileTap={{ scale: 0.92 }}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '8px 4px', borderRadius: 14, textDecoration: 'none', fontSize: 11.5, fontWeight: 600, background: a.strong ? '#22c55e' : (dark ? 'rgba(255,255,255,0.06)' : `${t.c.primary}10`), color: a.strong ? '#fff' : (dark ? t.c.text : t.c.primary) }}>
            <a.icon size={19} />{a.label}
          </motion.a>
        ))}
      </div>
    </div>
  );
}

const SECTIONS = { offer: OfferSection, about: AboutSection, items: ItemsSection, highlights: HighlightsSection, gallery: GallerySection, hours: HoursSection, contact: ContactSection, review: ReviewSection };

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function BusinessLanding({ business, branding = {}, embedded = false }) {
  const rootRef = useRef(null);
  const biz = business || {};
  const t = getTheme(biz);
  const w = useContainerWidth(rootRef, embedded ? 375 : (typeof window !== 'undefined' ? window.innerWidth : 375));
  const wide = w >= 820;

  useEffect(() => { loadThemeFonts(t); }, [t]);
  useEffect(() => {
    if (embedded || !str(biz.name)) return;
    const prev = document.title;
    document.title = str(biz.tagline) ? `${biz.name} · ${biz.tagline}` : biz.name;
    return () => { document.title = prev; };
  }, [embedded, biz.name, biz.tagline]);

  const imgs = useMemo(() => (biz.images || []).map(safeImg).filter(Boolean).slice(0, 12), [biz.images]);

  const actions = useMemo(() => {
    const a = {};
    const phoneDigits = str(biz.phone).replace(/[^\d+]/g, '');
    if (digits(phoneDigits).length >= 6) a.call = { key: 'call', href: `tel:${phoneDigits}`, icon: Phone, label: 'Call Now' };
    const wa = digits(biz.whatsapp);
    if (wa.length >= 8) {
      const num = wa.length === 10 ? `91${wa}` : wa;
      a.whatsapp = { key: 'whatsapp', href: `https://wa.me/${num}?text=${encodeURIComponent(`Hi ${str(biz.name)}, I found you through your QR card.`)}`, icon: MessageCircle, label: 'WhatsApp' };
    }
    const addr = [str(biz.address), str(biz.city)].filter(Boolean).join(', ');
    const dir = safeHref(biz.mapUrl) || (addr ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(addr)}` : null);
    if (dir) a.directions = { key: 'directions', href: dir, icon: Navigation, label: 'Directions' };
    const web = safeHref(biz.website);
    if (web) a.website = { key: 'website', href: web, icon: Globe, label: 'Website' };
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str(biz.email))) a.email = { key: 'email', href: `mailto:${str(biz.email)}`, icon: Mail, label: 'Email' };
    const review = safeHref(biz.social?.googleReview);
    if (review) a.review = { key: 'review', href: review, icon: Star, label: 'Review' };
    const firstKey = (t.ctaTarget || []).find(k => a[k]);
    a.primary = firstKey ? a[firstKey] : null;
    return a;
  }, [biz.phone, biz.whatsapp, biz.address, biz.city, biz.mapUrl, biz.website, biz.email, biz.social, biz.name, t]);

  const status = useMemo(() => openStatus(biz.hours), [biz.hours]);
  const ctx = { t, biz, w, wide, embedded, imgs, actions, status, branding, catLabel: categoryLabel(biz.category), shareUrl: null };
  const Hero = HEROES[t.hero] || HeroSplit;

  return (
    <MotionConfig reducedMotion="user">
      <Ctx.Provider value={ctx}>
        <div ref={rootRef} style={{ position: 'relative', background: t.c.bg, color: t.c.text, fontFamily: t.fonts.body, minHeight: embedded ? '100%' : '100vh', overflowX: 'hidden', WebkitFontSmoothing: 'antialiased' }}>
          <TopBar />
          <Hero />
          {t.order.map(key => { const S = SECTIONS[key]; return S ? <S key={key} /> : null; })}
          <Footer />
          <ActionBar />
        </div>
      </Ctx.Provider>
    </MotionConfig>
  );
}
