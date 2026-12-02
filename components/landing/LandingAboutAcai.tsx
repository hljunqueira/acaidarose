'use client'

import React from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { Heart, Smartphone, Award, TrendingUp, ArrowRight } from 'lucide-react'
import { DEFAULT_SITE_CONFIG, SiteConfig } from '@/types/siteConfig'

interface LandingAboutAcaiProps {
  config?: SiteConfig
}

export default function LandingAboutAcai({ config = DEFAULT_SITE_CONFIG }: LandingAboutAcaiProps) {
  const ab = config.about || DEFAULT_SITE_CONFIG.about
  const tl = config.timeline || DEFAULT_SITE_CONFIG.timeline
  const cb = ab.cashbackApp || DEFAULT_SITE_CONFIG.about.cashbackApp

  return (
    <section
      id="sobre"
      style={{ backgroundColor: config.colors.aboutBg || '#F6ECF7' }}
      className="py-16 sm:py-20 border-y border-[#E6CBE9]"
    >
      <div className="max-w-[1536px] mx-auto px-6 sm:px-12 lg:px-16 space-y-10">
        {/* Título da Seção */}
        <div className="text-left space-y-2 border-b border-[#E6CBE9] pb-4">
          <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#E6007A]">
            {ab.eyebrow}
          </span>
          <h2 className="text-3xl sm:text-5xl font-black text-[#1A0A1C] tracking-tight font-['Outfit']">
            {ab.title}
          </h2>
        </div>

        {/* Grid Principal */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Coluna Visual */}
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="lg:col-span-5 relative space-y-4"
          >
            <div className="relative rounded-3xl overflow-hidden border border-[#E6CBE9] shadow-[0_12px_32px_-8px_rgba(123,31,130,0.16)] group h-[400px] sm:h-[480px] lg:h-[520px] bg-white">
              <img
                src={ab.photoUrl || '/images/official/banner_sobre_nos.jpg'}
                onError={(e) => {
                  ;(e.target as HTMLImageElement).src = '/images/acai_500g.jpg'
                }}
                alt={ab.foundersTitle}
                className="w-full h-full object-cover object-[63%_center] group-hover:scale-105 transition-transform duration-700 block"
              />

              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20 pointer-events-none" />

              {ab.badgeText && (
                <div className="absolute top-4 left-4">
                  <span className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-white/95 backdrop-blur-md border border-[#E6CBE9] text-[#4A0E4E] text-xs font-bold shadow-md">
                    {ab.badgeText}
                  </span>
                </div>
              )}

              <div className="absolute bottom-4 left-4 right-4 p-4 rounded-2xl bg-white/95 backdrop-blur-md border border-[#E6CBE9] shadow-xl text-left space-y-1">
                <div className="flex items-center justify-between">
                  <h4 className="text-base font-black text-[#1A0A1C] font-['Outfit']">
                    {ab.foundersTitle}
                  </h4>
                  {ab.foundersTag && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#E6007A] bg-[#FFF0F8] px-2.5 py-0.5 rounded-md">
                      <Heart className="w-3 h-3 fill-[#E6007A] text-[#E6007A]" />
                      {ab.foundersTag}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#5C4A5E] leading-snug">{ab.foundersSubtitle}</p>
              </div>
            </div>

            {/* Mini-Badges de Estatísticas */}
            {ab.stats && ab.stats.length > 0 && (
              <div className="grid grid-cols-3 gap-2.5 text-center">
                {ab.stats.map((st, i) => (
                  <div
                    key={i}
                    className="p-3.5 rounded-2xl bg-white border border-[#E6CBE9] shadow-xs"
                  >
                    <div
                      style={{ color: st.color || '#7B1F82' }}
                      className="text-base sm:text-lg font-black font-['Outfit']"
                    >
                      {st.value}
                    </div>
                    <div className="text-[11px] text-[#5C4A5E] font-medium">{st.label}</div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>

          {/* Coluna de Texto & Diferenciais */}
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="lg:col-span-7 space-y-5 text-left"
          >
            <div className="space-y-3">
              <h3 className="text-2xl sm:text-3xl font-black text-[#7B1F82] leading-snug font-['Outfit']">
                {ab.headline}
              </h3>
              <p className="text-sm sm:text-base text-[#5C4A5E] leading-relaxed font-normal">
                {ab.description}
              </p>
            </div>

            <div className="space-y-3 pt-1">
              {(ab.highlights || []).slice(0, 1).map((hl, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl bg-white border border-[#E6CBE9] hover:border-[#7B1F82]/40 transition flex items-start gap-4 shadow-xs"
                >
                  <div className="p-2.5 rounded-xl bg-[#FBF5FC] text-[#7B1F82] shrink-0 mt-0.5">
                    <Award className="w-5 h-5" />
                  </div>
                  <div className="space-y-0.5 text-left">
                    <h4 className="text-sm font-black text-[#1A0A1C]">{hl.title}</h4>
                    <p className="text-xs sm:text-sm text-[#5C4A5E] leading-relaxed">{hl.desc}</p>
                  </div>
                </div>
              ))}

              {/* Card do App Cashback com Selos iOS e Android */}
              {cb.enabled !== false && (
                <div className="p-4 rounded-2xl bg-white border border-[#FBC6E2] hover:border-[#E6007A]/40 transition flex flex-col gap-3 shadow-xs">
                  <div className="flex items-start gap-4">
                    <div className="p-2.5 rounded-xl bg-[#FFF0F8] text-[#E6007A] shrink-0 mt-0.5">
                      <Smartphone className="w-5 h-5" />
                    </div>
                    <div className="space-y-0.5 text-left flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-black text-[#1A0A1C]">{cb.title}</h4>
                        {cb.badgeText && (
                          <span className="px-2 py-0.5 rounded-full bg-[#F6FDE9] border border-[#D7F2A6] text-[#4A801B] text-[10px] font-bold uppercase tracking-wide">
                            {cb.badgeText}
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm text-[#5C4A5E] leading-relaxed">
                        {cb.description}
                      </p>
                    </div>
                  </div>

                  {cb.showBadges !== false && (
                    <div className="flex flex-wrap items-center gap-3 pl-0 sm:pl-14 pt-1">
                      {cb.iosUrl ? (
                        <a
                          href={cb.iosUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="transition hover:scale-105"
                        >
                          <img
                            src="/images/official/badge-app-store.svg"
                            alt="App Store (iOS)"
                            className="h-10 sm:h-11 w-auto"
                          />
                        </a>
                      ) : (
                        <img
                          src="/images/official/badge-app-store.svg"
                          alt="App Store (iOS) — Em breve"
                          className="h-10 sm:h-11 w-auto select-none opacity-95"
                        />
                      )}

                      {cb.androidUrl ? (
                        <a
                          href={cb.androidUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="transition hover:scale-105"
                        >
                          <img
                            src="/images/official/badge-google-play.svg"
                            alt="Google Play (Android)"
                            className="h-10 sm:h-11 w-auto"
                          />
                        </a>
                      ) : (
                        <img
                          src="/images/official/badge-google-play.svg"
                          alt="Google Play (Android) — Em breve"
                          className="h-10 sm:h-11 w-auto select-none opacity-95"
                        />
                      )}
                    </div>
                  )}
                </div>
              )}

              {(ab.highlights || []).slice(1).map((hl, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl bg-white border border-[#D7F2A6] hover:border-[#5B9B23]/50 transition flex items-start gap-4 shadow-xs"
                >
                  <div className="p-2.5 rounded-xl bg-[#F6FDE9] text-[#5B9B23] shrink-0 mt-0.5">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <div className="space-y-0.5 text-left">
                    <h4 className="text-sm font-black text-[#1A0A1C]">{hl.title}</h4>
                    <p className="text-xs sm:text-sm text-[#5C4A5E] leading-relaxed">{hl.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            {ab.closingBanner && (
              <div className="p-4 rounded-2xl bg-gradient-to-r from-[#FBF5FC] via-[#FFF0F8] to-[#F6FDE9] border border-[#E6CBE9] text-[#591360] font-bold text-xs sm:text-sm flex items-center justify-between gap-4">
                <span>{ab.closingBanner}</span>
                <Heart className="w-5 h-5 text-[#E6007A] fill-[#E6007A] shrink-0 hidden sm:block" />
              </div>
            )}
          </motion.div>
        </div>

        {/* Botão Destacado "Ver Nossa Trajetória" (abaixo do grid principal) */}
        {tl.showButton !== false && (
          <div className="pt-2">
            <Link
              href="/site/trajetoria"
              className="w-full p-5 sm:p-6 rounded-3xl bg-white hover:bg-[#FFF7FC] border-2 border-[#E6CBE9] hover:border-[#E6007A]/60 shadow-[0_6px_24px_-6px_rgba(123,31,130,0.12)] flex flex-col sm:flex-row items-center justify-between gap-4 transition-all group"
            >
              <div className="text-center sm:text-left">
                <div className="text-base sm:text-lg font-black text-[#1A0A1C] group-hover:text-[#7B1F82] font-['Outfit'] transition-colors">
                  {tl.buttonLabel || 'Ver Nossa Trajetória'}
                </div>
                {tl.buttonSubtitle && (
                  <p className="text-xs sm:text-sm text-[#5C4A5E] mt-0.5">{tl.buttonSubtitle}</p>
                )}
              </div>
              <span className="h-11 px-6 rounded-2xl bg-gradient-to-r from-[#7B1F82] to-[#E6007A] text-white font-bold text-xs sm:text-sm inline-flex items-center gap-2 shrink-0 shadow-md group-hover:scale-[1.03] transition-transform">
                <span>{tl.buttonLabel || 'Ver Nossa Trajetória'}</span>
                <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
              </span>
            </Link>
          </div>
        )}
      </div>
    </section>
  )
}
