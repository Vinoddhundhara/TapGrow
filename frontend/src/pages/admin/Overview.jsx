import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { QrCode, PackageOpen, Link2, Rocket, TrendingUp, Plus, Store, Printer, ArrowRight } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import api from '../../lib/api';
import { PageLoader } from '../../components/UI';
import { BizBadge, categoryLabel } from './Businesses';

function Stat({ label, value, icon: Icon, bg, color, to, delay }) {
  const body = (
    <div style={{ animationDelay: `${delay}s`, animationFillMode: 'both' }}
      className="group card p-4 h-full animate-slide-in motion-reduce:animate-none hover:shadow-[0_8px_24px_-8px_rgba(15,23,42,.14)] hover:-translate-y-0.5 transition-all">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[12px] font-semibold text-slate-500 leading-snug">{label}</p>
        <div className={`w-8 h-8 rounded-lg ${bg} grid place-items-center flex-shrink-0`}><Icon size={16} className={color} /></div>
      </div>
      <p className="mt-3 text-[28px] font-extrabold tracking-tight text-slate-900 leading-none tabular-nums">{(value ?? 0).toLocaleString()}</p>
    </div>
  );
  return to ? <Link to={to}>{body}</Link> : body;
}

export default function Overview() {
  const { data, isLoading } = useQuery({
    queryKey: ['overview'],
    queryFn: () => api.get('/overview').then(r => r.data),
    refetchInterval: 30000,
  });
  if (isLoading) return <PageLoader />;
  const { stats = {}, dailyScans = [], recentBusinesses = [], recentActivity = [] } = data || {};
  const chart = dailyScans.map(d => ({ date: d.date.slice(5), scans: d.count }));

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="ph">Overview</h1>
          <p className="ps">Generate cards → print → assign to a business → publish</p>
        </div>
        <div className="grid grid-cols-2 gap-2 w-full sm:flex sm:w-auto [&>a]:justify-center">
          <Link to="/admin/cards" className="btn-s"><QrCode size={15} />QR Cards</Link>
          <Link to="/admin/businesses/new" className="btn-p whitespace-nowrap"><Plus size={15} /><span className="sm:hidden">Register</span><span className="hidden sm:inline">Register Business</span></Link>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <Stat label="Total QR Cards" value={stats.totalCards} icon={QrCode} bg="bg-violet-50" color="text-violet-600" to="/admin/cards" delay={0} />
        <Stat label="Available Cards" value={stats.availableCards} icon={PackageOpen} bg="bg-sky-50" color="text-sky-600" to="/admin/cards" delay={0.04} />
        <Stat label="Assigned Cards" value={stats.assignedCards} icon={Link2} bg="bg-amber-50" color="text-amber-600" to="/admin/cards" delay={0.08} />
        <Stat label="Published Businesses" value={stats.publishedBusinesses} icon={Rocket} bg="bg-green-50" color="text-green-600" to="/admin/businesses" delay={0.12} />
        <Stat label="Total Scans" value={stats.totalScans} icon={TrendingUp} bg="bg-rose-50" color="text-rose-600" to="/admin/analytics" delay={0.16} />
      </div>

      {stats.totalCards === 0 && (
        <div className="card flex flex-wrap items-center gap-4 bg-slate-950 bg-[radial-gradient(circle_at_85%_20%,rgba(16,185,129,.35),transparent_55%)] text-white border-0">
          <Printer size={28} />
          <div className="flex-1 min-w-[200px]">
            <p className="font-bold">Start by generating a batch of QR cards</p>
            <p className="text-sm text-white/80">Print them once, then assign any card to any business you visit.</p>
          </div>
          <Link to="/admin/cards" className="btn bg-white text-violet-700 hover:bg-violet-50">Generate cards<ArrowRight size={15} /></Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 card">
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="font-bold text-gray-900">Scans</p>
              <p className="text-xs text-gray-400">Last 14 days · {stats.scansToday || 0} today</p>
            </div>
            <Link to="/admin/analytics" className="text-xs font-semibold text-violet-600">Analytics →</Link>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={chart} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="ovGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} /><stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#ecfdf5" />
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94a3b8' }} />
              <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} allowDecimals={false} />
              <Tooltip contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 10px 30px rgba(0,0,0,0.12)', fontSize: 12 }} />
              <Area type="monotone" dataKey="scans" stroke="#059669" strokeWidth={2.5} fill="url(#ovGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <p className="font-bold text-gray-900 mb-3">Recent activity</p>
          {recentActivity.length === 0 ? <p className="text-sm text-gray-400 py-6 text-center">No activity yet</p> : (
            <div className="space-y-2.5">
              {recentActivity.map(a => (
                <div key={a._id} className="text-sm">
                  <p className="text-gray-700 leading-snug">{a.desc}</p>
                  <p className="text-[11px] text-gray-400">{new Date(a.createdAt).toLocaleString()}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <p className="font-bold text-gray-900">Recently updated businesses</p>
          <Link to="/admin/businesses" className="text-xs font-semibold text-violet-600">View all →</Link>
        </div>
        {recentBusinesses.length === 0 ? <p className="text-sm text-gray-400 py-6 text-center">No businesses registered yet</p> : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {recentBusinesses.map(b => (
              <Link key={b._id} to={`/admin/businesses/${b._id}`} className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:border-violet-200 hover:bg-violet-50/30 transition-all">
                <div className="w-10 h-10 rounded-xl bg-violet-50 overflow-hidden flex items-center justify-center flex-shrink-0">
                  {b.logo ? <img src={b.logo} alt="" className="w-full h-full object-cover" /> : <Store size={16} className="text-violet-400" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-sm text-gray-900 truncate">{b.name}</p>
                  <p className="text-xs text-gray-400 truncate">{categoryLabel(b.category)} · <span className="font-mono">{b.qrCode || 'no QR'}</span></p>
                </div>
                <BizBadge status={b.status} />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
