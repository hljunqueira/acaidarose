'use client'

import React, { useState, useEffect } from 'react'
import { LogIn, Menu, X } from 'lucide-react'
import { DEFAULT_SITE_CONFIG, SiteConfig } from '@/types/siteConfig'

interface LandingHeaderProps {
  config?: SiteConfig
}

export default function LandingHeader({ config = DEFAULT_SITE_CONFIG }: LandingHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [portalUrl, setPortalUrl] = useState('https://app.acaidarose.pt/login')

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const host = window.location.hostname.toLowerCase()
      if (host === 'localhost' || host === '127.0.0.1') {
        setPortalUrl('/login')
      }
    }
  }, [])

  const scrollTo = (id: string) => {
    setMobileMenuOpen(false)
    const el = document.getElementById(id)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' })
    } else if (typeof window !== 'undefined') {
      window.location.href = `/site#${id}`
    }
  }

  const navBg = config.colors.navbarBg || '#530053'
  const navAccent = config.colors.navbarAccent || '#5B9B23'

  return (
    <header
      style={{ backgroundColor: navBg }}
      className="sticky top-0 z-50 border-b border-white/10 shadow-lg transition-all"
    >
      <div style={{ backgroundColor: navAccent }} className="h-1 w-full" />

      <div className="max-w-[1536px] mx-auto px-4 sm:px-8 lg:px-12 py-3 flex items-center justify-between gap-4">
        <a
          href="/site"
          onClick={(e) => {
            if (typeof window !== 'undefined' && (window.location.pathname === '/' || window.location.pathname === '/site')) {
              e.preventDefault()
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }
          }}
          className="flex items-center gap-3 group shrink-0"
        >
          <img
            src={config.header.logoUrl || '/logo-oficial-1.png'}
            alt={config.header.brandName || 'Açaí da Rose'}
            className="h-11 sm:h-12 w-auto object-contain drop-shadow-md group-hover:scale-105 transition-transform"
          />
          <div className="text-left hidden sm:block">
            <div className="text-sm font-black text-white leading-tight tracking-tight uppercase font-['Outfit']">
              {config.header.brandName}
            </div>
            <div className="text-[10px] font-bold text-[#96E01C] leading-tight">
              {config.header.slogan}
            </div>
          </div>
        </a>

        <nav className="hidden lg:flex items-center gap-7 text-xs font-bold text-white/95 uppercase tracking-wider">
          <button
            type="button"
            onClick={() => scrollTo('topo')}
            className="hover:text-[#96E01C] transition cursor-pointer"
          >
            Início
          </button>
          {config.sectionsEnabled.about !== false && (
            <button
              type="button"
              onClick={() => scrollTo('sobre')}
              className="hover:text-[#96E01C] transition cursor-pointer"
            >
              Sobre Nós
            </button>
          )}
          {config.sectionsEnabled.franchise !== false && (
            <button
              type="button"
              onClick={() => scrollTo('franquia')}
              className="hover:text-[#96E01C] transition cursor-pointer"
            >
              Seja um Franchisado
            </button>
          )}
          {config.sectionsEnabled.showcase !== false && (
            <button
              type="button"
              onClick={() => scrollTo('produtos')}
              className="hover:text-[#96E01C] transition cursor-pointer"
            >
              Nossos Produtos
            </button>
          )}
          {config.sectionsEnabled.location !== false && (
            <button
              type="button"
              onClick={() => scrollTo('loja')}
              className="hover:text-[#96E01C] transition cursor-pointer"
            >
              Contatos
            </button>
          )}
        </nav>

        <div className="flex items-center gap-2.5">
          {config.header.showPortalButton !== false && (
            <a
              href={portalUrl}
              className="h-9 sm:h-10 px-3.5 sm:px-4 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs flex items-center gap-2 cursor-pointer transition-all"
            >
              <LogIn className="h-4 w-4 text-[#96E01C]" />
              <span>{config.header.portalLabel || 'Portal da Equipa'}</span>
            </a>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 rounded-xl bg-white/10 border border-white/20 text-white hover:bg-white/20 transition"
            aria-label="Abrir menu de navegação"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div
          style={{ backgroundColor: '#430043' }}
          className="lg:hidden border-t border-white/10 px-4 pt-3 pb-3 space-y-1 text-left"
        >
          {[
            { id: 'sobre', label: 'Sobre Nós', show: config.sectionsEnabled.about !== false },
            { id: 'franquia', label: 'Seja um Franchisado', show: config.sectionsEnabled.franchise !== false },
            { id: 'produtos', label: 'Nossos Produtos', show: config.sectionsEnabled.showcase !== false },
            { id: 'especiais', label: 'Especialidades', show: config.sectionsEnabled.specials !== false },
            { id: 'qualidade', label: 'Qualidade', show: config.sectionsEnabled.quality !== false },
            { id: 'loja', label: 'Contatos & Lojas', show: config.sectionsEnabled.location !== false },
          ]
            .filter((i) => i.show)
            .map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollTo(item.id)}
                className="w-full px-3 py-2.5 rounded-lg text-xs font-bold text-white/90 hover:text-[#96E01C] hover:bg-white/10 text-left uppercase tracking-wide transition"
              >
                {item.label}
              </button>
            ))}
        </div>
      )}
    </header>
  )
}
