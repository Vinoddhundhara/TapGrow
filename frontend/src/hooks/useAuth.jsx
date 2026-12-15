import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../lib/api';

const Ctx = createContext(null);

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(() => { try { return JSON.parse(localStorage.getItem('qrf_admin')); } catch { return null; } });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!localStorage.getItem('qrf_token')) { setLoading(false); return; }
    api.get('/auth/me')
      .then(r => setAdmin(r.data.admin))
      .catch(() => { localStorage.clear(); setAdmin(null); })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('qrf_token', data.token);
    localStorage.setItem('qrf_admin', JSON.stringify(data.admin));
    setAdmin(data.admin);
  };

  const logout = () => { localStorage.clear(); setAdmin(null); };

  return <Ctx.Provider value={{ admin, loading, login, logout, isAuth: !!admin }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
