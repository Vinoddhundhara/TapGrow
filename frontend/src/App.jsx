import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './hooks/useAuth';
import { Spinner } from './components/UI';
import AdminLayout from './components/AdminLayout';

import Login from './pages/admin/Login';
import Dashboard from './pages/admin/Dashboard';
import Customers from './pages/admin/Customers';
import CustomerDetail from './pages/admin/CustomerDetail';
import GenerateQR from './pages/admin/GenerateQR';
import QRList from './pages/admin/QRList';
import Settings from './pages/admin/Settings';

import Register from './pages/public/Register';
import Landing from './pages/public/Landing';

function Guard({ children }) {
  const { isAuth, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center"><Spinner size="lg" /></div>;
  return isAuth ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/login" element={<Login />} />
      <Route path="/register/:qrId" element={<Register />} />
      <Route path="/p/:qrId" element={<Landing />} />

      {/* Admin */}
      <Route path="/admin" element={<Guard><AdminLayout /></Guard>}>
        <Route index element={<Dashboard />} />
        <Route path="customers" element={<Customers />} />
        <Route path="customers/:id" element={<CustomerDetail />} />
        <Route path="generate" element={<GenerateQR />} />
        <Route path="qr" element={<QRList />} />
        <Route path="settings" element={<Settings />} />
      </Route>

      <Route path="/" element={<Navigate to="/admin" replace />} />
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}
