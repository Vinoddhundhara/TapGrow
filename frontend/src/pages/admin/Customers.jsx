import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  UserPlus, Search, Edit2, Trash2, Eye, Users,
  QrCode, TrendingUp, IndianRupee, RefreshCw
} from 'lucide-react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../../lib/api';
import { PageLoader, Pagination, Confirm, Modal } from '../../components/UI';

const PLAN_COLORS = {
  basic:  { bg: 'bg-gray-100',   text: 'text-gray-700',   border: 'border-gray-300',  label: '🥉 Basic'  },
  medium: { bg: 'bg-violet-100', text: 'text-violet-700', border: 'border-violet-300', label: '🥈 Medium' },
  pro:    { bg: 'bg-amber-100',  text: 'text-amber-700',  border: 'border-amber-300',  label: '🥇 Pro'    },
};

const CATEGORIES = ['Restaurant','Cafe','Hotel','Salon & Beauty','Healthcare','Gym & Fitness','Education','Boutique','Retail','Automotive','Real Estate','Technology','Other'];

function PlanBadge({ plan }) {
  const cfg = PLAN_COLORS[plan] || PLAN_COLORS.basic;
  return <span className={`badge ${cfg.bg} ${cfg.text}`}>{cfg.label}</span>;
}

function CustomerForm({ initial = {}, onSave, onCancel, loading, plans }) {
  const [form, setForm] = useState({
    name: '', businessName: '', phone: '', email: '',
    address: '', category: '', plan: 'medium',
    billingType: 'monthly', setupPaid: false, notes: '',
    ...initial,
  });
  const s = (k, v) => setForm(p => ({ ...p, [k]: v }));
  const planInfo = plans?.[form.plan];

  return (
    <form onSubmit={e => { e.preventDefault(); onSave(form); }} className="space-y-4">

      {/* Plan Selection */}
      <div>
        <label className="lbl">Plan *</label>
        <div className="grid grid-cols-3 gap-2">
          {Object.entries(plans || {}).map(([key, p]) => (
            <button key={key} type="button" onClick={() => s('plan', key)}
              className={`p-3 rounded-2xl border-2 text-center transition-all ${form.plan === key
                ? 'border-violet-500 bg-violet-50'
                : 'border-gray-200 bg-white hover:border-violet-200'}`}>
              <div className="text-2xl mb-1">{p.badge}</div>
              <p className="text-xs font-bold text-gray-800">{p.name}</p>
              <p className="text-xs text-violet-600 font-semibold">₹{p.monthlyPrice}/mo</p>
            </button>
          ))}
        </div>
        {planInfo && (
          <div className="mt-2 p-3 bg-gray-50 rounded-xl text-xs text-gray-600 space-y-1">
            <p className="font-semibold text-gray-800">Plan includes:</p>
            {planInfo.features.slice(0, 3).map((f, i) => <p key={i}>✓ {f}</p>)}
            <p className="text-gray-400">Setup fee: ₹{planInfo.setupFee} · Extra card: ₹{planInfo.extraCardPrice}</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className="lbl">Business Name *</label>
          <input value={form.businessName} onChange={e => s('businessName', e.target.value)} className="inp" placeholder="e.g. Sharma Restaurant" required />
        </div>
        <div>
          <label className="lbl">Owner Name *</label>
          <input value={form.name} onChange={e => s('name', e.target.value)} className="inp" placeholder="Full name" required />
        </div>
        <div>
          <label className="lbl">Phone *</label>
          <input value={form.phone} onChange={e => s('phone', e.target.value)} className="inp" placeholder="9876543210" required />
        </div>
        <div>
          <label className="lbl">Email</label>
          <input type="email" value={form.email} onChange={e => s('email', e.target.value)} className="inp" placeholder="email@example.com" />
        </div>
        <div>
          <label className="lbl">Category</label>
          <select value={form.category} onChange={e => s('category', e.target.value)} className="sel">
            <option value="">Select…</option>
            {CATEGORIES.map(c => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div className="col-span-2">
          <label className="lbl">Address</label>
          <input value={form.address} onChange={e => s('address', e.target.value)} className="inp" placeholder="City, State" />
        </div>
      </div>

      {/* Billing */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="lbl">Billing Type</label>
          <select value={form.billingType} onChange={e => s('billingType', e.target.value)} className="sel">
            <option value="monthly">Monthly (₹{planInfo?.monthlyPrice}/mo)</option>
            <option value="yearly">Yearly (₹{planInfo?.yearlyPrice}/yr)</option>
          </select>
        </div>
        <div className="flex items-end pb-0.5">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={form.setupPaid}
              onChange={e => s('setupPaid', e.target.checked)} className="rounded w-4 h-4" />
            <span className="text-sm font-medium text-gray-700">Setup fee paid (₹{planInfo?.setupFee})</span>
          </label>
        </div>
      </div>

      <div>
        <label className="lbl">Notes</label>
        <textarea value={form.notes} onChange={e => s('notes', e.target.value)} className="inp resize-none" rows={2} placeholder="Internal notes…" />
      </div>

      {/* Cost summary */}
      {planInfo && (
        <div className="p-4 bg-violet-50 border border-violet-200 rounded-2xl text-sm space-y-1">
          <p className="font-bold text-violet-800">💰 Billing Summary</p>
          {!form.setupPaid && <p className="text-violet-700">Setup fee: <strong>₹{planInfo.setupFee}</strong> (one-time)</p>}
          <p className="text-violet-700">
            Subscription: <strong>₹{form.billingType === 'yearly' ? planInfo.yearlyPrice + '/year' : planInfo.monthlyPrice + '/month'}</strong>
          </p>
          {!form.setupPaid && (
            <p className="text-violet-600 font-semibold">
              First payment: ₹{planInfo.setupFee + (form.billingType === 'monthly' ? planInfo.monthlyPrice : planInfo.yearlyPrice)}
            </p>
          )}
        </div>
      )}

      <div className="flex gap-3 pt-2">
        <button type="button" className="btn btn-s flex-1 justify-center" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-p flex-1 justify-center" disabled={loading}>
          {loading ? 'Saving…' : initial._id ? 'Update Customer' : 'Add Customer'}
        </button>
      </div>
    </form>
  );
}

export default function Customers() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [filterPlan, setFilterPlan] = useState('');
  const [modal, setModal] = useState(null);
  const [delId, setDelId] = useState(null);

  const { data: plansData } = useQuery({
    queryKey: ['plans'],
    queryFn: () => api.get('/plans').then(r => r.data.plans),
    staleTime: Infinity,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['customers', page, search, filterPlan],
    queryFn: () => api.get('/customers', { params: { page, limit: 15, search, plan: filterPlan } }).then(r => r.data),
  });

  const { data: statsData } = useQuery({
    queryKey: ['customer-stats'],
    queryFn: () => api.get('/customers/stats/overview').then(r => r.data),
    refetchInterval: 15000,
  });

  const save = useMutation({
    mutationFn: (form) => {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      return modal?._id
        ? api.put(`/customers/${modal._id}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } })
        : api.post('/customers', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
    },
    onSuccess: () => {
      toast.success(modal?._id ? 'Customer updated!' : 'Customer added!');
      qc.invalidateQueries({ queryKey: ['customers'] });
      qc.invalidateQueries({ queryKey: ['customer-stats'] });
      setModal(null);
    },
    onError: err => toast.error(err.response?.data?.message || 'Failed'),
  });

  const del = useMutation({
    mutationFn: id => api.delete(`/customers/${id}`),
    onSuccess: () => { toast.success('Deleted'); qc.invalidateQueries({ queryKey: ['customers'] }); setDelId(null); }
  });

  if (isLoading && !data) return <PageLoader />;
  const stats = statsData?.stats || {};

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-black text-gray-900">Customers</h1>
          <p className="text-sm text-gray-400">Manage all clients and their plans</p>
        </div>
        <button onClick={() => setModal('new')} className="btn btn-p">
          <UserPlus size={15} />Add Customer
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { label: 'Total', value: stats.total || 0, icon: Users, bg: 'bg-violet-50', color: 'text-violet-600' },
          { label: '🥉 Basic', value: stats.basic || 0, icon: QrCode, bg: 'bg-gray-50', color: 'text-gray-600' },
          { label: '🥈 Medium', value: stats.medium || 0, icon: QrCode, bg: 'bg-violet-50', color: 'text-violet-600' },
          { label: '🥇 Pro', value: stats.pro || 0, icon: QrCode, bg: 'bg-amber-50', color: 'text-amber-600' },
          { label: 'Monthly Revenue', value: `₹${stats.monthlyRevenue || 0}`, icon: IndianRupee, bg: 'bg-green-50', color: 'text-green-600' },
        ].map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
            className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl ${s.bg} flex items-center justify-center flex-shrink-0`}>
              <s.icon size={18} className={s.color} />
            </div>
            <div>
              <p className="text-lg font-black text-gray-900 leading-none">{s.value}</p>
              <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search size={14} className="absolute left-3 top-3 text-gray-400" />
          <input className="inp pl-9" placeholder="Search by name, phone, business…"
            value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <select value={filterPlan} onChange={e => { setFilterPlan(e.target.value); setPage(1); }} className="sel w-auto">
          <option value="">All Plans</option>
          <option value="basic">🥉 Basic</option>
          <option value="medium">🥈 Medium</option>
          <option value="pro">🥇 Pro</option>
        </select>
        <button onClick={() => qc.invalidateQueries({ queryKey: ['customers'] })} className="btn btn-g p-2.5">
          <RefreshCw size={14} />
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {!data?.customers?.length ? (
          <div className="py-16 text-center text-gray-400">
            <Users size={40} className="mx-auto mb-3 opacity-30" />
            <p className="font-medium">No customers yet</p>
            <button onClick={() => setModal('new')} className="btn btn-p mt-4">
              <UserPlus size={14} />Add First Customer
            </button>
          </div>
        ) : (
          <>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr>
                  <th>Customer</th><th>Plan</th><th>Phone</th>
                  <th>Billing</th><th>Renewal</th><th>QR Cards</th><th>Actions</th>
                </tr></thead>
                <tbody>
                  {data.customers.map((c, i) => (
                    <motion.tr key={c._id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }}>
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-violet-50 flex items-center justify-center text-violet-600 font-black text-sm flex-shrink-0 overflow-hidden">
                            {c.logo ? <img src={c.logo} className="w-full h-full object-cover rounded-xl" /> : c.businessName?.[0]?.toUpperCase() || '?'}
                          </div>
                          <div>
                            <p className="font-semibold text-sm text-gray-800">{c.businessName}</p>
                            <p className="text-xs text-gray-400">{c.name}</p>
                          </div>
                        </div>
                      </td>
                      <td><PlanBadge plan={c.plan} /></td>
                      <td className="text-sm text-gray-700 font-mono">{c.phone}</td>
                      <td>
                        <div>
                          <p className="text-sm font-semibold text-gray-800">
                            ₹{c.billingType === 'yearly' ? plansData?.[c.plan]?.yearlyPrice + '/yr' : plansData?.[c.plan]?.monthlyPrice + '/mo'}
                          </p>
                          <p className="text-xs text-gray-400 capitalize">{c.billingType}</p>
                        </div>
                      </td>
                      <td className="text-xs text-gray-500">
                        {c.renewalDate ? new Date(c.renewalDate).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' }) : '—'}
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <Link to={`/admin/generate?customerId=${c._id}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-violet-800 bg-violet-50 hover:bg-violet-100 px-2.5 py-1 rounded-lg transition-colors">
                            <QrCode size={12} />Create QR
                          </Link>
                          <Link to={`/admin/customers/${c._id}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-gray-600 hover:text-gray-800 bg-gray-50 hover:bg-gray-100 px-2.5 py-1 rounded-lg transition-colors">
                            <Eye size={12} />View
                          </Link>
                        </div>
                      </td>
                      <td>
                        <div className="flex gap-1">
                          <Link to={`/admin/customers/${c._id}`} className="p-1.5 rounded-lg hover:bg-violet-50 text-gray-400 hover:text-violet-600"><Eye size={13} /></Link>
                          <button onClick={() => setModal(c)} className="p-1.5 rounded-lg hover:bg-blue-50 text-gray-400 hover:text-blue-600"><Edit2 size={13} /></button>
                          <button onClick={() => setDelId(c._id)} className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500"><Trash2 size={13} /></button>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 pb-4">
              <Pagination page={page} pages={data.pages} total={data.total} limit={15} onChange={setPage} />
            </div>
          </>
        )}
      </div>

      {/* Add/Edit Modal */}
      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?._id ? 'Edit Customer' : 'Add New Customer'} size="lg">
        <CustomerForm
          initial={modal !== 'new' ? modal : {}}
          plans={plansData}
          onSave={d => save.mutate(d)}
          onCancel={() => setModal(null)}
          loading={save.isPending}
        />
      </Modal>

      <Confirm open={!!delId} onClose={() => setDelId(null)} onConfirm={() => del.mutate(delId)}
        title="Delete Customer" msg="This will permanently delete this customer record." loading={del.isPending} />
    </div>
  );
}
