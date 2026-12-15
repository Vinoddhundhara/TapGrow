import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { ArrowLeft, Eye, FileDown, Archive, Printer, ImagePlus, X, Scissors } from 'lucide-react';
import api from '../../lib/api';
import { saveBlob, errorMessage, toFormData } from '../../lib/download';
import { Spinner } from '../../components/UI';

const CARD_PRESETS = [
  { key: 'standee', label: 'Standee 55×85', w: 55, h: 85 },
  { key: 'business', label: 'Business card 85×55', w: 85, h: 55 },
  { key: 'square', label: 'Square 60×60', w: 60, h: 60 },
  { key: 'sticker', label: 'Sticker 40×40', w: 40, h: 40 },
  { key: 'table', label: 'Table tent 100×140', w: 100, h: 140 },
  { key: 'custom', label: 'Custom size' },
];

const Field = ({ label, children, hint }) => (
  <div>
    <label className="lbl text-xs">{label}</label>
    {children}
    {hint && <p className="text-[11px] text-gray-400 mt-1">{hint}</p>}
  </div>
);

export default function PrintCards() {
  const { state } = useLocation();
  const [sel, setSel] = useState(() => ({
    mode: state?.codes ? 'codes' : state?.batchId ? 'batch' : 'status',
    codes: state?.codes || [],
    batchId: state?.batchId || '',
    status: state?.status || 'available',
    from: '', to: '',
    label: state?.label || '',
  }));
  const [o, setO] = useState({
    page: 'A4', orientation: 'portrait', pageWidth: 210, pageHeight: 297,
    preset: 'standee', cardWidth: 55, cardHeight: 85, margin: 10, gap: 6,
    cropMarks: true, cutLines: false, showId: true,
    headline: 'Scan Me', brandText: '', color: '#111827',
  });
  const [logo, setLogo] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [busy, setBusy] = useState('');
  const previewRef = useRef(null);
  const set = (k) => (e) => setO(p => ({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const selection = useMemo(() => {
    if (sel.mode === 'codes') return { codes: sel.codes };
    if (sel.mode === 'batch') return { batchId: sel.batchId };
    if (sel.mode === 'range') return { from: sel.from, to: sel.to };
    return { status: sel.status };
  }, [sel]);

  const { data: counts } = useQuery({ queryKey: ['cards', 'counts'], queryFn: () => api.get('/cards', { params: { limit: 1 } }).then(r => r.data.counts) });

  // Live "N cards per page" from the server's own layout engine (same maths as the PDF)
  const [layout, setLayout] = useState(null);
  useEffect(() => {
    const t = setTimeout(() => api.post('/cards/layout', o).then(r => setLayout(r.data)).catch(() => setLayout(null)), 250);
    return () => clearTimeout(t);
  }, [o]);

  useEffect(() => () => previewUrl && URL.revokeObjectURL(previewUrl), [previewUrl]);

  const body = () => toFormData({ ...selection, ...o, logo });

  const run = async (kind) => {
    setBusy(kind);
    try {
      const url = kind === 'zip' ? '/cards/zip' : `/cards/print${kind === 'preview' ? '?preview=1' : ''}`;
      const res = await api.post(url, body(), { responseType: 'blob' });
      const cd = res.headers['content-disposition'] || '';
      const name = /filename="?([^";]+)"?/.exec(cd)?.[1] || (kind === 'zip' ? 'qr-cards.zip' : 'qr-cards.pdf');
      if (kind === 'preview') {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' })));
        const total = res.headers['x-cards'], pages = res.headers['x-total-pages'];
        toast.success(`Preview ready · ${total} cards on ${pages} page${pages === '1' ? '' : 's'}${Number(pages) > 2 ? ' (first 2 shown)' : ''}`);
        setTimeout(() => previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
      } else {
        saveBlob(res.data, name);
        toast.success(kind === 'zip' ? 'ZIP downloaded' : 'PDF downloaded');
      }
    } catch (e) {
      toast.error(await errorMessage(e));
    } finally { setBusy(''); }
  };

  const fits = layout && layout.perPage > 0;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Link to="/admin/cards" className="p-2 rounded-xl hover:bg-white text-gray-500"><ArrowLeft size={18} /></Link>
        <div>
          <h1 className="ph">Print QR Cards</h1>
          <p className="ps">Print-ready PDF with crop marks, or a ZIP of individual cards</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-[360px_1fr] gap-5 items-start">
        {/* Options */}
        <div className="space-y-4">
          <div className="card space-y-3">
            <p className="font-bold text-gray-900 text-sm">1. Which cards?</p>
            <select className="sel" value={sel.mode} onChange={e => setSel(s => ({ ...s, mode: e.target.value }))}>
              {sel.codes.length > 0 && <option value="codes">{sel.codes.length} selected cards</option>}
              {sel.batchId && <option value="batch">Generated batch {sel.label && `(${sel.label})`}</option>}
              <option value="status">By status</option>
              <option value="range">ID range</option>
            </select>
            {sel.mode === 'status' && (
              <select className="sel" value={sel.status} onChange={e => setSel(s => ({ ...s, status: e.target.value }))}>
                <option value="available">Available ({counts?.available ?? '…'})</option>
                <option value="all">All cards ({counts?.all ?? '…'})</option>
                <option value="assigned">Assigned ({counts?.assigned ?? '…'})</option>
                <option value="published">Published ({counts?.published ?? '…'})</option>
              </select>
            )}
            {sel.mode === 'range' && (
              <div className="grid grid-cols-2 gap-2">
                <input className="inp font-mono uppercase" placeholder="QR-00001" value={sel.from} onChange={e => setSel(s => ({ ...s, from: e.target.value.toUpperCase() }))} />
                <input className="inp font-mono uppercase" placeholder="QR-00100" value={sel.to} onChange={e => setSel(s => ({ ...s, to: e.target.value.toUpperCase() }))} />
              </div>
            )}
          </div>

          <div className="card space-y-3">
            <p className="font-bold text-gray-900 text-sm">2. Paper & card size</p>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Paper">
                <select className="sel" value={o.page} onChange={set('page')}>
                  <option value="A4">A4</option><option value="A5">A5</option><option value="A3">A3</option>
                  <option value="LETTER">US Letter</option><option value="custom">Custom</option>
                </select>
              </Field>
              <Field label="Orientation">
                <select className="sel" value={o.orientation} onChange={set('orientation')}>
                  <option value="portrait">Portrait</option><option value="landscape">Landscape</option>
                </select>
              </Field>
            </div>
            {o.page === 'custom' && (
              <div className="grid grid-cols-2 gap-2">
                <Field label="Page width (mm)"><input className="inp" type="number" value={o.pageWidth} onChange={set('pageWidth')} /></Field>
                <Field label="Page height (mm)"><input className="inp" type="number" value={o.pageHeight} onChange={set('pageHeight')} /></Field>
              </div>
            )}
            <Field label="Card size">
              <select className="sel" value={o.preset} onChange={e => {
                const p = CARD_PRESETS.find(x => x.key === e.target.value);
                setO(s => ({ ...s, preset: p.key, ...(p.w ? { cardWidth: p.w, cardHeight: p.h } : {}) }));
              }}>
                {CARD_PRESETS.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
              </select>
            </Field>
            {o.preset === 'custom' && (
              <div className="grid grid-cols-2 gap-2">
                <Field label="Card width (mm)"><input className="inp" type="number" value={o.cardWidth} onChange={set('cardWidth')} /></Field>
                <Field label="Card height (mm)"><input className="inp" type="number" value={o.cardHeight} onChange={set('cardHeight')} /></Field>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Field label="Page margin (mm)"><input className="inp" type="number" min={0} value={o.margin} onChange={set('margin')} /></Field>
              <Field label="Gap between (mm)"><input className="inp" type="number" min={0} value={o.gap} onChange={set('gap')} /></Field>
            </div>
            <div className={`text-xs font-semibold px-3 py-2 rounded-lg ${fits ? 'bg-violet-50 text-violet-700' : 'bg-red-50 text-red-600'}`}>
              {layout ? (fits ? `${layout.cols} × ${layout.rows} = ${layout.perPage} cards per page` : 'Card does not fit on this page — reduce size or margins') : 'Calculating…'}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" checked={o.cropMarks} onChange={set('cropMarks')} />Crop marks</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={o.cutLines} onChange={set('cutLines')} /><Scissors size={13} />Dashed cut lines</label>
            </div>
          </div>

          <div className="card space-y-3">
            <p className="font-bold text-gray-900 text-sm">3. Card design</p>
            <Field label="Headline (top of card)"><input className="inp" maxLength={40} value={o.headline} onChange={set('headline')} placeholder="Scan Me" /></Field>
            <Field label="Branding line (bottom)"><input className="inp" maxLength={60} value={o.brandText} onChange={set('brandText')} placeholder="e.g. TapGrow · tapgrow.in" /></Field>
            <div className="grid grid-cols-2 gap-2 items-end">
              <Field label="QR colour" hint="Dark colours scan best">
                <div className="flex items-center gap-2">
                  <input type="color" value={o.color} onChange={set('color')} className="w-10 h-10 rounded-lg border border-gray-200 cursor-pointer" />
                  <span className="font-mono text-xs text-gray-500">{o.color}</span>
                </div>
              </Field>
              <label className="flex items-center gap-2 text-sm pb-6"><input type="checkbox" checked={o.showId} onChange={set('showId')} />Print QR ID</label>
            </div>
            <Field label="Logo (optional, PNG/JPG)">
              {logo ? (
                <div className="flex items-center gap-2 p-2 rounded-xl bg-gray-50 border border-gray-100">
                  <img src={URL.createObjectURL(logo)} alt="" className="h-8 w-8 object-contain" />
                  <span className="text-xs truncate flex-1">{logo.name}</span>
                  <button className="p-1 text-gray-400 hover:text-red-500" onClick={() => setLogo(null)}><X size={14} /></button>
                </div>
              ) : (
                <label className="btn-g w-full justify-center cursor-pointer">
                  <ImagePlus size={14} />Upload logo
                  <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={e => setLogo(e.target.files?.[0] || null)} />
                </label>
              )}
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-2">
            <button className="btn-s justify-center" disabled={!!busy || !fits} onClick={() => run('preview')}>
              {busy === 'preview' ? <Spinner size="sm" /> : <Eye size={15} />}Print preview
            </button>
            <button className="btn-p justify-center" disabled={!!busy || !fits} onClick={() => run('pdf')}>
              {busy === 'pdf' ? <Spinner size="sm" /> : <FileDown size={15} />}Download PDF
            </button>
            <button className="btn-g justify-center" disabled={!!busy} onClick={() => run('zip')}>
              {busy === 'zip' ? <Spinner size="sm" /> : <Archive size={15} />}Download ZIP (SVG cards + PNG + CSV)
            </button>
          </div>
        </div>

        {/* Preview */}
        <div ref={previewRef} className="card p-3 lg:sticky lg:top-6">
          {previewUrl ? (
            <iframe title="Print preview" src={previewUrl} className="w-full h-[80vh] rounded-xl border border-gray-100 bg-gray-100" />
          ) : (
            <div className="h-[60vh] flex flex-col items-center justify-center text-center text-gray-400 gap-3">
              <Printer size={40} className="text-violet-200" />
              <p className="text-sm max-w-xs">Choose your options and click <b className="text-gray-600">Print preview</b> to see the exact PDF that will be printed.</p>
              <p className="text-xs">Tip: print at <b>100% / Actual size</b> — not "Fit to page" — so card sizes stay exact.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
