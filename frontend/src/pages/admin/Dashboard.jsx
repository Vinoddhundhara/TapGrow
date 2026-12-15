import React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  QrCode, Clock, CheckCircle, TrendingUp,
  PlusCircle, Eye, RefreshCw, Award, Radio
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, BarChart, Bar, Cell
} from 'recharts';
import { motion } from 'framer-motion';
import api from '../../lib/api';
import { PageLoader, StatusBadge } from '../../components/UI';

function StatCard({ label, value, icon: Icon, bg, color, sub, delay = 0 }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, type: 'spring', stiffness: 200 }}
      className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-3 hover:shadow-md transition-shadow"
    >
      <div className={`w-12 h-12 rounded-2xl ${bg} flex items-center justify-center flex-shrink-0`}>
        <Icon size={22} className={color} />
      </div>
      <div>
        <p className="text-2xl font-black text-gray-900 leading-none">{value ?? 0}</p>
        <p className="text-xs text-gray-500 mt-1 font-medium">{label}</p>
        {sub && <p className="text-xs text-green-500 font-semibold mt-0.5">{sub}</p>}
      </div>
    </motion.div>
  );
}

const CHART_COLORS = ['#8b5cf6','#6366f1','#3b82f6','#06b6d4','#10b981'];

export default function Dashboard() {
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.get('/dashboard').then(r => r.data),
    refetchInterval: 10000, // auto-refresh every 10s
  });

  if (isLoading) return <PageLoader />;

  const {
    stats = {},
    dailyScans = [],
    recentQRs = [],
    topQRs = [],
    recentActivity = []
  } = data || {};

  const chartData = dailyScans.map(d => ({
    date: d.date.slice(5), // MM-DD
    scans: d.count,
  }));

  const maxScan = Math.max(...chartData.map(d => d.scans), 1);

  return (
    <div className="space-y-5">

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-black text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-400 mt-0.5">Live data · refreshes every 10s</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => qc.invalidateQueries({ queryKey: ['dashboard'] })}
            className="btn btn-g btn-sm gap-1.5">
            <RefreshCw size={13} />Refresh
          </button>
          <Link to="/admin/generate" className="btn btn-p btn-sm">
            <PlusCircle size={14} />New QR
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <StatCard label="Total QR Codes"  value={stats.total}      icon={QrCode}       bg="bg-violet-50"  color="text-violet-600" delay={0} />
        <StatCard label="Pending"          value={stats.pending}    icon={Clock}        bg="bg-yellow-50"  color="text-yellow-600" delay={0.05} />
        <StatCard label="Registered"       value={stats.registered} icon={Radio}        bg="bg-blue-50"    color="text-blue-600"   delay={0.1} />
        <StatCard label="Published"        value={stats.published}  icon={CheckCircle}  bg="bg-green-50"   color="text-green-600"  delay={0.15} />
        <StatCard label="Total Scans"      value={stats.totalScans} icon={TrendingUp}   bg="bg-pink-50"    color="text-pink-600"   delay={0.2}
          sub={stats.totalScans > 0 ? `+${dailyScans[dailyScans.length-1]?.count || 0} today` : null} />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Daily scans area chart */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="font-bold text-gray-900">Daily Scans</p>
              <p className="text-xs text-gray-400">Last 14 days</p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-black text-violet-600">{stats.totalScans || 0}</p>
              <p className="text-xs text-gray-400">Total scans</p>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="scanGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#8b5cf6" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f0ff" />
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#9ca3af' }} />
              <YAxis tick={{ fontSize: 10, fill: '#9ca3af' }} allowDecimals={false} />
              <Tooltip
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 30px rgba(0,0,0,0.12)', fontSize: 12 }}
                formatter={(v) => [`${v} scans`, 'Scans']}
              />
              <Area type="monotone" dataKey="scans" stroke="#8b5cf6" strokeWidth={2.5}
                fill="url(#scanGrad)" dot={{ r: 3, fill: '#8b5cf6', strokeWidth: 0 }}
                activeDot={{ r: 5, fill: '#8b5cf6' }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Top QRs by scan */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <p className="font-bold text-gray-900">Top QR Codes</p>
            <Award size={16} className="text-violet-500" />
          </div>
          {topQRs.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 text-gray-300">
              <TrendingUp size={30} className="mb-2" />
              <p className="text-xs">No scans yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {topQRs.map((qr, i) => (
                <div key={qr._id} className="flex items-center gap-2.5">
                  <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black text-white flex-shrink-0"
                    style={{ background: CHART_COLORS[i] || '#8b5cf6' }}>{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-gray-800 font-mono truncate">{qr.qrId}</p>
                    <p className="text-xs text-gray-400 truncate">{qr.registration?.businessName || qr.name}</p>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <Eye size={10} className="text-gray-400" />
                    <span className="text-xs font-bold text-gray-700">{qr.scanCount || 0}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Recent QRs table */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <p className="font-bold text-gray-900">Recent QR Codes</p>
            <Link to="/admin/qr" className="text-xs text-violet-500 hover:text-violet-700 font-semibold">View all →</Link>
          </div>
          {recentQRs.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-32 text-gray-300">
              <QrCode size={28} className="mb-2" />
              <p className="text-xs">No QR codes yet</p>
              <Link to="/admin/generate" className="mt-2 text-xs text-violet-500 font-semibold">Generate one →</Link>
            </div>
          ) : (
            <div className="space-y-2">
              {recentQRs.slice(0, 6).map((qr, i) => (
                <motion.div key={qr._id}
                  initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-gray-50 transition-colors">
                  {qr.imageUrl ? (
                    <img src={qr.imageUrl} className="w-10 h-10 rounded-xl object-contain border border-gray-100 bg-gray-50 flex-shrink-0" />
                  ) : (
                    <div className="w-10 h-10 rounded-xl bg-violet-50 flex items-center justify-center flex-shrink-0">
                      <QrCode size={16} className="text-violet-400" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold font-mono text-violet-600">{qr.qrId}</p>
                      <StatusBadge status={qr.status} />
                    </div>
                    <p className="text-xs text-gray-400 truncate">{qr.registration?.businessName || qr.name}</p>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0 text-xs text-gray-500">
                    <Eye size={11} />
                    <span className="font-semibold">{qr.scanCount || 0}</span>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>

        {/* Activity feed */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <p className="font-bold text-gray-900">Recent Activity</p>
            <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          </div>
          {recentActivity.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-32 text-gray-300">
              <Clock size={28} className="mb-2" />
              <p className="text-xs">No activity yet</p>
            </div>
          ) : (
            <div className="space-y-1">
              {recentActivity.map((a, i) => (
                <motion.div key={i}
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.03 }}
                  className="flex items-start gap-2.5 p-2 rounded-xl hover:bg-gray-50 transition-colors">
                  <div className="w-1.5 h-1.5 rounded-full bg-violet-400 mt-2 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-gray-700 font-medium leading-relaxed">{a.desc}</p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {new Date(a.createdAt).toLocaleString('en-IN', { 
                        day: '2-digit', month: 'short', 
                        hour: '2-digit', minute: '2-digit' 
                      })}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
