'use client'

import React, { useMemo } from 'react'
import { motion } from 'framer-motion'
import { CatalogData } from '@/types'
import { DEFAULT_SITE_CONFIG, SiteConfig } from '@/types/siteConfig'
import { formatCurrency } from '@/lib/i18n/formatters'

interface LandingSpecialsProps {
  config?: SiteConfig
  catalog: CatalogData
  loading?: boolean
}

export default function LandingSpecials({
  config = DEFAULT_SITE_CONFIG,
  catalog,
  loading,
}: LandingSpecialsProps) {
  const sp = config.specials || DEFAULT_SITE_CONFIG.specials
  const specialItems = useMemo(() => {
    const menus = (catalog.menus || [])
      .filter((m) => m.active !== false)
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))

    const primaryAcaiMenuIds = new Set(
      menus
        .filter((m) => {
          const n = (m.name || '').toLowerCase()
          return n.includes('aça') || n.includes('acai')
        })
        .map((m) => m.id)
    )

    const available = (catalog.containers || [])
      .filter((p) => p.active !== false && p.isAvailableInStore !== false && !p.isCategoryPaused)
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))

    // Se a Franqueadora selecionou produtos específicos no Gerenciamento Site, exibe exatamente eles na ordem escolhida
    if (Array.isArray(sp.productIds) && sp.productIds.length > 0) {
      const byId = new Map(available.map((item) => [item.id, item]))
      const picked = sp.productIds
        .map((id) => byId.get(id))
        .filter((item): item is NonNullable<typeof item> => Boolean(item))
      if (picked.length > 0) {
        return picked
      }
    }

    const specials = available.filter((item) => {
      const nameLower = (item.name || '').toLowerCase()
      const catLower = (item.categoryName || '').toLowerCase()
      const isSecondaryMenu = item.menuId ? !primaryAcaiMenuIds.has(item.menuId) : false
      const isSpecialType =
        item.productType === 'ITEM' ||
        nameLower.includes('milkshake') ||
        nameLower.includes('crepioca') ||
        nameLower.includes('tapioca') ||
        catLower.includes('lanche') ||
        catLower.includes('milkshake')
      return isSecondaryMenu || isSpecialType
    })

    return specials.slice(0, 4)
  }, [catalog, sp.productIds])

  if (loading || specialItems.length === 0) {
    return null
  }

  return (
    <section
      id="especiais"
      style={{ backgroundColor: config.colors.specialsBg || '#FFFFFF' }}
      className="py-16"
    >
      <div className="max-w-[1536px] mx-auto px-6 sm:px-12 lg:px-16 space-y-8">
        <div className="border-b border-[#E6CBE9] pb-4 text-left">
          <span className="text-[#E6007A] text-xs font-black uppercase tracking-wider">
            {sp.eyebrow}
          </span>
          <h2 className="text-2xl sm:text-4xl font-black text-[#1A0A1C] tracking-tight mt-1 font-['Outfit']">
            {sp.title}
          </h2>
          <p className="text-xs sm:text-sm text-[#5C4A5E] mt-1">{sp.subtitle}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {specialItems.map((item) => {
            const posterOrImage = item.image || item.videoPoster || null
            return (
              <motion.div
                key={item.id}
                whileHover={{ y: -4 }}
                className="p-6 sm:p-7 rounded-3xl bg-gradient-to-br from-white via-white to-[#FFF7FC] border border-[#E6CBE9] hover:border-[#E6007A]/50 shadow-[0_4px_20px_-2px_rgba(123,31,130,0.08)] flex flex-col sm:flex-row items-center gap-6 group transition-all"
              >
                <div className="relative w-36 sm:w-40 h-40 shrink-0 rounded-2xl overflow-hidden bg-[#FBF5FC] border border-[#E6CBE9] flex items-center justify-center">
                  {item.videoUrl ? (
                    <video
                      src={item.videoUrl}
                      poster={posterOrImage || undefined}
                      autoPlay
                      muted
                      loop
                      playsInline
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : posterOrImage ? (
                    <img
                      src={posterOrImage}
                      alt={item.name}
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <span className="text-xs font-bold text-[#7B1F82]/60 uppercase">
                      Açaí da Rose
                    </span>
                  )}
                </div>

                <div className="space-y-2 text-left flex-1 w-full">
                  {item.categoryName && (
                    <span className="inline-block px-3 py-1 rounded-full bg-[#FFF0F8] border border-[#FBC6E2] text-[#E6007A] font-bold text-[11px] uppercase">
                      {item.categoryName}
                    </span>
                  )}
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-xl font-black text-[#1A0A1C] font-['Outfit']">
                      {item.name}
                    </h3>
                    <span className="text-lg font-black text-[#7B1F82] font-['Outfit'] tabular-nums shrink-0">
                      {formatCurrency(Number(item.precoBase || 0))}
                    </span>
                  </div>
                  {item.description && (
                    <p className="text-xs sm:text-sm text-[#5C4A5E] leading-relaxed">
                      {item.description}
                    </p>
                  )}
                  <div className="pt-1 text-xs text-[#4A801B] font-semibold">
                    Disponível no cardápio da unidade
                  </div>
                </div>
              </motion.div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
