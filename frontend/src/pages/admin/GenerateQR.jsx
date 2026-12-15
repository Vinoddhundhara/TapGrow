import React, { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams, Link } from 'react-router-dom';
import { QrCode, Zap, Download, CheckCircle, ArrowLeft, Users, ExternalLink } from 'lucide-react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../../lib/api';
import { PageLoader } from '../../components/UI';

// ── Plan-specific form components ─────────────────────────────────────────────

function BasicForm({ customer, onGenerate, loading }) {
  const [form, setForm] = useState({
    name: customer?.businessName ? `${customer.businessName} — Google Review` : '',
    prefix: 'QR',
    destinationUrl: '',
    color: '#6b7280',
  });
  const s = (k, v) => setForm(p => ({ ...p, [k]: v }));

  return (
    <div className="space-y-4">
      <div className="p-4 bg-gray-50 border border-gray-200 rounded-2xl text-sm">
        <p className="font-semibold text-gray-700 mb-1">🥉 Basic Plan — Static QR</p>
        <p className="text-gray-500 text-xs">QR will directly encode the Google Review URL. No landing page. Scan = Go to Google.</p>
      </div>
      <div>
        <label className="lbl">QR Name</label>
        <input value={form.name} onChange={e => s('name', e.target.value)} className="inp" placeholder="e.g. Google Review QR" required />
      </div>
      <div>
        <label className="lbl">Google Review URL *</label>
        <input value={form.destinationUrl} onChange={e => s('destinationUrl', e.target.value)}
          className="inp" placeholder="https://g.page/review/..." required />
        <p className="text-xs text-gray-400 mt-1">Customer scan karega → seedha Google review page</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="lbl">ID Prefix</label>
          <input value={form.prefix} onChange={e => s('prefix', e.target.value.toUpperCase())} className="inp font-mono" maxLength={6} />
        </div>
        <div>
          <label className="lbl">QR Color</label>
          <div className="flex items-center gap-2">
            <input type="color" value={form.color} onChange={e => s('color', e.target.value)} className="w-10 h-10 rounded-xl border cursor-pointer p-0.5" />
            <span className="font-mono text-sm text-gray-500">{form.color}</span>
          </div>
        </div>
      </div>
      <button onClick={() => onGenerate(form)} disabled={!form.name || !form.destinationUrl || loading}
        className="btn btn-p w-full justify-center py-3 text-base">
        {loading ? <div className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" /> : <><QrCode size={16} />Generate Basic QR</>}
      </button>
    </div>
  );
}

function MediumForm({ customer, onGenerate, loading }) {
  const [form, setForm] = useState({
    name: customer?.businessName ? `${customer.businessName} — Smart Card` : '',
    prefix: 'QR',
    color: '#7c3aed',
    // Business data to pre-fill
    businessName: customer?.businessName || '',
    ownerName: customer?.name || '',
    phone: customer?.phone || '',
    email: customer?.email || '',
    address: customer?.address || '',
    category: customer?.category || '',
    description: '',
    googleUrl: '',
    whatsapp: customer?.phone || '',
    instagramUrl: '', facebookUrl: '', youtubeUrl: '', websiteUrl: '',
  });
  const [logo, setLogo] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const s = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const CATEGORIES = ['Restaurant','Cafe','Hotel','Salon & Beauty','Healthcare','Gym & Fitness','Education','Boutique','Retail','Automotive','Real Estate','Technology','Other'];

  return (
    <div className="space-y-4">
      <div className="p-4 bg-violet-50 border border-violet-200 rounded-2xl text-sm">
        <p className="font-semibold text-violet-700 mb-1">🥈 Medium Plan — Dynamic QR</p>
        <p className="text-violet-600 text-xs">QR → Landing page with business details. <strong>Aap fill kar rahe ho</strong> customer ki taraf se. Customer ko kuch nahi karna.</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="lbl">QR Name</label>
          <input value={form.name} onChange={e => s('name', e.target.value)} className="inp" required />
        </div>
        <div>
          <label className="lbl">ID Prefix</label>
          <input value={form.prefix} onChange={e => s('prefix', e.target.value.toUpperCase())} className="inp font-mono" maxLength={6} />
        </div>
      </div>

      <div className="border-t border-gray-100 pt-4">
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Business Details (Aap Fill Karo)</p>

        {/* Logo */}
        <label className="flex items-center gap-3 p-3 border-2 border-dashed border-gray-200 rounded-2xl cursor-pointer hover:border-violet-300 mb-3">
          <div className="w-12 h-12 rounded-xl bg-violet-50 flex items-center justify-center overflow-hidden flex-shrink-0">
            {logoPreview ? <img src={logoPreview} className="w-full h-full object-cover rounded-xl" /> : <QrCode size={18} className="text-violet-300" />}
          </div>
          <div><p className="text-sm font-medium text-gray-700">{logoPreview ? '✅ Logo Selected' : 'Upload Business Logo'}</p><p className="text-xs text-gray-400">Optional · JPG, PNG</p></div>
          <input type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files[0]; if(f){ setLogo(f); setLogoPreview(URL.createObjectURL(f)); } }} />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2"><label className="lbl">Business Name *</label><input value={form.businessName} onChange={e => s('businessName', e.target.value)} className="inp" required /></div>
          <div><label className="lbl">Owner Name *</label><input value={form.ownerName} onChange={e => s('ownerName', e.target.value)} className="inp" required /></div>
          <div><label className="lbl">Category</label>
            <select value={form.category} onChange={e => s('category', e.target.value)} className="sel">
              <option value="">Select…</option>
              {CATEGORIES.map(c => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div><label className="lbl">Phone</label><input value={form.phone} onChange={e => s('phone', e.target.value)} className="inp" /></div>
          <div><label className="lbl">Address</label><input value={form.address} onChange={e => s('address', e.target.value)} className="inp" /></div>
          <div className="col-span-2"><label className="lbl">Description</label><textarea value={form.description} onChange={e => s('description', e.target.value)} className="inp resize-none" rows={2} /></div>
        </div>

        <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mt-3 mb-2">Links</p>
        <div className="space-y-2">
          {[
            ['googleUrl',    '⭐', 'Google Review URL (required)', 'https://g.page/review/...', true],
            ['whatsapp',     '💬', 'WhatsApp Number', '919876543210', false],
            ['instagramUrl', '📸', 'Instagram URL', 'https://instagram.com/...', false],
            ['websiteUrl',   '🌐', 'Website URL', 'https://...', false],
          ].map(([key, emoji, label, ph, req]) => (
            <div key={key} className="flex items-center gap-2">
              <span className="text-lg w-6 flex-shrink-0">{emoji}</span>
              <input value={form[key]} onChange={e => s(key, e.target.value)} className="inp text-sm flex-1" placeholder={`${label}: ${ph}`} required={req} />
            </div>
          ))}
        </div>

        <div className="mt-3">
          <label className="lbl">QR Color</label>
          <div className="flex items-center gap-2">
            <input type="color" value={form.color} onChange={e => s('color', e.target.value)} className="w-10 h-10 rounded-xl border cursor-pointer p-0.5" />
            <span className="font-mono text-sm text-gray-500">{form.color}</span>
          </div>
        </div>
      </div>

      <button onClick={() => onGenerate({ ...form, logo })} disabled={!form.name || !form.businessName || !form.googleUrl || loading}
        className="btn btn-p w-full justify-center py-3 text-base">
        {loading ? <div className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" /> : <><Zap size={16} />Generate & Publish Medium QR</>}
      </button>
    </div>
  );
}

function ProForm({ customer, onGenerate, loading }) {
  const [form, setForm] = useState({
    name: customer?.businessName ? `${customer.businessName} — Pro Card` : '',
    prefix: 'QR',
    color: '#d97706',
  });
  const s = (k, v) => setForm(p => ({ ...p, [k]: v }));

  return (
    <div className="space-y-4">
      <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-sm">
        <p className="font-semibold text-amber-700 mb-1">🥇 Pro Plan — Dynamic QR</p>
        <p className="text-amber-600 text-xs">QR → Customer khud apna data bharta hai (phone OTP se). <strong>Aapka kaam zero.</strong> Card do, customer scan karke fill kar lega.</p>
      </div>
      <div>
        <label className="lbl">QR Name</label>
        <input value={form.name} onChange={e => s('name', e.target.value)} className="inp" required />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="lbl">ID Prefix</label>
          <input value={form.prefix} onChange={e => s('prefix', e.target.value.toUpperCase())} className="inp font-mono" maxLength={6} />
        </div>
        <div>
          <label className="lbl">QR Color</label>
          <div className="flex items-center gap-2">
            <input type="color" value={form.color} onChange={e => s('color', e.target.value)} className="w-10 h-10 rounded-xl border cursor-pointer p-0.5" />
            <span className="font-mono text-sm text-gray-500">{form.color}</span>
          </div>
        </div>
      </div>
      <div className="p-3 bg-gray-50 rounded-xl text-xs text-gray-500 space-y-1">
        <p>✅ Customer scan karega</p>
        <p>✅ Apna phone number dalega</p>
        <p>✅ OTP verify karega</p>
        <p>✅ Business details bhrega (sab links)</p>
        <p>✅ 15 min mein auto-publish ya manual publish</p>
      </div>
      <button onClick={() => onGenerate(form)} disabled={!form.name || loading}
        className="btn btn-p w-full justify-center py-3 text-base" style={{ background: '#d97706' }}>
        {loading ? <div className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" /> : <><QrCode size={16} />Generate Pro QR</>}
      </button>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function GenerateQR() {
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();
  const customerId = searchParams.get('customerId');
  const [generated, setGenerated] = useState(null);

  const { data: customerData, isLoading: custLoading } = useQuery({
    queryKey: ['customer-for-qr', customerId],
    queryFn: () => api.get(`/customers/${customerId}`).then(r => r.data),
    enabled: !!customerId,
  });

  const { data: plansData } = useQuery({
    queryKey: ['plans'],
    queryFn: () => api.get('/plans').then(r => r.data.plans),
    staleTime: Infinity,
  });

  const customer = customerData?.customer;
  const plan = customer?.plan;
  const planInfo = plansData?.[plan];

  const generateMedium = useMutation({
    mutationFn: async (form) => {
      // Step 1: generate QR as JSON
      const { data: genData } = await api.post('/qr/generate', {
        name: form.name,
        prefix: form.prefix || 'QR',
        color: form.color,
        customerId: customerId || undefined,
      });

      // Step 2: fill medium plan data (multipart — has logo)
      const fillFd = new FormData();
      const fields = ['businessName','ownerName','phone','email','address','category','description','googleUrl','whatsapp','instagramUrl','facebookUrl','youtubeUrl','websiteUrl'];
      fields.forEach(k => { if (form[k]) fillFd.append(k, form[k]); });
      if (form.logo) fillFd.append('logo', form.logo);
      await api.put(`/qr/${genData.qr._id}/medium-fill`, fillFd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      return genData;
    },
    onSuccess: ({ qr }) => {
      setGenerated(qr);
      toast.success(`✅ QR ${qr.qrId} generated & published!`);
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: err => toast.error(err.response?.data?.message || 'Failed'),
  });

  const generateOther = useMutation({
    mutationFn: async (form) => {
      // Send as plain JSON — no file upload needed for Basic/Pro
      const { data } = await api.post('/qr/generate', {
        name: form.name,
        prefix: form.prefix || 'QR',
        color: form.color || '#7c3aed',
        customerId: customerId || undefined,
        destinationUrl: form.destinationUrl || undefined,
      });
      return data;
    },
    onSuccess: ({ qr }) => {
      setGenerated(qr);
      toast.success(`✅ QR ${qr.qrId} generated!`);
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: err => toast.error(err.response?.data?.message || 'Failed'),
  });

  const isPending = generateMedium.isPending || generateOther.isPending;

  if (customerId && custLoading) return <PageLoader />;

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link to={customerId ? `/admin/customers/${customerId}` : '/admin/qr'} className="p-2 rounded-xl hover:bg-gray-100 text-gray-500">
          <ArrowLeft size={18} />
        </Link>
        <div>
          <h1 className="text-2xl font-black text-gray-900">Generate QR Code</h1>
          {customer && (
            <p className="text-sm text-gray-500 mt-0.5">
              For: <strong className="text-gray-800">{customer.businessName}</strong>
              <span className="ml-2 badge bg-violet-100 text-violet-700">{planInfo?.badge} {planInfo?.name}</span>
            </p>
          )}
        </div>
      </div>

      {/* Customer not selected — show picker */}
      {!customerId && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <p className="font-semibold text-gray-800 mb-3 flex items-center gap-2"><Users size={16} />Select a Customer</p>
          <p className="text-sm text-gray-500 mb-3">QR type depends on the customer's plan. Select a customer first, or generate without linking.</p>
          <div className="flex gap-3 flex-wrap">
            <Link to="/admin/customers" className="btn btn-s">Go to Customers →</Link>
            <span className="text-sm text-gray-400 self-center">or generate without customer below</span>
          </div>
        </div>
      )}

      {/* Success state */}
      {generated ? (
        <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-green-100 rounded-2xl flex-shrink-0"><CheckCircle size={24} className="text-green-500" /></div>
            <div>
              <h3 className="font-black text-gray-900 text-lg">QR Generated!</h3>
              <p className="text-sm text-gray-500">
                ID: <strong className="font-mono text-violet-600">{generated.qrId}</strong> ·
                Plan: {planInfo?.badge || ''} {generated.customerPlan?.toUpperCase() || 'No plan'} ·
                Mode: {generated.mode}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-5">
            <div className="flex-shrink-0">
              <div className="w-48 h-48 rounded-2xl border border-gray-100 p-2 bg-gray-50 flex items-center justify-center overflow-hidden">
                {generated.imageUrl && <img src={generated.imageUrl} alt="QR" className="w-full h-full object-contain" />}
              </div>
              <a href={generated.imageUrl} download={`${generated.qrId}.svg`} className="btn btn-s w-full justify-center mt-2 text-xs">
                <Download size={12} />Download SVG
              </a>
            </div>
            <div className="flex-1 space-y-2 text-sm">
              <div className="p-3 bg-gray-50 rounded-xl">
                <p className="text-xs text-gray-400">QR Encodes</p>
                <p className="text-xs text-violet-600 break-all mt-0.5">{generated.regUrl}</p>
              </div>
              <div className="p-3 bg-gray-50 rounded-xl">
                <p className="text-xs text-gray-400">Status</p>
                <p className="font-semibold text-gray-800 mt-0.5">
                  {generated.status === 'published' ? '🟢 Live' :
                   generated.status === 'pending_admin_fill' ? '🟡 Needs data fill' :
                   '🔵 Waiting for customer'}
                </p>
              </div>
              {generated.status === 'published' && (
                <a href={`/p/${generated.qrId}`} target="_blank" rel="noopener noreferrer"
                  className="btn btn-s w-full justify-center text-xs">
                  <ExternalLink size={12} />View Landing Page
                </a>
              )}
            </div>
          </div>

          <div className="flex gap-3">
            <button onClick={() => setGenerated(null)} className="btn btn-p flex-1 justify-center">Generate Another</button>
            <Link to="/admin/qr" className="btn btn-s flex-1 justify-center">View All QRs</Link>
          </div>
        </motion.div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          {/* Plan-specific form */}
          {(!customer || plan === 'basic') && (
            <BasicForm customer={customer} loading={isPending}
              onGenerate={f => generateOther.mutate(f)} />
          )}
          {plan === 'medium' && (
            <MediumForm customer={customer} loading={isPending}
              onGenerate={f => generateMedium.mutate(f)} />
          )}
          {(plan === 'pro' || (!customer && !plan)) && plan !== 'basic' && plan !== 'medium' && (
            <ProForm customer={customer} loading={isPending}
              onGenerate={f => generateOther.mutate(f)} />
          )}
        </div>
      )}
    </div>
  );
}
