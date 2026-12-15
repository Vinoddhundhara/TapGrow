import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { BarChart, Bar, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Smartphone, Monitor, Tablet, Bot } from 'lucide-react';
import api from '../../lib/api';
import { PageLoader } from '../../components/UI';

const tip = { contentStyle: { borderRadius: 12, border: 'none', boxShadow: '0 10px 30px rgba(0,0,0,0.12)', fontSize: 12 } };
const DEVICE = { mobile: [Smartphone, 'Mobile'], tablet: [Tablet, 'Tablet'], desktop: [Monitor, 'Desktop'], bot: [Bot, 'Link previews / bots'] };
const monthLabel = (m) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString(undefined, { month: 'short', year: '2-digit', timeZone: 'UTC' });

function RankTable({ title, rows, render, empty }) {
  const max = Math.max(1, ...rows.map(r => r.count));
  return (
    <div className="card">
      <p className="font-bold text-gray-900 mb-3">{title}</p>
      {rows.length === 0 ? <p className="text-sm text-gray-400 py-6 text-center">{empty}</p> : (
        <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
          {rows.map((r, i) => (
            <div key={i} className="text-sm">
              <div className="flex items-center justify-between gap-2 mb-1">{render(r)}<span className="font-bold text-gray-900">{r.count}</span></div>
              <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden"><div className="h-full rounded-full bg-violet-500" style={{ width: `${(r.count / max) * 100}%` }} /></div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Analytics() {
  const [days, setDays] = useState(30);
  const { data, isLoading } = useQuery({ queryKey: ['analytics', days], queryFn: () => api.get('/analytics', { params: { days } }).then(r => r.data), placeholderData: p => p });
  if (isLoading || !data) return <PageLoader />;
  const { totals, daily, monthly, byQR, byBusiness, byDevice, outcomes } = data;
  const deviceTotal = byDevice.reduce((n, d) => n + d.count, 0) || 1;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="ph">Analytics</h1>
          <p className="ps">Scans of published business pages</p>
        </div>
        <div className="flex gap-1 bg-white rounded-xl p-1 border border-gray-100">
          {[7, 30, 90].map(d => (
            <button key={d} onClick={() => setDays(d)} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${days === d ? 'bg-violet-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>{d} days</button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[['Total scans', totals.scans], ['Last 7 days', totals.last7], ['QR cards scanned', totals.uniqueQRs], ['Inactive card scans', (outcomes.unassigned || 0) + (outcomes.unpublished || 0) + (outcomes.disabled || 0)]].map(([l, v]) => (
          <div key={l} className="card p-4"><p className="text-2xl font-extrabold tracking-tight text-gray-900">{v}</p><p className="text-xs text-gray-500 mt-1 font-medium">{l}</p></div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card">
          <p className="font-bold text-gray-900 mb-3">Daily scans <span className="text-xs font-normal text-gray-400">· last {days} days</span></p>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={daily.map(d => ({ date: d.date.slice(5), scans: d.count }))} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
              <defs><linearGradient id="anGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#10b981" stopOpacity={0.3} /><stop offset="95%" stopColor="#10b981" stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#ecfdf5" />
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94a3b8' }} minTickGap={16} />
              <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} allowDecimals={false} />
              <Tooltip {...tip} />
              <Area type="monotone" dataKey="scans" stroke="#059669" strokeWidth={2.5} fill="url(#anGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <p className="font-bold text-gray-900 mb-3">Monthly scans <span className="text-xs font-normal text-gray-400">· last 12 months</span></p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={monthly.map(m => ({ month: monthLabel(m.month), scans: m.count }))} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#ecfdf5" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#94a3b8' }} />
              <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} allowDecimals={false} />
              <Tooltip {...tip} cursor={{ fill: '#ecfdf5' }} />
              <Bar dataKey="scans" fill="#059669" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <RankTable title="Business-wise scans" rows={byBusiness} empty="No scans yet"
          render={r => (r.id && r.name !== '(deleted business)'
            ? <Link to={`/admin/businesses/${r.id}`} className="font-medium text-gray-700 hover:text-violet-700 truncate">{r.name}</Link>
            : <span className="text-gray-400 italic truncate">{r.name}</span>)} />
        <RankTable title="QR-wise scans" rows={byQR} empty="No scans yet"
          render={r => <span className="font-mono font-semibold text-violet-700">{r.code}</span>} />
        <div className="card">
          <p className="font-bold text-gray-900 mb-3">Devices</p>
          {byDevice.length === 0 ? <p className="text-sm text-gray-400 py-6 text-center">No scans yet</p> : (
            <div className="space-y-3">
              {byDevice.sort((a, b) => b.count - a.count).map(d => {
                const [Icon, label] = DEVICE[d.device] || [Monitor, d.device];
                const pct = Math.round((d.count / deviceTotal) * 100);
                return (
                  <div key={d.device} className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center"><Icon size={16} /></div>
                    <div className="flex-1">
                      <div className="flex justify-between text-sm"><span className="font-medium text-gray-700">{label}</span><span className="font-bold">{pct}%</span></div>
                      <div className="h-1.5 rounded-full bg-gray-100 mt-1 overflow-hidden"><div className="h-full bg-violet-500 rounded-full" style={{ width: `${pct}%` }} /></div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
