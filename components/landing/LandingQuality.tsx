'use client'

import React from 'react'
import { motion } from 'framer-motion'
import { Leaf, ShieldCheck, Heart, Award } from 'lucide-react'
import { DEFAULT_SITE_CONFIG, SiteConfig } from '@/types/siteConfig'

const ICONS = [Leaf, ShieldCheck, Award, Heart]

interface LandingQualityProps {
  config?: SiteConfig
}

export default function LandingQuality({ config = DEFAULT_SITE_CONFIG }: LandingQualityProps) {
  const q = config.quality || DEFAULT_SITE_CONFIG.quality
  const pillars = q.pillars?.length > 0 ? q.pillars : DEFAULT_SITE_CONFIG.quality.pillars

  return (
    <section
      id="qualidade"
      style={{ backgroundColor: config.colors.qualityBg || '#F3FCE4' }}
      className="py-16 border-y border-[#D7F2A6]"
    >
      <div className="max-w-[1536px] mx-auto px-6 sm:px-12 lg:px-16">
        <div className="text-left max-w-3xl space-y-2.5 mb-10 border-b border-[#E6CBE9] pb-6">
          <span className="text-xs font-black uppercase tracking-wider text-[#5B9B23]">
            {q.eyebrow}
          </span>
          <h2 className="text-2xl sm:text-4xl font-black text-[#1A0A1C] tracking-tight font-['Outfit']">
            {q.title}
          </h2>
          <p className="text-xs sm:text-sm text-[#5C4A5E]">{q.subtitle}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {pillars.map((p, idx) => {
            const Icon = ICONS[idx % ICONS.length]
            const accent = p.accentColor || '#7B1F82'
            return (
              <motion.div
                key={p.id || idx}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.45, delay: idx * 0.07 }}
                whileHover={{ y: -4 }}
                className="overflow-hidden rounded-3xl bg-white border border-[#E6CBE9] hover:border-[#7B1F82]/40 shadow-[0_4px_20px_-2px_rgba(123,31,130,0.08)] text-left transition-all"
              >
                <div style={{ backgroundColor: accent }} className="h-1.5 w-full" />
                <div className="p-6 space-y-4">
                  <div
                    style={{ color: accent, borderColor: `${accent}33`, backgroundColor: `${accent}12` }}
                    className="h-12 w-12 rounded-2xl border flex items-center justify-center"
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-base font-black text-[#1A0A1C] font-['Outfit']">
                      {p.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#5C4A5E] leading-relaxed">{p.desc}</p>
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
