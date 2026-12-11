'use client';

import React, { useEffect, useState } from 'react';

export const APP_STORE_URL = 'https://apps.apple.com/app/id6845846819';
export const GOOGLE_PLAY_URL = 'https://play.google.com/store/apps/details?id=pt.acaidarose.fidelidade';

export default function DownloadStoreButtons() {
  const [platform, setPlatform] = useState<'ios' | 'android' | 'other'>('other');

  useEffect(() => {
    if (typeof navigator === 'undefined') return;
    const ua = navigator.userAgent || '';
    if (/iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
      setPlatform('ios');
    } else if (/Android/i.test(ua)) {
      setPlatform('android');
    }
  }, []);

  const primaryClass =
    'flex items-center justify-center gap-3.5 rounded-2xl px-6 py-4 bg-[#4A0E4E] hover:bg-[#3A0A3E] text-white transition-colors shadow-sm';
  const secondaryClass =
    'flex items-center justify-center gap-3.5 rounded-2xl px-6 py-4 bg-white hover:bg-[#FAF5FC] text-[#24082E] border border-[#E2CCE6] transition-colors';

  const iosFirst = platform !== 'android';

  const iosButton = (
    <a
      key="ios"
      href={APP_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={platform === 'ios' || platform === 'other' ? primaryClass : secondaryClass}
    >
      <svg
        viewBox="0 0 24 24"
        className="w-7 h-7 shrink-0"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
      </svg>
      <span className="flex flex-col items-start text-left">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] opacity-80">
          iPhone · iOS
        </span>
        <span className="text-base font-bold mt-0.5 leading-tight">Descarregar na App Store</span>
      </span>
    </a>
  );

  const androidButton = (
    <a
      key="android"
      href={GOOGLE_PLAY_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={platform === 'android' ? primaryClass : secondaryClass}
    >
      <svg
        viewBox="0 0 24 24"
        className="w-7 h-7 shrink-0"
        aria-hidden="true"
      >
        <path
          fill="#4285F4"
          d="M3.6 1.9L13.5 12 3.6 22.1c-.37-.23-.6-.65-.6-1.12V3.02c0-.47.23-.89.6-1.12z"
        />
        <path
          fill="#34A853"
          d="M16.86 9.78L13.5 12 3.6 1.9c.33-.21.76-.24 1.15-.01l12.11 7.89z"
        />
        <path
          fill="#EA4335"
          d="M13.5 12l3.36 2.22-12.11 7.89c-.39.23-.82.2-1.15-.01L13.5 12z"
        />
        <path
          fill="#FBBC04"
          d="M16.86 9.78l2.56 1.52c.52.31.52 1.09 0 1.4l-2.56 1.52L13.5 12l3.36-2.22z"
        />
      </svg>
      <span className="flex flex-col items-start text-left">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] opacity-80">
          Android
        </span>
        <span className="text-base font-bold mt-0.5 leading-tight">Descarregar no Google Play</span>
      </span>
    </a>
  );

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full">
      {iosFirst ? [iosButton, androidButton] : [androidButton, iosButton]}
    </div>
  );
}
