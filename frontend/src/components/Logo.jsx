import React from 'react';

/** TapGrow mark: a QR finder square with a growing sprout. */
export function LogoMark({ size = 36, className = '' }) {
  return (
    <div className={`relative grid place-items-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 shadow-[0_4px_14px_-4px_rgba(16,185,129,.6),inset_0_1px_0_rgba(255,255,255,.25)] ${className}`}
      style={{ width: size, height: size }}>
      <svg viewBox="0 0 24 24" width={size * 0.58} height={size * 0.58} fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="5.75" y="5.75" width="1.5" height="1.5" fill="white" stroke="none" />
        <path d="M17 21v-7" />
        <path d="M17 14c0-3 2-5 4.5-5 0 2.8-2 5-4.5 5Z" fill="white" />
        <path d="M17 16c0-2.5-1.8-4.2-4-4.2 0 2.4 1.8 4.2 4 4.2Z" fill="white" />
        <path d="M3 14h3M3 18h2M8 21h0M8 15.5v2.5" />
      </svg>
    </div>
  );
}

export default function Logo({ dark = false, sub }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark size={34} />
      <div className="leading-none">
        <p className={`font-extrabold tracking-tight text-[17px] ${dark ? 'text-white' : 'text-slate-900'}`}>Tap<span className="text-emerald-500">Grow</span></p>
        {sub && <p className={`text-[11px] mt-1 font-medium ${dark ? 'text-slate-500' : 'text-slate-400'}`}>{sub}</p>}
      </div>
    </div>
  );
}
