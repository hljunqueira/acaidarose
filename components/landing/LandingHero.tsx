'use client'

import React, { useRef, useState, useEffect } from 'react'
import { motion, useScroll, useTransform, AnimatePresence } from 'framer-motion'
import { MovingGradientCTA } from '@/components/ui/MovingGradientCTA'
import { MapPin, ChevronDown } from 'lucide-react'
import { DEFAULT_SITE_CONFIG, HeroSceneConfig, SiteConfig } from '@/types/siteConfig'

interface LandingHeroProps {
  config?: SiteConfig
}

function getHeroFontCss(fontName?: string) {
  const f = fontName || 'Outfit'
  return `'${f}', 'Outfit', sans-serif`
}

function getSceneHeadingProps(scene: HeroSceneConfig, defaultFont?: string) {
  const fontFamily = getHeroFontCss(scene.fontFamily || defaultFont)
  const useGradient = Boolean(scene.gradient)
  const solidColor = scene.textColor || '#FFFFFF'
  if (useGradient) {
    return {
      className:
        'text-4xl sm:text-6xl lg:text-7xl xl:text-8xl font-black bg-gradient-to-r from-pink-400 via-fuchsia-400 to-purple-300 bg-clip-text text-transparent leading-[1.05] tracking-tight drop-shadow-[0_10px_40px_rgba(236,72,153,0.55)]',
      style: { fontFamily } as React.CSSProperties,
    }
  }
  return {
    className:
      'text-4xl sm:text-6xl lg:text-7xl xl:text-8xl font-black leading-[1.05] tracking-tight drop-shadow-[0_10px_35px_rgba(0,0,0,0.95)]',
    style: { fontFamily, color: solidColor } as React.CSSProperties,
  }
}

export default function LandingHero({ config = DEFAULT_SITE_CONFIG }: LandingHeroProps) {
  const heroCfg = config.hero || DEFAULT_SITE_CONFIG.hero
  const scenes = heroCfg.scenes?.length > 0 ? heroCfg.scenes : DEFAULT_SITE_CONFIG.hero.scenes

  const containerRef = useRef<HTMLDivElement>(null)
  const [activeSceneIndex, setActiveSceneIndex] = useState(0)

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end end'],
  })

  useEffect(() => {
    return scrollYProgress.on('change', (progress) => {
      const count = scenes.length
      if (count <= 1) {
        setActiveSceneIndex(0)
        return
      }
      const idx = Math.min(count - 1, Math.floor(progress * count))
      setActiveSceneIndex(idx)
    })
  }, [scrollYProgress, scenes.length])

  const phrase1Opacity = useTransform(scrollYProgress, [0, 0.18, 0.25], [1, 1, 0])
  const phrase1X = useTransform(scrollYProgress, [0, 0.18, 0.25], [0, 0, -45])
  const phrase1Y = useTransform(scrollYProgress, [0, 0.18, 0.25], [0, 0, -20])

  const phrase2Opacity = useTransform(scrollYProgress, [0.25, 0.32, 0.44, 0.5], [0, 1, 1, 0])
  const phrase2X = useTransform(scrollYProgress, [0.25, 0.32, 0.44, 0.5], [45, 0, 0, 45])
  const phrase2Y = useTransform(scrollYProgress, [0.25, 0.32, 0.44, 0.5], [20, 0, 0, -20])

  const phrase3Opacity = useTransform(scrollYProgress, [0.5, 0.57, 0.69, 0.75], [0, 1, 1, 0])
  const phrase3X = useTransform(scrollYProgress, [0.5, 0.57, 0.69, 0.75], [-45, 0, 0, -45])
  const phrase3Y = useTransform(scrollYProgress, [0.5, 0.57, 0.69, 0.75], [20, 0, 0, -20])

  const phrase4Opacity = useTransform(scrollYProgress, [0.75, 0.82, 1], [0, 1, 1])
  const phrase4X = useTransform(scrollYProgress, [0.75, 0.82, 1], [45, 0, 0])
  const phrase4Y = useTransform(scrollYProgress, [0.75, 0.82, 1], [20, 0, 0])

  const ctaOpacity = useTransform(scrollYProgress, [0.83, 0.92], [0, 1])
  const ctaY = useTransform(scrollYProgress, [0.83, 0.92], [25, 0])

  const navigateTarget = (target: string) => {
    if (!target) return
    if (target.startsWith('#')) {
      const el = document.getElementById(target.slice(1))
      if (el) el.scrollIntoView({ behavior: 'smooth' })
    } else if (typeof window !== 'undefined') {
      window.open(target, target.startsWith('http') ? '_blank' : '_self')
    }
  }

  // Modo Banner Simples (alternativa configurável no Gerenciamento Site)
  if (heroCfg.mode === 'simple') {
    const isVideo =
      heroCfg.simpleMediaType === 'VIDEO' || /\.(mp4|webm|mov)$/i.test(heroCfg.simpleMediaUrl || '')
    const heroFont = getHeroFontCss(heroCfg.fontFamily || config.header?.headingFont)
    return (
      <section
        id="topo"
        className="relative min-h-[78vh] w-full flex items-center justify-center overflow-hidden bg-[#1A0A1C]"
      >
        {heroCfg.simpleMediaUrl && (
          <div className="absolute inset-0 z-0">
            {isVideo ? (
              <video
                src={heroCfg.simpleMediaUrl}
                autoPlay
                muted
                loop
                playsInline
                className="w-full h-full object-cover"
              />
            ) : (
              <img
                src={heroCfg.simpleMediaUrl}
                alt={heroCfg.simpleTitle}
                className="w-full h-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-r from-[#1A0A1C]/80 via-[#1A0A1C]/45 to-[#1A0A1C]/60" />
            <div className="absolute inset-0 bg-gradient-to-t from-white via-transparent to-black/30" />
          </div>
        )}

        <div className="relative z-10 max-w-[1536px] mx-auto px-6 sm:px-12 lg:px-16 py-24 text-left w-full">
          <div className="max-w-2xl space-y-5">
            <h1
              style={{
                fontFamily: heroFont,
                color: heroCfg.simpleTitleColor || '#FFFFFF',
              }}
              className="text-4xl sm:text-6xl lg:text-7xl font-black leading-[1.06] tracking-tight drop-shadow-xl"
            >
              {heroCfg.simpleTitle}
            </h1>
            {heroCfg.simpleSubtitle && (
              <p
                style={{ color: heroCfg.simpleSubtitleColor || 'rgba(255,255,255,0.9)' }}
                className="text-base sm:text-lg leading-relaxed drop-shadow"
              >
                {heroCfg.simpleSubtitle}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-4 pt-2">
              {heroCfg.primaryCtaLabel && (
                <MovingGradientCTA
                  onClick={() => navigateTarget(heroCfg.primaryCtaTarget || '#produtos')}
                  label={heroCfg.primaryCtaLabel}
                />
              )}
              {heroCfg.secondaryCtaLabel && (
                <button
                  type="button"
                  onClick={() => navigateTarget(heroCfg.secondaryCtaTarget || '#loja')}
                  className="h-13 sm:h-14 px-6 sm:px-7 rounded-2xl border border-white/70 bg-white/95 hover:bg-white text-[#7B1F82] font-bold text-xs sm:text-sm backdrop-blur-md cursor-pointer transition-all hover:scale-105 shadow-xl flex items-center gap-2"
                >
                  <MapPin className="h-4 w-4 text-[#E6007A]" />
                  <span>{heroCfg.secondaryCtaLabel}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    )
  }

  const currentScene = scenes[Math.min(activeSceneIndex, scenes.length - 1)]
  const s1 = scenes[0] || DEFAULT_SITE_CONFIG.hero.scenes[0]
  const s2 = scenes[1] || s1
  const s3 = scenes[2] || s2
  const s4 = scenes[3] || s3
  const heroDefaultFont = heroCfg.fontFamily || config.header?.headingFont || 'Outfit'
  const h1Props = getSceneHeadingProps(s1, heroDefaultFont)
  const h2Props = getSceneHeadingProps(s2, heroDefaultFont)
  const h3Props = getSceneHeadingProps(s3, heroDefaultFont)
  const h4Props = getSceneHeadingProps(s4, heroDefaultFont)

  return (
    <div id="topo" ref={containerRef} className="relative h-[380vh] bg-white">
      {/* Sticky Viewport 100vh com Visão Total Fullscreen */}
      <section className="sticky top-0 h-screen w-full flex items-center justify-center overflow-hidden">

        {/* =========================================================================
            CAMADA DE VÍDEO FULL-BLEED (TELA CHEIA CINEMATOGRÁFICA)
           ========================================================================= */}
        <div className="absolute inset-0 w-full h-full z-0 overflow-hidden bg-[#1A0A1C]">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentScene.videoSrc}
              initial={{ opacity: 0, scale: 1.05 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.75, ease: 'easeInOut' }}
              className="absolute inset-0 w-full h-full"
            >
              <video
                src={currentScene.videoSrc}
                poster={currentScene.poster}
                autoPlay
                muted
                loop
                playsInline
                preload="auto"
                className="w-full h-full object-cover object-center filter brightness-[0.96] contrast-[1.04]"
              />
            </motion.div>
          </AnimatePresence>

          {/* Vinhetas Laterais Suaves para Contraste do Texto + Transição Inferior para Fundo Branco */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#1A0A1C]/75 via-transparent to-[#1A0A1C]/75 pointer-events-none" />
          <div className="absolute inset-0 bg-gradient-to-t from-white via-transparent to-black/35 pointer-events-none" />
        </div>

        {/* =========================================================================
            CONTAINER DE POSICIONAMENTO LATERAL ASSIMÉTRICO (MAX-W 1536PX)
           ========================================================================= */}
        <div className="relative z-10 w-full max-w-[1536px] mx-auto px-6 sm:px-12 lg:px-16 h-full flex items-center">

          {/* ATO 1 */}
          <motion.div
            style={{ opacity: phrase1Opacity, x: phrase1X, y: phrase1Y }}
            className="absolute left-6 sm:left-12 lg:left-16 text-left max-w-sm sm:max-w-md lg:max-w-xl space-y-3 pointer-events-none"
          >
            <h1 className={h1Props.className} style={h1Props.style}>
              {s1.phrase}
            </h1>
          </motion.div>

          {/* ATO 2 */}
          <motion.div
            style={{ opacity: phrase2Opacity, x: phrase2X, y: phrase2Y }}
            className="absolute right-6 sm:right-12 lg:right-16 text-right max-w-sm sm:max-w-md lg:max-w-xl space-y-3 pointer-events-none flex flex-col items-end"
          >
            <h2 className={h2Props.className} style={h2Props.style}>
              {s2.phrase}
            </h2>
          </motion.div>

          {/* ATO 3 */}
          <motion.div
            style={{ opacity: phrase3Opacity, x: phrase3X, y: phrase3Y }}
            className="absolute left-6 sm:left-12 lg:left-16 text-left max-w-sm sm:max-w-md lg:max-w-xl space-y-3 pointer-events-none"
          >
            <h2 className={h3Props.className} style={h3Props.style}>
              {s3.phrase}
            </h2>
          </motion.div>

          {/* ATO 4 + CTAs */}
          <motion.div
            style={{ opacity: phrase4Opacity, x: phrase4X, y: phrase4Y }}
            className="absolute right-6 sm:right-12 lg:right-16 text-right max-w-sm sm:max-w-md lg:max-w-xl space-y-6 flex flex-col items-end"
          >
            <h2 className={h4Props.className} style={h4Props.style}>
              {s4.phrase}
            </h2>

            {/* CTAs Finais */}
            <motion.div
              style={{ opacity: ctaOpacity, y: ctaY }}
              className="flex flex-wrap items-center justify-end gap-4 pt-2"
            >
              {heroCfg.primaryCtaLabel && (
                <MovingGradientCTA
                  onClick={() => navigateTarget(heroCfg.primaryCtaTarget || '#produtos')}
                  label={heroCfg.primaryCtaLabel}
                />
              )}

              {heroCfg.secondaryCtaLabel && (
                <button
                  type="button"
                  onClick={() => navigateTarget(heroCfg.secondaryCtaTarget || '#loja')}
                  className="h-13 sm:h-14 px-6 sm:px-7 rounded-2xl border border-white/70 bg-white/95 hover:bg-white text-[#7B1F82] font-bold text-xs sm:text-sm backdrop-blur-md cursor-pointer transition-all hover:scale-105 shadow-xl flex items-center gap-2"
                >
                  <MapPin className="h-4 w-4 text-[#E6007A]" />
                  <span>{heroCfg.secondaryCtaLabel}</span>
                </button>
              )}
            </motion.div>
          </motion.div>
        </div>

        {/* Indicador Flutuante 'Role para baixo' */}
        <motion.div
          style={{ opacity: phrase1Opacity }}
          onClick={() => {
            if (containerRef.current) {
              window.scrollBy({ top: window.innerHeight * 0.85, behavior: 'smooth' })
            }
          }}
          className="absolute bottom-16 sm:bottom-20 md:bottom-24 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2 cursor-pointer group select-none"
        >
          <div className="flex flex-col items-center gap-1.5 transition-all group-hover:scale-110">
            <span className="text-[11px] sm:text-xs font-black uppercase tracking-[0.25em] text-white/90 group-hover:text-pink-300 drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] font-['Outfit']">
              {heroCfg.scrollCueLabel || 'Role para baixo'}
            </span>
            <div className="p-1 rounded-full text-pink-400 group-hover:text-pink-300 drop-shadow-[0_2px_10px_rgba(236,72,153,0.8)]">
              <ChevronDown className="w-5 h-5 sm:w-6 sm:h-6 animate-bounce" />
            </div>
          </div>
        </motion.div>
      </section>
    </div>
  )
}

