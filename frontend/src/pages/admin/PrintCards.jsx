import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { ArrowLeft, FileDown, Image as ImageIcon, Check, Eye } from 'lucide-react';
import api from '../../lib/api';
import { saveBlob, errorMessage, toFormData } from '../../lib/download';
import { Spinner } from '../../components/UI';

/**
 * Fixed print layout: A4 portrait, ONE large QR card centred on each page.
 * No settings to choose — just pick which cards and download.
 */
const PRINT_LAYOUT = {
  page: 'A4', orientation: 'portrait',
  cardWidth: 140, cardHeight: 180, margin: 10, gap: 0,
  cropMarks: false, cutLines: false, showId: true,
  headline: 'Scan Me', brandText: '', color: '#111827',
};

export default function PrintCards() {
  const { state } = useLocation();
  const fromState = state?.codes ? { codes: state.codes } : state?.batchId ? { batchId: state.batchId } : null;
  const [which, setWhich] = useState(fromState ? 'given' : 'available');
  const [busy, setBusy] = useState('');

  const { data: counts } = useQuery({
    queryKey: ['cards', 'counts'],
    queryFn: () => api.get('/cards', { params: { limit: 1 } }).then(r => r.data.counts),
  });

  const options = [
    fromState && { key: 'given', label: state?.label || 'Selected cards', count: state?.codes?.length },
    { key: 'available', label: 'Available cards', count: counts?.available },
    { key: 'all', label: 'All cards', count: counts?.all },
  ].filter(Boolean);

  const selection = useMemo(() => {
    if (which === 'given') return fromState;
    if (which === 'available') return { status: 'available' };
    return { status: 'all' };
  }, [which]); // eslint-disable-line react-hooks/exhaustive-deps

  const download = async (kind) => {
    setBusy(kind);
    try {
      const url = kind === 'zip' ? '/cards/zip' : '/cards/print';
      const res = await api.post(url, toFormData({ ...selection, ...PRINT_LAYOUT }), { responseType: 'blob' });
      const cd = res.headers['content-disposition'] || '';
      const name = /filename="?([^";]+)"?/.exec(cd)?.[1] || (kind === 'zip' ? 'qr-cards.zip' : 'qr-cards.pdf');
      saveBlob(res.data, name);
      const n = res.headers['x-cards'];
      toast.success(kind === 'zip' ? 'Images downloaded' : `PDF downloaded${n ? ` · ${n} page${n === '1' ? '' : 's'}` : ''}`);
    } catch (e) {
      toast.error(await errorMessage(e, 'Download failed'));
    } finally {
      setBusy('');
    }
  };

  const selectedCount = options.find(o => o.key === which)?.count;
  const empty = selectedCount === 0;

  // Live preview: the first cards exactly as they print (same layout as the PDF),
  // drawn as images on A4-shaped pages — works on every browser, including phones.
  const [preview, setPreview] = useState({ pages: [], loading: false });
  useEffect(() => {
    if (empty || (which !== 'given' && counts === undefined)) { setPreview({ pages: [], loading: false }); return; }
    let cancelled = false;
    const urls = [];
    setPreview(p => ({ ...p, loading: true }));
    (async () => {
      let codes;
      if (selection.codes) codes = [...selection.codes].sort();
      else {
        const params = { limit: 2, ...(selection.batchId ? { batchId: selection.batchId } : {}), ...(selection.status && selection.status !== 'all' ? { status: selection.status } : {}) };
        codes = (await api.get('/cards', { params })).data.cards.map(c => c.code).sort();
      }
      const pages = [];
      for (const code of codes.slice(0, 2)) {
        const res = await api.get(`/cards/${encodeURIComponent(code)}/svg`, { params: PRINT_LAYOUT, responseType: 'blob' });
        const url = URL.createObjectURL(new Blob([res.data], { type: 'image/svg+xml' }));
        urls.push(url);
        pages.push({ code, url });
      }
      if (!cancelled) setPreview({ pages, loading: false });
    })().catch(() => !cancelled && setPreview({ pages: [], loading: false }));
    return () => { cancelled = true; urls.forEach(u => URL.revokeObjectURL(u)); };
  }, [selection, empty, counts === undefined]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-6 items-start">
    <div className="space-y-5 min-w-0">
      <div className="flex items-center gap-3">
        <Link to="/admin/cards" className="p-2 rounded-xl hover:bg-white text-gray-500"><ArrowLeft size={18} /></Link>
        <div>
          <h1 className="ph">Download QR cards</h1>
          <p className="ps">One QR card per A4 page — ready to print.</p>
        </div>
      </div>

      <div className="card space-y-3">
        <p className="lbl mb-0">Which cards?</p>
        <div className="grid gap-2">
          {options.map(o => (
            <button key={o.key} type="button" onClick={() => setWhich(o.key)}
              className={`flex items-center gap-3 p-3.5 rounded-xl border text-left transition-all ${which === o.key ? 'border-emerald-500 bg-emerald-50/60 ring-4 ring-emerald-500/10' : 'border-gray-200 hover:border-gray-300 bg-white'}`}>
              <span className={`w-5 h-5 rounded-full grid place-items-center flex-shrink-0 ${which === o.key ? 'bg-emerald-600 text-white' : 'border-2 border-gray-300'}`}>
                {which === o.key && <Check size={12} strokeWidth={3} />}
              </span>
              <span className="flex-1 text-sm font-semibold text-gray-800">{o.label}</span>
              {o.count != null && <span className="text-xs font-semibold text-gray-500 tabular-nums">{o.count} card{o.count === 1 ? '' : 's'}</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <button onClick={() => download('pdf')} disabled={!!busy || empty}
          className="card text-left hover:shadow-md hover:border-emerald-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed group">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 grid place-items-center mb-3">
            {busy === 'pdf' ? <Spinner size="sm" /> : <FileDown size={20} className="text-emerald-600" />}
          </div>
          <p className="font-bold text-gray-900">Download PDF</p>
          <p className="text-xs text-gray-500 mt-0.5">Print-ready · one QR card per page</p>
        </button>
        <button onClick={() => download('zip')} disabled={!!busy || empty}
          className="card text-left hover:shadow-md hover:border-emerald-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed group">
          <div className="w-11 h-11 rounded-xl bg-sky-50 grid place-items-center mb-3">
            {busy === 'zip' ? <Spinner size="sm" /> : <ImageIcon size={20} className="text-sky-600" />}
          </div>
          <p className="font-bold text-gray-900">Download images</p>
          <p className="text-xs text-gray-500 mt-0.5">ZIP of PNG + SVG for every card</p>
        </button>
      </div>
      {empty && <p className="text-sm text-amber-600">No cards in this group yet.</p>}
    </div>

    {/* Preview */}
    <div className="card p-0 overflow-hidden lg:sticky lg:top-6 min-w-0">
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
        <p className="text-sm font-semibold text-gray-800 flex items-center gap-2"><Eye size={15} className="text-emerald-600" />Preview</p>
        {!empty && selectedCount != null && (
          <span className="text-xs text-gray-500">{selectedCount} page{selectedCount === 1 ? '' : 's'}{selectedCount > 2 ? ' · first 2 shown' : ''}</span>
        )}
      </div>
      <div className="relative bg-gray-100 p-4 sm:p-6 min-h-[320px]">
        {empty ? (
          <div className="absolute inset-0 grid place-items-center text-sm text-gray-400">Nothing to preview</div>
        ) : (
          <div className={`grid gap-4 ${preview.pages.length > 1 ? 'grid-cols-2' : 'grid-cols-1 max-w-[280px] mx-auto'}`}>
            {preview.pages.map(p => (
              <figure key={p.code} className="min-w-0">
                {/* A4 page (210×297 mm) with the 140×180 mm card centred, as in the PDF */}
                <div className="relative bg-white aspect-[210/297] shadow-[0_4px_14px_-4px_rgba(15,23,42,.18)] ring-1 ring-black/5">
                  <img src={p.url} alt={`QR card ${p.code}`}
                    className="absolute" style={{ left: `${(35 / 210) * 100}%`, top: `${(58.5 / 297) * 100}%`, width: `${(140 / 210) * 100}%`, height: `${(180 / 297) * 100}%` }} />
                </div>
                <figcaption className="text-[11px] text-gray-500 text-center mt-2 font-mono">{p.code}</figcaption>
              </figure>
            ))}
          </div>
        )}
        {preview.loading && <div className="absolute inset-0 grid place-items-center bg-gray-100/70"><Spinner /></div>}
      </div>
    </div>
    </div>
  );
}
