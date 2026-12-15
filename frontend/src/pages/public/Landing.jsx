import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence, useScroll, useTransform } from 'framer-motion';
import {
  Phone, Mail, MapPin, Globe, Instagram, Facebook,
  Youtube, MessageCircle, Star, ExternalLink, Share2,
  Heart, Eye, ChevronRight, Sparkles, ArrowUp, Copy, Check
} from 'lucide-react';
import api from '../../lib/api';

// ─── Category Themes ─────────────────────────────────────────────────────────
const THEMES = {
  'Restaurant':    { g1:'#f97316', g2:'#e11d48', emoji:'🍽️', tagline:'Experience the Flavours', bg:'#fff7ed' },
  'Cafe':          { g1:'#f59e0b', g2:'#d97706', emoji:'☕', tagline:'Your Perfect Cup Awaits', bg:'#fffbeb' },
  'Hotel':         { g1:'#475569', g2:'#1e293b', emoji:'🏨', tagline:'Comfort & Luxury Redefined', bg:'#f8fafc' },
  'Salon & Beauty':{ g1:'#ec4899', g2:'#a21caf', emoji:'💅', tagline:'Look Amazing, Feel Confident', bg:'#fdf2f8' },
  'Healthcare':    { g1:'#06b6d4', g2:'#2563eb', emoji:'🏥', tagline:'Your Health, Our Priority', bg:'#ecfeff' },
  'Gym & Fitness': { g1:'#22c55e', g2:'#059669', emoji:'💪', tagline:'Train. Transform. Triumph.', bg:'#f0fdf4' },
  'Education':     { g1:'#6366f1', g2:'#4338ca', emoji:'📚', tagline:'Empowering Minds Daily', bg:'#eef2ff' },
  'Boutique':      { g1:'#8b5cf6', g2:'#6d28d9', emoji:'👗', tagline:'Style That Speaks For You', bg:'#f5f3ff' },
  'Retail':        { g1:'#7c3aed', g2:'#4f46e5', emoji:'🛍️', tagline:'Quality You Can Trust', bg:'#f5f3ff' },
  'Automotive':    { g1:'#6b7280', g2:'#1f2937', emoji:'🚗', tagline:'Drive the Difference', bg:'#f9fafb' },
  'Real Estate':   { g1:'#3b82f6', g2:'#1d4ed8', emoji:'🏠', tagline:'Find Your Dream Space', bg:'#eff6ff' },
  'Technology':    { g1:'#0ea5e9', g2:'#7c3aed', emoji:'💻', tagline:'Innovating Tomorrow', bg:'#ecfeff' },
  'Other':         { g1:'#8b5cf6', g2:'#6d28d9', emoji:'⭐', tagline:'Welcome', bg:'#f5f3ff' },
};
const T = (cat) => THEMES[cat] || THEMES['Other'];

// ─── Link Config ─────────────────────────────────────────────────────────────
const LINKS = [
  { key:'googleUrl',    Icon:Star,          label:'Write a Review',    bg:'#facc15', text:'#713f12', hbg:'#eab308' },
  { key:'whatsapp',     Icon:MessageCircle, label:'Chat on WhatsApp',  bg:'#22c55e', text:'#fff',    hbg:'#16a34a', href:v=>`https://wa.me/${v.replace(/\D/g,'')}` },
  { key:'instagramUrl', Icon:Instagram,     label:'Instagram',         bg:'linear-gradient(135deg,#8b5cf6,#ec4899)', text:'#fff', hbg:'#db2777' },
  { key:'facebookUrl',  Icon:Facebook,      label:'Facebook Page',     bg:'#1877f2', text:'#fff',    hbg:'#1565c0' },
  { key:'youtubeUrl',   Icon:Youtube,       label:'Watch on YouTube',  bg:'#ef4444', text:'#fff',    hbg:'#dc2626' },
  { key:'websiteUrl',   Icon:Globe,         label:'Visit Website',     bg:'#111827', text:'#fff',    hbg:'#374151' },
  { key:'email',        Icon:Mail,          label:'Send Email',        bg:'#6d28d9', text:'#fff',    hbg:'#5b21b6', href:v=>`mailto:${v}` },
  { key:'phone',        Icon:Phone,         label:'Call Now',          bg:'#059669', text:'#fff',    hbg:'#047857', href:v=>`tel:${v}` },
];

// ─── Scroll to top button ────────────────────────────────────────────────────
function ScrollTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const fn = () => setShow(window.scrollY > 300);
    window.addEventListener('scroll', fn);
    return () => window.removeEventListener('scroll', fn);
  }, []);
  if (!show) return null;
  return (
    <motion.button initial={{ scale: 0 }} animate={{ scale: 1 }}
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      className="fixed bottom-6 right-5 w-11 h-11 rounded-2xl bg-white shadow-xl border border-gray-200 flex items-center justify-center z-50 text-gray-600 hover:text-violet-600 hover:border-violet-200 transition-all">
      <ArrowUp size={18} />
    </motion.button>
  );
}

// ─── Loading skeleton ─────────────────────────────────────────────────────────
function LoadingSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50 pb-10">
      <div className="h-72 bg-gradient-to-br from-violet-300 to-indigo-400 animate-pulse" />
      <div className="max-w-sm mx-auto px-4 -mt-16">
        <div className="bg-white rounded-3xl shadow-2xl p-5 space-y-3 animate-pulse">
          {[80, 60, 70, 60, 70].map((w, i) => (
            <div key={i} className="h-14 rounded-2xl bg-gray-100 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  const { qrId } = useParams();
  const navigate = useNavigate();
  const [liked, setLiked] = useState(false);
  const [copied, setCopied] = useState(false);
  const [activeLink, setActiveLink] = useState(null);
  const heroRef = useRef(null);

  const { data, isLoading } = useQuery({
    queryKey: ['landing', qrId],
    queryFn: () => api.get(`/public/page/${qrId}`).then(r => r.data),
    refetchInterval: 10000,
    staleTime: 5000,
  });

  const { data: brandingData } = useQuery({
    queryKey: ['public-branding'],
    queryFn: () => api.get('/public/branding').then(r => r.data),
    staleTime: 60000,
  });

  useEffect(() => {
    if (!data) return;
    if (data.type === 'register') navigate(`/register/${qrId}`, { replace: true });
  }, [data, qrId, navigate]);

  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: biz?.businessName, url: window.location.href });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    } catch {}
  };

  if (isLoading) return <LoadingSkeleton />;

  if (!data || data.type === 'inactive') return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 p-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        className="text-center max-w-xs bg-white rounded-3xl shadow-xl p-10">
        <div className="text-6xl mb-4">🚫</div>
        <h2 className="font-black text-xl text-gray-800 mb-2">Page Unavailable</h2>
        <p className="text-sm text-gray-500">This QR code is currently inactive.</p>
      </motion.div>
    </div>
  );

  if (data.type === 'pending_publish') return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-violet-50 to-indigo-50 p-6">
      <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
        className="text-center max-w-xs bg-white rounded-3xl shadow-xl p-10">
        <motion.div animate={{ rotate: [0, 10, -10, 0] }} transition={{ repeat: Infinity, duration: 2 }}
          className="text-5xl mb-4">⏳</motion.div>
        <h2 className="font-black text-xl text-gray-800 mb-2">Almost Live!</h2>
        <p className="text-sm text-gray-500 mb-3">This page is being prepared.</p>
        <div className="p-3 bg-violet-50 rounded-2xl">
          <p className="text-xs text-violet-600 font-semibold">
            Goes live at {new Date(data.publishAt).toLocaleTimeString()}
          </p>
        </div>
      </motion.div>
    </div>
  );

  const biz = data.qr;
  const theme = T(biz.category);
  const branding = brandingData?.branding || {};
  const poweredByText = branding.poweredByText || 'Powered by QRFlow';
  const poweredByUrl = branding.poweredByUrl || '';
  const footerNote = branding.footerNote || '';
  const showScanCount = branding.showScanCount !== false;
  const scanCount = data.scanCount || 0;
  const activeLinks = LINKS.filter(l => biz[l.key]);

  return (
    <div className="min-h-screen bg-gray-50 overflow-x-hidden" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>

      {/* ═══ HERO ═══════════════════════════════════════════════════════ */}
      <div ref={heroRef} className="relative overflow-hidden"
        style={{ background: `linear-gradient(135deg, ${theme.g1} 0%, ${theme.g2} 100%)` }}>

        {/* Decorative blobs */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <motion.div animate={{ scale: [1, 1.1, 1], opacity: [0.15, 0.25, 0.15] }}
            transition={{ duration: 6, repeat: Infinity }}
            className="absolute -top-20 -right-20 w-80 h-80 rounded-full bg-white/20 blur-3xl" />
          <motion.div animate={{ scale: [1.1, 1, 1.1], opacity: [0.1, 0.2, 0.1] }}
            transition={{ duration: 8, repeat: Infinity, delay: 1 }}
            className="absolute -bottom-10 -left-10 w-60 h-60 rounded-full bg-black/10 blur-3xl" />
          {/* Grid pattern */}
          <div className="absolute inset-0 opacity-10"
            style={{ backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)', backgroundSize: '28px 28px' }} />
        </div>

        {/* Top bar */}
        <div className="relative flex items-center justify-between px-5 pt-5 pb-2 max-w-sm mx-auto">
          <motion.button whileTap={{ scale: 0.85 }} onClick={() => setLiked(v => !v)}
            className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center transition-colors hover:bg-white/30">
            <Heart size={18} className={`transition-all duration-300 ${liked ? 'fill-white text-white scale-110' : 'text-white/80'}`} />
          </motion.button>
          <motion.button whileTap={{ scale: 0.85 }} onClick={share}
            className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center hover:bg-white/30 relative">
            <Share2 size={16} className="text-white" />
            <AnimatePresence>
              {copied && (
                <motion.span initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                  className="absolute -bottom-8 right-0 text-xs bg-black/70 text-white px-2.5 py-1 rounded-full whitespace-nowrap">
                  Copied!
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        </div>

        {/* Hero Content */}
        <div className="relative px-5 pb-28 pt-4 text-center text-white max-w-sm mx-auto">
          {/* Logo */}
          <motion.div
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 240, damping: 18 }}
            className="mb-5">
            {biz.logo ? (
              <div className="relative inline-block">
                <div className="w-28 h-28 rounded-[2rem] overflow-hidden border-4 border-white/40 shadow-2xl mx-auto"
                  style={{ boxShadow: '0 20px 60px rgba(0,0,0,0.25)' }}>
                  <img src={biz.logo} alt={biz.businessName} className="w-full h-full object-cover" />
                </div>
                <motion.div
                  animate={{ rotate: [0, 10, -5, 0] }}
                  transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute -bottom-2 -right-1 w-9 h-9 rounded-xl flex items-center justify-center text-xl bg-white shadow-lg border-2 border-white/50">
                  {theme.emoji}
                </motion.div>
              </div>
            ) : (
              <motion.div
                animate={{ y: [-6, 6, -6] }}
                transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
                className="w-28 h-28 rounded-[2rem] mx-auto bg-white/20 backdrop-blur border-4 border-white/30 flex items-center justify-center text-6xl shadow-2xl"
                style={{ boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }}>
                {theme.emoji}
              </motion.div>
            )}
          </motion.div>

          {/* Name & category */}
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }}>
            <h1 className="text-3xl font-black tracking-tight leading-tight mb-2"
              style={{ textShadow: '0 2px 10px rgba(0,0,0,0.2)' }}>
              {biz.businessName}
            </h1>
            {biz.category && (
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/20 backdrop-blur-sm border border-white/20">
                <span className="text-sm">{theme.emoji}</span>
                <span className="text-sm font-semibold opacity-95">{biz.category}</span>
              </div>
            )}
            <p className="text-xs opacity-55 mt-2 italic">{theme.tagline}</p>
          </motion.div>

          {/* Info pills */}
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.22 }}
            className="flex flex-wrap justify-center gap-2 mt-4">
            {biz.address && (
              <div className="flex items-center gap-1.5 text-xs bg-white/15 backdrop-blur rounded-full px-3 py-1.5 font-medium border border-white/10">
                <MapPin size={11} /><span>{biz.address}</span>
              </div>
            )}
            {biz.phone && (
              <a href={`tel:${biz.phone}`}
                className="flex items-center gap-1.5 text-xs bg-white/15 backdrop-blur rounded-full px-3 py-1.5 font-medium border border-white/10 hover:bg-white/25 transition-colors">
                <Phone size={11} /><span>{biz.phone}</span>
              </a>
            )}
          </motion.div>

          {/* Stars row */}
          {biz.googleUrl && (
            <motion.a href={biz.googleUrl} target="_blank" rel="noopener noreferrer"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}
              className="inline-flex items-center gap-1 mt-3 hover:scale-105 transition-transform">
              {[1,2,3,4,5].map(s => (
                <motion.div key={s} initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }}
                  transition={{ delay: 0.3 + s * 0.07, type: 'spring' }}>
                  <Star size={18} fill="white" className="opacity-90 drop-shadow" />
                </motion.div>
              ))}
              <span className="text-xs text-white/70 ml-1 font-medium">Review us</span>
            </motion.a>
          )}
        </div>
      </div>

      {/* ═══ MAIN CARD ════════════════════════════════════════════════════ */}
      <div className="max-w-sm mx-auto px-4 -mt-16 pb-6 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 32 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18, type: 'spring', stiffness: 180, damping: 22 }}
          className="bg-white rounded-3xl shadow-2xl overflow-hidden"
          style={{ boxShadow: '0 25px 60px rgba(0,0,0,0.12)' }}>

          {/* Description */}
          {biz.description && (
            <div className="px-5 py-4 border-b border-gray-100" style={{ background: theme.bg }}>
              <p className="text-sm text-gray-600 leading-relaxed text-center">{biz.description}</p>
            </div>
          )}

          {/* Links */}
          <div className="p-4 space-y-2.5">
            {activeLinks.length === 0 && (
              <div className="text-center py-8">
                <p className="text-gray-400 text-sm">No links added yet</p>
              </div>
            )}
            {activeLinks.map((l, i) => {
              const val = biz[l.key];
              const href = l.href ? l.href(val) : val;
              const isGrad = l.bg.includes('gradient');
              return (
                <motion.a key={l.key} href={href} target="_blank" rel="noopener noreferrer"
                  initial={{ opacity: 0, x: -20, scale: 0.95 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  transition={{ delay: 0.22 + i * 0.065, type: 'spring', stiffness: 200 }}
                  whileTap={{ scale: 0.97 }}
                  onTouchStart={() => setActiveLink(l.key)}
                  onTouchEnd={() => setActiveLink(null)}
                  className="flex items-center gap-4 px-4 py-3.5 rounded-2xl font-semibold text-sm transition-all duration-200 select-none"
                  style={{
                    background: activeLink === l.key ? l.hbg : l.bg,
                    color: l.text,
                    boxShadow: `0 4px 15px ${l.bg.includes('#') ? l.bg + '55' : 'rgba(0,0,0,0.12)'}`,
                  }}>
                  <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
                    <l.Icon size={18} />
                  </div>
                  <span className="flex-1">{l.label}</span>
                  <ChevronRight size={16} className="opacity-60" />
                </motion.a>
              );
            })}
          </div>

          {/* Owner strip */}
          {(biz.ownerName || biz.email) && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }}
              className="mx-4 mb-4 p-3.5 rounded-2xl border border-gray-100 flex items-center gap-3"
              style={{ background: theme.bg }}>
              <div className="w-11 h-11 rounded-2xl flex items-center justify-center text-white font-black text-lg flex-shrink-0"
                style={{ background: `linear-gradient(135deg, ${theme.g1}, ${theme.g2})` }}>
                {biz.businessName?.[0]?.toUpperCase() || '?'}
              </div>
              <div className="flex-1 min-w-0">
                {biz.ownerName && <p className="text-sm font-bold text-gray-800 leading-tight">{biz.ownerName}</p>}
                {biz.email && <p className="text-xs text-gray-400 truncate mt-0.5">{biz.email}</p>}
              </div>
              {biz.email && (
                <a href={`mailto:${biz.email}`}
                  className="w-9 h-9 rounded-xl bg-white border border-gray-200 flex items-center justify-center text-gray-500 hover:text-violet-600 transition-colors shadow-sm flex-shrink-0">
                  <Mail size={15} />
                </a>
              )}
            </motion.div>
          )}
        </motion.div>

        {/* Scan count + footer */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }}
          className="mt-5 text-center space-y-2">
          {showScanCount && (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-gray-200 shadow-sm text-xs text-gray-500">
              <Eye size={12} className="text-violet-500" />
              <span><strong className="text-gray-800 font-bold">{scanCount.toLocaleString()}</strong> {scanCount === 1 ? 'view' : 'views'}</span>
            </div>
          )}

          {footerNote && (
            <p className="text-xs text-gray-400 px-4">{footerNote}</p>
          )}

          <div className="flex items-center justify-center gap-1.5">
            <Sparkles size={10} className="text-violet-400" />
            {poweredByUrl ? (
              <a href={poweredByUrl} target="_blank" rel="noopener noreferrer"
                className="text-xs text-gray-400 hover:text-violet-500 transition-colors font-medium">
                {poweredByText}
              </a>
            ) : (
              <span className="text-xs text-gray-400 font-medium">{poweredByText}</span>
            )}
          </div>
        </motion.div>
      </div>

      <ScrollTop />
    </div>
  );
}
