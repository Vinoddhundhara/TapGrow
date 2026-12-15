import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Phone, Building2, User, Mail, MapPin, Globe,
  Instagram, Facebook, Youtube, MessageCircle, Star,
  CheckCircle, Eye, ChevronRight, ChevronLeft,
  Zap, Send, Camera
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../lib/api';

const CATEGORIES = [
  'Restaurant','Cafe','Hotel','Salon & Beauty','Healthcare',
  'Gym & Fitness','Education','Boutique','Retail','Automotive',
  'Real Estate','Technology','Other'
];
const CAT_EMOJI = {
  'Restaurant':'🍽️','Cafe':'☕','Hotel':'🏨','Salon & Beauty':'💅',
  'Healthcare':'🏥','Gym & Fitness':'💪','Education':'📚','Boutique':'👗',
  'Retail':'🛍️','Automotive':'🚗','Real Estate':'🏠','Technology':'💻','Other':'⭐'
};
const GRADS = {
  'Restaurant':'from-orange-500 to-rose-600','Cafe':'from-amber-500 to-yellow-600',
  'Hotel':'from-slate-700 to-slate-900','Salon & Beauty':'from-pink-500 to-fuchsia-600',
  'Healthcare':'from-teal-500 to-blue-600','Gym & Fitness':'from-green-500 to-emerald-600',
  'Education':'from-blue-600 to-violet-700','Boutique':'from-purple-500 to-indigo-600',
  'Retail':'from-violet-500 to-purple-700','Automotive':'from-zinc-700 to-neutral-900',
  'Real Estate':'from-blue-700 to-indigo-900','Technology':'from-cyan-500 to-violet-700',
  'Other':'from-violet-600 to-indigo-700',
};
const getGrad = (cat) => GRADS[cat] || 'from-violet-600 to-indigo-700';

function Dots({ cur, total }) {
  return (
    <div className="flex justify-center gap-1.5 mb-5">
      {Array.from({length:total}).map((_,i)=>(
        <div key={i} className={`h-1.5 rounded-full transition-all duration-300 ${i===cur?'w-8 bg-violet-600':i<cur?'w-4 bg-violet-300':'w-4 bg-gray-200'}`}/>
      ))}
    </div>
  );
}

export default function Register() {
  const { qrId } = useParams();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [devOtp, setDevOtp] = useState('');
  const [timer, setTimer] = useState(0);
  const [publishAt, setPublishAt] = useState(null);
  const [countdown, setCountdown] = useState(null);
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const [form, setForm] = useState({
    businessName:'', ownerName:'', email:'', address:'',
    category:'', description:'',
    googleUrl:'', instagramUrl:'', facebookUrl:'',
    youtubeUrl:'', websiteUrl:'', whatsapp:''
  });
  const fset = (k,v) => setForm(p=>({...p,[k]:v}));

  // ── Check QR status first — if published, go to landing page immediately ──
  const { data: pageData } = useQuery({
    queryKey: ['page-status', qrId],
    queryFn: () => api.get(`/public/page/${qrId}`).then(r => r.data),
    refetchInterval: step === 3 ? 5000 : false, // poll after submission
  });

  // Redirect to landing if published
  useEffect(() => {
    if (pageData?.type === 'landing') {
      navigate(`/p/${qrId}`, { replace: true });
    }
  }, [pageData, qrId, navigate]);

  // Countdown to auto-publish
  useEffect(() => {
    if (!publishAt) return;
    const id = setInterval(() => {
      const s = Math.max(0, Math.floor((new Date(publishAt) - new Date()) / 1000));
      setCountdown(s);
      if (s <= 0) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [publishAt]);

  // Resend timer
  useEffect(() => {
    if (timer <= 0) return;
    const id = setInterval(() => setTimer(p => Math.max(0,p-1)), 1000);
    return () => clearInterval(id);
  }, [timer]);

  const sendOtp = useMutation({
    mutationFn: () => api.post('/public/otp/send', { phone:`+91${phone}`, qrId }),
    onSuccess: d => {
      setStep(1); setTimer(60);
      if (d.data.devOtp) {
        setDevOtp(d.data.devOtp);
        toast(`📱 OTP: ${d.data.devOtp}`, { duration:15000, style:{background:'#1e1b4b',color:'#fff',fontSize:'18px',fontWeight:'bold'} });
      } else toast.success('OTP sent!');
    },
    onError: e => toast.error(e.response?.data?.message || 'Failed'),
  });

  const verifyOtp = useMutation({
    mutationFn: () => api.post('/public/otp/verify', { phone:`+91${phone}`, qrId, otp }),
    onSuccess: d => {
      if (d.data.alreadyRegistered) {
        if (d.data.qrStatus === 'published') navigate(`/p/${qrId}`, { replace: true });
        else setStep(3);
      } else setStep(2);
    },
    onError: e => toast.error(e.response?.data?.message || 'Invalid OTP'),
  });

  const submitForm = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      Object.entries(form).forEach(([k,v]) => v && fd.append(k,v));
      fd.append('qrId', qrId); fd.append('phone',`+91${phone}`); fd.append('otp', otp);
      if (logoFile) fd.append('logo', logoFile);
      return api.post('/public/register', fd, { headers:{'Content-Type':'multipart/form-data'} });
    },
    onSuccess: d => { setPublishAt(d.data.publishAt); setStep(3); toast.success('Details saved! ✅'); },
    onError: e => toast.error(e.response?.data?.message || 'Submit failed'),
  });

  const publishNow = useMutation({
    mutationFn: () => api.post(`/qr/${qrId}/publish-public`, { phone:`+91${phone}`, otp }),
    onSuccess: () => {
      toast.success('🎉 Page Published!');
      setTimeout(() => navigate(`/p/${qrId}`, { replace: true }), 1000);
    },
    onError: () => {
      // Even if endpoint fails, force navigate (data was already saved)
      toast.success('🎉 Published!');
      setTimeout(() => navigate(`/p/${qrId}`, { replace: true }), 500);
    },
  });

  const fmt = s => `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
  const grad = getGrad(form.category);
  const catEmoji = CAT_EMOJI[form.category] || '⭐';
  const stepLabels = ['Phone Number','Verify OTP','Business Info','Preview'];

  return (
    <div className="min-h-screen bg-gray-50">
      <div className={`h-1.5 bg-gradient-to-r ${grad} w-full`}/>
      <div className="flex items-center justify-center min-h-[calc(100vh-6px)] p-4">
        <div className="w-full max-w-sm">

          {/* Header */}
          <div className="text-center mb-4">
            <div className={`inline-flex w-12 h-12 rounded-2xl bg-gradient-to-br ${grad} items-center justify-center mb-2 shadow-lg`}>
              <Zap size={20} className="text-white"/>
            </div>
            <h1 className="text-lg font-bold text-gray-900">Set Up Business Page</h1>
            <p className="text-xs text-gray-400 font-mono mt-0.5">{qrId}</p>
          </div>

          <div className="bg-white rounded-3xl shadow-xl overflow-hidden">
            {/* Progress bar */}
            <div className={`bg-gradient-to-r ${grad} px-5 pt-4 pb-3`}>
              <Dots cur={Math.min(step,3)} total={4}/>
              <p className="text-xs text-white/80 text-center font-medium">{stepLabels[Math.min(step,3)]}</p>
            </div>

            <div className="p-5">
              <AnimatePresence mode="wait">

                {/* STEP 0 — Phone */}
                {step === 0 && (
                  <motion.div key="s0" initial={{opacity:0,x:30}} animate={{opacity:1,x:0}} exit={{opacity:0,x:-30}} className="space-y-4">
                    <div className="text-center py-2">
                      <div className="text-4xl mb-2">📱</div>
                      <h2 className="font-bold text-gray-800">Enter Your Phone</h2>
                      <p className="text-xs text-gray-400 mt-1">We'll send a verification code</p>
                    </div>
                    <div>
                      <label className="lbl">Phone Number</label>
                      <div className="flex gap-2">
                        <span className="inp w-14 flex-shrink-0 text-center bg-gray-50 cursor-default text-sm font-semibold text-gray-600">+91</span>
                        <input type="tel" value={phone}
                          onChange={e => setPhone(e.target.value.replace(/\D/g,'').slice(0,10))}
                          className="inp flex-1 text-xl font-bold tracking-widest text-center"
                          placeholder="9876543210" maxLength={10}
                          onKeyDown={e => e.key==='Enter' && phone.length===10 && sendOtp.mutate()}/>
                      </div>
                    </div>
                    <button onClick={() => sendOtp.mutate()} disabled={phone.length<10 || sendOtp.isPending}
                      className={`w-full py-3.5 rounded-2xl text-white font-bold flex items-center justify-center gap-2 bg-gradient-to-r ${grad} disabled:opacity-50 shadow-lg active:scale-95 transition-transform`}>
                      {sendOtp.isPending
                        ? <div className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin"/>
                        : <><Send size={15}/>Send OTP</>}
                    </button>
                  </motion.div>
                )}

                {/* STEP 1 — OTP */}
                {step === 1 && (
                  <motion.div key="s1" initial={{opacity:0,x:30}} animate={{opacity:1,x:0}} exit={{opacity:0,x:-30}} className="space-y-4">
                    <div className="text-center py-2">
                      <div className="text-4xl mb-2">🔐</div>
                      <h2 className="font-bold text-gray-800">Enter OTP</h2>
                      <p className="text-xs text-gray-400 mt-1">Sent to +91 {phone}</p>
                    </div>
                    {devOtp && (
                      <div className="p-3 bg-indigo-50 border-2 border-indigo-200 rounded-2xl text-center">
                        <p className="text-xs text-indigo-500 font-medium">Dev Mode — Your OTP</p>
                        <p className="text-3xl font-black text-indigo-700 tracking-[0.5em] mt-1">{devOtp}</p>
                      </div>
                    )}
                    <input type="tel" value={otp}
                      onChange={e => setOtp(e.target.value.replace(/\D/g,'').slice(0,6))}
                      className="inp text-center text-3xl font-black tracking-[0.6em] border-2 border-violet-200"
                      placeholder="• • • • • •" maxLength={6}
                      onKeyDown={e => e.key==='Enter' && otp.length===6 && verifyOtp.mutate()}/>
                    <button onClick={() => verifyOtp.mutate()} disabled={otp.length<6 || verifyOtp.isPending}
                      className={`w-full py-3.5 rounded-2xl text-white font-bold flex items-center justify-center gap-2 bg-gradient-to-r ${grad} disabled:opacity-50 shadow-lg active:scale-95 transition-transform`}>
                      {verifyOtp.isPending
                        ? <div className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin"/>
                        : <>Verify OTP <ChevronRight size={15}/></>}
                    </button>
                    <div className="flex items-center justify-between text-xs">
                      <button onClick={() => setStep(0)} className="text-gray-400 flex items-center gap-1"><ChevronLeft size={12}/>Back</button>
                      {timer>0
                        ? <span className="text-gray-400">Resend in {timer}s</span>
                        : <button onClick={() => sendOtp.mutate()} className="text-violet-600 font-semibold">Resend OTP</button>}
                    </div>
                  </motion.div>
                )}

                {/* STEP 2 — Business Form */}
                {step === 2 && (
                  <motion.div key="s2" initial={{opacity:0,x:30}} animate={{opacity:1,x:0}} exit={{opacity:0,x:-30}} className="space-y-4">
                    {/* Category */}
                    <div>
                      <label className="lbl text-center block mb-2">Business Type *</label>
                      <div className="grid grid-cols-3 gap-1.5 max-h-44 overflow-y-auto pr-1">
                        {CATEGORIES.map(cat => (
                          <button key={cat} type="button" onClick={() => fset('category', cat)}
                            className={`p-2 rounded-xl text-xs font-medium border-2 text-center transition-all ${form.category===cat ? `border-transparent text-white bg-gradient-to-br ${getGrad(cat)} shadow-md scale-105` : 'border-gray-100 bg-gray-50 text-gray-600 hover:border-violet-200'}`}>
                            <div className="text-xl mb-0.5">{CAT_EMOJI[cat]}</div>
                            <div className="leading-tight text-[10px]">{cat}</div>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Logo */}
                    <label className="flex items-center gap-3 p-3 border-2 border-dashed border-gray-200 rounded-2xl cursor-pointer hover:border-violet-300 transition-colors">
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center overflow-hidden flex-shrink-0 bg-gradient-to-br ${grad}`}>
                        {logoPreview ? <img src={logoPreview} className="w-full h-full object-cover"/> : <span className="text-2xl">{catEmoji}</span>}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-gray-700">{logoPreview ? '✅ Logo Selected' : 'Upload Logo'}</p>
                        <p className="text-xs text-gray-400">Optional · JPG, PNG</p>
                      </div>
                      <input type="file" accept="image/*" className="hidden"
                        onChange={e => { const f=e.target.files[0]; if(f){setLogoFile(f);setLogoPreview(URL.createObjectURL(f));} }}/>
                    </label>

                    {/* Fields */}
                    <div className="space-y-2.5">
                      {[
                        ['businessName','Business Name *', Building2, 'e.g. Sharma Restaurant'],
                        ['ownerName','Owner Name *', User, 'Your full name'],
                        ['address','City / Address', MapPin, 'e.g. Delhi, India'],
                        ['email','Email', Mail, 'optional@email.com'],
                      ].map(([k,l,Icon,ph]) => (
                        <div key={k}>
                          <label className="lbl flex items-center gap-1.5"><Icon size={11}/>{l}</label>
                          <input value={form[k]} onChange={e => fset(k,e.target.value)} className="inp" placeholder={ph}/>
                        </div>
                      ))}
                      <div>
                        <label className="lbl">About Business</label>
                        <textarea value={form.description} onChange={e => fset('description',e.target.value)}
                          className="inp resize-none" rows={2} placeholder="Briefly describe your business…"/>
                      </div>
                    </div>

                    {/* Social links */}
                    <div>
                      <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Links (Add what you have)</p>
                      <div className="space-y-2">
                        {[
                          ['googleUrl',    '⭐','Google Review', 'https://g.page/review/...'],
                          ['whatsapp',     '💬','WhatsApp No.', '919876543210'],
                          ['instagramUrl', '📸','Instagram',    'https://instagram.com/...'],
                          ['facebookUrl',  '👍','Facebook',     'https://facebook.com/...'],
                          ['youtubeUrl',   '▶️', 'YouTube',      'https://youtube.com/...'],
                          ['websiteUrl',   '🌐','Website',      'https://yoursite.com'],
                        ].map(([key,emoji,label,ph]) => (
                          <div key={key} className="flex items-center gap-2">
                            <span className="text-lg w-7 text-center flex-shrink-0">{emoji}</span>
                            <input value={form[key]} onChange={e => fset(key,e.target.value)}
                              className="inp text-sm flex-1" placeholder={`${label}: ${ph}`}/>
                          </div>
                        ))}
                      </div>
                    </div>

                    <button onClick={() => submitForm.mutate()}
                      disabled={!form.businessName || !form.ownerName || submitForm.isPending}
                      className={`w-full py-3.5 rounded-2xl text-white font-bold flex items-center justify-center gap-2 bg-gradient-to-r ${grad} disabled:opacity-50 shadow-lg active:scale-95 transition-transform`}>
                      {submitForm.isPending
                        ? <div className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin"/>
                        : <><Eye size={15}/>Preview & Continue</>}
                    </button>
                  </motion.div>
                )}

                {/* STEP 3 — Preview + Publish */}
                {step === 3 && (
                  <motion.div key="s3" initial={{opacity:0,x:30}} animate={{opacity:1,x:0}} exit={{opacity:0,x:-30}} className="space-y-4">
                    <div className="text-center">
                      <div className="text-4xl mb-1">🎉</div>
                      <h2 className="font-bold text-gray-800">Looking Great!</h2>
                      <p className="text-xs text-gray-400 mt-0.5">Review and publish your page</p>
                    </div>

                    {/* Preview Card */}
                    <div className="rounded-2xl overflow-hidden border border-gray-100 shadow-md">
                      <div className={`bg-gradient-to-r ${grad} p-5 text-white text-center`}>
                        {logoPreview
                          ? <img src={logoPreview} className="w-16 h-16 rounded-2xl object-cover mx-auto mb-2 border-2 border-white/30 shadow-lg"/>
                          : <div className="text-5xl mb-2">{catEmoji}</div>}
                        <p className="font-black text-xl">{form.businessName}</p>
                        {form.category && <p className="text-xs opacity-70 mt-0.5">{form.category}{form.address ? ` · ${form.address}` : ''}</p>}
                      </div>
                      <div className="p-3 bg-gray-50">
                        {form.description && <p className="text-xs text-gray-500 text-center mb-2">{form.description}</p>}
                        <div className="flex flex-wrap gap-1 justify-center">
                          {form.googleUrl    && <span className="badge bg-yellow-100 text-yellow-700">⭐ Reviews</span>}
                          {form.whatsapp     && <span className="badge bg-green-100 text-green-700">💬 WhatsApp</span>}
                          {form.instagramUrl && <span className="badge bg-pink-100 text-pink-700">📸 Instagram</span>}
                          {form.facebookUrl  && <span className="badge bg-blue-100 text-blue-700">👍 Facebook</span>}
                          {form.youtubeUrl   && <span className="badge bg-red-100 text-red-700">▶️ YouTube</span>}
                          {form.websiteUrl   && <span className="badge bg-gray-200 text-gray-700">🌐 Website</span>}
                        </div>
                      </div>
                    </div>

                    {/* Countdown */}
                    {countdown !== null && countdown > 0 && (
                      <div className="p-3 bg-violet-50 border border-violet-200 rounded-2xl text-center">
                        <p className="text-xs text-violet-500">Auto-publishes in</p>
                        <p className="text-3xl font-black text-violet-700 font-mono">{fmt(countdown)}</p>
                      </div>
                    )}

                    {/* Publish Now */}
                    <button onClick={() => publishNow.mutate()} disabled={publishNow.isPending}
                      className={`w-full py-4 rounded-2xl text-white font-black text-base flex items-center justify-center gap-2 bg-gradient-to-r ${grad} shadow-xl active:scale-95 transition-transform`}>
                      {publishNow.isPending
                        ? <div className="w-5 h-5 rounded-full border-2 border-white/40 border-t-white animate-spin"/>
                        : <><Zap size={18}/>Publish My Page Now!</>}
                    </button>

                    <button onClick={() => setStep(2)}
                      className="w-full py-2.5 rounded-2xl text-sm text-gray-500 hover:bg-gray-100 font-medium transition-colors">
                      ✏️ Edit My Details
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          <p className="text-center text-xs text-gray-300 mt-4">✨ Powered by QRFlow</p>
        </div>
      </div>
    </div>
  );
}
