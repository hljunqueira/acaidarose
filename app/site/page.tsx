'use client'

import React, { useEffect, useState, useCallback, useMemo } from 'react'
import { Toaster } from 'sonner'
import { CatalogData, Tenant } from '@/types'
import {
  DEFAULT_SITE_CONFIG,
  SiteConfig,
  SiteCustomSection,
} from '@/types/siteConfig'
import { getActiveVacationNotice } from '@/lib/utils/storeVacation'
import { getDisplayStoreLocation } from '@/lib/stores/franchiseStore'
import { subscribeSiteConfigSync } from '@/lib/utils/siteSync'

import LandingHeader from '@/components/landing/LandingHeader'
import LandingHero from '@/components/landing/LandingHero'
import LandingShowcase from '@/components/landing/LandingShowcase'
import LandingAboutAcai from '@/components/landing/LandingAboutAcai'
import LandingSpecials from '@/components/landing/LandingSpecials'
import LandingQuality from '@/components/landing/LandingQuality'
import LandingFranchise from '@/components/landing/LandingFranchise'
import LandingLocation from '@/components/landing/LandingLocation'
import LandingFooter from '@/components/landing/LandingFooter'
import LandingCustomSection from '@/components/landing/LandingCustomSection'

export default function InstitutionalSitePage() {
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG)
  const [customSections, setCustomSections] = useState<SiteCustomSection[]>([])

  const [tenants, setTenants] = useState<Tenant[]>([])
  const [tenantsLoading, setTenantsLoading] = useState(true)
  const [selectedTenantId, setSelectedTenantId] = useState<string>('')

  const [catalog, setCatalog] = useState<CatalogData>({
    containers: [],
    bases: [],
    toppings: [],
    menus: [],
    categories: [],
  })
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState(false)

  // Força Modo Claro nesta página institucional
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('dark')
      document.body.classList.remove('dark')
    }
  }, [])

  // Recarrega configuração dinâmica do site sem cache
  const fetchSiteConfig = useCallback(async () => {
    try {
      const res = await fetch(`/api/site-config?_t=${Date.now()}`, { cache: 'no-store' })
      if (!res.ok) return
      const siteData = await res.json()
      if (siteData?.config) setSiteConfig(siteData.config)
      if (Array.isArray(siteData?.customSections)) {
        setCustomSections(siteData.customSections)
      }
    } catch {}
  }, [])

  // Carrega configuração dinâmica do site + lojas ativas e escuta publicações em tempo real
  useEffect(() => {
    let active = true
    setTenantsLoading(true)

    Promise.all([
      fetch(`/api/site-config?_t=${Date.now()}`, { cache: 'no-store' }).then((r) => r.json()).catch(() => null),
      fetch(`/api/tenants?_t=${Date.now()}`, { cache: 'no-store' }).then((r) => r.json()).catch(() => null),
    ])
      .then(([siteData, tenantsData]) => {
        if (!active) return
        if (siteData?.config) setSiteConfig(siteData.config)
        if (Array.isArray(siteData?.customSections)) {
          setCustomSections(siteData.customSections)
        }
        const list: Tenant[] = Array.isArray(tenantsData?.tenants)
          ? tenantsData.tenants.filter((t: Tenant) => t.active !== false)
          : []
        setTenants(list)
        if (list.length > 0) {
          const hq = list.find((t) => t.isHeadquarters) || list[0]
          setSelectedTenantId((prev) => prev || hq.id)
        }
      })
      .finally(() => {
        if (active) setTenantsLoading(false)
      })

    const unsubscribe = subscribeSiteConfigSync(() => {
      if (active) fetchSiteConfig()
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [fetchSiteConfig])

  // Carrega catálogo real da loja selecionada diretamente de /api/products
  const fetchCatalog = useCallback(async (tenantId?: string) => {
    setCatalogLoading(true)
    setCatalogError(false)
    try {
      const qs = tenantId ? `?loja=${encodeURIComponent(tenantId)}` : ''
      const res = await fetch(`/api/products${qs}`, { cache: 'no-store' })
      if (!res.ok) throw new Error('Falha ao carregar cardápio')
      const data = await res.json()
      setCatalog({
        containers: Array.isArray(data?.containers) ? data.containers : [],
        bases: Array.isArray(data?.bases) ? data.bases : [],
        toppings: Array.isArray(data?.toppings) ? data.toppings : [],
        menus: Array.isArray(data?.menus) ? data.menus : [],
        categories: Array.isArray(data?.categories) ? data.categories : [],
      })
    } catch {
      setCatalogError(true)
    } finally {
      setCatalogLoading(false)
    }
  }, [])

  useEffect(() => {
    if (selectedTenantId) {
      fetchCatalog(selectedTenantId)
    } else if (!tenantsLoading) {
      fetchCatalog()
    }
  }, [selectedTenantId, tenantsLoading, fetchCatalog])

  const selectedTenant = useMemo(
    () => tenants.find((t) => t.id === selectedTenantId) || tenants[0] || null,
    [tenants, selectedTenantId]
  )

  const vacationNotices = useMemo(() => {
    return tenants
      .map((t) => {
        const notice = getActiveVacationNotice(t.openingHours)
        if (!notice) return null
        return {
          tenant: t,
          locationName: getDisplayStoreLocation(t),
          notice,
        }
      })
      .filter(Boolean) as Array<{
      tenant: Tenant
      locationName: string
      notice: NonNullable<ReturnType<typeof getActiveVacationNotice>>
    }>
  }, [tenants])

  const openStoresNames = useMemo(() => {
    const vacationIds = new Set(vacationNotices.map((v) => v.tenant.id))
    return tenants
      .filter((t) => !vacationIds.has(t.id))
      .map((t) => getDisplayStoreLocation(t))
  }, [tenants, vacationNotices])

  // Monta a ordem final das seções (built-in + customSections não ordenadas ainda)
  const orderedKeys = useMemo(() => {
    const baseOrder = [...(siteConfig.sectionOrder || DEFAULT_SITE_CONFIG.sectionOrder)]
    const presentSet = new Set(baseOrder)
    const activeCustom = [...customSections]
      .filter((s) => s.isActive)
      .sort((a, b) => (a.displayOrder ?? 100) - (b.displayOrder ?? 100))

    for (const cs of activeCustom) {
      const key = `custom:${cs.id}`
      if (!presentSet.has(key)) {
        baseOrder.push(key)
        presentSet.add(key)
      }
    }
    return baseOrder
  }, [siteConfig.sectionOrder, customSections])

  const customById = useMemo(() => {
    const map = new Map<string, SiteCustomSection>()
    for (const s of customSections) map.set(s.id, s)
    return map
  }, [customSections])

  const renderSection = (key: string) => {
    if (key.startsWith('custom:')) {
      const id = key.slice('custom:'.length)
      const sec = customById.get(id)
      if (!sec || !sec.isActive) return null
      return <LandingCustomSection key={key} section={sec} />
    }

    if (siteConfig.sectionsEnabled[key] === false) return null

    switch (key) {
      case 'hero':
        return <LandingHero key="hero" config={siteConfig} />
      case 'showcase':
        return (
          <LandingShowcase
            key="showcase"
            config={siteConfig}
            catalog={catalog}
            loading={catalogLoading}
            error={catalogError}
            onRetry={() => fetchCatalog(selectedTenantId || undefined)}
            tenants={tenants}
            selectedTenantId={selectedTenantId}
            onSelectTenant={setSelectedTenantId}
          />
        )
      case 'about':
        return <LandingAboutAcai key="about" config={siteConfig} />
      case 'specials':
        return <LandingSpecials key="specials" config={siteConfig} catalog={catalog} loading={catalogLoading} />
      case 'quality':
        return <LandingQuality key="quality" config={siteConfig} />
      case 'franchise':
        return <LandingFranchise key="franchise" config={siteConfig} />
      case 'location':
        return (
          <LandingLocation
            key="location"
            config={siteConfig}
            tenants={tenants}
            loading={tenantsLoading}
            selectedTenantId={selectedTenantId}
            onSelectTenant={setSelectedTenantId}
            selectedTenant={selectedTenant}
          />
        )
      default:
        return null
    }
  }

  const headingFont = siteConfig.header?.headingFont || 'Outfit'

  return (
    <div className="acai-public-site min-h-screen bg-white text-[#1A0A1C] flex flex-col selection:bg-[#7B1F82] selection:text-white">
      <style>{`.acai-public-site h1, .acai-public-site h2, .acai-public-site h3 { font-family: '${headingFont}', 'Outfit', sans-serif; }`}</style>
      <Toaster position="top-center" richColors theme="light" />

      {/* Faixa Discreta de Aviso de Férias */}
      {vacationNotices.length > 0 && (
        <div className="bg-amber-50 border-b border-amber-200/90 text-amber-950 px-4 py-2.5 text-center">
          <div className="max-w-[1536px] mx-auto flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs sm:text-[13px]">
            {vacationNotices.map((v, idx) => (
              <span key={v.tenant.id} className="font-medium">
                {idx > 0 ? ' · ' : ''}
                Aviso: a unidade de <strong className="font-bold">{v.locationName}</strong> encontra-se em férias de{' '}
                <strong className="font-bold">
                  {v.notice.startFormatted} a {v.notice.endFormatted}
                </strong>
                .
              </span>
            ))}
            {openStoresNames.length > 0 && (
              <span className="text-amber-900/85">
                As unidades de <strong className="font-semibold">{openStoresNames.join(' e ')}</strong> funcionam normalmente.
              </span>
            )}
            <a
              href="#loja"
              className="underline font-bold text-[#7B1F82] hover:text-[#E6007A] ml-1"
            >
              Ver lojas
            </a>
          </div>
        </div>
      )}

      {/* 1. Header Oficial */}
      <LandingHeader config={siteConfig} />

      {/* 2. Seções Dinâmicas na Ordem Configurada */}
      <main className="flex-1">{orderedKeys.map((k) => renderSection(k))}</main>

      {/* 3. Rodapé Oficial */}
      {siteConfig.sectionsEnabled.footer !== false && (
        <LandingFooter tenants={tenants} config={siteConfig} />
      )}
    </div>
  )
}
