import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Search, Eye, Edit2, Trash2, ToggleLeft, ToggleRight, QrCode, PlusCircle, Download, ExternalLink } from 'lucide-react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../../lib/api';
import { PageLoader, Pagination, Confirm, StatusBadge, Modal } from '../../components/UI';

function EditModal({ qr, onClose, onSave }) {
  const [form, setForm] = useState({ name: qr.name || '', color: qr.color || '#7c3aed' });
  const [loading, setLoading] = useState(false);
  const save = async () => {
    setLoading(true);
    try { await onSave(form); onClose(); }
    catch { toast.error('Failed to save'); }
    finally { setLoading(false); }
  };
  return (
    <Modal open onClose={onClose} title={`Edit QR — ${qr.qrId}`} size="sm">
      <div className="space-y-4">
        <div><label className="lbl">Name</label><input value={form.name} onChange={e => setForm(p=>({...p,name:e.target.value}))} className="inp"/></div>
        <div><label className="lbl">Color</label>
          <div className="flex items-center gap-3">
            <input type="color" value={form.color} onChange={e => setForm(p=>({...p,color:e.target.value}))} className="w-11 h-11 rounded-xl border cursor-pointer p-0.5"/>
            <span className="font-mono text-sm">{form.color}</span>
          </div>
        </div>
        <div className="flex gap-3 pt-2">
          <button className="btn-s flex-1 justify-center" onClick={onClose}>Cancel</button>
          <button className="btn-p flex-1 justify-center" onClick={save} disabled={loading}>{loading?'Saving…':'Save Changes'}</button>
        </div>
      </div>
    </Modal>
  );
}

export default function QRList() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [delId, setDelId] = useState(null);
  const [editQR, setEditQR] = useState(null);
  const [viewQR, setViewQR] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['qrcodes', page, search, status],
    queryFn: () => api.get('/qr', { params: { page, limit: 15, search, status } }).then(r => r.data),
  });

  const { data: detail } = useQuery({
    queryKey: ['qr-detail', viewQR?._id],
    queryFn: () => api.get(`/qr/${viewQR._id}`).then(r => r.data),
    enabled: !!viewQR,
  });

  const toggleMut = useMutation({
    mutationFn: id => api.patch(`/qr/${id}/toggle`),
    onSuccess: () => { toast.success('Updated!'); qc.invalidateQueries({ queryKey: ['qrcodes'] }); }
  });
  const delMut = useMutation({
    mutationFn: id => api.delete(`/qr/${id}`),
    onSuccess: () => { toast.success('Deleted'); qc.invalidateQueries({ queryKey: ['qrcodes'] }); setDelId(null); }
  });
  const editMut = useMutation({
    mutationFn: ({ id, data }) => api.put(`/qr/${id}`, data),
    onSuccess: () => { toast.success('Updated!'); qc.invalidateQueries({ queryKey: ['qrcodes'] }); setEditQR(null); }
  });
  const publishMut = useMutation({
    mutationFn: id => api.post(`/qr/${id}/publish`),
    onSuccess: () => { toast.success('Published!'); qc.invalidateQueries({ queryKey: ['qrcodes'] }); setViewQR(null); }
  });

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="ph">QR Codes</h1>
          <p className="ps">{data?.total || 0} total · {data?.qrs?.filter(q=>q.isActive&&q.status==='published').length||0} live</p>
        </div>
        <Link to="/admin/generate" className="btn btn-p"><PlusCircle size={15}/>Generate New</Link>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 text-xs text-gray-500 flex-wrap">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-green-500" />
          <span>Live (Active + Published)</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-violet-400" />
          <span>Active (not published yet)</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-gray-300" />
          <span>Inactive</span>
        </span>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search size={14} className="absolute left-3 top-3 text-gray-400"/>
          <input className="inp pl-9" placeholder="Search by ID or name…" value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}/>
        </div>
        <select value={status} onChange={e => { setStatus(e.target.value); setPage(1); }} className="sel w-auto">
          <option value="">All Status</option>
          <option value="pending">Pending</option>
          <option value="registered">Registered</option>
          <option value="published">Published</option>
        </select>
      </div>

      {/* Table */}
      <div className="card p-0">
        {!data?.qrs?.length
          ? <div className="py-16 text-center text-gray-400">
              <QrCode size={40} className="mx-auto mb-3 opacity-30"/>
              <p>No QR codes yet</p>
              <Link to="/admin/generate" className="btn-p mt-4 inline-flex"><PlusCircle size={14}/>Generate First QR</Link>
            </div>
          : <>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr>
                  <th>QR Code</th><th>Name</th><th>Status</th><th>Scans</th>
                  <th>Registered</th><th>Active</th><th>Actions</th>
                </tr></thead>
                <tbody>
                  {data.qrs.map((qr, i) => (
                    <motion.tr key={qr._id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }}
                      className={qr.isActive && qr.status === 'published' ? 'bg-green-50/60' : ''}>
                      <td>
                        <div className="flex items-center gap-2">
                          {/* Green dot for active+published */}
                          <div className="relative flex-shrink-0">
                            {qr.imageUrl && <img src={qr.imageUrl} className="w-9 h-9 rounded-lg border border-gray-100 object-contain bg-gray-50"/>}
                            {qr.isActive && qr.status === 'published' && (
                              <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-green-500 border-2 border-white" />
                            )}
                          </div>
                          <div>
                            <span className="font-mono font-bold text-violet-600 text-sm">{qr.qrId}</span>
                            {qr.isActive && qr.status === 'published' && (
                              <span className="ml-1.5 text-xs text-green-600 font-bold">● LIVE</span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="text-sm text-gray-700">{qr.name}</td>
                      <td><StatusBadge status={qr.status}/></td>
                      <td className="font-semibold text-gray-700">{qr.scanCount || 0}</td>
                      <td className="text-xs text-gray-500">
                        {qr.registration?.businessName
                          ? <span className="font-medium text-gray-800">{qr.registration.businessName}</span>
                          : <span className="text-gray-300">—</span>}
                      </td>
                      <td>
                        <button onClick={() => toggleMut.mutate(qr._id)} className="text-gray-400 hover:text-violet-600">
                          {qr.isActive ? <ToggleRight size={22} className="text-green-500"/> : <ToggleLeft size={22}/>}
                        </button>
                      </td>
                      <td>
                        <div className="flex gap-1">
                          <button onClick={() => setViewQR(qr)} className="p-1.5 rounded-lg hover:bg-violet-50 text-gray-400 hover:text-violet-600" title="View"><Eye size={13}/></button>
                          {qr.status === 'published' && (
                            <a href={`/p/${qr.qrId}`} target="_blank" rel="noopener noreferrer" className="p-1.5 rounded-lg hover:bg-green-50 text-gray-400 hover:text-green-600" title="View Live Page"><ExternalLink size={13}/></a>
                          )}
                          <button onClick={() => setEditQR(qr)} className="p-1.5 rounded-lg hover:bg-blue-50 text-gray-400 hover:text-blue-600" title="Edit"><Edit2 size={13}/></button>
                          <button onClick={() => setDelId(qr._id)} className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500" title="Delete"><Trash2 size={13}/></button>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 pb-4">
              <Pagination page={page} pages={data.pages} total={data.total} limit={15} onChange={setPage}/>
            </div>
          </>
        }
      </div>

      {/* Edit Modal */}
      {editQR && <EditModal qr={editQR} onClose={() => setEditQR(null)} onSave={d => editMut.mutateAsync({ id: editQR._id, data: d })}/>}

      {/* Detail Modal */}
      <Modal open={!!viewQR} onClose={() => setViewQR(null)} title={`QR Detail — ${viewQR?.qrId}`} size="lg">
        {viewQR && detail && (
          <div className="space-y-4">
            <div className="flex items-start gap-5">
              {viewQR.imageUrl && (
                <div className="flex-shrink-0">
                  <img src={viewQR.imageUrl} className="w-40 h-40 rounded-2xl border border-gray-100 object-contain p-1"/>
                  <a href={viewQR.imageUrl} download={`${viewQR.qrId}.svg`} className="btn-s w-full justify-center mt-2 text-xs">
                    <Download size={11}/>Download
                  </a>
                </div>
              )}
              <div className="flex-1 space-y-3">
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {[['QR ID', viewQR.qrId, true], ['Name', viewQR.name], ['Status', null], ['Scans', viewQR.scanCount || 0]].map(([l, v, mono]) => (
                    <div key={l} className="p-2.5 bg-gray-50 rounded-xl">
                      <p className="text-xs text-gray-400">{l}</p>
                      {l === 'Status' ? <StatusBadge status={viewQR.status}/> : <p className={`font-semibold mt-0.5 ${mono ? 'font-mono text-violet-600' : 'text-gray-800'}`}>{v}</p>}
                    </div>
                  ))}
                </div>
                {viewQR.publishAt && viewQR.status === 'registered' && (
                  <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-xl text-xs text-yellow-700">
                    ⏰ Auto-publishes at: <strong>{new Date(viewQR.publishAt).toLocaleTimeString()}</strong>
                  </div>
                )}
              </div>
            </div>

            {/* Registration data */}
            {viewQR.registration && (
              <div>
                <p className="font-semibold text-gray-800 text-sm mb-2">Registered Business Details</p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {Object.entries(viewQR.registration).filter(([k]) => !['registeredAt','logo'].includes(k) && viewQR.registration[k]).map(([k, v]) => (
                    <div key={k} className="p-2 bg-gray-50 rounded-lg">
                      <p className="text-gray-400 capitalize">{k.replace(/([A-Z])/g,' $1').trim()}</p>
                      <p className="font-medium text-gray-700 truncate">{v}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-3 pt-2">
              {viewQR.status === 'registered' && (
                <button className="btn-p flex-1 justify-center" onClick={() => publishMut.mutate(viewQR._id)} disabled={publishMut.isPending}>
                  {publishMut.isPending ? 'Publishing…' : '🚀 Publish Now'}
                </button>
              )}
              {viewQR.status === 'published' && (
                <a href={`/p/${viewQR.qrId}`} target="_blank" rel="noopener noreferrer" className="btn-s flex-1 justify-center">
                  👁 View Landing Page
                </a>
              )}
              <button className="btn-g flex-1 justify-center" onClick={() => { setEditQR(viewQR); setViewQR(null); }}>
                ✏️ Edit QR
              </button>
            </div>

            {/* Recent scans */}
            {detail.scans?.length > 0 && (
              <div>
                <p className="text-sm font-semibold text-gray-800 mb-2">Recent Scans</p>
                <div className="max-h-32 overflow-y-auto space-y-1">
                  {detail.scans.slice(0, 10).map((s, i) => (
                    <div key={i} className="flex items-center justify-between p-2 bg-gray-50 rounded-lg text-xs">
                      <span className="text-gray-600">{s.action}</span>
                      <span className="text-gray-400">{new Date(s.timestamp).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      <Confirm open={!!delId} onClose={() => setDelId(null)} onConfirm={() => delMut.mutate(delId)}
        title="Delete QR Code" msg="This permanently deletes the QR and all its data." loading={delMut.isPending}/>
    </div>
  );
}
