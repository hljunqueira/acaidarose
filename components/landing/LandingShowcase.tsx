'use client'

import React, { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { CatalogData, ProductContainer, Tenant } from '@/types'
import { DEFAULT_SITE_CONFIG, SiteConfig } from '@/types/siteConfig'
import { formatCurrency } from '@/lib/i18n/formatters'
import { getDisplayStoreLocation } from '@/lib/stores/franchiseStore'
import { getActiveVacationNotice } from '@/lib/utils/storeVacation'
import { isProductTimeAvailable } from '@/components/menu/CustomerMenuHome'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

interface LandingShowcaseProps {
  config?: SiteConfig
  catalog: CatalogData
  loading: boolean
  error: boolean
  onRetry: () => void
  tenants: Tenant[]
  selectedTenantId: string
  onSelectTenant: (id: string) => void
}

function formatWeight(weightGrams?: number | null): string | null {
  if (!weightGrams || weightGrams <= 0) return null
  if (weightGrams >= 1000) {
    const kg = weightGrams / 1000
    return `${Number.isInteger(kg) ? kg : kg.toFixed(1).replace('.', ',')} Kg`
  }
  return `${weightGrams}g`
}

export default function LandingShowcase({
  config = DEFAULT_SITE_CONFIG,
  catalog,
  loading,
  error,
  onRetry,
  tenants,
  selectedTenantId,
  onSelectTenant,
}: LandingShowcaseProps) {
  const sc = config.showcase || DEFAULT_SITE_CONFIG.showcase
  const hiddenMenuSet = useMemo(() => new Set(sc.hiddenMenuIds || []), [sc.hiddenMenuIds])
  const hiddenProductSet = useMemo(() => new Set(sc.hiddenProductIds || []), [sc.hiddenProductIds])
  const hiddenGroupSet = useMemo(
    () => new Set(sc.hiddenOptionGroupIds || []),
    [sc.hiddenOptionGroupIds]
  )
  const hiddenOptNameSet = useMemo(
    () => new Set((sc.hiddenOptionNames || []).map((n) => n.toLowerCase())),
    [sc.hiddenOptionNames]
  )

  const [selectedMenuId, setSelectedMenuId] = useState<string | null>(null)
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null)
  const [detailProduct, setDetailProduct] = useState<ProductContainer | null>(null)

  const selectedTenant = useMemo(
    () => tenants.find((t) => t.id === selectedTenantId) || tenants[0] || null,
    [tenants, selectedTenantId]
  )

  const menus = useMemo(() => {
    return (catalog.menus || [])
      .filter((m) => m.active !== false && !hiddenMenuSet.has(m.id))
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
  }, [catalog.menus, hiddenMenuSet])

  const activeMenuId = useMemo(() => {
    if (selectedMenuId && menus.some((m) => m.id === selectedMenuId)) {
      return selectedMenuId
    }
    return menus[0]?.id || null
  }, [menus, selectedMenuId])

  const categoriesForMenu = useMemo(() => {
    const all = (catalog.categories || [])
      .filter((c) => c.active !== false)
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
    if (!activeMenuId) return all
    return all.filter((c) => !c.menuId || c.menuId === activeMenuId)
  }, [catalog.categories, activeMenuId])

  const products = useMemo(() => {
    const all = (catalog.containers || [])
      .filter(
        (p) =>
          p.active !== false &&
          p.isAvailableInStore !== false &&
          !p.isCategoryPaused &&
          !hiddenProductSet.has(p.id) &&
          (!p.menuId || !hiddenMenuSet.has(p.menuId)) &&
          isProductTimeAvailable(p.availableHours)
      )
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))

    const catIdsInMenu = new Set(categoriesForMenu.map((c) => c.id))
    return all.filter((item) => {
      if (selectedCategoryId) {
        return item.categoryId === selectedCategoryId
      }
      if (activeMenuId && item.menuId) {
        return item.menuId === activeMenuId
      }
      if (activeMenuId && item.categoryId && catIdsInMenu.size > 0) {
        return catIdsInMenu.has(item.categoryId)
      }
      return true
    })
  }, [catalog.containers, categoriesForMenu, activeMenuId, selectedCategoryId, hiddenProductSet, hiddenMenuSet])

  const digitalMenuHref = selectedTenant?.slug
    ? `https://app.acaidarose.pt/menu?loja=${encodeURIComponent(selectedTenant.slug)}`
    : 'https://app.acaidarose.pt/menu'

  const sortedDetailGroups = useMemo(() => {
    if (!detailProduct?.optionGroups || sc.showOptionGroups === false) return []
    return [...detailProduct.optionGroups]
      .filter((g) => g.active !== false && !hiddenGroupSet.has(g.id || g.name))
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
  }, [detailProduct, sc.showOptionGroups, hiddenGroupSet])

  return (
    <section
      id="produtos"
      style={{ backgroundColor: config.colors.showcaseBg || '#FFFFFF' }}
      className="py-16 sm:py-20"
    >
      <div className="max-w-[1536px] mx-auto px-6 sm:px-12 lg:px-16 space-y-8">
        {/* Cabeçalho da Seção + Seletor de Loja */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#E6CBE9] pb-6">
          <div className="text-left">
            <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#E6007A]">
              {sc.eyebrow}
            </span>
            <h2 className="text-3xl sm:text-5xl font-black text-[#1A0A1C] tracking-tight mt-1.5 font-['Outfit']">
              {sc.title}
            </h2>
            <p className="text-sm sm:text-base text-[#5C4A5E] mt-2 max-w-2xl">{sc.subtitle}</p>
          </div>

          {/* Seletor de Loja Dinâmico (/api/tenants) */}
          {sc.showStoreSelector !== false && tenants.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[#7B1F82] uppercase tracking-wider mr-1">
                Unidade:
              </span>
              {tenants.map((t) => {
                const isSelected = t.id === selectedTenantId
                const shortName = getDisplayStoreLocation(t)
                const vacation = getActiveVacationNotice(t.openingHours)
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      onSelectTenant(t.id)
                      setSelectedCategoryId(null)
                    }}
                    className={`px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 border ${isSelected
                      ? 'bg-[#7B1F82] text-white border-[#7B1F82] shadow-sm'
                      : 'bg-white text-[#591360] border-[#E6CBE9] hover:bg-[#FBF5FC]'
                      }`}
                  >
                    <span>{shortName}</span>
                    {vacation && (
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${isSelected
                          ? 'bg-amber-300 text-amber-950'
                          : 'bg-amber-100 text-amber-900'
                          }`}
                      >
                        Em férias
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Abas de Menus & Filtros de Categoria Dinâmicos */}
        {!loading && !error && (menus.length > 0 || categoriesForMenu.length > 1) && (
          <div className="space-y-3">
            {menus.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {menus.map((m) => {
                  const active = m.id === activeMenuId
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setSelectedMenuId(m.id)
                        setSelectedCategoryId(null)
                      }}
                      className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all cursor-pointer border ${active
                        ? 'bg-[#E6007A] text-white border-[#E6007A] shadow-sm'
                        : 'bg-white text-[#591360] border-[#E6CBE9] hover:bg-[#FFF0F8]'
                        }`}
                    >
                      {m.name}
                    </button>
                  )
                })}
              </div>
            )}

            {categoriesForMenu.length > 1 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCategoryId(null)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer border ${!selectedCategoryId
                    ? 'bg-[#F6FDE9] text-[#4A801B] border-[#84CC16]'
                    : 'bg-white text-[#5C4A5E] border-[#E6CBE9] hover:bg-[#FBF5FC]'
                    }`}
                >
                  Todos
                </button>
                {categoriesForMenu.map((cat) => {
                  const active = selectedCategoryId === cat.id
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategoryId(cat.id)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer border ${active
                        ? 'bg-[#F6FDE9] text-[#4A801B] border-[#84CC16]'
                        : 'bg-white text-[#5C4A5E] border-[#E6CBE9] hover:bg-[#FBF5FC]'
                        }`}
                    >
                      {cat.name}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* Estado de Carregamento */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="p-5 rounded-3xl bg-[#FBF5FC] border border-[#E6CBE9] space-y-4 animate-pulse"
              >
                <div className="h-52 w-full rounded-2xl bg-[#E6CBE9]/60" />
                <div className="h-5 w-2/3 rounded bg-[#E6CBE9]/80" />
                <div className="h-4 w-full rounded bg-[#E6CBE9]/50" />
                <div className="h-6 w-1/3 rounded bg-[#E6CBE9]/80" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="p-10 rounded-3xl bg-[#FBF5FC] border border-[#E6CBE9] text-center space-y-3">
            <p className="text-sm font-bold text-[#1A0A1C]">
              Não foi possível carregar o cardápio desta unidade neste momento.
            </p>
            <Button
              type="button"
              onClick={onRetry}
              className="bg-[#7B1F82] hover:bg-[#591360] text-white rounded-xl font-bold text-xs cursor-pointer"
            >
              Tentar novamente
            </Button>
          </div>
        ) : products.length === 0 ? (
          <div className="p-10 rounded-3xl bg-[#FBF5FC] border border-[#E6CBE9] text-center space-y-2">
            <p className="text-sm font-bold text-[#1A0A1C]">
              Nenhum item disponível nesta seleção no momento.
            </p>
            <p className="text-xs text-[#5C4A5E]">
              Experimente selecionar outra categoria ou outra unidade da rede.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {products.map((item, index) => {
              const weightLabel = formatWeight(item.weightGrams)
              const posterOrImage = item.image || item.videoPoster || null
              const activeGroups = (item.optionGroups || [])
                .filter((g) => g.active !== false)
                .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))

              return (
                <motion.button
                  key={item.id}
                  type="button"
                  onClick={() => setDetailProduct(item)}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-30px' }}
                  transition={{ duration: 0.4, delay: Math.min(index * 0.05, 0.25) }}
                  whileHover={{ y: -4 }}
                  className="p-4 sm:p-5 rounded-3xl bg-white border border-[#E6CBE9] hover:border-[#E6007A]/50 shadow-[0_4px_20px_-2px_rgba(123,31,130,0.08)] hover:shadow-[0_14px_30px_-6px_rgba(230,0,122,0.14)] transition-all flex flex-col justify-between text-left group cursor-pointer"
                >
                  <div className="w-full">
                    {/* Mídia Real do Banco (Vídeo em loop ou Imagem / Poster) */}
                    <div className="relative h-52 w-full rounded-2xl overflow-hidden bg-[#FBF5FC] mb-4 border border-[#E6CBE9]">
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
                        <div className="h-full w-full flex items-center justify-center bg-gradient-to-br from-[#FBF5FC] to-[#FFF0F8] px-4 text-center">
                          <span className="text-xs font-bold text-[#7B1F82]/70 uppercase tracking-wider">
                            Açaí da Rose
                          </span>
                        </div>
                      )}

                      {weightLabel && (
                        <div className="absolute bottom-3 left-3 px-3 py-1 rounded-xl bg-white/95 backdrop-blur-md text-xs font-black text-[#7B1F82] border border-[#E6CBE9] shadow-xs">
                          {weightLabel}
                        </div>
                      )}

                      {item.categoryName && (
                        <Badge className="absolute top-3 right-3 bg-[#7B1F82]/90 text-white font-bold text-[10px] py-1 px-2.5 rounded-full border-0 shadow-xs">
                          {item.categoryName}
                        </Badge>
                      )}
                    </div>

                    {/* Título & Descrição Reais */}
                    <div className="font-black text-lg text-[#1A0A1C] group-hover:text-[#7B1F82] transition-colors tracking-tight font-['Outfit']">
                      {item.name}
                    </div>
                    {item.description && (
                      <p className="text-xs sm:text-sm text-[#5C4A5E] mt-1.5 leading-relaxed line-clamp-2">
                        {item.description}
                      </p>
                    )}
                  </div>

                  {/* Rodapé do Card: Preço Real + Resumo de Opcionais */}
                  <div className="w-full mt-4 pt-3 border-t border-[#F1E2F3] flex items-end justify-between gap-2">
                    <div>
                      {sc.showPrices !== false && (
                        <div className="text-xl font-black text-[#7B1F82] font-['Outfit'] tabular-nums">
                          {formatCurrency(Number(item.precoBase || 0))}
                        </div>
                      )}
                      {sc.showOptionGroups !== false && activeGroups.length > 0 && (
                        <div className="text-[11px] font-semibold text-[#5B9B23] mt-0.5">
                          {activeGroups.length === 1
                            ? '1 grupo de opções'
                            : `${activeGroups.length} grupos de opções`}
                        </div>
                      )}
                    </div>
                    <span className="text-xs font-bold text-[#E6007A] group-hover:underline">
                      Ver detalhes
                    </span>
                  </div>
                </motion.button>
              )
            })}
          </div>
        )}

        {/* Faixa Multi-Loja: QR Code + Peça pelo Glovo */}
        <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-[#FBF5FC] via-white to-[#F6FDE9] border border-[#E6CBE9] flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 text-left">
          <div className="border-l-4 border-[#84CC16] pl-4">
            <div className="text-sm font-black text-[#1A0A1C]">{sc.bannerTitle}</div>
            <div className="text-xs text-[#5C4A5E] mt-0.5">{sc.bannerSubtitle}</div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {config.delivery.showInShowcase !== false && config.delivery.glovoUrl && (
              <a
                href={config.delivery.glovoUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{ backgroundColor: '#FFC244' }}
                className="h-10 pl-1.5 pr-4 rounded-xl bg-[#FFC244] hover:bg-[#FFB724] text-[#1A0A1C] text-xs font-black inline-flex items-center gap-2 shadow-sm transition hover:scale-[1.02]"
              >
                <img
                  src={config.delivery.glovoImageUrl || '/images/official/glovo_badge.png'}
                  alt="Glovo"
                  className="h-7 w-7 rounded-lg object-cover"
                />
                <span>{config.delivery.glovoLabel || 'Peça pelo Glovo'}</span>
              </a>
            )}

            {sc.showFullMenuButton !== false && (
              <a
                href={digitalMenuHref}
                target="_blank"
                rel="noopener noreferrer"
                className="h-10 px-5 rounded-xl bg-[#7B1F82] hover:bg-[#591360] text-white text-xs font-bold inline-flex items-center transition"
              >
                Abrir Ementa Completa
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Modal de Detalhes do Produto com Opcionais Reais do Banco */}
      <Dialog open={!!detailProduct} onOpenChange={(open) => !open && setDetailProduct(null)}>
        <DialogContent className="bg-white text-[#1A0A1C] border border-[#E6CBE9] max-w-lg max-h-[85vh] overflow-y-auto rounded-3xl">
          {detailProduct && (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl font-black text-[#1A0A1C] font-['Outfit'] text-left pr-6">
                  {detailProduct.name}
                </DialogTitle>
              </DialogHeader>

              <div className="space-y-4">
                <div className="relative h-56 w-full rounded-2xl overflow-hidden bg-[#FBF5FC] border border-[#E6CBE9]">
                  {detailProduct.videoUrl ? (
                    <video
                      src={detailProduct.videoUrl}
                      poster={detailProduct.image || detailProduct.videoPoster || undefined}
                      autoPlay
                      muted
                      loop
                      playsInline
                      className="h-full w-full object-cover"
                    />
                  ) : detailProduct.image || detailProduct.videoPoster ? (
                    <img
                      src={detailProduct.image || detailProduct.videoPoster || ''}
                      alt={detailProduct.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center bg-[#FBF5FC]">
                      <span className="text-xs font-bold text-[#7B1F82]/60 uppercase">
                        Açaí da Rose
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="text-2xl font-black text-[#7B1F82] font-['Outfit'] tabular-nums">
                    {formatCurrency(Number(detailProduct.precoBase || 0))}
                  </div>
                  {formatWeight(detailProduct.weightGrams) && (
                    <span className="px-3 py-1 rounded-full bg-[#F6FDE9] border border-[#D7F2A6] text-[#4A801B] text-xs font-bold">
                      {formatWeight(detailProduct.weightGrams)}
                    </span>
                  )}
                </div>

                {detailProduct.description && (
                  <p className="text-sm text-[#5C4A5E] leading-relaxed">
                    {detailProduct.description}
                  </p>
                )}

                {selectedTenant && getActiveVacationNotice(selectedTenant.openingHours) && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-xs font-medium">
                    {getActiveVacationNotice(selectedTenant.openingHours)?.message}
                  </div>
                )}

                {sortedDetailGroups.length > 0 && (
                  <div className="space-y-3 pt-2 border-t border-[#E6CBE9]">
                    <h4 className="text-xs font-black uppercase tracking-wider text-[#E6007A]">
                      Opções & Acompanhamentos Disponíveis
                    </h4>
                    {sortedDetailGroups.map((group: any, gIdx: number) => {
                      const activeOptions = (group.options || []).filter(
                        (o: any) =>
                          o.active !== false &&
                          !hiddenOptNameSet.has(String(o.name || '').toLowerCase())
                      )
                      if (activeOptions.length === 0) return null
                      return (
                        <div
                          key={group.id || gIdx}
                          className="p-3.5 rounded-2xl bg-[#FBF5FC] border border-[#E6CBE9] space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-[#1A0A1C]">{group.name}</span>
                            {group.maxQty && group.maxQty >= 999 ? (
                              <span className="text-[11px] font-bold text-[#4A801B]">Livre</span>
                            ) : group.maxQty ? (
                              <span className="text-[11px] font-semibold text-[#5C4A5E]">
                                Até {group.maxQty} incluído{group.maxQty > 1 ? 's' : ''}
                              </span>
                            ) : null}
                          </div>
                          {group.subtitle && (
                            <p className="text-xs text-[#5C4A5E]">{group.subtitle}</p>
                          )}
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {activeOptions.map((opt: any, oIdx: number) => {
                              const extra = Number(opt.price || 0)
                              return (
                                <span
                                  key={opt.id || oIdx}
                                  className="px-2.5 py-1 rounded-lg bg-white border border-[#E6CBE9] text-xs font-medium text-[#1A0A1C]"
                                >
                                  {opt.name}
                                  {extra > 0 && (
                                    <span className="text-[#E6007A] font-bold ml-1">
                                      +{formatCurrency(extra)}
                                    </span>
                                  )}
                                </span>
                              )
                            })}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  )
}
