import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react';

export function Spinner({ size = 'md' }) {
  const s = { sm: 'w-4 h-4 border-2', md: 'w-7 h-7 border-2', lg: 'w-10 h-10 border-[3px]' }[size];
  return <div className={`${s} rounded-full border-violet-200 border-t-violet-600 animate-spin`} />;
}

export function PageLoader() {
  return <div className="flex items-center justify-center py-20"><Spinner size="lg" /></div>;
}

export function Modal({ open, onClose, title, children, size = 'md' }) {
  const w = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-xl', xl: 'max-w-3xl' }[size];
  return (
    <AnimatePresence>
      {open && (
        <div className="modal-bg" onClick={e => e.target === e.currentTarget && onClose()}>
          <motion.div initial={{ opacity: 0, scale: 0.95, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }} transition={{ duration: 0.18 }}
            className={`modal-box ${w} w-full`}>
            {title && (
              <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                <h2 className="font-semibold text-gray-900">{title}</h2>
                <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"><X size={16} /></button>
              </div>
            )}
            <div className="p-6">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function Confirm({ open, onClose, onConfirm, title, msg, loading }) {
  return (
    <Modal open={open} onClose={onClose} size="sm">
      <div className="text-center">
        <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
          <AlertTriangle size={22} className="text-red-500" />
        </div>
        <h3 className="font-semibold text-gray-900 mb-2">{title}</h3>
        <p className="text-sm text-gray-500 mb-6">{msg}</p>
        <div className="flex gap-3 justify-center">
          <button className="btn-s" onClick={onClose} disabled={loading}>Cancel</button>
          <button className="btn-d" onClick={onConfirm} disabled={loading}>{loading ? 'Deleting…' : 'Delete'}</button>
        </div>
      </div>
    </Modal>
  );
}

export function Pagination({ page, pages, total, limit, onChange }) {
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between mt-4 px-1">
      <p className="text-xs text-gray-400">Showing {(page-1)*limit+1}–{Math.min(page*limit,total)} of {total}</p>
      <div className="flex items-center gap-1">
        <button onClick={() => onChange(page-1)} disabled={page===1} className="p-1.5 rounded-lg hover:bg-violet-50 disabled:opacity-40 text-gray-500"><ChevronLeft size={15}/></button>
        {Array.from({length:pages},(_,i)=>i+1).filter(p=>Math.abs(p-page)<=2).map(p=>(
          <button key={p} onClick={()=>onChange(p)} className={`w-7 h-7 rounded-lg text-xs font-medium ${p===page?'bg-violet-600 text-white':'hover:bg-violet-50 text-gray-600'}`}>{p}</button>
        ))}
        <button onClick={() => onChange(page+1)} disabled={page===pages} className="p-1.5 rounded-lg hover:bg-violet-50 disabled:opacity-40 text-gray-500"><ChevronRight size={15}/></button>
      </div>
    </div>
  );
}

export function StatusBadge({ status }) {
  const map = {
    pending:    ['badge-gray',   'Pending'],
    registered: ['badge-yellow', 'Registered'],
    published:  ['badge-green',  'Published'],
    inactive:   ['badge-red',    'Inactive'],
  };
  const [cls, label] = map[status] || ['badge-gray', status];
  return <span className={cls}>{label}</span>;
}
