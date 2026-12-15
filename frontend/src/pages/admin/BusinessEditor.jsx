import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  ArrowLeft, Save, Rocket, Eye, EyeOff, Trash2, ImagePlus, X, Plus, QrCode, Smartphone,
  Store, Phone, MapPin, ListChecks, Share2, Star, ExternalLink, History, Unlink,
} from 'lucide-react';
import { businessPath } from '../../lib/slug';
import api from '../../lib/api';
import { errorMessage, toFormData } from '../../lib/download';
import { Modal, PageLoader, Spinner } from '../../components/UI';
import { CATEGORIES, THEME_OPTIONS, getTheme } from '../../landing/themes';
import BusinessLanding from '../../landing/BusinessLanding';
import { BizBadge } from './Businesses';

const EMPTY = {
  name: '', category: '', themeKey: 'auto', tagline: '', description: '', offer: '',
  phone: '', whatsapp: '', email: '', website: '', address: '', city: '', mapUrl: '',
  items: [], highlights: [],
  social: { instagram: '', facebook: '', youtube: '', googleReview: '' },
};
const MAX_IMAGES = 12;

function Section({ icon: Icon, title, step, children, right }) {
  return (
    <section className="card space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center flex-shrink-0"><Icon size={16} /></div>
        <p className="font-bold text-gray-900 flex-1">{step && <span className="text-violet-400 mr-1.5">{step}.</span>}{title}</p>
        {right}
      </div>
      {children}
    </section>
  );
}

const Err = ({ msg }) => (msg ? <p className="text-xs text-red-500 mt-1">{msg}</p> : null);

function PhonePreview({ business, branding }) {
  return (
    <div className="mx-auto w-full max-w-[340px] rounded-[2.2rem] border-[8px] border-gray-900 bg-gray-900 shadow-2xl">
      {/* translateZ makes fixed/sticky children of the page stay inside this frame */}
      <div className="relative h-[70vh] max-h-[660px] rounded-[1.9rem] overflow-hidden bg-white" style={{ transform: 'translateZ(0)' }}>
        <div className="h-full overflow-y-auto overscroll-contain">
          <BusinessLanding business={business} branding={branding} embedded />
        </div>
      </div>
    </div>
  );
}

export default function BusinessEditor() {
  const { id } = useParams();
  const isNew = !id;
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [f, setF] = useState(EMPTY);
  const [qrCode, setQrCode] = useState(params.get('qr') || '');
  const [images, setImages] = useState([]);     // [{ url, file? }] — existing first, then new
  const [logo, setLogo] = useState(null);       // { url, file? } | null
  const [errors, setErrors] = useState({});
  const [highlightInput, setHighlightInput] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const objectUrls = useRef([]);

  const { data, isLoading } = useQuery({
    queryKey: ['business', id],
    queryFn: () => api.get(`/businesses/${id}`).then(r => r.data),
    enabled: !isNew,
  });
  const { data: avail } = useQuery({ queryKey: ['cards', 'available'], queryFn: () => api.get('/cards/available').then(r => r.data.codes) });
  const { data: brandingData } = useQuery({ queryKey: ['branding-admin'], queryFn: () => api.get('/settings/branding').then(r => r.data.branding), staleTime: 60000 });

  const original = data?.business;
  useEffect(() => {
    if (!original) return;
    setF({
      ...EMPTY, ...original,
      social: { ...EMPTY.social, ...(original.social || {}) },
      items: original.items || [], highlights: original.highlights || [],
    });
    setQrCode(original.qrCode || '');
    setImages((original.images || []).map(url => ({ url })));
    setLogo(original.logo ? { url: original.logo } : null);
  }, [original]);
  useEffect(() => () => objectUrls.current.forEach(u => URL.revokeObjectURL(u)), []);

  const set = (k) => (e) => setF(p => ({ ...p, [k]: e.target.value }));
  const setSocial = (k) => (e) => setF(p => ({ ...p, social: { ...p.social, [k]: e.target.value } }));
  const blobUrl = (file) => { const u = URL.createObjectURL(file); objectUrls.current.push(u); return u; };

  const addImages = (files) => {
    const list = [...files].filter(fl => fl.type.startsWith('image/'));
    const room = MAX_IMAGES - images.length;
    if (list.length > room) toast.error(`Maximum ${MAX_IMAGES} photos — added the first ${Math.max(room, 0)}`);
    setImages(prev => [...prev, ...list.slice(0, room).map(file => ({ url: blobUrl(file), file }))]);
  };
  const moveToFront = (i) => setImages(prev => [prev[i], ...prev.filter((_, j) => j !== i)]);

  const theme = getTheme({ category: f.category || 'services', themeKey: f.themeKey });
  const itemsTitle = theme?.labels?.itemsTitle || 'Services';

  // What the live preview shows: the form as it is right now
  const previewBusiness = useMemo(() => ({
    ...f, category: f.category || 'services', name: f.name || 'Your Business Name',
    logo: logo?.url || null, images: images.map(i => i.url), qrCode: qrCode || null,
  }), [f, logo, images, qrCode]);

  const qrOptions = useMemo(() => {
    const list = [...(avail || [])];
    if (original?.qrCode && !list.includes(original.qrCode)) list.unshift(original.qrCode);
    if (qrCode && !list.includes(qrCode)) list.unshift(qrCode);
    return list;
  }, [avail, original, qrCode]);

  const save = useMutation({
    mutationFn: async ({ publish }) => {
      const e = {};
      if (!f.name.trim()) e.name = 'Business name is required';
      if (!f.category) e.category = 'Choose a category';
      if (publish && !qrCode) e.qrCode = 'Select a QR card to publish';
      if (Object.keys(e).length) { setErrors(e); throw new Error(Object.values(e)[0]); }
      setErrors({});
      const payload = {
        name: f.name, category: f.category, themeKey: f.themeKey, tagline: f.tagline, description: f.description, offer: f.offer,
        phone: f.phone, whatsapp: f.whatsapp, email: f.email, website: f.website, address: f.address, city: f.city, mapUrl: f.mapUrl,
        items: f.items.filter(i => i.name?.trim()), highlights: f.highlights, social: f.social,
        qrCode: qrCode || (isNew ? undefined : ''),
        publish: publish === undefined ? undefined : String(publish),
      };
      if (!isNew) {
        let n = 0; // new files are sent in this same order, so "new:<n>" points at the right upload
        payload.imageOrder = images.map(i => (i.file ? `new:${n++}` : i.url));
        if (!logo && original?.logo) payload.removeLogo = 'true';
      }
      const fd = toFormData(payload);
      if (logo?.file) fd.append('logo', logo.file);
      images.filter(i => i.file).forEach(i => fd.append('images', i.file));
      const r = isNew ? await api.post('/businesses', fd) : await api.put(`/businesses/${id}`, fd);
      return r.data.business;
    },
    onSuccess: (b, { publish }) => {
      qc.invalidateQueries({ queryKey: ['businesses'] });
      qc.invalidateQueries({ queryKey: ['cards'] });
      qc.invalidateQueries({ queryKey: ['overview'] });
      qc.invalidateQueries({ queryKey: ['business', b._id] });
      toast.success(publish ? `Published! ${b.qrCode} is now live` : publish === false ? 'Saved & unpublished' : 'Saved');
      if (isNew) navigate(`/admin/businesses/${b._id}`, { replace: true });
    },
    onError: async (e) => {
      if (e?.response?.data?.errors) setErrors(e.response.data.errors);
      if (e?.response?.data?.errors?.qrCode === undefined && e?.response?.status === 409) setErrors(p => ({ ...p, qrCode: e.response.data.message }));
      toast.error(await errorMessage(e));
    },
  });

  const del = useMutation({
    mutationFn: () => api.delete(`/businesses/${id}`),
    onSuccess: () => { qc.invalidateQueries(); toast.success('Business deleted — its QR card is available again'); navigate('/admin/businesses'); },
    onError: async (e) => toast.error(await errorMessage(e)),
  });
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!isNew && isLoading) return <PageLoader />;
  if (!isNew && !original) return <div className="card text-center py-16">Business not found. <Link to="/admin/businesses" className="text-violet-600 font-semibold">Back</Link></div>;

  const status = original?.status || 'draft';
  const published = status === 'published';
  const liveUrl = original?.qrCode ? `${window.location.origin}${businessPath(original.name, original.qrCode)}` : null;
  const busy = save.isPending;

  const actions = (
    <div className="flex flex-wrap gap-2">
      <button className="btn-s" disabled={busy} onClick={() => save.mutate({})}><Save size={15} />{isNew ? 'Save draft' : 'Save changes'}</button>
      {published
        ? <button className="btn-g" disabled={busy} onClick={() => save.mutate({ publish: false })}><EyeOff size={15} />Unpublish</button>
        : <button className="btn-p" disabled={busy} onClick={() => save.mutate({ publish: true })}>{busy ? <Spinner size="sm" /> : <Rocket size={15} />}Save &amp; Publish</button>}
    </div>
  );

  return (
    <div className="space-y-5 pb-24 lg:pb-0">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Link to="/admin/businesses" className="p-2 rounded-xl hover:bg-white text-gray-500"><ArrowLeft size={18} /></Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="ph">{isNew ? 'Register Business' : original.name}</h1>
              {!isNew && <BizBadge status={status} />}
            </div>
            <p className="ps">{isNew ? 'Fill in the details, pick a QR card, publish.' : `Last updated ${new Date(original.updatedAt).toLocaleString()}`}</p>
          </div>
        </div>
        <div className="hidden lg:block">{actions}</div>
      </div>

      {published && liveUrl && (
        <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-xl bg-green-50 border border-green-200 text-sm text-green-800">
          <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
          <span>Live — scanning <b className="font-mono">{original.qrCode}</b> opens this page.</span>
          <a href={liveUrl} target="_blank" rel="noreferrer" className="ml-auto btn-sm btn bg-white text-green-700 border border-green-200"><ExternalLink size={12} />Open live page</a>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_380px] gap-5 items-start">
        <div className="space-y-4 min-w-0">
          {/* 1. Basics */}
          <Section icon={Store} step={1} title="Business basics">
            <div>
              <label className="lbl">Business name *</label>
              <input className="inp" value={f.name} onChange={set('name')} placeholder="e.g. Spice Garden Restaurant" maxLength={120} />
              <Err msg={errors.name} />
            </div>
            <div>
              <label className="lbl">Category *</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                {CATEGORIES.map(c => (
                  <button type="button" key={c.key} onClick={() => setF(p => ({ ...p, category: c.key }))}
                    className={`px-2 py-2.5 rounded-xl text-xs font-semibold border text-center transition-all ${f.category === c.key ? 'bg-violet-600 text-white border-violet-600 shadow-sm' : 'bg-white border-gray-200 text-gray-600 hover:border-violet-300'}`}>
                    {c.label}
                  </button>
                ))}
              </div>
              <Err msg={errors.category} />
              <p className="text-xs text-gray-400 mt-1.5">The landing page design (colours, fonts, layout, sections) is chosen automatically from the category.</p>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="lbl">Tagline</label>
                <input className="inp" value={f.tagline} onChange={set('tagline')} placeholder="One line that sells it" maxLength={160} />
              </div>
              <div>
                <label className="lbl">Design theme</label>
                <select className="sel" value={f.themeKey} onChange={set('themeKey')}>
                  {THEME_OPTIONS.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="lbl">About the business</label>
              <textarea className="inp min-h-[90px]" value={f.description} onChange={set('description')} maxLength={2000} placeholder="A few sentences customers will read" />
            </div>
          </Section>

          {/* 2. QR */}
          <Section icon={QrCode} step={2} title="QR card">
            <div className="grid sm:grid-cols-[1fr_auto] gap-2 items-start">
              <div>
                <select className={`sel font-mono ${errors.qrCode ? 'ring-2 ring-red-300' : ''}`} value={qrCode} onChange={e => setQrCode(e.target.value)}>
                  <option value="">{qrOptions.length ? '— Select a QR card —' : 'No available cards — generate some first'}</option>
                  {qrOptions.map(c => <option key={c} value={c}>{c}{c === original?.qrCode ? ' (current)' : ''}</option>)}
                </select>
                <Err msg={errors.qrCode} />
              </div>
              {!isNew && original?.qrCode && (
                <button type="button" className="btn-g" onClick={() => setQrCode('')} title="Release this card back to inventory on save"><Unlink size={14} />Release card</button>
              )}
            </div>
            <p className="text-xs text-gray-400">
              {qrCode && original?.qrCode && qrCode !== original.qrCode
                ? <>On save, <b className="font-mono">{original.qrCode}</b> goes back to available and <b className="font-mono">{qrCode}</b> takes over. The printed URLs never change.</>
                : !qrCode && original?.qrCode ? <>On save, <b className="font-mono">{original.qrCode}</b> is released and this page is taken offline.</>
                : 'Pick the physical card you are leaving with this business. Only unassigned cards are listed.'}
            </p>
            {(avail?.length === 0 && !qrCode) && <Link to="/admin/cards" className="btn-s btn-sm w-fit"><Plus size={12} />Generate QR cards</Link>}
          </Section>

          {/* 3. Photos */}
          <Section icon={ImagePlus} step={3} title="Logo & photos" right={<span className="text-xs text-gray-400">{images.length}/{MAX_IMAGES}</span>}>
            <div className="flex gap-4 items-start flex-wrap">
              <div className="flex-shrink-0">
                <p className="lbl text-xs">Logo</p>
                {logo ? (
                  <div className="relative w-24 h-24 rounded-2xl overflow-hidden border border-gray-200 group">
                    <img src={logo.url} alt="logo" className="w-full h-full object-cover" />
                    <button type="button" onClick={() => setLogo(null)} className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center"><X size={12} /></button>
                  </div>
                ) : (
                  <label className="w-24 h-24 rounded-2xl border-2 border-dashed border-gray-200 hover:border-violet-300 flex flex-col items-center justify-center text-gray-400 cursor-pointer text-xs gap-1">
                    <ImagePlus size={18} />Add logo
                    <input type="file" accept="image/*" className="hidden" onChange={e => { const fl = e.target.files?.[0]; if (fl) setLogo({ url: blobUrl(fl), file: fl }); e.target.value = ''; }} />
                  </label>
                )}
              </div>
              <div className="flex-1 min-w-0 basis-56">
                <p className="lbl text-xs">Photos <span className="font-normal text-gray-400">— the first one is the cover image</span></p>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {images.map((img, i) => (
                    <div key={img.url} className="relative aspect-square rounded-xl overflow-hidden border border-gray-200 group">
                      <img src={img.url} alt="" className="w-full h-full object-cover" />
                      {i === 0 && <span className="absolute bottom-1 left-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-violet-600 text-white">Cover</span>}
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1">
                        {i !== 0 && <button type="button" onClick={() => moveToFront(i)} className="w-7 h-7 rounded-full bg-white text-violet-600 flex items-center justify-center" title="Make cover"><Star size={13} /></button>}
                        <button type="button" onClick={() => setImages(p => p.filter((_, j) => j !== i))} className="w-7 h-7 rounded-full bg-white text-red-500 flex items-center justify-center" title="Remove"><Trash2 size={13} /></button>
                      </div>
                    </div>
                  ))}
                  {images.length < MAX_IMAGES && (
                    <label className="aspect-square rounded-xl border-2 border-dashed border-gray-200 hover:border-violet-300 flex flex-col items-center justify-center text-gray-400 cursor-pointer text-xs gap-1">
                      <Plus size={18} />Add photos
                      <input type="file" accept="image/*" multiple className="hidden" onChange={e => { addImages(e.target.files); e.target.value = ''; }} />
                    </label>
                  )}
                </div>
                <p className="text-[11px] text-gray-400 mt-1.5">Photos are resized and compressed automatically for fast loading.</p>
              </div>
            </div>
          </Section>

          {/* 4. Contact */}
          <Section icon={Phone} step={4} title="Contact & location">
            <div className="grid sm:grid-cols-2 gap-3">
              {[['phone', 'Phone', 'tel', '+91 98765 43210'], ['whatsapp', 'WhatsApp', 'tel', '919876543210'], ['email', 'Email', 'email', 'hello@business.com'], ['website', 'Website', 'url', 'www.business.com']].map(([k, l, t, ph]) => (
                <div key={k}>
                  <label className="lbl">{l}</label>
                  <input className="inp" type={t === 'url' ? 'text' : t} value={f[k]} onChange={set(k)} placeholder={ph} />
                  <Err msg={errors[k]} />
                </div>
              ))}
              <div className="sm:col-span-2">
                <label className="lbl"><MapPin size={13} className="inline mr-1" />Address</label>
                <input className="inp" value={f.address} onChange={set('address')} placeholder="Shop no, street, area" />
              </div>
              <div>
                <label className="lbl">City</label>
                <input className="inp" value={f.city} onChange={set('city')} />
              </div>
              <div>
                <label className="lbl">Google Maps link <span className="font-normal text-gray-400">(optional)</span></label>
                <input className="inp" value={f.mapUrl} onChange={set('mapUrl')} placeholder="maps.app.goo.gl/…" />
                <Err msg={errors.mapUrl} />
              </div>
            </div>
          </Section>

          {/* 5. Items */}
          <Section icon={ListChecks} step={5} title={itemsTitle} right={
            <button type="button" className="btn-s btn-sm" onClick={() => setF(p => ({ ...p, items: [...p.items, { name: '', price: '', description: '' }] }))}><Plus size={12} />Add</button>
          }>
            {f.items.length === 0 && <p className="text-sm text-gray-400">Add what the business offers — shown as “{itemsTitle}” on the page.</p>}
            <div className="space-y-2">
              {f.items.map((it, i) => {
                const upd = (k) => (e) => setF(p => ({ ...p, items: p.items.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)) }));
                return (
                  <div key={i} className="grid grid-cols-[minmax(0,1fr)_90px_auto] gap-2 items-start p-2.5 rounded-xl bg-gray-50 border border-gray-100">
                    <input className="inp" placeholder="Name" value={it.name} onChange={upd('name')} maxLength={100} />
                    <input className="inp" placeholder="Price" value={it.price} onChange={upd('price')} maxLength={30} />
                    <button type="button" className="p-2.5 text-gray-400 hover:text-red-500" onClick={() => setF(p => ({ ...p, items: p.items.filter((_, j) => j !== i) }))}><X size={15} /></button>
                    <input className="inp col-span-3" placeholder="Short description (optional)" value={it.description} onChange={upd('description')} maxLength={300} />
                  </div>
                );
              })}
            </div>
            <div>
              <label className="lbl">{theme?.labels?.highlightsTitle || 'Highlights'} <span className="font-normal text-gray-400">(amenities, facilities, specialities)</span></label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {f.highlights.map((h, i) => (
                  <span key={i} className="badge-purple gap-1">{h}<button type="button" onClick={() => setF(p => ({ ...p, highlights: p.highlights.filter((_, j) => j !== i) }))}><X size={11} /></button></span>
                ))}
              </div>
              <form className="flex gap-2" onSubmit={e => { e.preventDefault(); const v = highlightInput.trim(); if (v) { setF(p => ({ ...p, highlights: [...p.highlights, v] })); setHighlightInput(''); } }}>
                <input className="inp" value={highlightInput} onChange={e => setHighlightInput(e.target.value)} placeholder="e.g. Free Wi-Fi, Parking, AC — press Enter" maxLength={60} />
                <button className="btn-g">Add</button>
              </form>
            </div>
            <div>
              <label className="lbl">Offer / announcement</label>
              <input className="inp" value={f.offer} onChange={set('offer')} maxLength={240} placeholder="e.g. 20% off on weekdays" />
            </div>
          </Section>


          {/* 6. Social */}
          <Section icon={Share2} step={6} title="Reviews & social links">
            <div className="grid sm:grid-cols-2 gap-3">
              {[['googleReview', 'Google review link'], ['instagram', 'Instagram'], ['facebook', 'Facebook'], ['youtube', 'YouTube']].map(([k, l]) => (
                <div key={k}>
                  <label className="lbl">{l}</label>
                  <input className="inp" value={f.social[k]} onChange={setSocial(k)} placeholder={k === 'googleReview' ? 'g.page/r/…/review' : `${k}.com/…`} />
                  <Err msg={errors[`social.${k}`]} />
                </div>
              ))}
            </div>
          </Section>

          {!isNew && (
            <Section icon={History} title="QR history & danger zone">
              <div className="space-y-1.5">
                {(data.history || []).length === 0 && <p className="text-sm text-gray-400">Never assigned a QR card.</p>}
                {(data.history || []).map(h => (
                  <div key={h._id} className="flex items-center gap-3 text-sm">
                    <span className="font-mono font-bold text-violet-700 w-24">{h.qrCode}</span>
                    <span className={h.status === 'active' ? 'badge-green' : 'badge-gray'}>{h.status === 'active' ? 'Current' : 'Released'}</span>
                    <span className="text-xs text-gray-400">{new Date(h.assignedAt).toLocaleDateString()}{h.endedAt ? ` → ${new Date(h.endedAt).toLocaleDateString()}` : ''}</span>
                  </div>
                ))}
                <p className="text-xs text-gray-500 pt-1">{data.scans} live scans so far.</p>
              </div>
              <button className="btn-d btn-sm w-fit" onClick={() => setConfirmDelete(true)}><Trash2 size={13} />Delete business</button>
            </Section>
          )}
        </div>

        {/* Live preview */}
        <div className="hidden xl:block sticky top-6 space-y-3">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-wide flex items-center gap-1.5"><Smartphone size={13} />Live preview</p>
          <PhonePreview business={previewBusiness} branding={brandingData} />
        </div>
      </div>

      {/* Mobile sticky action bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-gray-200 px-3 py-2.5 grid grid-cols-[auto_1fr_1fr] gap-2">
        <button className="btn-g justify-center px-3" onClick={() => setShowPreview(true)} aria-label="Preview"><Eye size={16} /></button>
        <button className="btn-s justify-center px-2" disabled={busy} onClick={() => save.mutate({})}><Save size={15} />{isNew ? 'Draft' : 'Save'}</button>
        {published
          ? <button className="btn-g justify-center px-2" disabled={busy} onClick={() => save.mutate({ publish: false })}><EyeOff size={15} />Unpublish</button>
          : <button className="btn-p justify-center px-2" disabled={busy} onClick={() => save.mutate({ publish: true })}>{busy ? <Spinner size="sm" /> : <Rocket size={15} />}Publish</button>}
      </div>
      <div className="hidden lg:flex xl:hidden justify-end">
        <button className="btn-g" onClick={() => setShowPreview(true)}><Eye size={15} />Preview landing page</button>
      </div>

      <Modal open={showPreview} onClose={() => setShowPreview(false)} title="Landing page preview" size="md">
        <div className="flex justify-center -mx-3 -my-2"><PhonePreview business={previewBusiness} branding={brandingData} /></div>
      </Modal>

      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} size="sm">
        <div className="text-center space-y-4">
          <p className="font-semibold text-gray-900">Delete {original?.name}?</p>
          <p className="text-sm text-gray-500">The landing page goes offline and {original?.qrCode ? <b className="font-mono">{original.qrCode}</b> : 'its QR card'} becomes available for another business. Scan history is kept. This can't be undone.</p>
          <div className="flex gap-2 justify-center">
            <button className="btn-s" onClick={() => setConfirmDelete(false)}>Cancel</button>
            <button className="btn-d" disabled={del.isPending} onClick={() => del.mutate()}>{del.isPending ? 'Deleting…' : 'Delete'}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
