'use client'

import React from 'react'
import { SiteCustomSection } from '@/types/siteConfig'

interface LandingCustomSectionProps {
  section: SiteCustomSection
}

function isDarkBg(hex?: string | null): boolean {
  if (!hex || !hex.startsWith('#') || hex.length < 7) return false
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance < 0.45
}

function SectionMedia({
  url,
  type,
  alt,
  className = 'w-full h-full object-cover',
}: {
  url: string
  type: 'IMAGE' | 'VIDEO'
  alt: string
  className?: string
}) {
  if (type === 'VIDEO' || /\.(mp4|webm|mov)$/i.test(url)) {
    return <video src={url} autoPlay muted loop playsInline className={className} />
  }
  return <img src={url} alt={alt} className={className} />
}

export default function LandingCustomSection({ section }: LandingCustomSectionProps) {
  if (!section.isActive) return null

  const dark = isDarkBg(section.bgColor)
  const headingColor = dark ? 'text-white' : 'text-[#1A0A1C]'
  const bodyColor = dark ? 'text-purple-100/85' : 'text-[#5C4A5E]'
  const eyebrowColor = dark ? 'text-[#96E01C]' : 'text-[#E6007A]'
  const borderColor = dark ? 'border-white/15' : 'border-[#E6CBE9]'

  const ctaButton = section.ctaLabel && section.ctaUrl && (
    <div className="pt-2">
      <a
        href={section.ctaUrl}
        target={section.ctaUrl.startsWith('http') ? '_blank' : undefined}
        rel={section.ctaUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
        className="inline-flex items-center justify-center h-12 px-6 rounded-2xl bg-gradient-to-r from-[#E6007A] to-[#7B1F82] hover:from-[#C70069] hover:to-[#591360] text-white font-bold text-sm shadow-md transition hover:scale-[1.02]"
      >
        {section.ctaLabel}
      </a>
    </div>
  )

  return (
    <section
      id={section.slug}
      style={{ backgroundColor: section.bgColor || '#FFFFFF' }}
      className={`py-16 sm:py-20 border-y ${borderColor}`}
    >
      <div className="max-w-[1536px] mx-auto px-6 sm:px-12 lg:px-16">
        {section.layoutType === 'CENTER_BANNER' && (
          <div className="max-w-3xl mx-auto text-center space-y-4">
            {section.eyebrow && (
              <span className={`text-xs sm:text-sm font-black uppercase tracking-wider ${eyebrowColor}`}>
                {section.eyebrow}
              </span>
            )}
            <h2 className={`text-3xl sm:text-5xl font-black tracking-tight font-['Outfit'] ${headingColor}`}>
              {section.title}
            </h2>
            {section.subtitle && (
              <p className={`text-sm sm:text-base font-medium ${bodyColor}`}>{section.subtitle}</p>
            )}
            {section.body && (
              <p className={`text-sm sm:text-base leading-relaxed whitespace-pre-line ${bodyColor}`}>
                {section.body}
              </p>
            )}
            {section.mediaUrl && (
              <div className={`mt-6 rounded-3xl overflow-hidden border ${borderColor} max-h-[460px]`}>
                <SectionMedia
                  url={section.mediaUrl}
                  type={section.mediaType}
                  alt={section.title}
                  className="w-full h-full max-h-[460px] object-cover"
                />
              </div>
            )}
            {ctaButton}
          </div>
        )}

        {section.layoutType === 'VIDEO_FEATURE' && (
          <div className="space-y-8 text-left">
            <div className={`border-b ${borderColor} pb-5 space-y-2`}>
              {section.eyebrow && (
                <span className={`text-xs sm:text-sm font-black uppercase tracking-wider ${eyebrowColor}`}>
                  {section.eyebrow}
                </span>
              )}
              <h2 className={`text-3xl sm:text-5xl font-black tracking-tight font-['Outfit'] ${headingColor}`}>
                {section.title}
              </h2>
              {section.subtitle && <p className={`text-sm sm:text-base ${bodyColor}`}>{section.subtitle}</p>}
            </div>

            {section.mediaUrl && (
              <div className={`rounded-3xl overflow-hidden border ${borderColor} aspect-video max-h-[540px] w-full bg-black`}>
                <SectionMedia
                  url={section.mediaUrl}
                  type={section.mediaType}
                  alt={section.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            {section.body && (
              <p className={`text-sm sm:text-base leading-relaxed max-w-3xl whitespace-pre-line ${bodyColor}`}>
                {section.body}
              </p>
            )}
            {ctaButton}
          </div>
        )}

        {section.layoutType === 'CARDS_GRID' && (
          <div className="space-y-8 text-left">
            <div className={`border-b ${borderColor} pb-5 space-y-2`}>
              {section.eyebrow && (
                <span className={`text-xs sm:text-sm font-black uppercase tracking-wider ${eyebrowColor}`}>
                  {section.eyebrow}
                </span>
              )}
              <h2 className={`text-3xl sm:text-5xl font-black tracking-tight font-['Outfit'] ${headingColor}`}>
                {section.title}
              </h2>
              {section.subtitle && <p className={`text-sm sm:text-base ${bodyColor}`}>{section.subtitle}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {(section.items || []).map((card) => (
                <div
                  key={card.id}
                  className="rounded-3xl bg-white text-[#1A0A1C] border border-[#E6CBE9] shadow-[0_4px_20px_-2px_rgba(123,31,130,0.08)] overflow-hidden flex flex-col"
                >
                  {card.imageUrl && (
                    <div className="h-48 w-full overflow-hidden bg-[#FBF5FC]">
                      <img src={card.imageUrl} alt={card.title} className="w-full h-full object-cover" />
                    </div>
                  )}
                  <div className="p-6 space-y-2 flex-1">
                    {card.tag && (
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FFF0F8] text-[#E6007A] text-[10px] font-black uppercase">
                        {card.tag}
                      </span>
                    )}
                    <h3 className="text-lg font-black text-[#1A0A1C] font-['Outfit']">
                      {card.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#5C4A5E] leading-relaxed">
                      {card.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            {ctaButton}
          </div>
        )}

        {(section.layoutType === 'SPLIT_IMAGE_RIGHT' || section.layoutType === 'SPLIT_IMAGE_LEFT') && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div
              className={`lg:col-span-6 space-y-4 text-left ${
                section.layoutType === 'SPLIT_IMAGE_LEFT' ? 'lg:order-2' : ''
              }`}
            >
              {section.eyebrow && (
                <span className={`text-xs sm:text-sm font-black uppercase tracking-wider ${eyebrowColor}`}>
                  {section.eyebrow}
                </span>
              )}
              <h2 className={`text-3xl sm:text-5xl font-black tracking-tight font-['Outfit'] ${headingColor}`}>
                {section.title}
              </h2>
              {section.subtitle && (
                <p className={`text-base sm:text-lg font-semibold ${bodyColor}`}>{section.subtitle}</p>
              )}
              {section.body && (
                <p className={`text-sm sm:text-base leading-relaxed whitespace-pre-line ${bodyColor}`}>
                  {section.body}
                </p>
              )}
              {ctaButton}
            </div>

            {section.mediaUrl && (
              <div
                className={`lg:col-span-6 rounded-3xl overflow-hidden border ${borderColor} shadow-xl h-[340px] sm:h-[440px] bg-white ${
                  section.layoutType === 'SPLIT_IMAGE_LEFT' ? 'lg:order-1' : ''
                }`}
              >
                <SectionMedia
                  url={section.mediaUrl}
                  type={section.mediaType}
                  alt={section.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
