import React, { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './hooks/useAuth';
import { Spinner } from './components/UI';
import AdminLayout from './components/AdminLayout';

const Login = lazy(() => import('./pages/admin/Login'));
const Overview = lazy(() => import('./pages/admin/Overview'));
const QRCards = lazy(() => import('./pages/admin/QRCards'));
const PrintCards = lazy(() => import('./pages/admin/PrintCards'));
const Businesses = lazy(() => import('./pages/admin/Businesses'));
const BusinessEditor = lazy(() => import('./pages/admin/BusinessEditor'));
const Analytics = lazy(() => import('./pages/admin/Analytics'));
const Settings = lazy(() => import('./pages/admin/Settings'));

const QRPage = lazy(() => import('./pages/public/QRPage'));

function Guard({ children }) {
  const { isAuth, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center"><Spinner size="lg" /></div>;
  return isAuth ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><Spinner size="lg" /></div>}>
    <Routes>
      {/* Public */}
      <Route path="/login" element={<Login />} />
      {/* Permanent dynamic QR URL printed on every card */}
      <Route path="/q/:code" element={<QRPage />} />
      {/* Readable link: /business-name/K7M3P (printed cards keep using /q/K7M3P) */}

      {/* Admin */}
      <Route path="/admin" element={<Guard><AdminLayout /></Guard>}>
        <Route index element={<Overview />} />
        <Route path="cards" element={<QRCards />} />
        <Route path="cards/print" element={<PrintCards />} />
        <Route path="businesses" element={<Businesses />} />
        <Route path="businesses/new" element={<BusinessEditor />} />
        <Route path="businesses/:id" element={<BusinessEditor key="edit" />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="settings" element={<Settings />} />
      </Route>

      <Route path="/" element={<Navigate to="/admin" replace />} />
      <Route path="/:slug/:code" element={<QRPage />} />
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
    </Suspense>
  );
}
