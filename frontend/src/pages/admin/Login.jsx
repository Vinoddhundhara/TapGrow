import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Zap, Mail, Lock, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import toast from 'react-hot-toast';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: 'admin@qrflow.com', password: '' });
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const submit = async e => {
    e.preventDefault(); setErr(''); setLoading(true);
    try { await login(form.email, form.password); toast.success('Welcome!'); navigate('/admin'); }
    catch (e) { setErr(e.response?.data?.message || 'Invalid credentials'); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-violet-600 via-purple-600 to-violet-800 flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
        <div className="bg-white rounded-3xl shadow-2xl p-8">
          <div className="text-center mb-8">
            <div className="inline-flex w-14 h-14 rounded-2xl bg-violet-600 items-center justify-center mb-3 shadow-lg">
              <Zap size={26} className="text-white" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">QRFlow Admin</h1>
            <p className="text-sm text-gray-400 mt-1">Sign in to manage your QR codes</p>
          </div>

          {err && <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600">{err}</div>}

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="lbl">Email</label>
              <div className="relative">
                <Mail size={15} className="absolute left-3.5 top-3 text-gray-400" />
                <input type="email" value={form.email} onChange={e => setForm(p=>({...p,email:e.target.value}))}
                  className="inp pl-10" required />
              </div>
            </div>
            <div>
              <label className="lbl">Password</label>
              <div className="relative">
                <Lock size={15} className="absolute left-3.5 top-3 text-gray-400" />
                <input type={show?'text':'password'} value={form.password} onChange={e => setForm(p=>({...p,password:e.target.value}))}
                  className="inp pl-10 pr-10" required />
                <button type="button" onClick={() => setShow(v=>!v)} className="absolute right-3 top-2.5 text-gray-400">
                  {show ? <EyeOff size={16}/> : <Eye size={16}/>}
                </button>
              </div>
            </div>
            <button type="submit" disabled={loading}
              className="btn-p w-full justify-center py-3 mt-2">
              {loading ? <div className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin"/> : 'Sign In'}
            </button>
          </form>

          <div className="mt-5 p-3 bg-violet-50 rounded-xl text-center text-xs text-gray-500">
            <strong>admin@qrflow.com</strong> · <strong>Admin@123456</strong>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
