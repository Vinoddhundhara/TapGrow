import axios from 'axios';

// Always same-origin: in dev the Vite server (also reachable from phones on the LAN)
// proxies /api to the backend; in production Express serves both the app and /api.
// A hard-coded LAN IP here would break every QR scanned outside the office network.
const BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({ baseURL: BASE_URL, withCredentials: false });

api.interceptors.request.use(cfg => {
  const t = localStorage.getItem('qrf_token');
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

api.interceptors.response.use(r => r, err => {
  // Only admin screens should bounce to login — never a customer viewing a public QR page.
  if (err.response?.status === 401 && window.location.pathname.startsWith('/admin')) {
    localStorage.clear();
    window.location.replace('/login');
  }
  return Promise.reject(err);
});

export default api;
