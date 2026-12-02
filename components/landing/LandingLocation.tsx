'use client'

import React from 'react'
import { Tenant } from '@/types'
import { DEFAULT_SITE_CONFIG, SiteConfig } from '@/types/siteConfig'
import { getDisplayStoreLocation } from '@/lib/stores/franchiseStore'
import { getActiveVacationNotice } from '@/lib/utils/storeVacation'
import { Badge } from '@/components/ui/badge'
import { MapPin, Phone, Clock, Instagram, Navigation, CalendarClock } from 'lucide-react'

interface LandingLocationProps {
  config?: SiteConfig
  tenants: Tenant[]
  loading?: boolean
  selectedTenantId: string
  onSelectTenant: (id: string) => void
  selectedTenant: Tenant | null
}

const DAY_LABELS: Array<{ key: string; label: string }> = [
  { key: 'seg', label: 'Segunda' },
  { key: 'ter', label: 'Terça' },
  { key: 'qua', label: 'Quarta' },
  { key: 'qui', label: 'Quinta' },
  { key: 'sex', label: 'Sexta' },
  { key: 'sab', label: 'Sábado' },
  { key: 'dom', label: 'Domingo' },
]

function formatScheduleLines(openingHours: any): Array<{ label: string; value: string }> {
  if (!openingHours || typeof openingHours !== 'object') return []
  const lines: Array<{ label: string; value: string }> = []
  for (const d of DAY_LABELS) {
    const info = openingHours[d.key]
    if (!info) continue
    lines.push({
      label: d.label,
      value: info.closed ? 'Fechado' : `${info.open || '13:00'} – ${info.close || '22:00'}`,
    })
  }
  return lines
}

export default function LandingLocation({
  config = DEFAULT_SITE_CONFIG,
  tenants,
  loading,
  selectedTenantId,
  onSelectTenant,
  selectedTenant,
}: LandingLocationProps) {
  const loc = config.location || DEFAULT_SITE_CONFIG.location
  const activeStore = selectedTenant || tenants[0] || null
  const locationName = activeStore ? getDisplayStoreLocation(activeStore) : 'Portugal'
  const vacationNotice = activeStore ? getActiveVacationNotice(activeStore.openingHours) : null
  const scheduleLines = activeStore ? formatScheduleLines(activeStore.openingHours) : []

  const fullAddress = activeStore
    ? [activeStore.address, activeStore.postalCode, activeStore.city || locationName, 'Portugal']
        .filter(Boolean)
        .join(', ')
    : ''

  const cleanPhone = (activeStore?.phone || '+351 911 050 264').trim()
  const whatsappDigits = cleanPhone.replace(/\D/g, '')
  const whatsappHref = whatsappDigits ? `https://wa.me/${whatsappDigits}` : 'https://wa.me/351911050264'
  const instagramHref = activeStore?.instagramUrl || 'https://instagram.com/acaidarose.pt'
  const mapsHref =
    activeStore?.googleMapsUrl ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `Açaí da Rose ${fullAddress || locationName}`
    )}`

  return (
    <section
      id="loja"
      style={{ backgroundColor: config.colors.locationBg || '#530053' }}
      className="text-white py-16 sm:py-20"
    >
      <div className="max-w-[1536px] mx-auto px-6 sm:px-12 lg:px-16 space-y-8">
        {/* Cabeçalho + Seletor de Unidades */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/15 pb-6">
          <div className="text-left">
            <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#96E01C]">
              {loc.eyebrow}
            </span>
            <h2 className="text-3xl sm:text-5xl font-black text-white tracking-tight mt-1 font-['Outfit']">
              {loc.title}
            </h2>
          </div>

          {tenants.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {tenants.map((t) => {
                const isSelected = t.id === (activeStore?.id || selectedTenantId)
                const shortName = getDisplayStoreLocation(t)
                const vac = getActiveVacationNotice(t.openingHours)
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSelectTenant(t.id)}
                    className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-2 border ${
                      isSelected
                        ? 'bg-white text-[#5A075C] border-white shadow-md'
                        : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
                    }`}
                  >
                    <span>{shortName}</span>
                    {t.isHeadquarters && (
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                          isSelected ? 'bg-[#84CC16] text-[#1A0A1C]' : 'bg-[#84CC16]/90 text-[#1A0A1C]'
                        }`}
                      >
                        Matriz
                      </span>
                    )}
                    {vac && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full font-bold bg-amber-300 text-amber-950">
                        Em férias
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Card Principal da Loja Selecionada (Superfície Branca Limpa sobre o Roxo Oficial) */}
        <div className="p-6 sm:p-10 lg:p-14 rounded-[2.5rem] bg-white text-[#1A0A1C] border border-white/20 shadow-2xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Foto da Loja */}
          <div className="lg:col-span-5 relative rounded-3xl overflow-hidden border border-[#E9DFEB] shadow-md group flex flex-col min-h-[360px] sm:min-h-[440px] bg-white">
            <img
              src={loc.defaultFacadeUrl || '/images/official/loja_fachada.webp'}
              alt={`Loja Física Açaí da Rose ${locationName}`}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent flex items-end p-6 sm:p-8">
              <div className="space-y-1 text-left">
                <span className="text-xs font-black uppercase text-pink-300 tracking-wider">
                  {activeStore?.isHeadquarters ? 'Unidade Matriz' : 'Unidade Oficial'}
                </span>
                <div className="text-xl sm:text-2xl font-black text-white font-['Outfit']">
                  {locationName} · Portugal
                </div>
              </div>
            </div>
          </div>

          {/* Informações & Contactos Reais da Unidade */}
          <div className="lg:col-span-7 space-y-6 text-left flex flex-col justify-center">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="bg-[#6B1D73] text-white border-0 font-black text-xs py-1.5 px-4 rounded-full w-fit">
                  Açaí da Rose · {locationName}
                </Badge>

                {vacationNotice ? (
                  <Badge className="bg-amber-100 text-amber-950 border border-amber-300 font-bold text-xs py-1.5 px-3.5 rounded-full flex items-center gap-1.5">
                    <CalendarClock className="h-3.5 w-3.5 text-amber-700" />
                    <span>
                      Em Férias · {vacationNotice.startFormatted} a {vacationNotice.endFormatted}
                    </span>
                  </Badge>
                ) : (
                  <Badge className="bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-xs py-1.5 px-3.5 rounded-full">
                    Unidade em Funcionamento
                  </Badge>
                )}
              </div>

              <h3 className="text-2xl sm:text-4xl font-black text-[#1A0A1C] tracking-tight leading-tight font-['Outfit']">
                {loc.heading}
              </h3>

              <p className="text-sm sm:text-base text-[#5C4A5E] leading-relaxed max-w-xl">
                {activeStore?.aboutText || loc.defaultAboutText}
              </p>
            </div>

            {/* Banner Destacado de Férias (quando ativo para esta loja) */}
            {vacationNotice && (
              <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 flex items-start gap-3">
                <CalendarClock className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-sm font-black">
                    Aviso de Férias ({vacationNotice.startFormatted} a {vacationNotice.endFormatted})
                  </div>
                  <p className="text-xs sm:text-sm text-amber-900/90 leading-relaxed">
                    {vacationNotice.message}
                  </p>
                </div>
              </div>
            )}

            <div className="space-y-3.5 text-xs sm:text-sm text-[#5C4A5E]">
              {fullAddress && (
                <div className="flex items-start gap-3.5 p-4 rounded-2xl bg-white border border-[#E9DFEB]">
                  <MapPin className="h-5 w-5 text-[#C2185B] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-[#1A0A1C] block text-sm">Morada:</span>
                    <span className="text-[#5C4A5E] text-xs sm:text-sm">{fullAddress}</span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="p-4 rounded-2xl bg-white border border-[#E9DFEB] space-y-2">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-[#6B1D73] shrink-0" />
                    <span className="font-bold text-[#1A0A1C] text-sm block">Horário:</span>
                  </div>
                  {loading ? (
                    <div className="text-xs text-[#8A798C]">A carregar horários...</div>
                  ) : scheduleLines.length > 0 ? (
                    <div className="text-xs text-[#5C4A5E] space-y-1">
                      {scheduleLines.map((line) => (
                        <div key={line.label} className="flex justify-between gap-2">
                          <span className="font-medium">{line.label}:</span>
                          <span className="font-mono font-semibold text-[#1A0A1C]">
                            {line.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-[#5C4A5E]">
                      Consulte os horários atualizados na unidade ou pelo WhatsApp.
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3.5 p-4 rounded-2xl bg-white border border-[#E9DFEB]">
                  <Phone className="h-5 w-5 text-[#10B981] shrink-0" />
                  <div>
                    <span className="font-bold text-[#1A0A1C] block text-sm">
                      WhatsApp & Contacto:
                    </span>
                    <span className="text-[#6B1D73] font-mono font-bold text-sm block mt-0.5">
                      {cleanPhone}
                    </span>
                    <div className="text-[11px] text-[#8A798C] mt-0.5">geral@acaidarose.pt</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Links e Rotas Rápidas */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="h-12 px-6 rounded-2xl bg-[#5B9B23] hover:bg-[#4A801B] text-white font-bold text-xs sm:text-sm flex items-center gap-2.5 shadow-sm transition hover:scale-[1.02]"
              >
                <Phone className="h-4 w-4" />
                <span>Falar no WhatsApp</span>
              </a>

              <a
                href={instagramHref}
                target="_blank"
                rel="noopener noreferrer"
                className="h-12 px-6 rounded-2xl bg-gradient-to-r from-[#E6007A] to-[#7B1F82] hover:from-[#C70069] hover:to-[#591360] text-white font-bold text-xs sm:text-sm flex items-center gap-2.5 shadow-sm transition hover:scale-[1.02]"
              >
                <Instagram className="h-4 w-4" />
                <span>@acaidarose.pt</span>
              </a>

              <a
                href={mapsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="h-12 px-6 rounded-2xl bg-white hover:bg-[#FBF5FC] text-[#7B1F82] font-bold text-xs sm:text-sm flex items-center gap-2.5 border border-[#E6CBE9] transition hover:scale-[1.02]"
              >
                <Navigation className="h-4 w-4 text-[#E6007A]" />
                <span>Abrir no Google Maps</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
