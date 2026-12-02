'use client'

import React from 'react'
import { SiteTimelineEvent, TimelineLayoutType } from '@/types/siteConfig'
import { MapPin } from 'lucide-react'

interface TimelineRendererProps {
  events: SiteTimelineEvent[]
  layout: TimelineLayoutType
  compact?: boolean // true no Live Preview do Admin
}

function EventMedia({
  event,
  className = 'h-48 w-full object-cover',
}: {
  event: SiteTimelineEvent
  className?: string
}) {
  if (!event.mediaUrl) return null
  if (event.mediaType === 'VIDEO' || /\.(mp4|webm|mov)$/i.test(event.mediaUrl)) {
    return (
      <video
        src={event.mediaUrl}
        autoPlay
        muted
        loop
        playsInline
        className={className}
      />
    )
  }
  return <img src={event.mediaUrl} alt={event.title} className={className} />
}

export default function TimelineRenderer({
  events,
  layout,
  compact = false,
}: TimelineRendererProps) {
  const activeEvents = [...events]
    .filter((e) => e.isActive !== false)
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))

  if (activeEvents.length === 0) {
    return (
      <div className="p-10 rounded-3xl bg-[#FBF5FC] border border-[#E6CBE9] text-center space-y-2">
        <p className="text-sm font-bold text-[#1A0A1C]">
          Nenhum marco cadastrado na trajetória ainda.
        </p>
        <p className="text-xs text-[#5C4A5E]">
          Adicione marcos históricos no painel Gerenciamento Site para exibir a linha do tempo.
        </p>
      </div>
    )
  }

  // 1. HORIZONTAL CAROUSEL
  if (layout === 'HORIZONTAL_CAROUSEL') {
    return (
      <div className="relative">
        <div className="overflow-x-auto pb-4 -mx-2 px-2">
          <div className="relative flex items-stretch gap-5 min-w-max pt-8">
            {/* Linha conectora horizontal */}
            <div className="absolute top-[22px] left-6 right-6 h-1 rounded-full bg-gradient-to-r from-[#7B1F82] via-[#E6007A] to-[#84CC16]" />

            {activeEvents.map((ev) => (
              <div
                key={ev.id}
                className={`${
                  compact ? 'w-64' : 'w-80 sm:w-96'
                } shrink-0 flex flex-col relative`}
              >
                {/* Nó superior */}
                <div className="flex items-center gap-2 mb-4 relative z-10">
                  <div
                    style={{ backgroundColor: ev.accentColor || '#7B1F82' }}
                    className="h-4 w-4 rounded-full ring-4 ring-white shadow-md"
                  />
                  <span
                    style={{ backgroundColor: ev.accentColor || '#7B1F82' }}
                    className="px-3 py-1 rounded-full text-white text-xs font-black tracking-wide shadow-xs"
                  >
                    {ev.periodLabel}
                  </span>
                </div>

                <div className="flex-1 rounded-3xl bg-white border border-[#E6CBE9] shadow-[0_6px_24px_-6px_rgba(123,31,130,0.12)] overflow-hidden flex flex-col">
                  {ev.mediaUrl && (
                    <div className={compact ? 'h-32 overflow-hidden' : 'h-48 overflow-hidden'}>
                      <EventMedia event={ev} className="w-full h-full object-cover" />
                    </div>
                  )}
                  <div className="p-5 space-y-2 text-left flex-1">
                    {ev.badgeText && (
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FFF0F8] text-[#E6007A] text-[10px] font-black uppercase tracking-wider">
                        {ev.badgeText}
                      </span>
                    )}
                    <h3 className="text-lg font-black text-[#1A0A1C] font-['Outfit'] leading-snug">
                      {ev.title}
                    </h3>
                    {ev.description && (
                      <p className="text-xs sm:text-sm text-[#5C4A5E] leading-relaxed">
                        {ev.description}
                      </p>
                    )}
                    {ev.location && (
                      <div className="pt-2 flex items-center gap-1.5 text-[11px] font-bold text-[#7B1F82]">
                        <MapPin className="h-3.5 w-3.5" />
                        <span>{ev.location}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  // 2. STORY CHAPTERS (Capítulos em Revista)
  if (layout === 'STORY_CHAPTERS') {
    return (
      <div className="space-y-8">
        {activeEvents.map((ev, idx) => {
          const reverse = idx % 2 === 1
          return (
            <div
              key={ev.id}
              className="rounded-3xl bg-white border border-[#E6CBE9] shadow-[0_8px_28px_-8px_rgba(123,31,130,0.12)] overflow-hidden grid grid-cols-1 md:grid-cols-12"
            >
              <div
                className={`p-6 sm:p-8 flex flex-col justify-center space-y-3 text-left ${
                  ev.mediaUrl ? 'md:col-span-6' : 'md:col-span-12'
                } ${reverse && ev.mediaUrl ? 'md:order-2' : ''}`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    style={{ backgroundColor: ev.accentColor || '#7B1F82' }}
                    className="px-3.5 py-1 rounded-full text-white text-xs font-black tracking-wide"
                  >
                    {ev.periodLabel}
                  </span>
                  {ev.badgeText && (
                    <span className="px-2.5 py-1 rounded-full bg-[#F6ECF7] text-[#7B1F82] text-[11px] font-bold">
                      {ev.badgeText}
                    </span>
                  )}
                </div>
                <h3 className="text-xl sm:text-2xl font-black text-[#1A0A1C] font-['Outfit']">
                  {ev.title}
                </h3>
                {ev.description && (
                  <p className="text-xs sm:text-sm text-[#5C4A5E] leading-relaxed">
                    {ev.description}
                  </p>
                )}
                {ev.location && (
                  <div className="pt-1 flex items-center gap-1.5 text-xs font-bold text-[#5B9B23]">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>{ev.location}</span>
                  </div>
                )}
              </div>

              {ev.mediaUrl && (
                <div
                  className={`md:col-span-6 bg-[#FBF5FC] ${
                    compact ? 'h-48' : 'min-h-[240px] sm:min-h-[300px]'
                  } ${reverse ? 'md:order-1' : ''}`}
                >
                  <EventMedia event={ev} className="w-full h-full object-cover" />
                </div>
              )}
            </div>
          )
        })}
      </div>
    )
  }

  // 3. VERTICAL LEFT EDITORIAL
  if (layout === 'VERTICAL_LEFT_EDITORIAL') {
    return (
      <div className="relative pl-6 sm:pl-10 space-y-8">
        <div className="absolute left-2 sm:left-3.5 top-2 bottom-2 w-1 rounded-full bg-gradient-to-b from-[#7B1F82] via-[#E6007A] to-[#84CC16]" />

        {activeEvents.map((ev) => (
          <div key={ev.id} className="relative">
            <div
              style={{ backgroundColor: ev.accentColor || '#7B1F82' }}
              className="absolute -left-[22px] sm:-left-[34px] top-6 h-4 w-4 rounded-full ring-4 ring-white shadow-md"
            />
            <div className="rounded-3xl bg-white border border-[#E6CBE9] shadow-[0_6px_22px_-6px_rgba(123,31,130,0.1)] p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-center text-left">
              <div className={ev.mediaUrl ? 'md:col-span-7 space-y-2' : 'md:col-span-12 space-y-2'}>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    style={{ color: ev.accentColor || '#7B1F82' }}
                    className="text-xl sm:text-2xl font-black font-['Outfit']"
                  >
                    {ev.periodLabel}
                  </span>
                  {ev.badgeText && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#FFF0F8] text-[#E6007A] text-[10px] font-black uppercase">
                      {ev.badgeText}
                    </span>
                  )}
                </div>
                <h3 className="text-lg sm:text-xl font-black text-[#1A0A1C] font-['Outfit']">
                  {ev.title}
                </h3>
                {ev.description && (
                  <p className="text-xs sm:text-sm text-[#5C4A5E] leading-relaxed">
                    {ev.description}
                  </p>
                )}
                {ev.location && (
                  <div className="pt-1 flex items-center gap-1.5 text-xs font-bold text-[#7B1F82]">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>{ev.location}</span>
                  </div>
                )}
              </div>

              {ev.mediaUrl && (
                <div
                  className={`md:col-span-5 rounded-2xl overflow-hidden border border-[#E6CBE9] ${
                    compact ? 'h-32' : 'h-48'
                  }`}
                >
                  <EventMedia event={ev} className="w-full h-full object-cover" />
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    )
  }

  // 4. VERTICAL ALTERNATING (Padrão Clássico)
  return (
    <div className="relative py-2">
      {/* Eixo central (desktop) ou esquerdo (mobile) */}
      <div className="hidden md:block absolute left-1/2 -translate-x-1/2 top-0 bottom-0 w-1 rounded-full bg-gradient-to-b from-[#7B1F82] via-[#E6007A] to-[#84CC16]" />
      <div className="md:hidden absolute left-3 top-0 bottom-0 w-1 rounded-full bg-gradient-to-b from-[#7B1F82] via-[#E6007A] to-[#84CC16]" />

      <div className="space-y-8 sm:space-y-10">
        {activeEvents.map((ev, idx) => {
          const isLeft = idx % 2 === 0
          return (
            <div
              key={ev.id}
              className="relative grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-10 items-center pl-8 md:pl-0"
            >
              {/* Marcador na linha */}
              <div
                style={{ backgroundColor: ev.accentColor || '#7B1F82' }}
                className="absolute left-[6px] md:left-1/2 md:-translate-x-1/2 top-6 h-4 w-4 rounded-full ring-4 ring-white shadow-md z-10"
              />

              <div className={isLeft ? 'md:pr-4' : 'md:col-start-2 md:pl-4'}>
                <div className="rounded-3xl bg-white border border-[#E6CBE9] shadow-[0_6px_24px_-6px_rgba(123,31,130,0.12)] overflow-hidden text-left">
                  {ev.mediaUrl && (
                    <div className={compact ? 'h-32 overflow-hidden' : 'h-52 overflow-hidden'}>
                      <EventMedia event={ev} className="w-full h-full object-cover" />
                    </div>
                  )}
                  <div className="p-5 sm:p-6 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        style={{ backgroundColor: ev.accentColor || '#7B1F82' }}
                        className="px-3 py-1 rounded-full text-white text-xs font-black tracking-wide"
                      >
                        {ev.periodLabel}
                      </span>
                      {ev.badgeText && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#F6ECF7] text-[#7B1F82] text-[10px] font-black uppercase">
                          {ev.badgeText}
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg sm:text-xl font-black text-[#1A0A1C] font-['Outfit']">
                      {ev.title}
                    </h3>
                    {ev.description && (
                      <p className="text-xs sm:text-sm text-[#5C4A5E] leading-relaxed">
                        {ev.description}
                      </p>
                    )}
                    {ev.location && (
                      <div className="pt-1 flex items-center gap-1.5 text-xs font-bold text-[#5B9B23]">
                        <MapPin className="h-3.5 w-3.5" />
                        <span>{ev.location}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
