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
    'flex flex-col items-center justify-center rounded-2xl px-6 py-4 bg-[#4A0E4E] hover:bg-[#3A0A3E] text-white transition-colors shadow-sm';
  const secondaryClass =
    'flex flex-col items-center justify-center rounded-2xl px-6 py-4 bg-white hover:bg-[#FAF5FC] text-[#24082E] border border-[#E2CCE6] transition-colors';

  const iosFirst = platform !== 'android';

  const iosButton = (
    <a
      key="ios"
      href={APP_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={platform === 'ios' || platform === 'other' ? primaryClass : secondaryClass}
    >
      <span className="text-[11px] font-semibold uppercase tracking-[0.14em] opacity-80">
        iPhone · iOS
      </span>
      <span className="text-base font-bold mt-0.5">Descarregar na App Store</span>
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
      <span className="text-[11px] font-semibold uppercase tracking-[0.14em] opacity-80">
        Android
      </span>
      <span className="text-base font-bold mt-0.5">Descarregar no Google Play</span>
    </a>
  );

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full">
      {iosFirst ? [iosButton, androidButton] : [androidButton, iosButton]}
    </div>
  );
}
