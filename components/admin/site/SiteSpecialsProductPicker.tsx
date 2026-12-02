'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { CatalogData } from '@/types'
import { SiteConfig } from '@/types/siteConfig'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { ArrowUp, ArrowDown, X } from 'lucide-react'
import { formatCurrency } from '@/lib/i18n/formatters'

interface SiteSpecialsProductPickerProps {
  config: SiteConfig
  onChangeConfig: (next: SiteConfig) => void
}

export default function SiteSpecialsProductPicker({
  config,
  onChangeConfig,
}: SiteSpecialsProductPickerProps) {
  const [catalog, setCatalog] = useState<CatalogData>({
    menus: [],
    categories: [],
    containers: [],
    bases: [],
    toppings: [],
  })
  const [loading, setLoading] = useState(true)
  const [selectedMenuId, setSelectedMenuId] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  useEffect(() => {
    let active = true
    fetch('/api/products', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (!active) return
        setCatalog({
          menus: Array.isArray(data?.menus) ? data.menus : [],
          categories: Array.isArray(data?.categories) ? data.categories : [],
          containers: Array.isArray(data?.containers) ? data.containers : [],
          bases: Array.isArray(data?.bases) ? data.bases : [],
          toppings: Array.isArray(data?.toppings) ? data.toppings : [],
        })
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const selectedIds = config.specials.productIds || []
  const selectedSet = new Set(selectedIds)

  const categoryMenuMap = useMemo(() => {
    const map = new Map<string, string>()
    for (const cat of catalog.categories || []) {
      if (cat.id && cat.menuId) map.set(cat.id, cat.menuId)
    }
    return map
  }, [catalog.categories])

  const getProductMenuId = (p: any): string | null => {
    if (p.menuId) return p.menuId
    if (p.categoryId && categoryMenuMap.has(p.categoryId)) {
      return categoryMenuMap.get(p.categoryId) || null
    }
    return null
  }

  const activeProducts = useMemo(
    () =>
      (catalog.containers || [])
        .filter((p) => p.active !== false)
        .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)),
    [catalog.containers]
  )

  const byId = useMemo(() => new Map(activeProducts.map((p) => [p.id, p])), [activeProducts])

  const selectedProducts = useMemo(
    () =>
      selectedIds
        .map((id) => byId.get(id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [selectedIds, byId]
  )

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase()
    return activeProducts.filter((p) => {
      if (selectedMenuId && getProductMenuId(p) !== selectedMenuId) return false
      if (!q) return true
      return (
        p.name.toLowerCase().includes(q) ||
        (p.categoryName || '').toLowerCase().includes(q)
      )
    })
  }, [activeProducts, selectedMenuId, search, categoryMenuMap])

  const updateProductIds = (nextIds: string[]) => {
    onChangeConfig({
      ...config,
      specials: {
        ...config.specials,
        productIds: nextIds,
      },
    })
  }

  const toggleProduct = (id: string) => {
    if (selectedSet.has(id)) {
      updateProductIds(selectedIds.filter((x) => x !== id))
    } else {
      updateProductIds([...selectedIds, id])
    }
  }

  const moveSelected = (idx: number, dir: -1 | 1) => {
    const target = idx + dir
    if (target < 0 || target >= selectedIds.length) return
    const copy = [...selectedIds]
    const tmp = copy[idx]
    copy[idx] = copy[target]
    copy[target] = tmp
    updateProductIds(copy)
  }

  if (loading) {
    return (
      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 text-xs text-slate-500">
        A carregar produtos do cardápio...
      </div>
    )
  }

  return (
    <div className="space-y-4 border-t border-purple-100 dark:border-white/10 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-black uppercase tracking-wider text-purple-700 dark:text-pink-300">
            Produtos Exibidos em Especialidades da Casa
          </div>
          <div className="text-[11px] text-slate-500 dark:text-purple-200/70">
            Escolha exatamente quais produtos aparecem nesta seção e a ordem. Se ficar vazio, o site escolhe 4 itens automaticamente.
          </div>
        </div>
        {selectedIds.length > 0 && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => updateProductIds([])}
            className="h-7 text-[11px] font-bold rounded-xl cursor-pointer"
          >
            Limpar Seleção ({selectedIds.length})
          </Button>
        )}
      </div>

      {/* Selecionados (com ordenação) */}
      {selectedProducts.length > 0 && (
        <div className="space-y-2 p-3 rounded-2xl bg-purple-50/70 dark:bg-purple-900/20 border border-purple-200 dark:border-white/10">
          <div className="text-[11px] font-bold text-purple-900 dark:text-purple-100">
            Selecionados ({selectedProducts.length}) — ordem de exibição no site:
          </div>
          <div className="space-y-1.5">
            {selectedProducts.map((p, idx) => {
              const thumb = p.image || p.videoPoster || null
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white dark:bg-white/10 border border-purple-100 dark:border-white/10"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-[10px] font-black text-[#E6007A] w-4 text-center shrink-0">
                      #{idx + 1}
                    </span>
                    <div className="h-8 w-8 rounded-lg overflow-hidden bg-purple-50 border border-purple-100 shrink-0 flex items-center justify-center">
                      {thumb ? (
                        <img src={thumb} alt={p.name} className="h-full w-full object-cover" />
                      ) : (
                        <span className="text-[8px] font-bold text-purple-400">SEM FOTO</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {p.name}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {p.categoryName ? `${p.categoryName} · ` : ''}
                        {formatCurrency(Number(p.precoBase || 0))}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveSelected(idx, -1)}
                      className="p-1 rounded hover:bg-purple-100 disabled:opacity-30 cursor-pointer"
                      title="Subir"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === selectedProducts.length - 1}
                      onClick={() => moveSelected(idx, 1)}
                      className="p-1 rounded hover:bg-purple-100 disabled:opacity-30 cursor-pointer"
                      title="Descer"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleProduct(p.id)}
                      className="p-1 rounded text-red-500 hover:bg-red-50 cursor-pointer"
                      title="Remover"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Filtro por Menu + Busca */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedMenuId(null)}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                selectedMenuId === null
                  ? 'bg-[#7B1F82] text-white border-[#7B1F82]'
                  : 'bg-white dark:bg-white/5 border-slate-200 text-slate-600 hover:border-purple-300'
              }`}
            >
              Todos
            </button>
            {(catalog.menus || []).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMenuId(selectedMenuId === m.id ? null : m.id)}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                  selectedMenuId === m.id
                    ? 'bg-[#7B1F82] text-white border-[#7B1F82]'
                    : 'bg-white dark:bg-white/5 border-slate-200 text-slate-600 hover:border-purple-300'
                }`}
              >
                {m.name}
              </button>
            ))}
          </div>
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar produto..."
            className="h-7 w-44 text-xs rounded-xl"
          />
        </div>

        {/* Lista de Produtos para Escolher */}
        <div className="max-h-60 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-2.5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10">
          {filteredProducts.length === 0 ? (
            <div className="col-span-full py-4 text-center text-xs text-slate-500">
              Nenhum produto encontrado.
            </div>
          ) : (
            filteredProducts.map((p) => {
              const checked = selectedSet.has(p.id)
              const thumb = p.image || p.videoPoster || null
              return (
                <label
                  key={p.id}
                  className={`px-2.5 py-2 rounded-xl text-xs flex items-center gap-2.5 cursor-pointer border transition ${
                    checked
                      ? 'bg-purple-50 dark:bg-purple-900/30 border-[#7B1F82] text-purple-950 dark:text-white font-bold'
                      : 'bg-white dark:bg-white/10 border-transparent hover:border-purple-200 text-slate-800 dark:text-white'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleProduct(p.id)}
                    className="h-3.5 w-3.5 accent-[#7B1F82] shrink-0"
                  />
                  <div className="h-8 w-8 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center">
                    {thumb ? (
                      <img src={thumb} alt={p.name} className="h-full w-full object-cover" />
                    ) : (
                      <span className="text-[7px] font-bold text-slate-400 text-center leading-tight">
                        SEM FOTO
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{p.name}</div>
                    <div className="text-[10px] text-slate-400 font-normal truncate">
                      {p.categoryName ? `${p.categoryName} · ` : ''}
                      {formatCurrency(Number(p.precoBase || 0))}
                    </div>
                  </div>
                </label>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}
