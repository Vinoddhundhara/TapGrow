import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Store, Plus, Search, Eye, EyeOff, Pencil, QrCode, ExternalLink } from 'lucide-react';
import { businessPath } from '../../lib/slug';
import api from '../../lib/api';
import { errorMessage } from '../../lib/download';
import { PageLoader } from '../../components/UI';
import { CATEGORIES } from '../../landing/themes';

export const BIZ_STATUS = {
  draft: ['badge-gray', 'Draft'],
  published: ['badge-green', 'Published'],
  unpublished: ['badge-yellow', 'Unpublished'],
};
export const BizBadge = ({ status }) => {
  const [cls, label] = BIZ_STATUS[status] || ['badge-gray', status];
  return <span className={cls}>{label}</span>;
};
export const categoryLabel = (key) => CATEGORIES.find(c => c.key === key)?.label || key;

export default function Businesses() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const { data, isLoading } = useQuery({
    queryKey: ['businesses', search, status],
    queryFn: () => api.get('/businesses', { params: { search, status } }).then(r => r.data),
    placeholderData: prev => prev,
  });

  const pub = useMutation({
    mutationFn: (b) => api.post(`/businesses/${b._id}/${b.status === 'published' ? 'unpublish' : 'publish'}`),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['businesses'] });
      qc.invalidateQueries({ queryKey: ['cards'] });
      toast.success(r.data.business.status === 'published' ? 'Published — QR is live' : 'Unpublished');
    },
    onError: async (e) => toast.error(await errorMessage(e)),
  });

  const list = data?.businesses || [];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="ph">Businesses</h1>
          <p className="ps">Every business linked to a QR card</p>
        </div>
        <Link to="/admin/businesses/new" className="btn-p w-full sm:w-auto justify-center"><Plus size={15} />Register Business</Link>
      </div>

      <div className="card p-0 overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 p-3 border-b border-gray-100">
          <div className="flex gap-1 overflow-x-auto no-scrollbar -mx-3 px-3 sm:mx-0 sm:px-0 w-[calc(100%+1.5rem)] sm:w-auto">
            {[['', 'All'], ['published', 'Published'], ['draft', 'Draft'], ['unpublished', 'Unpublished']].map(([k, l]) => (
              <button key={k} onClick={() => setStatus(k)}
                className={`flex-shrink-0 whitespace-nowrap px-3 py-2 sm:py-1.5 rounded-lg text-xs font-semibold ${status === k ? 'bg-violet-600 text-white' : 'text-gray-600 bg-gray-50 sm:bg-transparent hover:bg-gray-100'}`}>{l}</button>
            ))}
          </div>
          <div className="relative ml-auto w-full sm:w-72">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input className="inp pl-9 py-2" placeholder="Search name, QR ID, phone, city…" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </div>

        {isLoading ? <PageLoader /> : list.length === 0 ? (
          <div className="text-center py-16 px-4">
            <div className="w-14 h-14 rounded-2xl bg-violet-50 text-violet-500 flex items-center justify-center mx-auto mb-3"><Store size={26} /></div>
            <p className="font-semibold text-gray-800">{search || status ? 'No businesses match' : 'No businesses yet'}</p>
            {!search && !status && <Link to="/admin/businesses/new" className="btn-p mt-4"><Plus size={15} />Register your first business</Link>}
          </div>
        ) : (
          <>
          {/* Phone: stacked cards */}
          <div className="md:hidden divide-y divide-gray-100">
            {list.map(b => (
              <div key={b._id} className="px-4 py-3">
                <Link to={`/admin/businesses/${b._id}`} className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-violet-50 overflow-hidden flex items-center justify-center flex-shrink-0">
                    {b.logo ? <img src={b.logo} alt="" className="w-full h-full object-cover" /> : <Store size={17} className="text-violet-400" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-gray-900 truncate">{b.name}</p>
                    <p className="text-xs text-gray-500 truncate">
                      {categoryLabel(b.category)}{b.city ? ` · ${b.city}` : ''}
                    </p>
                  </div>
                  <BizBadge status={b.status} />
                </Link>
                <div className="mt-2 pl-14 flex items-center gap-2 text-xs text-gray-500">
                  {b.qrCode ? <span className="inline-flex items-center gap-1 font-mono font-bold text-violet-700 whitespace-nowrap"><QrCode size={12} />{b.qrCode}</span> : <span className="font-semibold text-amber-600">No QR card</span>}
                  <span className="text-gray-300">·</span>
                  <span className="whitespace-nowrap">{b.scans} scan{b.scans === 1 ? '' : 's'}</span>
                </div>
                <div className="mt-2.5 pl-14 flex gap-2">
                  <button className={`${b.status === 'published' ? 'btn-g' : 'btn-p'} btn-sm flex-1 justify-center`} disabled={pub.isPending || (!b.qrCode && b.status !== 'published')}
                    onClick={() => pub.mutate(b)}>
                    {b.status === 'published' ? <><EyeOff size={13} />Unpublish</> : <><Eye size={13} />{b.qrCode ? 'Publish' : 'Assign a card first'}</>}
                  </button>
                  <Link to={`/admin/businesses/${b._id}`} className="btn-g btn-sm" title="Edit"><Pencil size={14} /></Link>
                  {b.status === 'published' && b.qrCode && (
                    <a href={businessPath(b.name, b.qrCode)} target="_blank" rel="noreferrer" className="btn-g btn-sm" title="Open live page"><ExternalLink size={14} /></a>
                  )}
                </div>
              </div>
            ))}
          </div>
          {/* Tablet & desktop: table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="tbl">
              <thead><tr><th>Business</th><th>QR card</th><th>Status</th><th>Scans</th><th>Updated</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {list.map(b => (
                  <tr key={b._id}>
                    <td>
                      <Link to={`/admin/businesses/${b._id}`} className="flex items-center gap-3 group">
                        <div className="w-10 h-10 rounded-xl bg-violet-50 overflow-hidden flex items-center justify-center flex-shrink-0">
                          {b.logo ? <img src={b.logo} alt="" className="w-full h-full object-cover" /> : <Store size={16} className="text-violet-400" />}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-gray-900 group-hover:text-violet-700 truncate">{b.name}</p>
                          <p className="text-xs text-gray-400 truncate">{categoryLabel(b.category)}{b.city ? ` · ${b.city}` : ''}</p>
                        </div>
                      </Link>
                    </td>
                    <td>{b.qrCode ? <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-violet-700 whitespace-nowrap"><QrCode size={13} />{b.qrCode}</span> : <span className="text-xs text-amber-600 font-semibold">No QR</span>}</td>
                    <td><BizBadge status={b.status} /></td>
                    <td className="font-semibold">{b.scans}</td>
                    <td className="text-xs text-gray-400 whitespace-nowrap">{new Date(b.updatedAt).toLocaleDateString()}</td>
                    <td>
                      <div className="flex gap-1 justify-end">
                        {b.status === 'published' && b.qrCode && (
                          <a href={businessPath(b.name, b.qrCode)} target="_blank" rel="noreferrer" className="btn-g btn-sm" title="Open live page"><ExternalLink size={12} /></a>
                        )}
                        <Link to={`/admin/businesses/${b._id}`} className="btn-g btn-sm" title="Edit"><Pencil size={12} /></Link>
                        <button className={b.status === 'published' ? 'btn-g btn-sm' : 'btn-p btn-sm'} disabled={pub.isPending || (!b.qrCode && b.status !== 'published')}
                          title={!b.qrCode ? 'Assign a QR card first' : ''} onClick={() => pub.mutate(b)}>
                          {b.status === 'published' ? <><EyeOff size={12} />Unpublish</> : <><Eye size={12} />Publish</>}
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
    </div>
  );
}
