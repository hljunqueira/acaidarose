'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { CatalogData } from '@/types'
import { SiteConfig } from '@/types/siteConfig'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

interface SiteCatalogVisibilityEditorProps {
  config: SiteConfig
  onChangeConfig: (next: SiteConfig) => void
}

export default function SiteCatalogVisibilityEditor({
  config,
  onChangeConfig,
}: SiteCatalogVisibilityEditorProps) {
  const [catalog, setCatalog] = useState<CatalogData>({
    menus: [],
    categories: [],
    containers: [],
    bases: [],
    toppings: [],
  })
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selectedMenuId, setSelectedMenuId] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    fetch('/api/products', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (!active) return
        const menus = Array.isArray(data?.menus) ? data.menus : []
        setCatalog({
          menus,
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

  const sc = config.showcase
  const hiddenMenuSet = new Set(sc.hiddenMenuIds || [])
  const hiddenProductSet = new Set(sc.hiddenProductIds || [])
  const hiddenGroupSet = new Set(sc.hiddenOptionGroupIds || [])
  const hiddenOptNameSet = new Set((sc.hiddenOptionNames || []).map((n) => n.toLowerCase()))

  const toggleInArray = (list: string[], id: string): string[] =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id]

  const categoryMenuMap = useMemo(() => {
    const map = new Map<string, string>()
    for (const cat of catalog.categories || []) {
      if (cat.id && cat.menuId) {
        map.set(cat.id, cat.menuId)
      }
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

  const activeProductsAll = useMemo(
    () =>
      (catalog.containers || [])
        .filter((p) => p.active !== false)
        .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)),
    [catalog.containers]
  )

  const productsCountByMenu = useMemo(() => {
    const counts = new Map<string, number>()
    for (const p of activeProductsAll) {
      const mid = getProductMenuId(p)
      if (mid) {
        counts.set(mid, (counts.get(mid) || 0) + 1)
      }
    }
    return counts
  }, [activeProductsAll, categoryMenuMap])

  const productsInSelectedMenu = useMemo(() => {
    if (!selectedMenuId) return activeProductsAll
    return activeProductsAll.filter((p) => getProductMenuId(p) === selectedMenuId)
  }, [activeProductsAll, selectedMenuId, categoryMenuMap])

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return productsInSelectedMenu
    return productsInSelectedMenu.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.categoryName || '').toLowerCase().includes(q)
    )
  }, [productsInSelectedMenu, search])

  const allOptionGroups = useMemo(() => {
    const map = new Map<string, { key: string; name: string; options: string[] }>()
    for (const c of productsInSelectedMenu) {
      for (const g of c.optionGroups || []) {
        const key = g.id || g.name
        if (!key) continue
        const existing = map.get(key)
        const optNames = (g.options || []).map((o: any) => o.name).filter(Boolean)
        if (!existing) {
          map.set(key, { key, name: g.name, options: Array.from(new Set(optNames)) })
        } else {
          existing.options = Array.from(new Set([...existing.options, ...optNames]))
        }
      }
    }
    return Array.from(map.values())
  }, [productsInSelectedMenu])

  const selectedMenuObj = useMemo(
    () => (catalog.menus || []).find((m) => m.id === selectedMenuId) || null,
    [catalog.menus, selectedMenuId]
  )

  const setVisibilityForFilteredProducts = (visible: boolean) => {
    const targetIds = new Set(productsInSelectedMenu.map((p) => p.id))
    const currentHidden = new Set(sc.hiddenProductIds || [])
    if (visible) {
      targetIds.forEach((id) => currentHidden.delete(id))
    } else {
      targetIds.forEach((id) => currentHidden.add(id))
    }
    onChangeConfig({
      ...config,
      showcase: {
        ...sc,
        hiddenProductIds: Array.from(currentHidden),
      },
    })
  }

  if (loading) {
    return (
      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 text-xs text-slate-500">
        A carregar menus, produtos e opcionais do cardápio...
      </div>
    )
  }

  return (
    <div className="space-y-5 border-t border-purple-100 dark:border-white/10 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-black uppercase tracking-wider text-purple-700 dark:text-pink-300">
            Controle Granular: Menus, Produtos & Opcionais no Site
          </div>
          <div className="text-[11px] text-slate-500 dark:text-purple-200/70">
            Desmarcar aqui oculta apenas no site público (não afeta PDV nem QR Code das lojas)
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() =>
            onChangeConfig({
              ...config,
              showcase: {
                ...sc,
                hiddenMenuIds: [],
                hiddenProductIds: [],
                hiddenOptionGroupIds: [],
                hiddenOptionNames: [],
              },
            })
          }
          className="h-7 text-[11px] font-bold rounded-xl cursor-pointer"
        >
          Exibir Tudo
        </Button>
      </div>

      {/* 1. Menus Visíveis */}
      {(catalog.menus || []).length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-slate-800 dark:text-white">
              Menus Visíveis no Site
            </div>
            <span className="text-[11px] text-slate-500 dark:text-purple-200/70">
              Clique no nome do menu para ver apenas os produtos e opcionais dele
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedMenuId(null)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                selectedMenuId === null
                  ? 'bg-[#7B1F82] text-white border-[#7B1F82] shadow-sm'
                  : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-700 dark:text-purple-100 hover:border-purple-300'
              }`}
            >
              Todos ({activeProductsAll.length})
            </button>

            {(catalog.menus || []).map((m) => {
              const visible = !hiddenMenuSet.has(m.id)
              const isSelected = selectedMenuId === m.id
              const count = productsCountByMenu.get(m.id) || 0
              return (
                <div
                  key={m.id}
                  onClick={() => setSelectedMenuId(isSelected ? null : m.id)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer transition select-none ${
                    isSelected
                      ? 'bg-[#7B1F82] text-white border-[#7B1F82] ring-2 ring-[#E6007A]/30 shadow-sm'
                      : visible
                        ? 'bg-purple-50 dark:bg-purple-900/30 border-purple-300 text-purple-950 dark:text-white hover:border-[#7B1F82]'
                        : 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-400 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={visible}
                    title={visible ? 'Menu visível no site (desmarque para ocultar)' : 'Menu oculto no site (marque para exibir)'}
                    onClick={(e) => e.stopPropagation()}
                    onChange={() =>
                      onChangeConfig({
                        ...config,
                        showcase: {
                          ...sc,
                          hiddenMenuIds: toggleInArray(sc.hiddenMenuIds || [], m.id),
                        },
                      })
                    }
                    className="h-3.5 w-3.5 accent-[#E6007A] cursor-pointer"
                  />
                  <span className={!visible && !isSelected ? 'line-through' : ''}>
                    {m.name}
                  </span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-black/5 dark:bg-white/10 text-slate-600 dark:text-purple-200'
                    }`}
                  >
                    {count}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* 2. Produtos Visíveis */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="text-xs font-bold text-slate-800 dark:text-white">
              {selectedMenuObj
                ? `Produtos de ${selectedMenuObj.name}`
                : 'Produtos Visíveis'}{' '}
              ({filteredProducts.filter((p) => !hiddenProductSet.has(p.id)).length}/{filteredProducts.length})
            </div>
            {productsInSelectedMenu.length > 0 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setVisibilityForFilteredProducts(true)}
                  className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-purple-50 text-[#7B1F82] hover:bg-purple-100 cursor-pointer"
                >
                  Marcar todos
                </button>
                <button
                  type="button"
                  onClick={() => setVisibilityForFilteredProducts(false)}
                  className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
                >
                  Ocultar todos
                </button>
              </div>
            )}
          </div>
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar produto..."
            className="h-7 w-44 text-xs rounded-xl"
          />
        </div>
        <div className="max-h-52 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-2.5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10">
          {filteredProducts.length === 0 ? (
            <div className="col-span-full py-4 text-center text-xs text-slate-500">
              Nenhum produto encontrado{selectedMenuObj ? ` no menu ${selectedMenuObj.name}` : ''}.
            </div>
          ) : (
            filteredProducts.map((p) => {
              const visible = !hiddenProductSet.has(p.id)
              return (
                <label
                  key={p.id}
                  className={`px-2.5 py-1.5 rounded-xl text-xs flex items-center gap-2 cursor-pointer ${
                    visible
                      ? 'bg-white dark:bg-white/10 text-slate-800 dark:text-white font-semibold'
                      : 'text-slate-400 line-through'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={visible}
                    onChange={() =>
                      onChangeConfig({
                        ...config,
                        showcase: {
                          ...sc,
                          hiddenProductIds: toggleInArray(sc.hiddenProductIds || [], p.id),
                        },
                      })
                    }
                    className="h-3.5 w-3.5 accent-[#7B1F82] shrink-0"
                  />
                  <span className="truncate">{p.name}</span>
                  {p.categoryName && (
                    <span className="ml-auto text-[10px] font-medium text-slate-400 shrink-0">
                      {p.categoryName}
                    </span>
                  )}
                </label>
              )
            })
          )}
        </div>
      </div>

      {/* 3. Grupos de Opcionais & Itens */}
      <div className="space-y-2">
        <div className="text-xs font-bold text-slate-800 dark:text-white">
          {selectedMenuObj
            ? `Opcionais & Acompanhamentos de ${selectedMenuObj.name}`
            : 'Grupos de Opcionais & Acompanhamentos no Modal de Detalhes'}
        </div>
        {allOptionGroups.length === 0 ? (
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-500">
            Nenhum grupo de opcionais vinculado aos produtos{selectedMenuObj ? ` de ${selectedMenuObj.name}` : ''}.
          </div>
        ) : (
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {allOptionGroups.map((grp) => {
              const groupVisible = !hiddenGroupSet.has(grp.key)
              return (
                <div
                  key={grp.key}
                  className="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-2"
                >
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white cursor-pointer">
                    <input
                      type="checkbox"
                      checked={groupVisible}
                      onChange={() =>
                        onChangeConfig({
                          ...config,
                          showcase: {
                            ...sc,
                            hiddenOptionGroupIds: toggleInArray(
                              sc.hiddenOptionGroupIds || [],
                              grp.key
                            ),
                          },
                        })
                      }
                      className="h-3.5 w-3.5 accent-[#7B1F82]"
                    />
                    <span className={!groupVisible ? 'line-through text-slate-400' : ''}>
                      {grp.name}
                    </span>
                  </label>

                  {groupVisible && grp.options.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pl-5">
                      {grp.options.map((optName) => {
                        const optVisible = !hiddenOptNameSet.has(optName.toLowerCase())
                        return (
                          <button
                            key={optName}
                            type="button"
                            onClick={() =>
                              onChangeConfig({
                                ...config,
                                showcase: {
                                  ...sc,
                                  hiddenOptionNames: toggleInArray(
                                    sc.hiddenOptionNames || [],
                                    optName
                                  ),
                                },
                              })
                            }
                            className={`px-2 py-0.5 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
                              optVisible
                                ? 'bg-white dark:bg-white/10 border-purple-200 dark:border-white/15 text-slate-800 dark:text-white'
                                : 'bg-slate-100 dark:bg-black/20 border-transparent text-slate-400 line-through'
                            }`}
                          >
                            {optName}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
