'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { Tenant } from '@/types'
import {
  DEFAULT_SITE_CONFIG,
  SiteConfig,
  SiteTimelineEvent,
} from '@/types/siteConfig'
import LandingHeader from '@/components/landing/LandingHeader'
import LandingFooter from '@/components/landing/LandingFooter'
import TimelineRenderer from '@/components/landing/TimelineRenderer'
import { subscribeSiteConfigSync } from '@/lib/utils/siteSync'

export default function TrajetoriaPage() {
  const [config, setConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG)
  const [events, setEvents] = useState<SiteTimelineEvent[]>([])
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('dark')
      document.body.classList.remove('dark')
    }
  }, [])

  useEffect(() => {
    let active = true
    const load = () => {
      Promise.all([
        fetch(`/api/site-config?_t=${Date.now()}`, { cache: 'no-store' }).then((r) => r.json()).catch(() => null),
        fetch(`/api/tenants?_t=${Date.now()}`, { cache: 'no-store' }).then((r) => r.json()).catch(() => null),
      ])
        .then(([siteData, tenantsData]) => {
          if (!active) return
          if (siteData?.config) setConfig(siteData.config)
          if (Array.isArray(siteData?.timelineEvents)) setEvents(siteData.timelineEvents)
          if (Array.isArray(tenantsData?.tenants)) setTenants(tenantsData.tenants)
        })
        .finally(() => {
          if (active) setLoading(false)
        })
    }

    load()
    const unsubscribe = subscribeSiteConfigSync(() => {
      if (active) load()
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  const headingFont = config.header?.headingFont || 'Outfit'

  return (
    <div
      style={{ backgroundColor: config.colors.timelineBg || '#FFFFFF' }}
      className="acai-public-site min-h-screen text-[#1A0A1C] flex flex-col selection:bg-[#7B1F82] selection:text-white"
    >
      <style>{`.acai-public-site h1, .acai-public-site h2, .acai-public-site h3 { font-family: '${headingFont}', 'Outfit', sans-serif; }`}</style>
      <LandingHeader config={config} />

      <main className="flex-1 py-12 sm:py-16">
        <div className="max-w-[1360px] mx-auto px-6 sm:px-12 lg:px-16 space-y-10">
          {/* Topo + Voltar */}
          <div className="space-y-4 text-left border-b border-[#E6CBE9] pb-8">
            <Link
              href="/site"
              className="inline-flex items-center gap-2 text-xs font-bold text-[#7B1F82] hover:text-[#E6007A] px-3.5 py-2 rounded-xl bg-[#FBF5FC] border border-[#E6CBE9] transition"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Voltar ao Site</span>
            </Link>

            <div className="space-y-2 pt-2">
              <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#E6007A]">
                {config.timeline.eyebrow}
              </span>
              <h1 className="text-3xl sm:text-5xl font-black text-[#1A0A1C] tracking-tight font-['Outfit']">
                {config.timeline.title}
              </h1>
              <p className="text-sm sm:text-base text-[#5C4A5E] max-w-2xl leading-relaxed">
                {config.timeline.subtitle}
              </p>
            </div>
          </div>

          {loading ? (
            <div className="space-y-4">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-44 rounded-3xl bg-[#FBF5FC] border border-[#E6CBE9] animate-pulse"
                />
              ))}
            </div>
          ) : (
            <TimelineRenderer events={events} layout={config.timeline.layout} />
          )}
        </div>
      </main>

      <LandingFooter tenants={tenants} config={config} />
    </div>
  )
}
