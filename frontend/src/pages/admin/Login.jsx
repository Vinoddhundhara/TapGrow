import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mail, Lock, Eye, EyeOff, ArrowRight, QrCode, Palette, BarChart3 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import Logo from '../../components/Logo';
import toast from 'react-hot-toast';

const FEATURES = [
  [QrCode, 'Print once, reuse forever', 'Assign any card to any business, anytime.'],
  [Palette, 'Pages that design themselves', 'A premium landing page for every category.'],
  [BarChart3, 'Every scan, counted', 'Daily, per-card and per-business analytics.'],
];

/** Decorative QR-like pattern (not a real code). */
function QRPattern() {
  const n = 21, cells = [];
  let seed = 7;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const finder = (x, y) => [[0, 0], [n - 7, 0], [0, n - 7]].some(([fx, fy]) => x >= fx && x < fx + 7 && y >= fy && y < fy + 7);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!finder(x, y) && rnd() > 0.52) cells.push([x, y]);
  return (
    <svg viewBox={`0 0 ${n} ${n}`} className="w-full h-full">
      {cells.map(([x, y], i) => <rect key={i} x={x + 0.1} y={y + 0.1} width="0.8" height="0.8" rx="0.2" fill="currentColor" />)}
      {[[0, 0], [n - 7, 0], [0, n - 7]].map(([x, y], i) => (
        <g key={i}>
          <rect x={x + 0.5} y={y + 0.5} width="6" height="6" rx="1.4" fill="none" stroke="currentColor" strokeWidth="1" />
          <rect x={x + 2} y={y + 2} width="3" height="3" rx="0.7" fill="currentColor" />
        </g>
      ))}
    </svg>
  );
}

export default function Login() {
  const { login, isAuth, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const submit = async e => {
    e.preventDefault(); setErr(''); setLoading(true);
    try { await login(form.email, form.password); toast.success('Welcome back!'); navigate('/admin', { replace: true }); }
    catch (e) { setErr(e.response?.data?.message || 'Invalid credentials'); }
    finally { setLoading(false); }
  };

  // Already signed in (e.g. browser Back after login) → straight to the dashboard.
  if (!authLoading && isAuth) return <Navigate to="/admin" replace />;

  return (
    <div className="min-h-screen grid lg:grid-cols-[1.05fr_1fr] bg-white">
      {/* Brand panel */}
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-slate-950 p-12 text-white">
        <div className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:44px_44px]" />
        <div className="absolute -top-40 -right-40 w-[520px] h-[520px] rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="absolute -bottom-48 -left-32 w-[460px] h-[460px] rounded-full bg-teal-400/10 blur-3xl" />

        <div className="relative"><Logo dark /></div>

        <div className="relative max-w-md">
          <motion.div initial={{ opacity: 0, y: 16, rotate: -4 }} animate={{ opacity: 1, y: 0, rotate: -4 }} transition={{ duration: 0.6 }}
            className="mb-10 w-40 h-40 rounded-3xl bg-white/[0.04] ring-1 ring-white/10 backdrop-blur p-5 text-emerald-300 shadow-[0_30px_60px_-20px_rgba(16,185,129,.35)]">
            <QRPattern />
          </motion.div>
          <h2 className="text-4xl font-extrabold tracking-tight leading-[1.1]">
            One QR card.<br /><span className="bg-gradient-to-r from-emerald-300 to-teal-200 bg-clip-text text-transparent">Endless businesses.</span>
          </h2>
          <ul className="mt-8 space-y-5">
            {FEATURES.map(([Icon, t, d], i) => (
              <motion.li key={t} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.1 }}
                className="flex gap-4">
                <div className="w-10 h-10 rounded-xl bg-white/[0.06] ring-1 ring-white/10 grid place-items-center flex-shrink-0"><Icon size={18} className="text-emerald-300" /></div>
                <div><p className="font-semibold">{t}</p><p className="text-sm text-slate-400 mt-0.5">{d}</p></div>
              </motion.li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-slate-500">© {new Date().getFullYear()} TapGrow</p>
      </div>

      {/* Form */}
      <div className="flex items-center justify-center p-6 sm:p-12 bg-[#F6F8FA] lg:bg-white">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="w-full max-w-sm">
          <div className="lg:hidden mb-10 flex justify-center"><Logo /></div>

          <h1 className="text-[28px] font-extrabold tracking-tight text-slate-900">Welcome back</h1>
          <p className="text-sm text-slate-500 mt-1.5">Sign in to manage your QR cards and businesses.</p>

          {err && (
            <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
              className="mt-6 p-3 rounded-xl bg-rose-50 ring-1 ring-rose-200 text-sm text-rose-700">{err}</motion.div>
          )}

          <form onSubmit={submit} className="mt-8 space-y-5">
            <div>
              <label className="lbl">Email</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
                  className="inp pl-10 py-3" placeholder="you@company.com" required autoComplete="username" autoFocus />
              </div>
            </div>
            <div>
              <label className="lbl">Password</label>
              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type={show ? 'text' : 'password'} value={form.password} onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
                  className="inp pl-10 pr-11 py-3" placeholder="••••••••" required autoComplete="current-password" />
                <button type="button" onClick={() => setShow(v => !v)} aria-label={show ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100">
                  {show ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={loading} className="btn-p w-full justify-center py-3 text-[15px] group">
              {loading
                ? <div className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                : <>Sign in <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" /></>}
            </button>
          </form>

          <p className="mt-10 text-center text-xs text-slate-400">Secure admin access · TapGrow</p>
        </motion.div>
      </div>
    </div>
  );
}
