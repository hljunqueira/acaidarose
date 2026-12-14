import React from 'react';
import type { Metadata } from 'next';
import DownloadStoreButtons from './DownloadStoreButtons';
import { query } from '@/lib/db/postgres';
import { getActiveVacationNotice, type ActiveVacationNotice } from '@/lib/utils/storeVacation';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Açaí da Rose Cashback — Descarregar App Oficial',
  description:
    'Descarrega a app oficial Açaí da Rose Cashback para iPhone e Android. Acumula pontos nas lojas de Torres Novas e Aveiro e troca por copos, taças e acompanhamentos grátis.',
  openGraph: {
    title: 'Açaí da Rose Cashback — App Oficial',
    description:
      'Acumula pontos nas tuas visitas às lojas Açaí da Rose em Portugal e troca por prémios grátis.',
    url: 'https://acaidarose.pt/appcashback',
    siteName: 'Açaí da Rose',
    images: [{ url: '/logo.png', width: 512, height: 512, alt: 'Açaí da Rose Cashback' }],
    locale: 'pt_PT',
    type: 'website',
  },
};

const STORES = [
  {
    slug: 'torres-novas',
    name: 'Torres Novas',
    address: 'Av. Manuel de Figueiredo 12, 2350-771 Torres Novas',
    mapsUrl:
      'https://www.google.com/maps/place//data=!4m2!3m1!1s0xd188956b9acefe5:0x84deb828c53328cf?sa=X&ved=1t:8290&ictx=111',
    hours: [
      { day: 'Segunda a Sexta', time: '13:00 – 21:00' },
      { day: 'Sábado, Domingo e Feriados', time: '14:00 – 21:00' },
    ],
    phone: '+351 911 050 264',
    phoneHref: 'tel:+351911050264',
    email: 'torresnovas@acaidarose.pt',
  },
  {
    slug: 'aveiro',
    name: 'Aveiro',
    address: 'Rua António dos Santos Lé 8, 3810-121 Aveiro',
    mapsUrl:
      'https://www.google.com/maps/search/?api=1&query=Rua+Ant%C3%B3nio+dos+Santos+L%C3%A9+8%2C+3810-121+Aveiro%2C+Portugal',
    hours: [
      { day: 'Segunda a Sexta', time: '12:00 – 21:00' },
      { day: 'Sábado, Domingo e Feriados', time: '13:00 – 20:00' },
    ],
    phone: '+351963401696',
    phoneHref: 'tel:+351963401696',
    email: 'aveiro@acaidarose.pt',
  },
];

const STEPS = [
  {
    num: '01',
    title: 'Instala e cria a tua conta',
    text: 'Descarrega gratuitamente para iPhone ou Android e regista-te em poucos segundos.',
  },
  {
    num: '02',
    title: 'Identifica-te no balcão',
    text: 'Apresenta o teu QR Code ou indica o teu telemóvel ao pagar o pedido.',
  },
  {
    num: '03',
    title: 'Troca por açaí grátis',
    text: 'Usa os pontos acumulados para resgatar copos, taças e acompanhamentos nas nossas lojas.',
  },
];

export default async function AppCashbackDownloadPage() {
  const vacationBySlug: Record<string, ActiveVacationNotice | null> = {};
  try {
    const res = await query(
      `SELECT slug, opening_hours FROM tenants WHERE deleted_at IS NULL AND slug IN ('torres-novas', 'aveiro')`
    );
    for (const row of res.rows || []) {
      vacationBySlug[String(row.slug)] = getActiveVacationNotice(row.opening_hours);
    }
  } catch {
    // fallback silencioso se BD indisponível durante render
  }

  return (
    <main className="min-h-screen bg-[#FAF7FC] text-[#24082E] px-4 py-10 sm:py-14 antialiased">
      <div className="max-w-3xl mx-auto space-y-8">
        {/* Hero Card */}
        <section className="bg-white rounded-3xl border border-[#EFE1F2] shadow-[0_14px_40px_rgba(74,14,78,0.06)] p-7 sm:p-11 text-center space-y-6">
          <div className="flex flex-col items-center gap-3">
            <img
              src="/logo.png"
              alt="Açaí da Rose"
              className="h-24 sm:h-28 w-auto object-contain"
            />
            <span className="inline-block px-4 py-1 rounded-full bg-[#FDF5E0] border border-[#D4AF6A] text-[#855200] text-[11px] font-bold tracking-[0.22em] uppercase">
              Cashback
            </span>
          </div>

          <div className="space-y-2.5 max-w-xl mx-auto">
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#24082E] leading-tight">
              O teu cartão de pontos Açaí da Rose
            </h1>
            <p className="text-sm sm:text-base text-[#5A4463] leading-relaxed">
              Acumula pontos nas tuas visitas às nossas lojas em Portugal e troca por copos, taças e
              acompanhamentos grátis.
            </p>
          </div>

          <div className="pt-1 max-w-xl mx-auto">
            <DownloadStoreButtons />
            <p className="text-xs text-[#7B6584] mt-3">
              Gratuito na App Store e no Google Play. Sem custos nem assinaturas.
            </p>
          </div>
        </section>

        {/* Como Funciona */}
        <section className="bg-white rounded-3xl border border-[#EFE1F2] p-6 sm:p-8 space-y-5">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#7C3A84]">
              Como funciona
            </p>
            <h2 className="text-lg sm:text-xl font-bold text-[#24082E]">
              Simples do primeiro pedido ao prémio
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {STEPS.map((step) => (
              <div
                key={step.num}
                className="rounded-2xl bg-[#FAF7FC] border border-[#F1E6F4] p-4 space-y-1.5"
              >
                <div className="text-xs font-extrabold tracking-widest text-[#C41669] font-mono">
                  {step.num}
                </div>
                <div className="text-sm font-bold text-[#24082E]">{step.title}</div>
                <p className="text-xs text-[#5A4463] leading-relaxed">{step.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Nossas Lojas */}
        <section className="space-y-4">
          <div className="px-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#7C3A84]">
              Onde acumular e resgatar
            </p>
            <h2 className="text-lg sm:text-xl font-bold text-[#24082E]">As nossas lojas</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {STORES.map((store) => {
              const vacation = vacationBySlug[store.slug] || null;
              return (
                <article
                  key={store.name}
                  className="bg-white rounded-3xl border border-[#EFE1F2] p-6 space-y-5 flex flex-col"
                >
                  <div className="border-b border-[#F4E8F7] pb-3 flex items-center justify-between gap-2">
                    <h3 className="text-xl font-bold text-[#4A0E4E]">{store.name}</h3>
                    {vacation && (
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FEF3C7] border border-[#F59E0B]/40 text-[#92400E] text-[10px] font-bold uppercase tracking-[0.08em] whitespace-nowrap">
                        Em férias
                      </span>
                    )}
                  </div>

                  {vacation && (
                    <div className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] px-3.5 py-2.5 space-y-0.5">
                      <div className="text-[11px] font-bold text-[#92400E]">
                        Férias: {vacation.startFormatted} a {vacation.endFormatted}
                      </div>
                      <p className="text-xs text-[#78350F] leading-snug">{vacation.message}</p>
                    </div>
                  )}

                  <div className="space-y-1">
                    <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#7C3A84]">
                      Morada
                    </div>
                    <p className="text-sm font-semibold text-[#1F1424] leading-snug">
                      {store.address}
                    </p>
                    <a
                      href={store.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block text-xs font-semibold text-[#C41669] hover:underline pt-0.5"
                    >
                      Abrir no Google Maps &rarr;
                    </a>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#7C3A84]">
                      {vacation ? 'Horário habitual' : 'Horários'}
                    </div>
                    <div className="divide-y divide-dashed divide-[#F1E6F4]">
                      {store.hours.map((row) => (
                        <div
                          key={row.day}
                          className="flex items-baseline justify-between gap-3 py-1.5 text-xs"
                        >
                          <span className="font-semibold text-[#3A2642]">{row.day}</span>
                          <span className="font-bold text-[#5C1668] tabular-nums whitespace-nowrap">
                            {row.time}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1 pt-1 mt-auto border-t border-[#F4E8F7]">
                    <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#7C3A84] pt-2">
                      Contactos
                    </div>
                    <div>
                      <a
                        href={store.phoneHref}
                        className="text-base font-bold text-[#1F1424] hover:text-[#4A0E4E] transition-colors"
                      >
                        {store.phone}
                      </a>
                    </div>
                    <div>
                      <a
                        href={`mailto:${store.email}`}
                        className="text-xs font-semibold text-[#C41669] hover:underline break-all"
                      >
                        {store.email}
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Rodapé */}
        <footer className="pt-4 pb-6 text-center space-y-2 text-xs text-[#6F5878]">
          <div className="flex items-center justify-center flex-wrap gap-x-4 gap-y-1">
            <a
              href="https://acaidarose.pt"
              className="hover:text-[#4A0E4E] font-medium transition-colors"
            >
              acaidarose.pt
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="https://app.acaidarose.pt/privacidade"
              className="hover:text-[#4A0E4E] font-medium transition-colors"
            >
              Política de Privacidade
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="https://app.acaidarose.pt/eliminar-conta"
              className="hover:text-[#4A0E4E] font-medium transition-colors"
            >
              Eliminar Conta
            </a>
          </div>
          <p className="text-[11px] text-[#8B7594]">
            Desenvolvido por{' '}
            <a
              href="https://hljdev.com.br"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-[#4A0E4E] hover:text-[#C41669] hover:underline transition-colors"
            >
              HLJDEV
            </a>
          </p>
        </footer>
      </div>
    </main>
  );
}
