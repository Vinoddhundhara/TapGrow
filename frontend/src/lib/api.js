import axios from 'axios';

// Auto-detect: agar localhost pe ho to proxy use karo, warna direct backend IP
const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
const BASE_URL = isLocalhost
  ? '/api'                              // Vite proxy handles it
  : `http://192.168.1.22:5000/api`;    // Phone/external: direct to backend

const api = axios.create({ baseURL: BASE_URL, withCredentials: false });

api.interceptors.request.use(cfg => {
  const t = localStorage.getItem('qrf_token');
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

api.interceptors.response.use(r => r, err => {
  if (err.response?.status === 401 && !window.location.pathname.includes('/login')) {
    localStorage.clear();
    window.location.href = '/login';
  }
  return Promise.reject(err);
});

export default api;
