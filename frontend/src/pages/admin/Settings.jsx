import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../hooks/useAuth';
import { Lock, Shield, Sparkles, Eye, ExternalLink, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../lib/api';
import { PageLoader } from '../../components/UI';

export default function Settings() {
  const { admin } = useAuth();
  const qc = useQueryClient();
  const [pwd, setPwd] = useState({ current: '', newPwd: '', confirm: '' });

  // Branding state
  const [branding, setBranding] = useState({
    poweredByText: 'Powered by QRFlow',
    poweredByUrl: '',
    footerNote: '',
    showScanCount: true,
  });

  const { data: brandData, isLoading } = useQuery({
    queryKey: ['branding-settings'],
    queryFn: () => api.get('/settings/branding').then(r => r.data),
  });

  useEffect(() => {
    if (brandData?.branding) setBranding(brandData.branding);
  }, [brandData]);

  const saveBranding = useMutation({
    mutationFn: () => api.put('/settings/branding', branding),
    onSuccess: () => {
      toast.success('Branding saved!');
      qc.invalidateQueries({ queryKey: ['branding-settings'] });
      qc.invalidateQueries({ queryKey: ['public-branding'] });
    },
    onError: () => toast.error('Save failed'),
  });

  const changePwd = useMutation({
    mutationFn: () => api.put('/auth/change-password', { currentPassword: pwd.current, newPassword: pwd.newPwd }),
    onSuccess: () => { toast.success('Password changed!'); setPwd({ current: '', newPwd: '', confirm: '' }); },
    onError: err => toast.error(err.response?.data?.message || 'Failed'),
  });

  const handlePwd = e => {
    e.preventDefault();
    if (pwd.newPwd !== pwd.confirm) return toast.error('Passwords do not match');
    if (pwd.newPwd.length < 6) return toast.error('Min 6 characters');
    changePwd.mutate();
  };

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-5 max-w-2xl">
      <div>
        <h1 className="text-2xl font-black text-gray-900">Settings</h1>
        <p className="text-sm text-gray-400 mt-0.5">Admin account & landing page customization</p>
      </div>

      {/* ── BRANDING ── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-violet-100 flex items-center justify-center">
            <Sparkles size={18} className="text-violet-600" />
          </div>
          <div>
            <h3 className="font-bold text-gray-900">Landing Page Branding</h3>
            <p className="text-xs text-gray-400">Customize what appears at the bottom of every business page</p>
          </div>
        </div>

        <div className="space-y-4">
          {/* Powered by text */}
          <div>
            <label className="lbl">
              "Powered by" Text
              <span className="text-xs text-gray-400 ml-1 font-normal">— shown at bottom of landing page</span>
            </label>
            <input
              value={branding.poweredByText}
              onChange={e => setBranding(p => ({ ...p, poweredByText: e.target.value }))}
              className="inp"
              placeholder="e.g. Powered by QRFlow"
            />
          </div>

          {/* Powered by URL */}
          <div>
            <label className="lbl">
              "Powered by" Link URL
              <span className="text-xs text-gray-400 ml-1 font-normal">— optional, makes the text clickable</span>
            </label>
            <input
              value={branding.poweredByUrl}
              onChange={e => setBranding(p => ({ ...p, poweredByUrl: e.target.value }))}
              className="inp"
              placeholder="https://yourwebsite.com (optional)"
            />
          </div>

          {/* Footer note */}
          <div>
            <label className="lbl">
              Footer Note
              <span className="text-xs text-gray-400 ml-1 font-normal">— extra text below the button links</span>
            </label>
            <input
              value={branding.footerNote}
              onChange={e => setBranding(p => ({ ...p, footerNote: e.target.value }))}
              className="inp"
              placeholder="e.g. Open 10AM – 10PM · GST: XXXX (optional)"
            />
          </div>

          {/* Show scan count toggle */}
          <div className="flex items-center gap-3 p-3.5 bg-gray-50 rounded-xl">
            <div className="flex-1">
              <p className="text-sm font-semibold text-gray-800">Show View Count</p>
              <p className="text-xs text-gray-400 mt-0.5">Display "X views" on the landing page</p>
            </div>
            <button
              type="button"
              onClick={() => setBranding(p => ({ ...p, showScanCount: !p.showScanCount }))}
              className={`w-12 h-6 rounded-full transition-all duration-200 relative flex-shrink-0 ${branding.showScanCount ? 'bg-violet-600' : 'bg-gray-300'}`}>
              <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-all duration-200 ${branding.showScanCount ? 'left-6' : 'left-0.5'}`} />
            </button>
          </div>

          {/* Preview */}
          <div className="p-4 bg-gradient-to-br from-violet-50 to-indigo-50 rounded-2xl border border-violet-100">
            <p className="text-xs font-semibold text-violet-700 mb-2 flex items-center gap-1.5"><Eye size={12}/>Preview (bottom of landing page)</p>
            <div className="text-center space-y-1.5">
              {branding.showScanCount && (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-gray-200 text-xs text-gray-500 shadow-sm">
                  <Eye size={11} className="text-violet-500" />
                  <span><strong className="text-gray-800">42</strong> views</span>
                </div>
              )}
              {branding.footerNote && (
                <p className="text-xs text-gray-400">{branding.footerNote}</p>
              )}
              <div className="flex items-center justify-center gap-1.5">
                <Sparkles size={10} className="text-violet-400" />
                {branding.poweredByUrl ? (
                  <span className="text-xs text-violet-500 font-medium underline">{branding.poweredByText || '—'}</span>
                ) : (
                  <span className="text-xs text-gray-400 font-medium">{branding.poweredByText || '—'}</span>
                )}
              </div>
            </div>
          </div>

          <button onClick={() => saveBranding.mutate()} disabled={saveBranding.isPending}
            className="btn btn-p w-full justify-center py-3">
            {saveBranding.isPending
              ? <div className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
              : <><Save size={15} />Save Branding Settings</>
            }
          </button>
        </div>
      </div>

      {/* ── ACCOUNT ── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center">
            <Shield size={18} className="text-gray-600" />
          </div>
          <h3 className="font-bold text-gray-900">Account Info</h3>
        </div>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="p-3 bg-gray-50 rounded-xl"><p className="text-xs text-gray-400">Name</p><p className="font-semibold text-gray-800 mt-0.5">{admin?.name}</p></div>
          <div className="p-3 bg-gray-50 rounded-xl"><p className="text-xs text-gray-400">Email</p><p className="font-semibold text-gray-800 mt-0.5">{admin?.email}</p></div>
          <div className="p-3 bg-gray-50 rounded-xl col-span-2"><p className="text-xs text-gray-400">Database</p><p className="font-semibold text-gray-800 mt-0.5">Local JSON files · No internet needed</p></div>
        </div>
      </div>

      {/* ── PASSWORD ── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center">
            <Lock size={18} className="text-orange-600" />
          </div>
          <h3 className="font-bold text-gray-900">Change Password</h3>
        </div>
        <form onSubmit={handlePwd} className="space-y-3">
          {[
            ['current',   'Current Password'],
            ['newPwd',    'New Password'],
            ['confirm',   'Confirm New Password'],
          ].map(([k, l]) => (
            <div key={k}>
              <label className="lbl">{l}</label>
              <input type="password" value={pwd[k]} onChange={e => setPwd(p => ({ ...p, [k]: e.target.value }))}
                className="inp" required minLength={k !== 'current' ? 6 : 1} />
            </div>
          ))}
          <div className="flex justify-end pt-1">
            <button type="submit" disabled={changePwd.isPending} className="btn btn-p">
              {changePwd.isPending ? 'Changing…' : 'Change Password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
