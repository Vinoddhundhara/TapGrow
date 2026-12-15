import React from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion, MotionConfig } from 'framer-motion';
import { QrCode, EyeOff, Ban, SearchX, WifiOff, RotateCw, Zap } from 'lucide-react';
import api from '../../lib/api';
import BusinessLanding from '../../landing/BusinessLanding';

function Shell({ children }) {
  return (
    <MotionConfig reducedMotion="user">
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 24, background: 'radial-gradient(circle at 20% 15%, #ede9fe 0%, transparent 45%), radial-gradient(circle at 85% 85%, #e0f2fe 0%, transparent 45%), #f8fafc', fontFamily: "'Inter', system-ui, sans-serif" }}>
        {children}
        <p style={{ marginTop: 28, display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: '#94a3b8', fontWeight: 600 }}>
          <Zap size={13} color="#7c3aed" /> TapGrow Smart QR Cards
        </p>
      </div>
    </MotionConfig>
  );
}

function StatusScreen({ icon: Icon, tone = '#7c3aed', title, msg, code, children }) {
  return (
    <Shell>
      <motion.div initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        style={{ width: '100%', maxWidth: 380, background: '#fff', borderRadius: 28, padding: '40px 28px 32px', textAlign: 'center', boxShadow: '0 30px 70px -35px rgba(15,23,42,0.35)', border: '1px solid #eef2f7' }}>
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.15, type: 'spring', stiffness: 260, damping: 18 }}
          style={{ width: 76, height: 76, borderRadius: 24, margin: '0 auto 22px', background: `${tone}14`, color: tone, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon size={34} strokeWidth={1.8} />
        </motion.div>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#0f172a', letterSpacing: '-0.01em' }}>{title}</h1>
        <p style={{ margin: '10px 0 0', fontSize: 15, lineHeight: 1.6, color: '#64748b' }}>{msg}</p>
        {code && (
          <div style={{ marginTop: 22, display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 14px', borderRadius: 999, background: '#f1f5f9', color: '#334155', fontSize: 13, fontWeight: 700, letterSpacing: '0.06em' }}>
            <QrCode size={14} />{code}
          </div>
        )}
        {children}
      </motion.div>
    </Shell>
  );
}

function Skeleton() {
  const bar = (w, h = 14, extra = {}) => <div style={{ width: w, height: h, borderRadius: 10, background: '#e2e8f0', ...extra }} />;
  return (
    <div aria-busy="true" aria-label="Loading" style={{ minHeight: '100vh', background: '#f8fafc' }}>
      <style>{'@keyframes tgPulse{0%,100%{opacity:1}50%{opacity:.55}}'}</style>
      <div style={{ animation: 'tgPulse 1.6s ease-in-out infinite' }}>
        <div style={{ height: '52vh', minHeight: 320, background: 'linear-gradient(135deg, #e2e8f0, #cbd5e1)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: 14, paddingBottom: 44 }}>
          <div style={{ width: 76, height: 76, borderRadius: 24, background: '#f1f5f9' }} />
          {bar(220, 30, { background: '#f1f5f9' })}
          {bar(160, 14, { background: '#f1f5f9' })}
        </div>
        <div style={{ maxWidth: 560, margin: '0 auto', padding: '36px 20px', display: 'grid', gap: 14 }}>
          {[0, 1, 2, 3].map(k => <div key={k} style={{ height: 64, borderRadius: 18, background: '#e2e8f0' }} />)}
        </div>
      </div>
    </div>
  );
}

export default function QRPage() {
  const { code } = useParams();
  const { data, error, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['qr-public', code],
    queryFn: () => api.get(`/public/q/${encodeURIComponent(code)}`).then(r => r.data),
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    staleTime: Infinity,
  });

  // A scanned card opens /q/K7M3P — show the readable /business-name/K7M3P in the address bar.
  // replaceState swaps the URL without reloading, so the scan is counted once.
  React.useEffect(() => {
    if (data?.type !== 'business' || !data.slug) return;
    const want = `/${data.slug}/${data.code}`;
    if (window.location.pathname !== want) window.history.replaceState(window.history.state, '', want + window.location.search + window.location.hash);
  }, [data]);

  if (isLoading) return <Skeleton />;

  if (error) {
    if (error.response?.status === 404) {
      return <StatusScreen icon={SearchX} tone="#64748b" title="QR code not found" msg="We couldn't find this QR card. Please check the code or contact the business." code={code} />;
    }
    return (
      <StatusScreen icon={WifiOff} tone="#f59e0b" title="Couldn't load this page" msg="Please check your internet connection and try again.">
        <button onClick={() => refetch()} disabled={isFetching}
          style={{ marginTop: 24, display: 'inline-flex', alignItems: 'center', gap: 8, padding: '12px 22px', borderRadius: 999, border: 'none', background: '#7c3aed', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer', opacity: isFetching ? 0.6 : 1 }}>
          <RotateCw size={16} className={isFetching ? 'animate-spin' : ''} />{isFetching ? 'Retrying…' : 'Try again'}
        </button>
      </StatusScreen>
    );
  }

  switch (data?.type) {
    case 'business':
      return <BusinessLanding business={data.business} branding={data.branding || {}} />;
    case 'unassigned':
      return <StatusScreen icon={QrCode} title="This QR card isn't active yet" msg="This card hasn't been linked to a business yet. Once it's set up, scanning it will open the business page." code={data.code || code} />;
    case 'unpublished':
      return <StatusScreen icon={EyeOff} tone="#0ea5e9" title="This page is currently unavailable" msg="The business page for this card isn't published right now. Please check back soon." code={data.code || code} />;
    case 'disabled':
      return <StatusScreen icon={Ban} tone="#ef4444" title="This QR card has been deactivated" msg="This card is no longer active. Please ask the business for an updated card." code={data.code || code} />;
    default:
      return <StatusScreen icon={SearchX} tone="#64748b" title="QR code not found" msg="We couldn't find this QR card." code={code} />;
  }
}
