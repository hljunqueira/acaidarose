'use client'

import React, { useMemo, useState, useEffect } from 'react'
import { CatalogData, ProductContainer } from '@/types'
import { formatCurrency } from '@/lib/i18n/formatters'
import { useLanguageStore } from '@/lib/stores/languageStore'
import { getLocalizedField } from '@/lib/i18n/localization'
import { isProductTimeAvailable } from '@/components/menu/CustomerMenuHome'
import { Plus, Check, Search, X, SlidersHorizontal } from 'lucide-react'

interface CartQuickAddViewProps {
  catalog: CatalogData
  onQuickAdd: (product: ProductContainer) => void
  onCustomizeProduct: (product: ProductContainer) => void
}

function productNeedsCustomization(product: ProductContainer): boolean {
  const isAcaiContainer =
    product.productType === 'CONTAINER' ||
    (product.weightGrams !== null &&
      product.weightGrams !== undefined &&
      Number(product.weightGrams) > 0)

  const hasActiveOptions =
    Array.isArray(product.optionGroups) &&
    product.optionGroups.some(
      (g: any) =>
        g.active !== false &&
        Array.isArray(g.options) &&
        g.options.some((o: any) => o.active !== false)
    )

  return isAcaiContainer || hasActiveOptions
}

export default function CartQuickAddView({
  catalog,
  onQuickAdd,
  onCustomizeProduct,
}: CartQuickAddViewProps) {
  const { language } = useLanguageStore()
  const isEn = language === 'en'
  const isEs = language === 'es'

  const menus = useMemo(() => {
    return (catalog.menus || [])
      .filter((m) => m.active !== false)
      .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0))
  }, [catalog.menus])

  const [selectedMenuId, setSelectedMenuId] = useState<string>('')
  const [searchQuery, setSearchQuery] = useState('')
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null)

  useEffect(() => {
    if (menus.length > 0 && !menus.some((m) => m.id === selectedMenuId)) {
      setSelectedMenuId(menus[0].id)
    }
  }, [menus, selectedMenuId])

  const availableProducts = useMemo(() => {
    return (catalog.containers || [])
      .filter(
        (c) =>
          c.active !== false &&
          !c.isCategoryPaused &&
          c.isAvailableInStore !== false &&
          isProductTimeAvailable(c.availableHours)
      )
      .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0))
  }, [catalog.containers])

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (q) {
      return availableProducts.filter((p) => {
        const name = (getLocalizedField(p, 'name', language) || p.name || '').toLowerCase()
        const desc = (getLocalizedField(p, 'description', language) || p.description || '').toLowerCase()
        const cat = (p.categoryName || '').toLowerCase()
        return name.includes(q) || desc.includes(q) || cat.includes(q)
      })
    }
    if (!selectedMenuId) return availableProducts
    return availableProducts.filter((p) => p.menuId === selectedMenuId)
  }, [availableProducts, selectedMenuId, searchQuery, language])

  const handleQuickAddClick = (product: ProductContainer) => {
    onQuickAdd(product)
    setRecentlyAddedId(product.id)
    setTimeout(() => {
      setRecentlyAddedId((prev) => (prev === product.id ? null : prev))
    }, 900)
  }

  return (
    <div className="space-y-3.5 text-left">
      {/* Busca rápida */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-purple-400 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={
            isEn
              ? 'Search menu... (e.g. Water, Milk-Shake, Copo...)'
              : isEs
              ? 'Buscar en la carta... (ej: Agua, Milk-Shake...)'
              : 'Pesquisar na ementa... (ex: Água, Sumo, Copo...)'
          }
          className="w-full h-10 pl-10 pr-9 rounded-xl bg-purple-50/70 dark:bg-white/5 border border-purple-200/80 dark:border-white/15 text-base sm:text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-purple-300/50 focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label={isEn ? 'Clear search' : isEs ? 'Limpiar búsqueda' : 'Limpar pesquisa'}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 h-6 w-6 rounded-full bg-purple-100 dark:bg-white/10 text-purple-700 dark:text-purple-200 flex items-center justify-center cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Abas dos menus (ocultas durante pesquisa global) */}
      {!searchQuery.trim() && menus.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {menus.map((m) => {
            const label = getLocalizedField(m, 'name', language) || m.name
            const isSelected = selectedMenuId === m.id
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMenuId(m.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                  isSelected
                    ? 'bg-purple-900 text-white dark:bg-fuchsia-600 shadow-xs'
                    : 'bg-purple-50 dark:bg-white/5 text-slate-700 dark:text-purple-200 border border-purple-200/70 dark:border-white/10 hover:bg-purple-100 dark:hover:bg-white/10'
                }`}
              >
                {label}
              </button>
            )
          })}
        </div>
      )}

      {/* Lista de produtos */}
      {filteredProducts.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-500 dark:text-purple-300/60 bg-purple-50/50 dark:bg-white/5 rounded-2xl border border-purple-100 dark:border-white/10">
          {isEn
            ? 'No items available in this section.'
            : isEs
            ? 'No hay artículos disponibles en esta sección.'
            : 'Nenhum item disponível nesta secção.'}
        </div>
      ) : (
        <div className="space-y-2">
          {filteredProducts.map((product) => {
            const name = getLocalizedField(product, 'name', language) || product.name
            const hasVideo = Boolean(product.videoUrl)
            const thumb = product.image || product.videoPoster || ''
            const needsCustom = productNeedsCustomization(product)
            const isJustAdded = recentlyAddedId === product.id

            return (
              <div
                key={product.id}
                className="p-2.5 rounded-2xl bg-purple-50/50 dark:bg-white/5 border border-purple-100 dark:border-white/10 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  {hasVideo ? (
                    <video
                      src={product.videoUrl!}
                      poster={thumb || undefined}
                      autoPlay
                      muted
                      loop
                      playsInline
                      preload="metadata"
                      className="h-12 w-12 rounded-xl object-cover shrink-0 border border-purple-100 dark:border-white/10 bg-purple-100/50 dark:bg-purple-950/40"
                    />
                  ) : thumb ? (
                    <img
                      src={thumb}
                      alt={name}
                      className="h-12 w-12 rounded-xl object-cover shrink-0 border border-purple-100 dark:border-white/10 bg-purple-100/50 dark:bg-purple-950/40"
                    />
                  ) : null}
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                      {name}
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-xs font-mono font-bold text-fuchsia-600 dark:text-pink-300">
                        {formatCurrency(product.precoBase)}
                      </span>
                      {product.weightGrams ? (
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-purple-300/70">
                          · {product.weightGrams}g
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                {needsCustom ? (
                  <button
                    type="button"
                    onClick={() => onCustomizeProduct(product)}
                    className="h-9 px-3 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-900 dark:bg-white/10 dark:hover:bg-white/20 dark:text-white text-[11px] font-bold flex items-center gap-1.5 shrink-0 transition cursor-pointer"
                  >
                    <SlidersHorizontal className="h-3 w-3" />
                    <span>{isEn ? 'Customize' : isEs ? 'Personalizar' : 'Personalizar'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleQuickAddClick(product)}
                    className={`h-9 px-3 rounded-xl text-[11px] font-bold flex items-center gap-1 shrink-0 transition cursor-pointer ${
                      isJustAdded
                        ? 'bg-emerald-600 text-white'
                        : 'bg-gradient-to-r from-fuchsia-600 to-purple-700 hover:from-fuchsia-500 hover:to-purple-600 text-white shadow-xs'
                    }`}
                  >
                    {isJustAdded ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>{isEn ? 'Added' : isEs ? 'Añadido' : 'Adicionado'}</span>
                      </>
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5" />
                        <span>{isEn ? 'Add' : isEs ? 'Añadir' : 'Adicionar'}</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
