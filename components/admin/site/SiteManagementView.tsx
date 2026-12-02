'use client'

import React, { useEffect, useState, useCallback } from 'react'
import { toast } from 'sonner'
import { useAuthStore } from '@/lib/stores/authStore'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  DEFAULT_SITE_CONFIG,
  HERO_TEXT_COLOR_PRESETS,
  SITE_FONT_OPTIONS,
  SITE_GOOGLE_FONTS_URL,
  SiteConfig,
  SiteCustomSection,
  SiteLayoutType,
  SiteTimelineEvent,
} from '@/types/siteConfig'
import { MediaUploadField, BrandColorPicker } from './MediaUploadField'
import SiteTimelineEditor from './SiteTimelineEditor'
import SiteCatalogVisibilityEditor from './SiteCatalogVisibilityEditor'
import SiteCustomSectionEditor from './SiteCustomSectionEditor'
import SiteSpecialsProductPicker from './SiteSpecialsProductPicker'
import { notifySiteConfigUpdated } from '@/lib/utils/siteSync'
import {
  Globe,
  Save,
  RotateCcw,
  Undo2,
  ExternalLink,
  Plus,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Trash2,
} from 'lucide-react'

type EditorPanelId =
  | 'navbar'
  | 'hero'
  | 'showcase'
  | 'about'
  | 'timeline'
  | 'specials'
  | 'quality'
  | 'franchise'
  | 'location'
  | 'footer'
  | `custom:${string}`

const BUILTIN_LABELS: Record<string, string> = {
  hero: 'Apresentação (Hero)',
  showcase: 'Cardápio & Glovo',
  about: 'Sobre Nós & App Cashback',
  specials: 'Especialidades',
  quality: 'Qualidade (Pilares)',
  franchise: 'Seja um Franchisado',
  location: 'Nossas Lojas',
}

export default function SiteManagementView() {
  const { authFetch } = useAuthStore()

  const [config, setConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG)
  const [customSections, setCustomSections] = useState<SiteCustomSection[]>([])
  const [timelineEvents, setTimelineEvents] = useState<SiteTimelineEvent[]>([])
  const [version, setVersion] = useState(1)
  const [hasRollback, setHasRollback] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [savingSection, setSavingSection] = useState(false)
  const [dirty, setDirty] = useState(false)

  const [activePanel, setActivePanel] = useState<EditorPanelId>('navbar')
  const [newSectionOpen, setNewSectionOpen] = useState(false)
  const [newSectionTitle, setNewSectionTitle] = useState('')
  const [newSectionLayout, setNewSectionLayout] = useState<SiteLayoutType>('SPLIT_IMAGE_RIGHT')
  const [newSectionBg, setNewSectionBg] = useState('#FFFFFF')
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false)

  const loadBundle = useCallback(async () => {
    setLoading(true)
    try {
      const res = await authFetch('/api/site-config')
      const data = await res.json()
      if (data?.config) setConfig(data.config)
      if (Array.isArray(data?.customSections)) setCustomSections(data.customSections)
      if (Array.isArray(data?.timelineEvents)) setTimelineEvents(data.timelineEvents)
      if (data?.version) setVersion(Number(data.version))
      setHasRollback(Boolean(data?.hasRollback))
      setDirty(false)
    } catch {
      toast.error('Erro ao carregar configurações do site')
    } finally {
      setLoading(false)
    }
  }, [authFetch])

  useEffect(() => {
    loadBundle()
  }, [loadBundle])

  useEffect(() => {
    if (typeof document === 'undefined') return
    if (document.getElementById('site-cms-google-fonts')) return
    const link = document.createElement('link')
    link.id = 'site-cms-google-fonts'
    link.rel = 'stylesheet'
    link.href = SITE_GOOGLE_FONTS_URL
    document.head.appendChild(link)
  }, [])

  const updateConfig = (next: SiteConfig) => {
    setConfig(next)
    setDirty(true)
  }

  const handlePublish = async () => {
    setSaving(true)
    try {
      const res = await authFetch('/api/site-config', {
        method: 'PUT',
        body: JSON.stringify({ config }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'Erro ao publicar alterações')
      setConfig(data.config)
      setVersion(Number(data.version || version + 1))
      setHasRollback(Boolean(data.hasRollback))
      setDirty(false)
      notifySiteConfigUpdated(Number(data.version || version + 1))
      toast.success(`Site publicado com sucesso (v${data.version})`)
    } catch (err: any) {
      toast.error(err?.message || 'Falha ao publicar alterações')
    } finally {
      setSaving(false)
    }
  }

  const handleRollback = async () => {
    setSaving(true)
    try {
      const res = await authFetch('/api/site-config/rollback', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'Erro ao desfazer')
      setConfig(data.config)
      setVersion(Number(data.version || version))
      setHasRollback(Boolean(data.hasRollback))
      setDirty(false)
      notifySiteConfigUpdated(Number(data.version || version))
      toast.success('Versão anterior restaurada com sucesso')
    } catch (err: any) {
      toast.error(err?.message || 'Não foi possível desfazer')
    } finally {
      setSaving(false)
    }
  }

  const handleReset = async () => {
    setSaving(true)
    try {
      const res = await authFetch('/api/site-config/reset', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'Erro ao restaurar padrão')
      setConfig(data.config)
      setVersion(Number(data.version || version))
      setHasRollback(Boolean(data.hasRollback))
      setDirty(false)
      setResetConfirmOpen(false)
      notifySiteConfigUpdated(Number(data.version || version))
      toast.success('Configuração padrão restaurada')
    } catch (err: any) {
      toast.error(err?.message || 'Falha ao restaurar padrão')
    } finally {
      setSaving(false)
    }
  }

  const moveOrderKey = (key: string, dir: -1 | 1) => {
    const order = [...config.sectionOrder]
    const idx = order.indexOf(key)
    const target = idx + dir
    if (idx < 0 || target < 0 || target >= order.length) return
    const tmp = order[idx]
    order[idx] = order[target]
    order[target] = tmp
    updateConfig({ ...config, sectionOrder: order })
  }

  const handleCreateCustomSection = async () => {
    if (!newSectionTitle.trim()) {
      toast.error('Informe o título da nova seção')
      return
    }
    setSavingSection(true)
    try {
      const res = await authFetch('/api/site-sections', {
        method: 'POST',
        body: JSON.stringify({
          title: newSectionTitle.trim(),
          layoutType: newSectionLayout,
          bgColor: newSectionBg,
          isActive: true,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'Erro ao criar seção')
      const created: SiteCustomSection = data.section
      const nextSections = [...customSections, created]
      setCustomSections(nextSections)
      const nextKey = `custom:${created.id}`
      const nextOrder = [...config.sectionOrder, nextKey]
      updateConfig({ ...config, sectionOrder: nextOrder })
      setNewSectionOpen(false)
      setNewSectionTitle('')
      setActivePanel(nextKey as EditorPanelId)
      notifySiteConfigUpdated()
      toast.success('Nova seção criada! Clique em "Publicar Alterações" para fixar a ordem.')
    } catch (err: any) {
      toast.error(err?.message || 'Falha ao criar seção')
    } finally {
      setSavingSection(false)
    }
  }

  const handleSaveCustomSection = async (sec: SiteCustomSection) => {
    setSavingSection(true)
    try {
      const res = await authFetch(`/api/site-sections/${sec.id}`, {
        method: 'PUT',
        body: JSON.stringify(sec),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'Erro ao salvar seção')
      setCustomSections((prev) => prev.map((s) => (s.id === sec.id ? data.section : s)))
      notifySiteConfigUpdated()
      toast.success('Seção personalizada guardada')
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao guardar seção')
    } finally {
      setSavingSection(false)
    }
  }

  const handleDuplicateCustomSection = async (sec: SiteCustomSection) => {
    setSavingSection(true)
    try {
      const res = await authFetch('/api/site-sections', {
        method: 'POST',
        body: JSON.stringify({
          ...sec,
          id: undefined,
          slug: undefined,
          title: `${sec.title} (Cópia)`,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'Erro ao duplicar')
      const created: SiteCustomSection = data.section
      setCustomSections((prev) => [...prev, created])
      const nextKey = `custom:${created.id}`
      updateConfig({ ...config, sectionOrder: [...config.sectionOrder, nextKey] })
      setActivePanel(nextKey as EditorPanelId)
      notifySiteConfigUpdated()
      toast.success('Seção duplicada')
    } catch (err: any) {
      toast.error(err?.message || 'Falha ao duplicar seção')
    } finally {
      setSavingSection(false)
    }
  }

  const handleDeleteCustomSection = async (id: string) => {
    try {
      const res = await authFetch(`/api/site-sections/${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Erro ao excluir seção')
      setCustomSections((prev) => prev.filter((s) => s.id !== id))
      const key = `custom:${id}`
      updateConfig({
        ...config,
        sectionOrder: config.sectionOrder.filter((k) => k !== key),
      })
      setActivePanel('navbar')
      notifySiteConfigUpdated()
      toast.success('Seção excluída')
    } catch (err: any) {
      toast.error(err?.message || 'Falha ao excluir seção')
    }
  }

  const getBgDotColor = (key: string): string => {
    if (key.startsWith('custom:')) {
      const id = key.slice(7)
      return customSections.find((s) => s.id === id)?.bgColor || '#FFFFFF'
    }
    const map: Record<string, string> = {
      hero: '#1A0A1C',
      showcase: config.colors.showcaseBg,
      about: config.colors.aboutBg,
      specials: config.colors.specialsBg,
      quality: config.colors.qualityBg,
      franchise: config.colors.franchiseBg,
      location: config.colors.locationBg,
    }
    return map[key] || '#FFFFFF'
  }

  // Lista unificada na ordem do site (built-in + custom)
  const orderedMapKeys = [
    ...config.sectionOrder,
    ...customSections
      .map((s) => `custom:${s.id}`)
      .filter((k) => !config.sectionOrder.includes(k)),
  ]

  if (loading) {
    return (
      <div className="p-8 text-center text-sm text-slate-500 dark:text-purple-200">
        A carregar Gerenciamento do Site...
      </div>
    )
  }

  const activeCustomSection = activePanel.startsWith('custom:')
    ? customSections.find((s) => s.id === activePanel.slice(7)) || null
    : null

  return (
    <div className="space-y-5 max-w-[1500px] mx-auto pb-10">
      {/* Barra Superior Fixa */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-[#160228] border border-purple-100 dark:border-white/10 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-purple-100 dark:bg-purple-900/40 text-[#7B1F82] dark:text-pink-400 flex items-center justify-center shrink-0">
            <Globe className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white font-['Outfit']">
                Gerenciamento Site
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-100 dark:bg-white/10 text-purple-900 dark:text-purple-200">
                v{version}
              </span>
              {dirty && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900">
                  Alterações não publicadas
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-purple-200/70">
              Edite apresentação, fotos, cores, ordem de seções, trajetória e visibilidade do cardápio em acaidarose.pt
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/site"
            target="_blank"
            rel="noopener noreferrer"
            className="h-9 px-3.5 rounded-xl border border-purple-200 dark:border-white/15 bg-purple-50/70 dark:bg-white/5 hover:bg-purple-100 dark:hover:bg-white/10 text-purple-900 dark:text-white text-xs font-bold inline-flex items-center gap-1.5 transition"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Ver Site</span>
          </a>

          {hasRollback && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={saving}
              onClick={handleRollback}
              className="h-9 rounded-xl text-xs font-bold cursor-pointer"
            >
              <Undo2 className="h-3.5 w-3.5 mr-1.5" />
              Desfazer
            </Button>
          )}

          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={saving}
            onClick={() => setResetConfirmOpen(true)}
            className="h-9 rounded-xl text-xs font-bold cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
            Padrão
          </Button>

          <Button
            type="button"
            size="sm"
            disabled={saving}
            onClick={handlePublish}
            className="h-9 px-4 rounded-xl bg-gradient-to-r from-[#7B1F82] to-[#E6007A] hover:from-[#591360] hover:to-[#C70069] text-white text-xs font-black shadow-md cursor-pointer"
          >
            <Save className="h-3.5 w-3.5 mr-1.5" />
            {saving ? 'A publicar...' : 'Publicar Alterações'}
          </Button>
        </div>
      </div>

      {/* Layout em 2 Colunas: Mapa Visual à Esquerda + Editor Contextual à Direita */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* COLUNA ESQUERDA: MAPA VISUAL DA PÁGINA */}
        <Card className="lg:col-span-4 p-4 rounded-3xl border border-purple-100 dark:border-white/10 bg-white dark:bg-[#160228] space-y-3">
          <div className="flex items-center justify-between border-b border-purple-100 dark:border-white/10 pb-2.5">
            <span className="text-xs font-black uppercase tracking-wider text-purple-700 dark:text-pink-300">
              Mapa Visual do Site
            </span>
            <Button
              type="button"
              size="sm"
              onClick={() => setNewSectionOpen(true)}
              className="h-7 px-2.5 rounded-xl bg-[#7B1F82] hover:bg-[#591360] text-white text-[11px] font-bold cursor-pointer"
            >
              <Plus className="h-3 w-3 mr-1" />
              Nova Seção
            </Button>
          </div>

          {/* 1. Navbar & Glovo */}
          <button
            type="button"
            onClick={() => setActivePanel('navbar')}
            className={`w-full p-3 rounded-2xl border text-left flex items-center justify-between gap-2 transition cursor-pointer ${
              activePanel === 'navbar'
                ? 'border-[#7B1F82] bg-purple-50 dark:bg-purple-900/30'
                : 'border-slate-200 dark:border-white/10 hover:border-purple-300'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span
                style={{ backgroundColor: config.colors.navbarBg }}
                className="h-3.5 w-3.5 rounded-full border border-slate-300 shrink-0"
              />
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Navbar, Marca & Glovo
                </div>
                <div className="text-[10px] text-slate-500">Topo fixo e link delivery</div>
              </div>
            </div>
          </button>

          {/* 2. Seções Ordenáveis (Built-in + Custom) */}
          <div className="space-y-1.5">
            {orderedMapKeys.map((key, idx) => {
              const isCustom = key.startsWith('custom:')
              const customSec = isCustom
                ? customSections.find((s) => s.id === key.slice(7))
                : null
              if (isCustom && !customSec) return null

              const label = isCustom ? customSec!.title : BUILTIN_LABELS[key] || key
              const isEnabled = isCustom
                ? customSec!.isActive
                : config.sectionsEnabled[key] !== false
              const isSelected = activePanel === key

              return (
                <div
                  key={key}
                  className={`p-2.5 rounded-2xl border flex items-center justify-between gap-1.5 transition ${
                    isSelected
                      ? 'border-[#7B1F82] bg-purple-50 dark:bg-purple-900/30'
                      : 'border-slate-200 dark:border-white/10 hover:border-purple-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActivePanel(key as EditorPanelId)}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <span
                      style={{ backgroundColor: getBgDotColor(key) }}
                      className="h-3.5 w-3.5 rounded-full border border-slate-300 shrink-0"
                    />
                    <div className="min-w-0">
                      <div
                        className={`text-xs font-bold truncate ${
                          isEnabled
                            ? 'text-slate-900 dark:text-white'
                            : 'text-slate-400 line-through'
                        }`}
                      >
                        {label}
                      </div>
                      {isCustom && (
                        <div className="text-[10px] text-[#E6007A] font-semibold">
                          Seção Personalizada
                        </div>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveOrderKey(key, -1)}
                      className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                      title="Mover para cima"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === orderedMapKeys.length - 1}
                      onClick={() => moveOrderKey(key, 1)}
                      className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                      title="Mover para baixo"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (isCustom && customSec) {
                          handleSaveCustomSection({ ...customSec, isActive: !customSec.isActive })
                        } else {
                          updateConfig({
                            ...config,
                            sectionsEnabled: {
                              ...config.sectionsEnabled,
                              [key]: !isEnabled,
                            },
                          })
                        }
                      }}
                      className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-white/10 cursor-pointer"
                      title={isEnabled ? 'Ocultar seção' : 'Exibir seção'}
                    >
                      {isEnabled ? (
                        <Eye className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                      )}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>

          {/* 3. Página Especial: Nossa Trajetória (Timeline) */}
          <button
            type="button"
            onClick={() => setActivePanel('timeline')}
            className={`w-full p-3 rounded-2xl border text-left flex items-center justify-between gap-2 transition cursor-pointer ${
              activePanel === 'timeline'
                ? 'border-[#E6007A] bg-pink-50/70 dark:bg-pink-900/20'
                : 'border-pink-200/70 dark:border-white/10 hover:border-[#E6007A]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span className="h-3.5 w-3.5 rounded-full bg-gradient-to-r from-[#7B1F82] to-[#E6007A] shrink-0" />
              <div>
                <div className="text-xs font-black text-slate-900 dark:text-white">
                  Nossa Trajetória (Timeline)
                </div>
                <div className="text-[10px] text-[#E6007A] font-semibold">
                  4 formatos + Live Preview · {timelineEvents.length} marcos
                </div>
              </div>
            </div>
          </button>

          {/* 4. Rodapé */}
          <button
            type="button"
            onClick={() => setActivePanel('footer')}
            className={`w-full p-3 rounded-2xl border text-left flex items-center justify-between gap-2 transition cursor-pointer ${
              activePanel === 'footer'
                ? 'border-[#7B1F82] bg-purple-50 dark:bg-purple-900/30'
                : 'border-slate-200 dark:border-white/10 hover:border-purple-300'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span
                style={{ backgroundColor: config.colors.footerBg }}
                className="h-3.5 w-3.5 rounded-full border border-slate-300 shrink-0"
              />
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">Rodapé</div>
                <div className="text-[10px] text-slate-500">Contactos, Glovo & Copyright</div>
              </div>
            </div>
          </button>
        </Card>

        {/* COLUNA DIREITA: EDITOR CONTEXTUAL DA SEÇÃO SELECIONADA */}
        <Card className="lg:col-span-8 p-5 sm:p-6 rounded-3xl border border-purple-100 dark:border-white/10 bg-white dark:bg-[#160228] space-y-5">
          {/* EDITOR: NAVBAR & GLOVO */}
          {activePanel === 'navbar' && (
            <div className="space-y-5">
              <h2 className="text-base font-black text-slate-900 dark:text-white border-b border-purple-100 dark:border-white/10 pb-2.5">
                Navbar, Marca & Delivery Glovo
              </h2>

              <BrandColorPicker
                label="Cor de Fundo do Navbar"
                value={config.colors.navbarBg}
                onChange={(c) => updateConfig({ ...config, colors: { ...config.colors, navbarBg: c } })}
              />

              <MediaUploadField
                label="Logotipo Oficial"
                value={config.header.logoUrl}
                accept="image/*"
                onChange={(url) => updateConfig({ ...config, header: { ...config.header, logoUrl: url } })}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Nome da Marca</Label>
                  <Input
                    value={config.header.brandName}
                    onChange={(e) =>
                      updateConfig({ ...config, header: { ...config.header, brandName: e.target.value } })
                    }
                    className="h-9 text-xs rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Slogan</Label>
                  <Input
                    value={config.header.slogan}
                    onChange={(e) =>
                      updateConfig({ ...config, header: { ...config.header, slogan: e.target.value } })
                    }
                    className="h-9 text-xs rounded-xl"
                  />
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-xs font-bold text-slate-800 dark:text-white">
                    Fonte Principal dos Títulos do Site
                  </Label>
                  <span className="text-[11px] text-slate-500">
                    Aplica em todas as seções do site
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {SITE_FONT_OPTIONS.map((f) => {
                    const active = (config.header.headingFont || 'Outfit') === f.id
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() =>
                          updateConfig({
                            ...config,
                            header: { ...config.header, headingFont: f.id },
                          })
                        }
                        className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                          active
                            ? 'border-[#7B1F82] bg-purple-50 dark:bg-purple-900/30 ring-2 ring-[#7B1F82]/25'
                            : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:border-purple-300'
                        }`}
                      >
                        <div
                          style={{ fontFamily: `'${f.id}', sans-serif` }}
                          className="text-sm font-black text-slate-900 dark:text-white truncate"
                        >
                          {f.label}
                        </div>
                        <div className="text-[10px] text-slate-500">{f.style}</div>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-amber-50/60 dark:bg-white/5 border border-amber-200 dark:border-white/10 space-y-3">
                <div className="text-xs font-black uppercase tracking-wider text-amber-900 dark:text-amber-300">
                  Delivery Glovo
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-bold">Texto do Botão</Label>
                    <Input
                      value={config.delivery.glovoLabel}
                      onChange={(e) =>
                        updateConfig({
                          ...config,
                          delivery: { ...config.delivery, glovoLabel: e.target.value },
                        })
                      }
                      className="h-9 text-xs rounded-xl bg-white dark:bg-white/5"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-bold">URL de Redirecionamento Glovo</Label>
                    <Input
                      value={config.delivery.glovoUrl}
                      onChange={(e) =>
                        updateConfig({
                          ...config,
                          delivery: { ...config.delivery, glovoUrl: e.target.value },
                        })
                      }
                      className="h-9 text-xs rounded-xl bg-white dark:bg-white/5"
                    />
                  </div>
                </div>

                <MediaUploadField
                  label="Imagem / Selo Glovo"
                  value={config.delivery.glovoImageUrl}
                  accept="image/*"
                  onChange={(url) =>
                    updateConfig({
                      ...config,
                      delivery: { ...config.delivery, glovoImageUrl: url },
                    })
                  }
                />

                <div className="flex flex-wrap gap-5 pt-1 text-xs font-bold">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.delivery.showInShowcase !== false}
                      onChange={(e) =>
                        updateConfig({
                          ...config,
                          delivery: { ...config.delivery, showInShowcase: e.target.checked },
                        })
                      }
                      className="h-4 w-4 accent-[#7B1F82]"
                    />
                    <span>Exibir na faixa do Cardápio</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.delivery.showInFooter !== false}
                      onChange={(e) =>
                        updateConfig({
                          ...config,
                          delivery: { ...config.delivery, showInFooter: e.target.checked },
                        })
                      }
                      className="h-4 w-4 accent-[#7B1F82]"
                    />
                    <span>Exibir no Rodapé</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* EDITOR: APRESENTAÇÃO (HERO) */}
          {activePanel === 'hero' && (
            <div className="space-y-5">
              <h2 className="text-base font-black text-slate-900 dark:text-white border-b border-purple-100 dark:border-white/10 pb-2.5">
                Apresentação Principal (Hero)
              </h2>

              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { id: 'cinematic', label: '4 Atos em Vídeo (Scroll)', desc: 'Apresentação cinematográfica em 4 cenas' },
                  { id: 'simple', label: 'Banner Simples (Foto/Vídeo)', desc: 'Cabeçalho direto com título e botões' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() =>
                      updateConfig({
                        ...config,
                        hero: { ...config.hero, mode: m.id as 'cinematic' | 'simple' },
                      })
                    }
                    className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                      config.hero.mode === m.id
                        ? 'border-[#7B1F82] bg-purple-50 dark:bg-purple-900/30 ring-2 ring-[#7B1F82]/25'
                        : 'border-slate-200 dark:border-white/10'
                    }`}
                  >
                    <div className="text-xs font-black">{m.label}</div>
                    <div className="text-[11px] text-slate-500">{m.desc}</div>
                  </button>
                ))}
              </div>

              {/* Fonte das Frases do Hero */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-xs font-bold text-slate-800 dark:text-white">
                    Fonte das Frases em Destaque (Hero)
                  </Label>
                  <span className="text-[11px] text-slate-500">
                    Padrão aplicado aos 4 Atos e ao Banner Simples
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {SITE_FONT_OPTIONS.map((f) => {
                    const active = (config.hero.fontFamily || config.header.headingFont || 'Outfit') === f.id
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() =>
                          updateConfig({
                            ...config,
                            hero: { ...config.hero, fontFamily: f.id },
                          })
                        }
                        className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                          active
                            ? 'border-[#7B1F82] bg-purple-50 dark:bg-purple-900/30 ring-2 ring-[#7B1F82]/25'
                            : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:border-purple-300'
                        }`}
                      >
                        <div
                          style={{ fontFamily: `'${f.id}', sans-serif` }}
                          className="text-sm font-black text-slate-900 dark:text-white truncate"
                        >
                          {f.label}
                        </div>
                        <div className="text-[10px] text-slate-500">{f.style}</div>
                      </button>
                    )
                  })}
                </div>
              </div>

              {config.hero.mode === 'simple' ? (
                <div className="space-y-3">
                  {/* Prévia em tempo real do Banner Simples */}
                  <div className="p-4 rounded-2xl bg-[#1A0A1C] border border-purple-900/40 space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-purple-300/70">
                      Prévia do Texto sobre o Fundo
                    </div>
                    <div
                      style={{
                        fontFamily: `'${config.hero.fontFamily || config.header.headingFont || 'Outfit'}', sans-serif`,
                        color: config.hero.simpleTitleColor || '#FFFFFF',
                      }}
                      className="text-xl sm:text-2xl font-black leading-tight tracking-tight"
                    >
                      {config.hero.simpleTitle || 'Título Principal'}
                    </div>
                    {config.hero.simpleSubtitle && (
                      <div
                        style={{ color: config.hero.simpleSubtitleColor || '#F3E8FF' }}
                        className="text-xs leading-relaxed"
                      >
                        {config.hero.simpleSubtitle}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-bold">Título Principal</Label>
                    <Input
                      value={config.hero.simpleTitle}
                      onChange={(e) =>
                        updateConfig({ ...config, hero: { ...config.hero, simpleTitle: e.target.value } })
                      }
                      className="h-9 text-xs rounded-xl"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-bold">Cor do Título</Label>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {HERO_TEXT_COLOR_PRESETS.map((p) => (
                          <button
                            key={p.color}
                            type="button"
                            title={p.label}
                            onClick={() =>
                              updateConfig({
                                ...config,
                                hero: { ...config.hero, simpleTitleColor: p.color },
                              })
                            }
                            style={{ backgroundColor: p.color }}
                            className={`h-6 w-6 rounded-full border cursor-pointer transition ${
                              (config.hero.simpleTitleColor || '#FFFFFF').toLowerCase() === p.color.toLowerCase()
                                ? 'ring-2 ring-[#7B1F82] ring-offset-1 border-slate-400'
                                : 'border-slate-300'
                            }`}
                          />
                        ))}
                        <input
                          type="color"
                          value={config.hero.simpleTitleColor || '#FFFFFF'}
                          onChange={(e) =>
                            updateConfig({
                              ...config,
                              hero: { ...config.hero, simpleTitleColor: e.target.value },
                            })
                          }
                          className="h-6 w-8 rounded border border-slate-300 cursor-pointer"
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-bold">Cor do Subtítulo</Label>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {HERO_TEXT_COLOR_PRESETS.map((p) => (
                          <button
                            key={p.color}
                            type="button"
                            title={p.label}
                            onClick={() =>
                              updateConfig({
                                ...config,
                                hero: { ...config.hero, simpleSubtitleColor: p.color },
                              })
                            }
                            style={{ backgroundColor: p.color }}
                            className={`h-6 w-6 rounded-full border cursor-pointer transition ${
                              (config.hero.simpleSubtitleColor || '#F3E8FF').toLowerCase() === p.color.toLowerCase()
                                ? 'ring-2 ring-[#7B1F82] ring-offset-1 border-slate-400'
                                : 'border-slate-300'
                            }`}
                          />
                        ))}
                        <input
                          type="color"
                          value={config.hero.simpleSubtitleColor || '#F3E8FF'}
                          onChange={(e) =>
                            updateConfig({
                              ...config,
                              hero: { ...config.hero, simpleSubtitleColor: e.target.value },
                            })
                          }
                          className="h-6 w-8 rounded border border-slate-300 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-bold">Subtítulo</Label>
                    <textarea
                      rows={2}
                      value={config.hero.simpleSubtitle}
                      onChange={(e) =>
                        updateConfig({ ...config, hero: { ...config.hero, simpleSubtitle: e.target.value } })
                      }
                      className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 text-xs"
                    />
                  </div>
                  <MediaUploadField
                    label="Foto ou Vídeo de Fundo"
                    value={config.hero.simpleMediaUrl}
                    onChange={(url, detected) =>
                      updateConfig({
                        ...config,
                        hero: {
                          ...config.hero,
                          simpleMediaUrl: url,
                          simpleMediaType: detected || config.hero.simpleMediaType,
                        },
                      })
                    }
                  />
                </div>
              ) : (
                <div className="space-y-3">
                  {config.hero.scenes.map((sc, idx) => {
                    const effectiveFont = sc.fontFamily || config.hero.fontFamily || config.header.headingFont || 'Outfit'
                    const effectiveColor = sc.textColor || '#FFFFFF'
                    return (
                    <div
                      key={sc.id || idx}
                      className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-black text-purple-800 dark:text-pink-300">
                          Ato #{idx + 1}
                        </div>
                        <span className="text-[10px] font-semibold text-slate-400">
                          Fonte: {effectiveFont}
                        </span>
                      </div>

                      {/* Mini-prévia da Frase sobre fundo escuro */}
                      <div className="px-4 py-3 rounded-xl bg-[#1A0A1C] flex items-center justify-between gap-3">
                        <div
                          style={{
                            fontFamily: `'${effectiveFont}', sans-serif`,
                            ...(sc.gradient ? {} : { color: effectiveColor }),
                          }}
                          className={`text-lg sm:text-xl font-black leading-tight tracking-tight truncate ${
                            sc.gradient
                              ? 'bg-gradient-to-r from-pink-400 via-fuchsia-400 to-purple-300 bg-clip-text text-transparent'
                              : ''
                          }`}
                        >
                          {sc.phrase || `Ato #${idx + 1}`}
                        </div>
                        <span className="text-[10px] text-purple-200/60 shrink-0">Prévia</span>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-[11px] font-bold">Frase em Destaque</Label>
                        <Input
                          value={sc.phrase}
                          onChange={(e) => {
                            const next = [...config.hero.scenes]
                            next[idx] = { ...sc, phrase: e.target.value }
                            updateConfig({ ...config, hero: { ...config.hero, scenes: next } })
                          }}
                          className="h-9 text-xs rounded-xl bg-white dark:bg-white/5"
                        />
                      </div>

                      {/* Cor e Fonte do Ato */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        <div className="space-y-1.5">
                          <Label className="text-[11px] font-bold">Cor da Frase</Label>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                const next = [...config.hero.scenes]
                                next[idx] = { ...sc, gradient: true }
                                updateConfig({ ...config, hero: { ...config.hero, scenes: next } })
                              }}
                              className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                                sc.gradient
                                  ? 'bg-gradient-to-r from-pink-500 to-purple-600 text-white border-transparent shadow-sm'
                                  : 'bg-white dark:bg-white/5 border-slate-200 text-slate-600'
                              }`}
                            >
                              Gradiente
                            </button>
                            {HERO_TEXT_COLOR_PRESETS.map((p) => (
                              <button
                                key={p.color}
                                type="button"
                                title={p.label}
                                onClick={() => {
                                  const next = [...config.hero.scenes]
                                  next[idx] = { ...sc, gradient: false, textColor: p.color }
                                  updateConfig({ ...config, hero: { ...config.hero, scenes: next } })
                                }}
                                style={{ backgroundColor: p.color }}
                                className={`h-6 w-6 rounded-full border cursor-pointer transition ${
                                  !sc.gradient && effectiveColor.toLowerCase() === p.color.toLowerCase()
                                    ? 'ring-2 ring-[#7B1F82] ring-offset-1 border-slate-400'
                                    : 'border-slate-300'
                                }`}
                              />
                            ))}
                            <input
                              type="color"
                              value={effectiveColor}
                              title="Escolher cor livre"
                              onChange={(e) => {
                                const next = [...config.hero.scenes]
                                next[idx] = { ...sc, gradient: false, textColor: e.target.value }
                                updateConfig({ ...config, hero: { ...config.hero, scenes: next } })
                              }}
                              className="h-6 w-8 rounded border border-slate-300 cursor-pointer"
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <Label className="text-[11px] font-bold">Fonte deste Ato</Label>
                          <select
                            value={sc.fontFamily || ''}
                            onChange={(e) => {
                              const next = [...config.hero.scenes]
                              next[idx] = { ...sc, fontFamily: e.target.value || undefined }
                              updateConfig({ ...config, hero: { ...config.hero, scenes: next } })
                            }}
                            className="w-full h-8 px-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 text-xs font-semibold text-slate-800 dark:text-white"
                          >
                            <option value="">Usar padrão do Hero ({config.hero.fontFamily || 'Outfit'})</option>
                            {SITE_FONT_OPTIONS.map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.label} — {f.style}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <MediaUploadField
                        label="Vídeo MP4 / WebM"
                        value={sc.videoSrc}
                        accept="video/mp4,video/webm"
                        onChange={(url) => {
                          const next = [...config.hero.scenes]
                          next[idx] = { ...sc, videoSrc: url }
                          updateConfig({ ...config, hero: { ...config.hero, scenes: next } })
                        }}
                      />
                      <MediaUploadField
                        label="Imagem de Capa (Poster)"
                        value={sc.poster}
                        accept="image/*"
                        onChange={(url) => {
                          const next = [...config.hero.scenes]
                          next[idx] = { ...sc, poster: url }
                          updateConfig({ ...config, hero: { ...config.hero, scenes: next } })
                        }}
                      />
                    </div>
                  )})}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-purple-100 dark:border-white/10">
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Botão Primário (Texto)</Label>
                  <Input
                    value={config.hero.primaryCtaLabel}
                    onChange={(e) =>
                      updateConfig({ ...config, hero: { ...config.hero, primaryCtaLabel: e.target.value } })
                    }
                    className="h-9 text-xs rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Botão Secundário (Texto)</Label>
                  <Input
                    value={config.hero.secondaryCtaLabel}
                    onChange={(e) =>
                      updateConfig({ ...config, hero: { ...config.hero, secondaryCtaLabel: e.target.value } })
                    }
                    className="h-9 text-xs rounded-xl"
                  />
                </div>
              </div>
            </div>
          )}

          {/* EDITOR: CARDÁPIO & VISIBILIDADE GRANULAR */}
          {activePanel === 'showcase' && (
            <div className="space-y-5">
              <h2 className="text-base font-black text-slate-900 dark:text-white border-b border-purple-100 dark:border-white/10 pb-2.5">
                Cardápio & Visibilidade de Produtos/Opcionais
              </h2>

              <BrandColorPicker
                label="Cor de Fundo da Seção Cardápio"
                value={config.colors.showcaseBg}
                onChange={(c) => updateConfig({ ...config, colors: { ...config.colors, showcaseBg: c } })}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Rótulo Superior</Label>
                  <Input
                    value={config.showcase.eyebrow}
                    onChange={(e) =>
                      updateConfig({ ...config, showcase: { ...config.showcase, eyebrow: e.target.value } })
                    }
                    className="h-9 text-xs rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Título</Label>
                  <Input
                    value={config.showcase.title}
                    onChange={(e) =>
                      updateConfig({ ...config, showcase: { ...config.showcase, title: e.target.value } })
                    }
                    className="h-9 text-xs rounded-xl"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-bold">Subtítulo</Label>
                <Input
                  value={config.showcase.subtitle}
                  onChange={(e) =>
                    updateConfig({ ...config, showcase: { ...config.showcase, subtitle: e.target.value } })
                  }
                  className="h-9 text-xs rounded-xl"
                />
              </div>

              <div className="flex flex-wrap gap-4 text-xs font-bold">
                {[
                  { key: 'showStoreSelector', label: 'Seletor de Lojas' },
                  { key: 'showPrices', label: 'Exibir Preços' },
                  { key: 'showOptionGroups', label: 'Exibir Opcionais no Modal' },
                  { key: 'showFullMenuButton', label: 'Botão Ementa Completa' },
                ].map((opt) => (
                  <label key={opt.key} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={(config.showcase as any)[opt.key] !== false}
                      onChange={(e) =>
                        updateConfig({
                          ...config,
                          showcase: { ...config.showcase, [opt.key]: e.target.checked },
                        })
                      }
                      className="h-4 w-4 accent-[#7B1F82]"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>

              <SiteCatalogVisibilityEditor config={config} onChangeConfig={updateConfig} />
            </div>
          )}

          {/* EDITOR: SOBRE NÓS & APP CASHBACK */}
          {activePanel === 'about' && (
            <div className="space-y-5">
              <h2 className="text-base font-black text-slate-900 dark:text-white border-b border-purple-100 dark:border-white/10 pb-2.5">
                Sobre Nós & App Cashback
              </h2>

              <BrandColorPicker
                label="Cor de Fundo da Seção Sobre Nós"
                value={config.colors.aboutBg}
                onChange={(c) => updateConfig({ ...config, colors: { ...config.colors, aboutBg: c } })}
              />

              <MediaUploadField
                label="Foto dos Fundadores"
                value={config.about.photoUrl}
                accept="image/*"
                onChange={(url) => updateConfig({ ...config, about: { ...config.about, photoUrl: url } })}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Título da Seção</Label>
                  <Input
                    value={config.about.title}
                    onChange={(e) => updateConfig({ ...config, about: { ...config.about, title: e.target.value } })}
                    className="h-9 text-xs rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Selo sobre a Foto</Label>
                  <Input
                    value={config.about.badgeText}
                    onChange={(e) =>
                      updateConfig({ ...config, about: { ...config.about, badgeText: e.target.value } })
                    }
                    className="h-9 text-xs rounded-xl"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-bold">Manchete</Label>
                <Input
                  value={config.about.headline}
                  onChange={(e) =>
                    updateConfig({ ...config, about: { ...config.about, headline: e.target.value } })
                  }
                  className="h-9 text-xs rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-bold">História / Descrição</Label>
                <textarea
                  rows={3}
                  value={config.about.description}
                  onChange={(e) =>
                    updateConfig({ ...config, about: { ...config.about, description: e.target.value } })
                  }
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 text-xs"
                />
              </div>

              {/* Bloco App Cashback */}
              <div className="p-4 rounded-2xl bg-pink-50/50 dark:bg-white/5 border border-pink-200 dark:border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase text-[#E6007A]">
                    App Açaí da Rose Cashback (iOS & Android)
                  </span>
                  <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.about.cashbackApp.showBadges !== false}
                      onChange={(e) =>
                        updateConfig({
                          ...config,
                          about: {
                            ...config.about,
                            cashbackApp: { ...config.about.cashbackApp, showBadges: e.target.checked },
                          },
                        })
                      }
                      className="h-4 w-4 accent-[#E6007A]"
                    />
                    <span>Exibir selos iOS/Android</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-[11px] font-bold">Status (ex: Em breve / Disponível)</Label>
                    <Input
                      value={config.about.cashbackApp.badgeText}
                      onChange={(e) =>
                        updateConfig({
                          ...config,
                          about: {
                            ...config.about,
                            cashbackApp: { ...config.about.cashbackApp, badgeText: e.target.value },
                          },
                        })
                      }
                      className="h-8 text-xs rounded-xl bg-white dark:bg-white/5"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px] font-bold">Link App Store iOS (vazio = só imagem)</Label>
                    <Input
                      value={config.about.cashbackApp.iosUrl}
                      onChange={(e) =>
                        updateConfig({
                          ...config,
                          about: {
                            ...config.about,
                            cashbackApp: { ...config.about.cashbackApp, iosUrl: e.target.value },
                          },
                        })
                      }
                      placeholder="https://apps.apple.com/..."
                      className="h-8 text-xs rounded-xl bg-white dark:bg-white/5"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] font-bold">Link Google Play Android (vazio = só imagem)</Label>
                  <Input
                    value={config.about.cashbackApp.androidUrl}
                    onChange={(e) =>
                      updateConfig({
                        ...config,
                        about: {
                          ...config.about,
                          cashbackApp: { ...config.about.cashbackApp, androidUrl: e.target.value },
                        },
                      })
                    }
                    placeholder="https://play.google.com/..."
                    className="h-8 text-xs rounded-xl bg-white dark:bg-white/5"
                  />
                </div>
              </div>
            </div>
          )}

          {/* EDITOR: NOSSA TRAJETÓRIA (TIMELINE + LIVE PREVIEW) */}
          {activePanel === 'timeline' && (
            <SiteTimelineEditor
              config={config}
              onChangeConfig={updateConfig}
              events={timelineEvents}
              onEventsChange={setTimelineEvents}
            />
          )}

          {/* EDITOR: ESPECIALIDADES */}
          {activePanel === 'specials' && (
            <div className="space-y-4">
              <h2 className="text-base font-black text-slate-900 dark:text-white border-b border-purple-100 dark:border-white/10 pb-2.5">
                Especialidades da Casa
              </h2>
              <BrandColorPicker
                label="Cor de Fundo da Seção Especialidades"
                value={config.colors.specialsBg}
                onChange={(c) => updateConfig({ ...config, colors: { ...config.colors, specialsBg: c } })}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Rótulo Superior</Label>
                  <Input
                    value={config.specials.eyebrow}
                    onChange={(e) =>
                      updateConfig({ ...config, specials: { ...config.specials, eyebrow: e.target.value } })
                    }
                    className="h-9 text-xs rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Título</Label>
                  <Input
                    value={config.specials.title}
                    onChange={(e) =>
                      updateConfig({ ...config, specials: { ...config.specials, title: e.target.value } })
                    }
                    className="h-9 text-xs rounded-xl"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-bold">Subtítulo</Label>
                <Input
                  value={config.specials.subtitle}
                  onChange={(e) =>
                    updateConfig({ ...config, specials: { ...config.specials, subtitle: e.target.value } })
                  }
                  className="h-9 text-xs rounded-xl"
                />
              </div>
              <SiteSpecialsProductPicker config={config} onChangeConfig={updateConfig} />
            </div>
          )}

          {/* EDITOR: QUALIDADE (CRUD DE PILARES) */}
          {activePanel === 'quality' && (
            <div className="space-y-5">
              <h2 className="text-base font-black text-slate-900 dark:text-white border-b border-purple-100 dark:border-white/10 pb-2.5">
                Qualidade & Pilares
              </h2>
              <BrandColorPicker
                label="Cor de Fundo da Seção Qualidade"
                value={config.colors.qualityBg}
                onChange={(c) => updateConfig({ ...config, colors: { ...config.colors, qualityBg: c } })}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Título</Label>
                  <Input
                    value={config.quality.title}
                    onChange={(e) =>
                      updateConfig({ ...config, quality: { ...config.quality, title: e.target.value } })
                    }
                    className="h-9 text-xs rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Subtítulo</Label>
                  <Input
                    value={config.quality.subtitle}
                    onChange={(e) =>
                      updateConfig({ ...config, quality: { ...config.quality, subtitle: e.target.value } })
                    }
                    className="h-9 text-xs rounded-xl"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-black uppercase text-purple-700 dark:text-pink-300">
                    Pilares ({config.quality.pillars.length})
                  </Label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      updateConfig({
                        ...config,
                        quality: {
                          ...config.quality,
                          pillars: [
                            ...config.quality.pillars,
                            {
                              id: `p-${Date.now().toString(36)}`,
                              title: 'Novo Pilar',
                              desc: 'Descrição do diferencial...',
                              accentColor: '#7B1F82',
                            },
                          ],
                        },
                      })
                    }
                    className="h-8 text-xs font-bold rounded-xl cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    Adicionar Pilar
                  </Button>
                </div>

                {config.quality.pillars.map((p, idx) => (
                  <div
                    key={p.id || idx}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Input
                        value={p.title}
                        onChange={(e) => {
                          const next = [...config.quality.pillars]
                          next[idx] = { ...p, title: e.target.value }
                          updateConfig({ ...config, quality: { ...config.quality, pillars: next } })
                        }}
                        className="h-8 text-xs font-bold rounded-xl bg-white dark:bg-white/5"
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() =>
                          updateConfig({
                            ...config,
                            quality: {
                              ...config.quality,
                              pillars: config.quality.pillars.filter((_, i) => i !== idx),
                            },
                          })
                        }
                        className="h-8 w-8 text-red-500 cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    <textarea
                      rows={2}
                      value={p.desc}
                      onChange={(e) => {
                        const next = [...config.quality.pillars]
                        next[idx] = { ...p, desc: e.target.value }
                        updateConfig({ ...config, quality: { ...config.quality, pillars: next } })
                      }}
                      className="w-full p-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* EDITOR: FRANQUIA */}
          {activePanel === 'franchise' && (
            <div className="space-y-4">
              <h2 className="text-base font-black text-slate-900 dark:text-white border-b border-purple-100 dark:border-white/10 pb-2.5">
                Seja um Franchisado
              </h2>
              <BrandColorPicker
                label="Cor de Fundo da Seção Franquia"
                value={config.colors.franchiseBg}
                onChange={(c) => updateConfig({ ...config, colors: { ...config.colors, franchiseBg: c } })}
              />
              <MediaUploadField
                label="Foto dos Fundadores / Franchisados"
                value={config.franchise.photoUrl}
                accept="image/*"
                onChange={(url) =>
                  updateConfig({ ...config, franchise: { ...config.franchise, photoUrl: url } })
                }
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Título da Seção</Label>
                  <Input
                    value={config.franchise.title}
                    onChange={(e) =>
                      updateConfig({ ...config, franchise: { ...config.franchise, title: e.target.value } })
                    }
                    className="h-9 text-xs rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Chamada Principal</Label>
                  <Input
                    value={config.franchise.heading}
                    onChange={(e) =>
                      updateConfig({ ...config, franchise: { ...config.franchise, heading: e.target.value } })
                    }
                    className="h-9 text-xs rounded-xl"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-bold">Texto 1</Label>
                <textarea
                  rows={2}
                  value={config.franchise.paragraph1}
                  onChange={(e) =>
                    updateConfig({ ...config, franchise: { ...config.franchise, paragraph1: e.target.value } })
                  }
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-bold">Texto 2</Label>
                <textarea
                  rows={2}
                  value={config.franchise.paragraph2}
                  onChange={(e) =>
                    updateConfig({ ...config, franchise: { ...config.franchise, paragraph2: e.target.value } })
                  }
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-bold">Frase em Destaque</Label>
                <Input
                  value={config.franchise.highlightBox}
                  onChange={(e) =>
                    updateConfig({ ...config, franchise: { ...config.franchise, highlightBox: e.target.value } })
                  }
                  className="h-9 text-xs rounded-xl"
                />
              </div>
            </div>
          )}

          {/* EDITOR: NOSSAS LOJAS */}
          {activePanel === 'location' && (
            <div className="space-y-4">
              <h2 className="text-base font-black text-slate-900 dark:text-white border-b border-purple-100 dark:border-white/10 pb-2.5">
                Nossas Lojas em Portugal
              </h2>
              <BrandColorPicker
                label="Cor de Fundo da Seção Lojas"
                value={config.colors.locationBg}
                onChange={(c) => updateConfig({ ...config, colors: { ...config.colors, locationBg: c } })}
              />
              <MediaUploadField
                label="Foto Padrão da Fachada"
                value={config.location.defaultFacadeUrl}
                accept="image/*"
                onChange={(url) =>
                  updateConfig({ ...config, location: { ...config.location, defaultFacadeUrl: url } })
                }
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Título da Seção</Label>
                  <Input
                    value={config.location.title}
                    onChange={(e) =>
                      updateConfig({ ...config, location: { ...config.location, title: e.target.value } })
                    }
                    className="h-9 text-xs rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Frase de Boas-Vindas</Label>
                  <Input
                    value={config.location.heading}
                    onChange={(e) =>
                      updateConfig({ ...config, location: { ...config.location, heading: e.target.value } })
                    }
                    className="h-9 text-xs rounded-xl"
                  />
                </div>
              </div>
              <p className="text-[11px] text-slate-500">
                Nota: moradas, horários semanais, aviso de férias e telefones de cada loja são carregados automaticamente de Configurações da Unidade.
              </p>
            </div>
          )}

          {/* EDITOR: RODAPÉ */}
          {activePanel === 'footer' && (
            <div className="space-y-4">
              <h2 className="text-base font-black text-slate-900 dark:text-white border-b border-purple-100 dark:border-white/10 pb-2.5">
                Rodapé
              </h2>
              <BrandColorPicker
                label="Cor de Fundo do Rodapé"
                value={config.colors.footerBg}
                onChange={(c) => updateConfig({ ...config, colors: { ...config.colors, footerBg: c } })}
              />
              <div className="space-y-1">
                <Label className="text-xs font-bold">Descrição Institucional</Label>
                <textarea
                  rows={2}
                  value={config.footer.description}
                  onChange={(e) =>
                    updateConfig({ ...config, footer: { ...config.footer, description: e.target.value } })
                  }
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 text-xs"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Telefone Geral</Label>
                  <Input
                    value={config.footer.phone}
                    onChange={(e) =>
                      updateConfig({ ...config, footer: { ...config.footer, phone: e.target.value } })
                    }
                    className="h-9 text-xs rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Instagram</Label>
                  <Input
                    value={config.footer.instagramHandle}
                    onChange={(e) =>
                      updateConfig({ ...config, footer: { ...config.footer, instagramHandle: e.target.value } })
                    }
                    className="h-9 text-xs rounded-xl"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-bold">Texto de Copyright</Label>
                <Input
                  value={config.footer.copyrightText}
                  onChange={(e) =>
                    updateConfig({ ...config, footer: { ...config.footer, copyrightText: e.target.value } })
                  }
                  className="h-9 text-xs rounded-xl"
                />
              </div>
            </div>
          )}

          {/* EDITOR: SEÇÃO PERSONALIZADA */}
          {activeCustomSection && (
            <SiteCustomSectionEditor
              section={activeCustomSection}
              onChange={(updated) =>
                setCustomSections((prev) =>
                  prev.map((s) => (s.id === updated.id ? updated : s))
                )
              }
              onSave={() => handleSaveCustomSection(activeCustomSection)}
              onDuplicate={() => handleDuplicateCustomSection(activeCustomSection)}
              onDelete={() => handleDeleteCustomSection(activeCustomSection.id)}
              saving={savingSection}
            />
          )}
        </Card>
      </div>

      {/* Modal Wizard: Nova Seção Personalizada */}
      <Dialog open={newSectionOpen} onOpenChange={setNewSectionOpen}>
        <DialogContent className="max-w-lg rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-black font-['Outfit']">
              Adicionar Nova Seção ao Site
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1">
              <Label className="text-xs font-bold">Título da Seção *</Label>
              <Input
                value={newSectionTitle}
                onChange={(e) => setNewSectionTitle(e.target.value)}
                placeholder="Ex: Novidades de Verão, Eventos & Catering"
                className="h-10 text-xs rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold">Tipo de Layout</Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(
                  [
                    ['SPLIT_IMAGE_RIGHT', 'Texto + Foto à Direita'],
                    ['SPLIT_IMAGE_LEFT', 'Foto à Esquerda + Texto'],
                    ['CENTER_BANNER', 'Banner Central'],
                    ['CARDS_GRID', 'Grade de Cards'],
                    ['VIDEO_FEATURE', 'Vídeo em Destaque'],
                  ] as Array<[SiteLayoutType, string]>
                ).map(([val, lbl]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setNewSectionLayout(val)}
                    className={`p-2.5 rounded-xl border text-left text-xs font-bold cursor-pointer ${
                      newSectionLayout === val
                        ? 'border-[#7B1F82] bg-purple-50 dark:bg-purple-900/30'
                        : 'border-slate-200 dark:border-white/10'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <BrandColorPicker
              label="Cor de Fundo Inicial"
              value={newSectionBg}
              onChange={setNewSectionBg}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setNewSectionOpen(false)}
              className="rounded-xl text-xs cursor-pointer"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={savingSection}
              onClick={handleCreateCustomSection}
              className="rounded-xl bg-[#7B1F82] hover:bg-[#591360] text-white text-xs font-bold cursor-pointer"
            >
              {savingSection ? 'A criar...' : 'Criar Seção'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Confirmação: Restaurar Padrão */}
      <Dialog open={resetConfirmOpen} onOpenChange={setResetConfirmOpen}>
        <DialogContent className="max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-base font-black">Restaurar Configuração Padrão?</DialogTitle>
          </DialogHeader>
          <p className="text-xs text-slate-600 dark:text-purple-200/80 leading-relaxed">
            Os textos, cores e ordem das seções padrão voltarão ao modelo original. A versão atual ficará salva no histórico caso deseje desfazer.
          </p>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setResetConfirmOpen(false)}
              className="rounded-xl text-xs cursor-pointer"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={saving}
              onClick={handleReset}
              className="rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
            >
              Confirmar Restauração
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
