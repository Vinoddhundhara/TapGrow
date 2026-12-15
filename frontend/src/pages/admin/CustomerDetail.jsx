import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, QrCode, PlusCircle, Eye, Download,
  Phone, Mail, MapPin, Calendar, TrendingUp,
  Edit2, Trash2, ExternalLink, IndianRupee, ToggleRight, ToggleLeft
} from 'lucide-react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../../lib/api';
import { PageLoader, StatusBadge, Confirm } from '../../components/UI';

const PLAN_STYLES = {
  basic:  { badge: '🥉', bg: 'from-gray-400 to-gray-600',   label: 'Basic' },
  medium: { badge: '🥈', bg: 'from-violet-500 to-purple-700', label: 'Medium' },
  pro:    { badge: '🥇', bg: 'from-amber-400 to-orange-600', label: 'Pro' },
};

export default function CustomerDetail() {
  const { id } = useParams();
  const qc = useQueryClient();
  const [delQR, setDelQR] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['customer-detail', id],
    queryFn: () => api.get(`/customers/${id}`).then(r => r.data),
    refetchInterval: 15000,
  });

  const toggleQR = useMutation({
    mutationFn: (qrId) => api.patch(`/qr/${qrId}/toggle`),
    onSuccess: () => { toast.success('Updated!'); qc.invalidateQueries({ queryKey: ['customer-detail', id] }); }
  });

  const publishQR = useMutation({
    mutationFn: (qrId) => api.post(`/qr/${qrId}/publish`),
    onSuccess: () => { toast.success('Published!'); qc.invalidateQueries({ queryKey: ['customer-detail', id] }); }
  });

  const deleteQR = useMutation({
    mutationFn: (qrId) => api.delete(`/qr/${qrId}`),
    onSuccess: () => { toast.success('QR deleted'); qc.invalidateQueries({ queryKey: ['customer-detail', id] }); setDelQR(null); }
  });

  if (isLoading) return <PageLoader />;
  if (!data?.customer) return (
    <div className="text-center py-20 text-gray-400">
      <p>Customer not found</p>
      <Link to="/admin/customers" className="btn btn-s mt-4">← Back</Link>
    </div>
  );

  const { customer, qrs = [], planInfo } = data;
  const planStyle = PLAN_STYLES[customer.plan] || PLAN_STYLES.basic;
  const totalScans = qrs.reduce((s, q) => s + (q.scanCount || 0), 0);
  const publishedQRs = qrs.filter(q => q.status === 'published').length;
  const activeQRs = qrs.filter(q => q.isActive).length;

  // Card tracker
  const includedCards = planInfo?.includedCards || 1;
  const extraCardPrice = planInfo?.extraCardPrice || 0;
  const totalCards = qrs.length;
  const extraCards = Math.max(0, totalCards - includedCards);
  const extraCardCost = extraCards * extraCardPrice;
  const remainingIncluded = Math.max(0, includedCards - totalCards);

  const fmtDate = (d) => {
    try { return new Date(d).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' }); } catch { return '—'; }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      {/* Header */}
      <div className="flex items-center gap-4 flex-wrap">
        <Link to="/admin/customers" className="p-2 rounded-xl hover:bg-gray-100 text-gray-500 flex-shrink-0">
          <ArrowLeft size={18} />
        </Link>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-black text-gray-900">{customer.businessName}</h1>
            <span className={`badge bg-gradient-to-r ${planStyle.bg} text-white px-3 py-1`}>
              {planStyle.badge} {planStyle.label} Plan
            </span>
            <span className={`badge ${customer.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
              {customer.status}
            </span>
          </div>
          <p className="text-sm text-gray-500 mt-0.5">{customer.name} · Joined {fmtDate(customer.joinedAt)}</p>
        </div>
        <Link to={`/admin/generate?customerId=${id}`} className="btn btn-p flex-shrink-0">
          <PlusCircle size={15} />Create QR
        </Link>
      </div>

      {/* ── CARD TRACKER ── */}
      <div className={`rounded-2xl border-2 p-4 ${
        remainingIncluded > 0 ? 'border-green-200 bg-green-50' :
        extraCards > 0        ? 'border-orange-200 bg-orange-50' :
                                'border-gray-200 bg-gray-50'
      }`}>
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl ${
              remainingIncluded > 0 ? 'bg-green-100' :
              extraCards > 0        ? 'bg-orange-100' : 'bg-gray-100'
            }`}>
              {remainingIncluded > 0 ? '🃏' : extraCards > 0 ? '➕' : '✅'}
            </div>
            <div>
              <p className="font-bold text-gray-900 text-sm">Card Status</p>
              <p className={`text-xs font-medium ${
                remainingIncluded > 0 ? 'text-green-700' :
                extraCards > 0        ? 'text-orange-700' : 'text-gray-600'
              }`}>
                {remainingIncluded > 0
                  ? `${includedCards} included card${includedCards > 1 ? 's' : ''} in plan — ${remainingIncluded} abhi deni baki hai`
                  : extraCards > 0
                  ? `Plan se ${includedCards} card${includedCards > 1 ? 's' : ''} included — ${extraCards} extra card${extraCards > 1 ? 's' : ''} diye (₹${extraCardCost} extra)`
                  : 'Included cards fully used'
                }
              </p>
            </div>
          </div>
          {/* Visual progress */}
          <div className="flex items-center gap-4 text-sm">
            <div className="text-center">
              <p className="text-2xl font-black text-gray-900">{totalCards}</p>
              <p className="text-xs text-gray-500">Cards Given</p>
            </div>
            <div className="text-gray-300 text-xl">/</div>
            <div className="text-center">
              <p className="text-2xl font-black text-green-600">{includedCards}</p>
              <p className="text-xs text-gray-500">Included</p>
            </div>
            {extraCards > 0 && (
              <>
                <div className="text-gray-300 text-xl">+</div>
                <div className="text-center">
                  <p className="text-2xl font-black text-orange-600">{extraCards}</p>
                  <p className="text-xs text-gray-500">Extra (₹{extraCardCost})</p>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Progress bar */}
        <div className="mt-3">
          <div className="w-full h-2 bg-white/60 rounded-full overflow-hidden">
            <div className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${Math.min(100, (totalCards / Math.max(includedCards, totalCards)) * 100)}%`,
                background: remainingIncluded > 0 ? '#22c55e' : extraCards > 0 ? '#f97316' : '#6b7280'
              }}
            />
          </div>
          <div className="flex justify-between text-xs mt-1">
            <span className="text-gray-500">{totalCards} diye</span>
            {remainingIncluded > 0 && <span className="text-green-600 font-semibold">{remainingIncluded} aur de sakte ho free mein</span>}
            {extraCards > 0 && <span className="text-orange-600 font-semibold">Extra: ₹{extraCardPrice} per card</span>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left — Details */}
        <div className="space-y-4">
          {/* Info card */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
            <div className="flex items-center gap-3">
              <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${planStyle.bg} flex items-center justify-center text-white font-black text-xl overflow-hidden flex-shrink-0`}>
                {customer.logo ? <img src={customer.logo} className="w-full h-full object-cover" /> : customer.businessName?.[0]?.toUpperCase()}
              </div>
              <div>
                <p className="font-bold text-gray-900">{customer.businessName}</p>
                <p className="text-sm text-gray-500">{customer.category || 'No category'}</p>
              </div>
            </div>

            <div className="divider border-t border-gray-100" />

            <div className="space-y-2.5 text-sm">
              {[
                [Phone, customer.phone, `tel:${customer.phone}`],
                [Mail,  customer.email, `mailto:${customer.email}`],
                [MapPin, customer.address, null],
              ].filter(([,v]) => v).map(([Icon, val, href], i) => (
                <div key={i} className="flex items-center gap-2 text-gray-600">
                  <Icon size={14} className="text-gray-400 flex-shrink-0" />
                  {href ? <a href={href} className="hover:text-violet-600 transition-colors truncate">{val}</a> : <span className="truncate">{val}</span>}
                </div>
              ))}
              {customer.notes && (
                <p className="text-xs text-gray-400 italic border-t border-gray-100 pt-2">{customer.notes}</p>
              )}
            </div>
          </div>

          {/* Billing card */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <p className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <IndianRupee size={15} className="text-green-500" />Billing
            </p>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Plan</span>
                <span className="font-semibold">{planStyle.badge} {planInfo?.name || customer.plan}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Billing</span>
                <span className="font-semibold capitalize">{customer.billingType}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Monthly</span>
                <span className="font-bold text-green-600">₹{planInfo?.monthlyPrice || 0}/mo</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Setup Paid</span>
                <span className={`font-semibold ${customer.setupPaid ? 'text-green-600' : 'text-red-500'}`}>
                  {customer.setupPaid ? '✅ Yes' : '❌ Pending'}
                </span>
              </div>
              <div className="border-t border-gray-100 pt-2 flex justify-between">
                <span className="text-gray-500">Renewal</span>
                <span className="font-semibold text-orange-600 flex items-center gap-1">
                  <Calendar size={12} />{fmtDate(customer.renewalDate)}
                </span>
              </div>
            </div>
          </div>

          {/* Quick stats */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: 'Total Cards', value: qrs.length,      color: 'text-violet-600', bg: 'bg-violet-50' },
              { label: 'Published',   value: publishedQRs,    color: 'text-green-600',  bg: 'bg-green-50'  },
              { label: 'Total Scans', value: totalScans,       color: 'text-blue-600',   bg: 'bg-blue-50'   },
            ].map(s => (
              <div key={s.label} className={`${s.bg} rounded-2xl p-3 text-center`}>
                <p className={`text-xl font-black ${s.color}`}>{s.value}</p>
                <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Right — QR Cards */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <p className="font-bold text-gray-900">QR Cards ({qrs.length})</p>
              <Link to={`/admin/generate?customerId=${id}`} className="btn btn-s btn-sm">
                <PlusCircle size={12} />New QR
              </Link>
            </div>

            {qrs.length === 0 ? (
              <div className="py-12 text-center text-gray-400">
                <QrCode size={36} className="mx-auto mb-3 opacity-30" />
                <p className="text-sm">No QR cards yet</p>
                <Link to={`/admin/generate?customerId=${id}`} className="btn btn-p mt-3 btn-sm">
                  <PlusCircle size={12} />Create First QR
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-gray-50">
                {qrs.map((qr, i) => (
                  <motion.div key={qr._id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.05 }}
                    className={`flex items-center gap-4 px-5 py-4 transition-colors ${
                      qr.isActive && qr.status === 'published'
                        ? 'bg-green-50 hover:bg-green-100 border-l-4 border-l-green-400'
                        : qr.isActive
                        ? 'hover:bg-gray-50 border-l-4 border-l-violet-300'
                        : 'opacity-60 hover:bg-gray-50 border-l-4 border-l-gray-200'
                    }`}>
                    {/* QR Image */}
                    <div className="w-14 h-14 rounded-xl border border-gray-100 bg-gray-50 flex items-center justify-center overflow-hidden flex-shrink-0">
                      {qr.imageUrl
                        ? <img src={qr.imageUrl} className="w-full h-full object-contain p-1" />
                        : <QrCode size={20} className="text-gray-300" />}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {qr.isActive && qr.status === 'published' && (
                          <span className="flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse inline-block" />
                            <span className="text-xs text-green-600 font-bold">LIVE</span>
                          </span>
                        )}
                        <span className="font-mono font-bold text-violet-600 text-sm">{qr.qrId}</span>
                        <StatusBadge status={qr.status} />
                        <span className={`badge text-xs ${qr.mode === 'dynamic' ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-600'}`}>
                          {qr.mode}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5 truncate">{qr.name}</p>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="text-xs text-gray-400 flex items-center gap-1">
                          <TrendingUp size={10} />{qr.scanCount || 0} scans
                        </span>
                        {qr.registration?.businessName && (
                          <span className="text-xs text-gray-400 truncate">{qr.registration.businessName}</span>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1 flex-shrink-0">
                      {qr.status === 'published' && (
                        <a href={`/p/${qr.qrId}`} target="_blank" rel="noopener noreferrer"
                          className="p-1.5 rounded-lg hover:bg-green-50 text-gray-400 hover:text-green-600" title="View Live">
                          <ExternalLink size={13} />
                        </a>
                      )}
                      {qr.status === 'registered' && (
                        <button onClick={() => publishQR.mutate(qr._id)}
                          className="text-xs px-2 py-1 rounded-lg bg-violet-50 text-violet-600 hover:bg-violet-100 font-semibold">
                          Publish
                        </button>
                      )}
                      {qr.imageUrl && (
                        <a href={qr.imageUrl} download={`${qr.qrId}.svg`}
                          className="p-1.5 rounded-lg hover:bg-blue-50 text-gray-400 hover:text-blue-600" title="Download">
                          <Download size={13} />
                        </a>
                      )}
                      <button onClick={() => toggleQR.mutate(qr._id)}
                        className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600" title="Toggle active">
                        {qr.isActive ? <ToggleRight size={18} className="text-green-500" /> : <ToggleLeft size={18} />}
                      </button>
                      <button onClick={() => setDelQR(qr._id)}
                        className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500" title="Delete">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>

          {/* Plan features reminder */}
          {planInfo && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <p className="font-semibold text-gray-900 mb-3">{planStyle.badge} {planInfo.name} Features</p>
              <div className="grid grid-cols-2 gap-1.5">
                {planInfo.features.map((f, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs text-gray-600">
                    <span className="w-4 h-4 rounded-full bg-green-100 text-green-600 flex items-center justify-center flex-shrink-0 text-[10px] font-bold">✓</span>
                    {f}
                  </div>
                ))}
              </div>
              <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                <span>Extra card: <strong className="text-gray-800">₹{planInfo.extraCardPrice}</strong></span>
                <span>Included: <strong className="text-gray-800">{planInfo.includedCards} card</strong></span>
                {qrs.length > planInfo.includedCards && (
                  <span className="text-orange-600 font-semibold">
                    +{qrs.length - planInfo.includedCards} extra (₹{(qrs.length - planInfo.includedCards) * planInfo.extraCardPrice})
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <Confirm open={!!delQR} onClose={() => setDelQR(null)} onConfirm={() => deleteQR.mutate(delQR)}
        title="Delete QR Card" msg="This will permanently delete this QR code." loading={deleteQR.isPending} />
    </div>
  );
}
