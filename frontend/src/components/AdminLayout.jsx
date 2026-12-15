import React, { Suspense, useEffect, useState } from 'react';
import { PageLoader } from './UI';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, QrCode, Settings, LogOut, ChevronsLeft, ChevronsRight, Store, BarChart3, Menu, X, Plus,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import Logo, { LogoMark } from './Logo';
import toast from 'react-hot-toast';

const NAV = [
  { to: '/admin', icon: LayoutDashboard, label: 'Overview', end: true },
  { to: '/admin/cards', icon: QrCode, label: 'QR Cards' },
  { to: '/admin/businesses', icon: Store, label: 'Businesses' },
  { to: '/admin/analytics', icon: BarChart3, label: 'Analytics' },
];

function useIsDesktop() {
  const q = '(min-width: 1024px)';
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const fn = () => setM(mq.matches);
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, []);
  return m;
}

const initials = (n = '') => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || 'A';

export default function AdminLayout() {
  const [col, setCol] = useState(() => localStorage.getItem('tg_nav_col') === '1');
  const [drawer, setDrawer] = useState(false);
  const { admin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const desktop = useIsDesktop();
  const collapsed = desktop && col;
  const sw = collapsed ? 76 : 248;

  useEffect(() => { setDrawer(false); }, [location.pathname]);
  useEffect(() => { localStorage.setItem('tg_nav_col', col ? '1' : '0'); }, [col]);

  const handleLogout = () => { logout(); toast.success('Logged out'); navigate('/login', { replace: true }); };

  const link = (item) => (
    <NavLink key={item.to} to={item.to} end={item.end}
      title={collapsed ? item.label : undefined}
      className={({ isActive }) => `nav-link ${collapsed ? 'justify-center' : ''} ${isActive ? 'active' : ''}`}>
      <item.icon size={18} strokeWidth={2} className="flex-shrink-0" />
      {!collapsed && <span>{item.label}</span>}
    </NavLink>
  );

  return (
    <div className="min-h-screen bg-[#F6F8FA] flex">
      {/* Mobile top bar */}
      {!desktop && (
        <header className="fixed top-0 inset-x-0 h-14 bg-slate-950/95 backdrop-blur flex items-center justify-between px-3 z-30">
          <div className="flex items-center gap-2">
            <button onClick={() => setDrawer(true)} className="p-2 rounded-xl hover:bg-white/10 text-slate-300" aria-label="Open menu"><Menu size={20} /></button>
            <Logo dark />
          </div>
          <button onClick={() => navigate('/admin/businesses/new')} className="p-2 rounded-xl bg-emerald-500 text-white" aria-label="Register business"><Plus size={18} /></button>
        </header>
      )}
      <AnimatePresence>
        {!desktop && drawer && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-40" onClick={() => setDrawer(false)} />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <motion.aside
        animate={desktop ? { width: sw, x: 0 } : { width: 272, x: drawer ? 0 : -290 }}
        initial={false}
        transition={{ type: 'spring', stiffness: 400, damping: 40 }}
        className="fixed left-0 top-0 h-full bg-slate-950 flex flex-col z-50 overflow-hidden">
        {/* soft glow */}
        <div className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className={`relative flex items-center h-[72px] px-5 ${collapsed ? 'justify-center px-0' : 'justify-between'}`}>
          {collapsed ? <LogoMark size={34} /> : <Logo dark sub="Admin" />}
          {!desktop && <button onClick={() => setDrawer(false)} className="p-1.5 text-slate-500 hover:text-white"><X size={18} /></button>}
        </div>

        <div className={`relative px-3 pb-2 ${collapsed ? 'flex justify-center' : ''}`}>
          <button onClick={() => navigate('/admin/businesses/new')} title="Register business"
            className={`flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors ${collapsed ? 'w-11 h-11' : 'w-full py-2.5'}`}>
            <Plus size={17} strokeWidth={2.5} />{!collapsed && 'Register business'}
          </button>
        </div>

        <nav className="relative flex-1 py-3 px-3 space-y-1 overflow-y-auto">
          {!collapsed && <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-600">Manage</p>}
          {NAV.map(link)}
          <div className="pt-4">
            {!collapsed && <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-600">Account</p>}
            {link({ to: '/admin/settings', icon: Settings, label: 'Settings' })}
          </div>
        </nav>

        <div className="relative p-3 border-t border-white/5">
          <div className={`flex items-center gap-3 rounded-xl p-2 ${collapsed ? 'justify-center' : 'bg-white/[0.04]'}`}>
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-slate-700 to-slate-800 ring-1 ring-white/10 grid place-items-center text-xs font-bold text-emerald-300 flex-shrink-0">
              {initials(admin?.name)}
            </div>
            {!collapsed && (
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white truncate">{admin?.name}</p>
                <p className="text-[11px] text-slate-500 truncate">{admin?.email}</p>
              </div>
            )}
            {!collapsed && (
              <button onClick={handleLogout} title="Log out" className="p-2 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-white/5">
                <LogOut size={16} />
              </button>
            )}
          </div>
          {collapsed && (
            <button onClick={handleLogout} title="Log out" className="nav-link w-full justify-center mt-1 hover:text-rose-400"><LogOut size={16} /></button>
          )}
          {desktop && (
            <button onClick={() => setCol(v => !v)} title={col ? 'Expand' : 'Collapse'}
              className="mt-2 w-full flex items-center justify-center gap-2 py-1.5 rounded-lg text-[11px] font-medium text-slate-600 hover:text-slate-300 hover:bg-white/5">
              {col ? <ChevronsRight size={15} /> : <><ChevronsLeft size={15} /> Collapse</>}
            </button>
          )}
        </div>
      </motion.aside>

      <motion.main animate={{ marginLeft: desktop ? sw : 0 }} initial={false} transition={{ type: 'spring', stiffness: 400, damping: 40 }}
        className={`flex-1 min-h-screen min-w-0 ${desktop ? '' : 'pt-14'}`}>
        <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto">
          <Suspense fallback={<PageLoader />}><Outlet /></Suspense>
        </div>
      </motion.main>
    </div>
  );
}
