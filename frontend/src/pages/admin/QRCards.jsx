import React, { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  QrCode, Plus, Printer, Search, Download, Ban, CheckCircle2, Link2,
  Copy, ExternalLink, Store, Trash2, AlertTriangle,
} from 'lucide-react';
import api from '../../lib/api';
import { downloadFile, errorMessage } from '../../lib/download';
import { Modal, PageLoader, Pagination, Spinner } from '../../components/UI';

export const CARD_STATUS = {
  available: ['badge-blue', 'Available'],
  assigned: ['badge-yellow', 'Assigned'],
  published: ['badge-green', 'Published'],
  disabled: ['badge-red', 'Disabled'],
};
export const CardBadge = ({ status }) => {
  const [cls, label] = CARD_STATUS[status] || ['badge-gray', status];
  return <span className={cls}>{label}</span>;
};

const TABS = [['', 'All', 'all'], ['available', 'Available'], ['assigned', 'Assigned'], ['published', 'Published'], ['disabled', 'Disabled']];
const LIMIT = 50;

function BulkGenerate({ open, onClose }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [qty, setQty] = useState(100);
  const [prefix, setPrefix] = useState('QR');
  const [done, setDone] = useState(null);
  const m = useMutation({
    mutationFn: () => api.post('/cards/bulk', { quantity: Number(qty), prefix }).then(r => r.data),
    onSuccess: (d) => {
      setDone(d);
      qc.invalidateQueries({ queryKey: ['cards'] });
      qc.invalidateQueries({ queryKey: ['overview'] });
      toast.success(`${d.count} QR cards generated`);
    },
    onError: async (e) => toast.error(await errorMessage(e)),
  });
  const close = () => { setDone(null); onClose(); };

  return (
    <Modal open={open} onClose={close} title="Bulk generate QR cards">
      {done ? (
        <div className="text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-green-100 text-green-600 flex items-center justify-center mx-auto"><CheckCircle2 size={28} /></div>
          <div>
            <p className="font-bold text-gray-900 text-lg">{done.count} cards ready</p>
            <p className="text-sm text-gray-500 font-mono">{done.from} → {done.to}</p>
          </div>
          <div className="flex gap-2 justify-center">
            <button className="btn-s" onClick={close}>Close</button>
            <button className="btn-p" onClick={() => navigate('/admin/cards/print', { state: { batchId: done.batchId, label: `${done.from} → ${done.to}` } })}>
              <Printer size={15} />Print these cards
            </button>
          </div>
        </div>
      ) : (
        <form className="space-y-4" onSubmit={e => { e.preventDefault(); m.mutate(); }}>
          <div>
            <label className="lbl">How many?</label>
            <div className="grid grid-cols-4 gap-2 mb-2">
              {[10, 50, 100, 500].map(n => (
                <button type="button" key={n} onClick={() => setQty(n)}
                  className={`py-2.5 rounded-xl text-sm font-bold border transition-all ${Number(qty) === n ? 'bg-violet-600 text-white border-violet-600' : 'bg-white border-gray-200 text-gray-700 hover:border-violet-300'}`}>
                  {n}
                </button>
              ))}
            </div>
            <input className="inp" type="number" min={1} max={2000} value={qty} onChange={e => setQty(e.target.value)} placeholder="Custom quantity (1–2000)" />
          </div>
          <div>
            <label className="lbl">ID prefix</label>
            <input className="inp font-mono uppercase" maxLength={8} value={prefix} onChange={e => setPrefix(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
            <p className="text-xs text-gray-400 mt-1">IDs continue from the last number, e.g. <span className="font-mono">{prefix || 'QR'}-00001</span>. IDs are never reused.</p>
          </div>
          <button className="btn-p w-full justify-center" disabled={m.isPending || !qty || qty < 1 || qty > 2000 || !prefix}>
            {m.isPending ? <Spinner size="sm" /> : <QrCode size={16} />} Generate {qty || 0} QR cards
          </button>
        </form>
      )}
    </Modal>
  );
}

function CardDetail({ card, onClose }) {
  const [img, setImg] = useState(null);
  useEffect(() => {
    if (!card) return;
    let url;
    api.get(`/cards/${card.code}/svg`, { responseType: 'blob' }).then(r => { url = URL.createObjectURL(r.data); setImg(url); });
    return () => { if (url) URL.revokeObjectURL(url); setImg(null); };
  }, [card?.code]);
  if (!card) return null;
  const copy = () => navigator.clipboard.writeText(card.permanentUrl).then(() => toast.success('URL copied'));
  return (
    <Modal open={!!card} onClose={onClose} title={card.code}>
      <div className="space-y-4">
        <div className="flex justify-center bg-gray-50 rounded-2xl p-4 min-h-[260px] items-center">
          {img ? <img src={img} alt={card.code} className="h-60" /> : <Spinner />}
        </div>
        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-gray-50 border border-gray-100">
          <span className="text-xs font-mono text-gray-600 truncate flex-1">{card.permanentUrl}</span>
          <button className="btn-g btn-sm" onClick={copy}><Copy size={12} /></button>
        </div>
        <div className="flex items-center justify-between text-sm">
          <CardBadge status={card.status} />
          <span className="text-gray-500">{card.scans} scans</span>
        </div>
        {card.business && (
          <Link to={`/admin/businesses/${card.business._id}`} className="flex items-center gap-2 p-3 rounded-xl border border-violet-100 bg-violet-50/50 text-sm font-semibold text-violet-700">
            <Store size={15} />{card.business.name}
          </Link>
        )}
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-s justify-center" onClick={() => downloadFile({ url: `/cards/${card.code}/svg`, fallbackName: `${card.code}.svg` })}><Download size={14} />Card (SVG)</button>
          <button className="btn-s justify-center" onClick={() => downloadFile({ url: `/cards/${card.code}/png`, fallbackName: `${card.code}.png` })}><Download size={14} />QR (PNG)</button>
        </div>
        {card.status !== 'disabled' && (
          <a href={card.permanentUrl.replace(/^https?:\/\/[^/]+/, '')} target="_blank" rel="noreferrer" className="btn-g w-full justify-center"><ExternalLink size={14} />Open as a scan would</a>
        )}
      </div>
    </Modal>
  );
}

/** Delete cards: selected / one card / every card of a status. Shows what will happen first. */
function DeleteCards({ open, onClose, counts, selected, single, singleStatus, onDone }) {
  const qc = useQueryClient();
  const options = [
    single && { key: 'single', label: single, count: 1, codes: [single] },
    !single && selected.length > 0 && { key: 'selected', label: 'Selected cards', count: selected.length, codes: selected },
    !single && { key: 'available', label: 'All available cards', count: counts.available ?? 0, status: 'available' },
    !single && { key: 'assigned', label: 'All assigned cards', count: counts.assigned ?? 0, status: 'assigned' },
    !single && { key: 'published', label: 'All published cards', count: counts.published ?? 0, status: 'published' },
    !single && { key: 'disabled', label: 'All disabled cards', count: counts.disabled ?? 0, status: 'disabled' },
    !single && { key: 'all', label: 'Every card', count: counts.all ?? 0, status: 'all' },
  ].filter(Boolean);
  const [pick, setPick] = useState(options[0]?.key);
  useEffect(() => { if (open) setPick(options[0]?.key); }, [open, single]); // eslint-disable-line react-hooks/exhaustive-deps
  const opt = options.find(o => o.key === pick) || options[0];
  const inUse = single ? ['assigned', 'published'].includes(singleStatus) : opt && ['assigned', 'published', 'all', 'selected'].includes(opt.key);

  const m = useMutation({
    mutationFn: () => api.post('/cards/delete', opt.codes ? { codes: opt.codes } : { status: opt.status }).then(r => r.data),
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: ['cards'] });
      qc.invalidateQueries({ queryKey: ['businesses'] });
      qc.invalidateQueries({ queryKey: ['overview'] });
      toast.success(`${d.deleted} card${d.deleted === 1 ? '' : 's'} deleted${d.released.length ? ` · ${d.released.length} business${d.released.length === 1 ? '' : 'es'} unpublished` : ''}`);
      onDone?.();
      onClose();
    },
    onError: async (e) => toast.error(await errorMessage(e, 'Delete failed')),
  });

  return (
    <Modal open={open} onClose={() => !m.isPending && onClose()} title={single ? `Delete ${single}?` : 'Delete QR cards'} size="md">
      {!single && (
        <div className="grid gap-2 mb-4">
          {options.map(o => (
            <button key={o.key} type="button" disabled={!o.count} onClick={() => setPick(o.key)}
              className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all disabled:opacity-40 disabled:cursor-not-allowed ${pick === o.key ? 'border-rose-400 bg-rose-50/60 ring-4 ring-rose-500/10' : 'border-gray-200 hover:border-gray-300'}`}>
              <span className={`w-4 h-4 rounded-full flex-shrink-0 ${pick === o.key ? 'border-[5px] border-rose-500' : 'border-2 border-gray-300'}`} />
              <span className="flex-1 text-sm font-semibold text-gray-800">{o.label}</span>
              <span className="text-xs font-semibold text-gray-500 tabular-nums">{o.count}</span>
            </button>
          ))}
        </div>
      )}
      <div className="flex gap-3 p-3.5 rounded-xl bg-rose-50 text-rose-800 text-sm">
        <AlertTriangle size={18} className="flex-shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p><b>This can't be undone.</b> If these cards are already printed, scanning them will show "QR code not found".</p>
          {inUse && <p>Any business using one of these cards is unpublished and kept — you can give it a new card. Scan history is kept.</p>}
        </div>
      </div>
      <div className="flex gap-2 justify-end mt-5">
        <button className="btn-s" onClick={onClose} disabled={m.isPending}>Cancel</button>
        <button className="btn-d" disabled={m.isPending || !opt?.count} onClick={() => m.mutate()}>
          {m.isPending ? <Spinner size="sm" /> : <Trash2 size={15} />}
          Delete {opt?.count ?? 0} card{opt?.count === 1 ? '' : 's'}
        </button>
      </div>
    </Modal>
  );
}

export default function QRCards() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(new Set());
  const [bulkOpen, setBulkOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [del, setDel] = useState(null); // null | { single?: code }

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['cards', status, search, page],
    queryFn: () => api.get('/cards', { params: { status, search, page, limit: LIMIT } }).then(r => r.data),
    placeholderData: prev => prev,
  });

  const toggle = useMutation({
    mutationFn: (c) => api.patch(`/cards/${c.code}/disable`, { disabled: c.status !== 'disabled' }),
    onSuccess: (_, c) => { qc.invalidateQueries({ queryKey: ['cards'] }); toast.success(`${c.code} ${c.status === 'disabled' ? 'enabled' : 'disabled'}`); },
    onError: async (e) => toast.error(await errorMessage(e)),
  });

  const cards = data?.cards || [];
  const counts = data?.counts || {};
  const allOnPage = cards.length > 0 && cards.every(c => selected.has(c.code));
  const flip = (code) => setSelected(s => { const n = new Set(s); n.has(code) ? n.delete(code) : n.add(code); return n; });
  const flipPage = () => setSelected(s => { const n = new Set(s); cards.forEach(c => (allOnPage ? n.delete(c.code) : n.add(c.code))); return n; });

  const printSelection = () => {
    if (selected.size) navigate('/admin/cards/print', { state: { codes: [...selected], label: `${selected.size} selected cards` } });
    else navigate('/admin/cards/print', { state: { status: status || 'all', label: status ? `All ${status} cards` : 'All cards' } });
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="ph">QR Cards</h1>
          <p className="ps">Generate, print and track your QR card inventory</p>
        </div>
        <div className="grid grid-cols-3 gap-2 w-full sm:flex sm:w-auto [&>button]:justify-center [&>button]:px-2 sm:[&>button]:px-4 [&>button]:whitespace-nowrap">
          <button className="btn-s" onClick={printSelection}><Printer size={15} /><span className="sm:hidden">{selected.size ? `Print ${selected.size}` : 'Print'}</span><span className="hidden sm:inline">{selected.size ? `Print ${selected.size} selected` : 'Print / Download'}</span></button>
          {counts.all > 0 && (
            <button className="btn-s text-rose-600 hover:bg-rose-50 hover:border-rose-200" onClick={() => setDel({})}>
              <Trash2 size={15} /><span className="sm:hidden">{selected.size ? `Delete ${selected.size}` : 'Delete'}</span><span className="hidden sm:inline">{selected.size ? `Delete ${selected.size} selected` : 'Delete cards'}</span>
            </button>
          )}
          <button className="btn-p" onClick={() => setBulkOpen(true)}><Plus size={15} /><span className="sm:hidden">Generate</span><span className="hidden sm:inline">Bulk Generate</span></button>
        </div>
      </div>


      <div className="card p-0 overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 p-3 border-b border-gray-100">
          <div className="flex gap-1 overflow-x-auto no-scrollbar -mx-3 px-3 sm:mx-0 sm:px-0 sm:flex-wrap w-[calc(100%+1.5rem)] sm:w-auto">
            {TABS.map(([key, label, countKey]) => (
              <button key={key} onClick={() => { setStatus(key); setPage(1); }}
                className={`flex-shrink-0 whitespace-nowrap px-3 py-2 sm:py-1.5 rounded-lg text-xs font-semibold transition-all ${status === key ? 'bg-violet-600 text-white' : 'text-gray-600 bg-gray-50 sm:bg-transparent hover:bg-gray-100'}`}>
                {label} <span className="opacity-70">{counts[countKey || key] ?? 0}</span>
              </button>
            ))}
          </div>
          <div className="relative ml-auto w-full sm:w-64">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input className="inp pl-9 py-2" placeholder="Search QR ID or business…" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
          </div>
        </div>

        {isLoading ? <PageLoader /> : cards.length === 0 ? (
          <div className="text-center py-16 px-4">
            <div className="w-14 h-14 rounded-2xl bg-violet-50 text-violet-500 flex items-center justify-center mx-auto mb-3"><QrCode size={26} /></div>
            <p className="font-semibold text-gray-800">{counts.all ? 'No cards match this filter' : 'No QR cards yet'}</p>
            {!counts.all && <button className="btn-p mt-4" onClick={() => setBulkOpen(true)}><Plus size={15} />Generate your first batch</button>}
          </div>
        ) : (
          <>
          {/* Phone: stacked cards */}
          <div className={`md:hidden divide-y divide-gray-100 transition-opacity ${isFetching ? 'opacity-70' : ''}`}>
            <label className="flex items-center gap-3 px-4 py-2.5 bg-gray-50 text-xs font-semibold text-gray-500">
              <input type="checkbox" className="w-4 h-4" checked={allOnPage} onChange={flipPage} /> Select all on this page
            </label>
            {cards.map(c => (
              <div key={c.code} className={`px-4 py-3 ${selected.has(c.code) ? 'bg-emerald-50/50' : ''}`}>
                <div className="flex items-center gap-3">
                  <input type="checkbox" className="w-4 h-4 flex-shrink-0" checked={selected.has(c.code)} onChange={() => flip(c.code)} aria-label={`Select ${c.code}`} />
                  <button onClick={() => setDetail(c)} className="flex items-center gap-1.5 font-mono font-bold text-violet-700 whitespace-nowrap">
                    <QrCode size={15} />{c.code}
                  </button>
                  <span className="ml-auto"><CardBadge status={c.status} /></span>
                </div>
                <div className="mt-1.5 pl-7 flex items-center gap-2 text-xs text-gray-500 min-w-0">
                  {c.business
                    ? <Link className="font-semibold text-gray-800 truncate" to={`/admin/businesses/${c.business._id}`}>{c.business.name}</Link>
                    : <span className="text-gray-400">No business</span>}
                  <span className="text-gray-300">·</span>
                  <span className="whitespace-nowrap">{c.scans} scan{c.scans === 1 ? '' : 's'}</span>
                </div>
                <div className="mt-2.5 pl-7 flex gap-2">
                  {c.status === 'available' && (
                    <Link to={`/admin/businesses/new?qr=${c.code}`} className="btn-p btn-sm flex-1 justify-center"><Link2 size={13} />Assign</Link>
                  )}
                  <button title="Download QR (PNG)" className="btn-g btn-sm" onClick={() => downloadFile({ url: `/cards/${c.code}/png`, fallbackName: `${c.code}.png` })}><Download size={14} /></button>
                  <button title={c.status === 'disabled' ? 'Enable' : 'Disable'} className="btn-g btn-sm" disabled={toggle.isPending} onClick={() => toggle.mutate(c)}>
                    {c.status === 'disabled' ? <CheckCircle2 size={14} className="text-green-600" /> : <Ban size={14} className="text-red-500" />}
                  </button>
                  <button title="Delete card" className="btn-g btn-sm" onClick={() => setDel({ single: c.code, status: c.status })}><Trash2 size={14} className="text-rose-500" /></button>
                </div>
              </div>
            ))}
          </div>
          {/* Tablet & desktop: table */}
          <div className={`hidden md:block overflow-x-auto transition-opacity ${isFetching ? 'opacity-70' : ''}`}>
            <table className="tbl">
              <thead>
                <tr>
                  <th className="w-10"><input type="checkbox" checked={allOnPage} onChange={flipPage} aria-label="Select page" /></th>
                  <th>QR ID</th><th>Status</th><th>Business</th><th>Scans</th><th>Created</th><th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {cards.map(c => (
                  <tr key={c.code}>
                    <td><input type="checkbox" checked={selected.has(c.code)} onChange={() => flip(c.code)} aria-label={`Select ${c.code}`} /></td>
                    <td>
                      <button onClick={() => setDetail(c)} className="flex items-center gap-2 font-mono font-bold text-violet-700 hover:underline whitespace-nowrap">
                        <QrCode size={15} />{c.code}
                      </button>
                    </td>
                    <td><CardBadge status={c.status} /></td>
                    <td>{c.business ? <Link className="font-medium text-gray-800 hover:text-violet-700" to={`/admin/businesses/${c.business._id}`}>{c.business.name}</Link> : <span className="text-gray-300">—</span>}</td>
                    <td className="font-semibold">{c.scans}</td>
                    <td className="text-xs text-gray-400 whitespace-nowrap">{new Date(c.createdAt).toLocaleDateString()}</td>
                    <td>
                      <div className="flex gap-1 justify-end">
                        {c.status === 'available' && (
                          <Link to={`/admin/businesses/new?qr=${c.code}`} className="btn-p btn-sm"><Link2 size={12} />Assign</Link>
                        )}
                        <button title="Download QR (PNG)" className="btn-g btn-sm" onClick={() => downloadFile({ url: `/cards/${c.code}/png`, fallbackName: `${c.code}.png` })}><Download size={12} /></button>
                        <button title={c.status === 'disabled' ? 'Enable' : 'Disable'} className="btn-g btn-sm" disabled={toggle.isPending} onClick={() => toggle.mutate(c)}>
                          {c.status === 'disabled' ? <CheckCircle2 size={12} className="text-green-600" /> : <Ban size={12} className="text-red-500" />}
                        </button>
                        <button title="Delete card" className="btn-g btn-sm hover:bg-rose-50" onClick={() => setDel({ single: c.code, status: c.status })}>
                          <Trash2 size={12} className="text-rose-500" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>
      {data && <Pagination page={data.page} pages={data.pages} total={data.total} limit={LIMIT} onChange={setPage} />}
      {selected.size > 0 && (
        <div className="flex items-center gap-3 text-sm text-gray-600">
          <span><b>{selected.size}</b> selected</span>
          <button className="text-violet-600 font-semibold" onClick={() => setSelected(new Set())}>Clear</button>
          <button className="text-rose-600 font-semibold" onClick={() => setDel({})}>Delete selected</button>
        </div>
      )}

      <BulkGenerate open={bulkOpen} onClose={() => setBulkOpen(false)} />
      <CardDetail card={detail} onClose={() => setDetail(null)} />
      <DeleteCards open={!!del} onClose={() => setDel(null)} counts={counts} selected={[...selected]} single={del?.single} singleStatus={del?.status}
        onDone={() => setSelected(s => { const n = new Set(s); if (del?.single) n.delete(del.single); else n.clear(); return n; })} />
    </div>
  );
}
