import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { LayoutDashboard, QrCode, PlusCircle, Settings, LogOut, Zap, ChevronLeft, ChevronRight, Users } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import toast from 'react-hot-toast';

const NAV = [
  { to: '/admin', icon: LayoutDashboard, label: 'Dashboard', end: true },
  { to: '/admin/customers', icon: Users, label: 'Customers' },
  { to: '/admin/qr', icon: QrCode, label: 'QR Codes' },
  { to: '/admin/generate', icon: PlusCircle, label: 'Generate QR' },
  { to: '/admin/settings', icon: Settings, label: 'Settings' },
];

export default function AdminLayout() {
  const [col, setCol] = useState(false);
  const { admin, logout } = useAuth();
  const navigate = useNavigate();
  const sw = col ? 68 : 240;

  const handleLogout = () => { logout(); toast.success('Logged out'); navigate('/login'); };

  return (
    <div className="min-h-screen bg-[#F7F7FC] flex">
      {/* Sidebar */}
      <motion.aside animate={{ width: sw }} transition={{ duration: 0.2 }}
        className="fixed left-0 top-0 h-full bg-white border-r border-violet-100 flex flex-col z-30 overflow-hidden shadow-sm">
        {/* Logo */}
        <div className="flex items-center gap-3 px-4 py-5 border-b border-violet-100 min-h-[68px]">
          <div className="w-9 h-9 rounded-xl bg-violet-600 flex items-center justify-center flex-shrink-0">
            <Zap size={18} className="text-white" />
          </div>
          <AnimatePresence>
            {!col && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
                <p className="font-bold text-gray-900 leading-none">QRFlow</p>
                <p className="text-xs text-gray-400 mt-0.5">Admin Panel</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Nav */}
        <nav className="flex-1 py-3 px-2 space-y-0.5 overflow-y-auto">
          {NAV.map(item => (
            <NavLink key={item.to} to={item.to} end={item.end}
              title={col ? item.label : undefined}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <item.icon size={18} className="flex-shrink-0" />
              {!col && <span>{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        {/* User + collapse */}
        <div className="border-t border-violet-100 p-3 space-y-1">
          {!col && (
            <div className="px-3 py-2 rounded-xl bg-violet-50 mb-2">
              <p className="text-xs font-semibold text-violet-800 truncate">{admin?.name}</p>
              <p className="text-xs text-violet-500 truncate">{admin?.email}</p>
            </div>
          )}
          <button onClick={handleLogout} className="nav-link w-full text-red-500 hover:bg-red-50 hover:text-red-600">
            <LogOut size={16} className="flex-shrink-0" />
            {!col && <span>Logout</span>}
          </button>
          <button onClick={() => setCol(v => !v)}
            className="nav-link w-full justify-center text-gray-400 hover:text-violet-600">
            {col ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>
      </motion.aside>

      {/* Main */}
      <motion.main animate={{ marginLeft: sw }} transition={{ duration: 0.2 }} className="flex-1 min-h-screen">
        <div className="p-6 max-w-6xl mx-auto">
          <Outlet />
        </div>
      </motion.main>
    </div>
  );
}
