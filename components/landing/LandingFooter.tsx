'use client'

import React from 'react'
import { Tenant } from '@/types'
import { DEFAULT_SITE_CONFIG, SiteConfig } from '@/types/siteConfig'
import { getDisplayStoreLocation } from '@/lib/stores/franchiseStore'
import { Heart, Instagram, Phone, MapPin } from 'lucide-react'

interface LandingFooterProps {
  tenants?: Tenant[]
  config?: SiteConfig
}

export default function LandingFooter({
  tenants = [],
  config = DEFAULT_SITE_CONFIG,
}: LandingFooterProps) {
  const ft = config.footer || DEFAULT_SITE_CONFIG.footer
  const del = config.delivery || DEFAULT_SITE_CONFIG.delivery
  const cb = config.about?.cashbackApp || DEFAULT_SITE_CONFIG.about.cashbackApp

  const citiesLabel =
    tenants.length > 0
      ? tenants.map((t) => getDisplayStoreLocation(t)).join(' · ')
      : 'Portugal'

  return (
    <footer
      style={{ backgroundColor: config.colors.footerBg || '#430043' }}
      className="border-t border-white/10 text-white/85"
    >
      <div
        style={{ backgroundColor: config.colors.navbarAccent || '#5B9B23' }}
        className="h-1 w-full"
      />

      <div className="py-12 px-6 sm:px-12 lg:px-16">
        <div className="max-w-[1536px] mx-auto grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          {/* Coluna 1: Marca & Slogan */}
          <div className="space-y-3 text-left md:col-span-4">
            <div className="flex items-center gap-3">
              <img
                src={config.header.logoUrl || '/logo-oficial-1.png'}
                alt={config.header.brandName}
                className="h-11 w-auto object-contain"
              />
              <div>
                <div className="text-base font-black text-white uppercase tracking-tight font-['Outfit']">
                  {config.header.brandName}
                </div>
                <div className="text-xs text-[#96E01C] font-bold">{config.header.slogan}</div>
              </div>
            </div>
            <p className="text-xs text-purple-100/75 max-w-md leading-relaxed">{ft.description}</p>
            <div className="text-[11px] text-[#FF77BD] font-semibold">{citiesLabel}</div>
          </div>

          {/* Coluna 2: Links Rápidos */}
          <div className="space-y-2 text-left md:col-span-2">
            <div className="text-xs font-black text-white uppercase tracking-wider">Navegação</div>
            <ul className="space-y-1.5 text-xs text-purple-100/75">
              <li>
                <a href="/site#produtos" className="hover:text-[#96E01C] transition">
                  Copos & Taças Artesanais
                </a>
              </li>
              <li>
                <a href="/site#sobre" className="hover:text-[#96E01C] transition">
                  Nossa História & Fundadores
                </a>
              </li>
              {config.timeline?.showButton !== false && (
                <li>
                  <a href="/site/trajetoria" className="hover:text-[#96E01C] transition">
                    {config.timeline?.buttonLabel || 'Ver Nossa Trajetória'}
                  </a>
                </li>
              )}
              <li>
                <a href="/site#franquia" className="hover:text-[#96E01C] transition">
                  Seja um Franchisado
                </a>
              </li>
              <li>
                <a href="/site#loja" className="hover:text-[#96E01C] transition">
                  Nossas Lojas em Portugal
                </a>
              </li>
            </ul>
          </div>

          {/* Coluna 3: Contactos Oficiais & App Cashback */}
          <div className="space-y-2 text-left md:col-span-3">
            <div className="text-xs font-black text-white uppercase tracking-wider">
              Atendimento
            </div>
            <ul className="space-y-1.5 text-xs text-purple-100/75">
              <li className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-[#96E01C]" />
                <span>{ft.phone}</span>
              </li>
              <li className="flex items-center gap-2">
                <Instagram className="h-3.5 w-3.5 text-[#FF77BD]" />
                <a
                  href={ft.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#96E01C] transition"
                >
                  {ft.instagramHandle}
                </a>
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-[#FF77BD]" />
                <span>{citiesLabel}</span>
              </li>
            </ul>

            {ft.showAppBadges !== false && (
              <div className="pt-3 space-y-2">
                <div className="text-[11px] font-bold text-white/80 uppercase tracking-wider">
                  App Cashback · {cb.badgeText || 'Em breve'}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {cb.iosUrl ? (
                    <a href={cb.iosUrl} target="_blank" rel="noopener noreferrer">
                      <img
                        src="/images/official/badge-app-store.svg"
                        alt="App Store (iOS)"
                        className="h-8 w-auto"
                      />
                    </a>
                  ) : (
                    <img
                      src="/images/official/badge-app-store.svg"
                      alt="App Store (iOS) — Em breve"
                      className="h-8 w-auto select-none"
                    />
                  )}
                  {cb.androidUrl ? (
                    <a href={cb.androidUrl} target="_blank" rel="noopener noreferrer">
                      <img
                        src="/images/official/badge-google-play.svg"
                        alt="Google Play (Android)"
                        className="h-8 w-auto"
                      />
                    </a>
                  ) : (
                    <img
                      src="/images/official/badge-google-play.svg"
                      alt="Google Play (Android) — Em breve"
                      className="h-8 w-auto select-none"
                    />
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Coluna 4: Peça pelo Glovo */}
          {del.showInFooter !== false && del.glovoUrl && (
            <div className="md:col-span-3 flex flex-col items-start md:items-end space-y-2.5">
              <span className="text-xs font-bold text-purple-100/85">
                {del.glovoLabel || 'Peça pelo Glovo'}
              </span>
              <a
                href={del.glovoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-block rounded-2xl overflow-hidden shadow-xl border-2 border-[#FFC244]/40 hover:border-[#FFC244] transition-transform hover:scale-105"
                title={del.glovoLabel || 'Peça pelo Glovo'}
              >
                <img
                  src={del.glovoImageUrl || '/images/official/glovo_badge.png'}
                  alt={del.glovoLabel || 'Peça pelo Glovo'}
                  className="h-24 w-24 object-cover block"
                />
              </a>
            </div>
          )}
        </div>

        <div className="max-w-[1536px] mx-auto border-t border-white/10 mt-8 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-purple-100/60">
          <div>
            © {new Date().getFullYear()} {ft.copyrightText}
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1 text-purple-100/80">
              <span>Feito com</span>
              <Heart className="h-3 w-3 fill-[#FF008A] text-[#FF008A] inline" />
              <span>para os amantes de açaí</span>
            </div>

            <span className="text-white/20 hidden sm:inline">•</span>

            <div>
              Desenvolvido por{' '}
              <a
                href="https://www.hljdev.com.br/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#96E01C] hover:underline font-bold transition"
              >
                HLJDEV
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
