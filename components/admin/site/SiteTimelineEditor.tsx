'use client'

import React, { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  SiteConfig,
  SiteTimelineEvent,
  TimelineLayoutType,
} from '@/types/siteConfig'
import { useAuthStore } from '@/lib/stores/authStore'
import { MediaUploadField, BrandColorPicker } from './MediaUploadField'
import TimelineRenderer from '@/components/landing/TimelineRenderer'
import { notifySiteConfigUpdated } from '@/lib/utils/siteSync'
import { Plus, Trash2, ArrowUp, ArrowDown, Eye, EyeOff, Edit3, Check, X } from 'lucide-react'

const TIMELINE_LAYOUTS: Array<{ value: TimelineLayoutType; label: string; desc: string }> = [
  {
    value: 'VERTICAL_ALTERNATING',
    label: 'Clássica Alternada',
    desc: 'Eixo central roxo com cartões alternando esquerda e direita',
  },
  {
    value: 'VERTICAL_LEFT_EDITORIAL',
    label: 'Editorial Minimalista',
    desc: 'Linha à esquerda com anos em destaque e fotos ao lado',
  },
  {
    value: 'HORIZONTAL_CAROUSEL',
    label: 'Carrossel Horizontal',
    desc: 'Marcos lado a lado com linha conectora em scroll horizontal',
  },
  {
    value: 'STORY_CHAPTERS',
    label: 'Capítulos em Revista',
    desc: 'Blocos amplos alternando texto e foto/vídeo por capítulo',
  },
]

interface SiteTimelineEditorProps {
  config: SiteConfig
  onChangeConfig: (next: SiteConfig) => void
  events: SiteTimelineEvent[]
  onEventsChange: (next: SiteTimelineEvent[]) => void
}

export default function SiteTimelineEditor({
  config,
  onChangeConfig,
  events,
  onEventsChange,
}: SiteTimelineEditorProps) {
  const { authFetch } = useAuthStore()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [savingEvent, setSavingEvent] = useState(false)
  const [form, setForm] = useState<Partial<SiteTimelineEvent>>({
    periodLabel: '',
    title: '',
    badgeText: '',
    description: '',
    mediaUrl: '',
    mediaType: 'IMAGE',
    location: '',
    accentColor: '#7B1F82',
    isActive: true,
  })
  const [showNewForm, setShowNewForm] = useState(false)

  const startCreate = () => {
    setEditingId(null)
    setForm({
      periodLabel: String(new Date().getFullYear()),
      title: '',
      badgeText: '',
      description: '',
      mediaUrl: '',
      mediaType: 'IMAGE',
      location: '',
      accentColor: '#7B1F82',
      displayOrder: (events.length + 1) * 10,
      isActive: true,
    })
    setShowNewForm(true)
  }

  const startEdit = (ev: SiteTimelineEvent) => {
    setShowNewForm(false)
    setEditingId(ev.id)
    setForm({ ...ev })
  }

  const handleSaveEvent = async () => {
    if (!form.periodLabel?.trim() || !form.title?.trim()) {
      toast.error('Preencha o Período/Ano e o Título do marco')
      return
    }
    setSavingEvent(true)
    try {
      if (editingId) {
        const res = await authFetch(`/api/site-timeline/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data?.error || 'Erro ao atualizar marco')
        onEventsChange(events.map((e) => (e.id === editingId ? data.event : e)))
        setEditingId(null)
        notifySiteConfigUpdated()
        toast.success('Marco atualizado')
      } else {
        const res = await authFetch('/api/site-timeline', {
          method: 'POST',
          body: JSON.stringify(form),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data?.error || 'Erro ao criar marco')
        onEventsChange([...events, data.event])
        setShowNewForm(false)
        notifySiteConfigUpdated()
        toast.success('Marco adicionado à trajetória')
      }
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao guardar marco')
    } finally {
      setSavingEvent(false)
    }
  }

  const handleDeleteEvent = async (id: string) => {
    try {
      const res = await authFetch(`/api/site-timeline/${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Erro ao excluir marco')
      onEventsChange(events.filter((e) => e.id !== id))
      if (editingId === id) setEditingId(null)
      notifySiteConfigUpdated()
      toast.success('Marco removido')
    } catch (err: any) {
      toast.error(err?.message || 'Falha ao remover marco')
    }
  }

  const handleToggleActive = async (ev: SiteTimelineEvent) => {
    try {
      const res = await authFetch(`/api/site-timeline/${ev.id}`, {
        method: 'PUT',
        body: JSON.stringify({ isActive: !ev.isActive }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'Erro')
      onEventsChange(events.map((e) => (e.id === ev.id ? data.event : e)))
      notifySiteConfigUpdated()
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao alternar visibilidade')
    }
  }

  const handleMove = async (index: number, dir: -1 | 1) => {
    const sorted = [...events].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
    const targetIdx = index + dir
    if (targetIdx < 0 || targetIdx >= sorted.length) return
    const copy = [...sorted]
    const tmp = copy[index]
    copy[index] = copy[targetIdx]
    copy[targetIdx] = tmp

    const reordered = copy.map((ev, i) => ({ ...ev, displayOrder: (i + 1) * 10 }))
    onEventsChange(reordered)

    try {
      await Promise.all(
        reordered.map((ev) =>
          authFetch(`/api/site-timeline/${ev.id}`, {
            method: 'PUT',
            body: JSON.stringify({ displayOrder: ev.displayOrder }),
          })
        )
      )
      notifySiteConfigUpdated()
    } catch {
      toast.error('Erro ao salvar nova ordem')
    }
  }

  const sortedEvents = [...events].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))

  return (
    <div className="space-y-6">
      {/* Configurações da Página & Botão */}
      <div className="space-y-4">
        <div className="flex items-center justify-between p-3.5 rounded-2xl bg-purple-50/70 dark:bg-white/5 border border-purple-200 dark:border-white/10">
          <div>
            <div className="text-xs font-black text-slate-900 dark:text-white">
              Exibir botão &quot;Ver Nossa Trajetória&quot; abaixo de Sobre Nós
            </div>
            <div className="text-[11px] text-slate-500 dark:text-purple-200/70">
              Abre a página dedicada de Timeline (/trajetoria)
            </div>
          </div>
          <input
            type="checkbox"
            checked={config.timeline.showButton !== false}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                timeline: { ...config.timeline, showButton: e.target.checked },
              })
            }
            className="h-4 w-4 accent-[#7B1F82] cursor-pointer"
          />
        </div>

        <BrandColorPicker
          label="Cor de Fundo da Página Nossa Trajetória"
          value={config.colors.timelineBg || '#FFFFFF'}
          onChange={(c) =>
            onChangeConfig({ ...config, colors: { ...config.colors, timelineBg: c } })
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs font-bold">Texto do Botão</Label>
            <Input
              value={config.timeline.buttonLabel}
              onChange={(e) =>
                onChangeConfig({
                  ...config,
                  timeline: { ...config.timeline, buttonLabel: e.target.value },
                })
              }
              className="h-9 text-xs rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-bold">Subtítulo do Botão</Label>
            <Input
              value={config.timeline.buttonSubtitle}
              onChange={(e) =>
                onChangeConfig({
                  ...config,
                  timeline: { ...config.timeline, buttonSubtitle: e.target.value },
                })
              }
              className="h-9 text-xs rounded-xl"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs font-bold">Título da Página</Label>
            <Input
              value={config.timeline.title}
              onChange={(e) =>
                onChangeConfig({
                  ...config,
                  timeline: { ...config.timeline, title: e.target.value },
                })
              }
              className="h-9 text-xs rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-bold">Subtítulo da Página</Label>
            <Input
              value={config.timeline.subtitle}
              onChange={(e) =>
                onChangeConfig({
                  ...config,
                  timeline: { ...config.timeline, subtitle: e.target.value },
                })
              }
              className="h-9 text-xs rounded-xl"
            />
          </div>
        </div>
      </div>

      {/* Seletor de 4 Formatos de Timeline */}
      <div className="space-y-2.5">
        <Label className="text-xs font-black uppercase tracking-wider text-purple-700 dark:text-pink-300">
          Formato de Exibição da Timeline
        </Label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {TIMELINE_LAYOUTS.map((opt) => {
            const active = config.timeline.layout === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() =>
                  onChangeConfig({
                    ...config,
                    timeline: { ...config.timeline, layout: opt.value },
                  })
                }
                className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                  active
                    ? 'border-[#7B1F82] bg-purple-50 dark:bg-purple-900/30 ring-2 ring-[#7B1F82]/25'
                    : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:border-purple-300'
                }`}
              >
                <div className="text-xs font-black text-slate-900 dark:text-white">
                  {opt.label}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-purple-200/70 mt-0.5">
                  {opt.desc}
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* CRUD de Marcos da Timeline */}
      <div className="space-y-3 border-t border-purple-100 dark:border-white/10 pt-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-black uppercase tracking-wider text-purple-700 dark:text-pink-300">
              Marcos da Trajetória ({sortedEvents.length})
            </div>
            <div className="text-[11px] text-slate-500 dark:text-purple-200/70">
              Adicione, edite, reordene ou remova os capítulos da história
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={startCreate}
            className="h-8 rounded-xl bg-[#7B1F82] hover:bg-[#591360] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            Novo Marco
          </Button>
        </div>

        {(showNewForm || editingId) && (
          <div className="p-4 rounded-2xl bg-purple-50/70 dark:bg-white/5 border border-purple-200 dark:border-white/15 space-y-3">
            <div className="text-xs font-black text-purple-900 dark:text-pink-300">
              {editingId ? 'Editar Marco' : 'Novo Marco da Trajetória'}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-[11px] font-bold">Ano / Período *</Label>
                <Input
                  value={form.periodLabel || ''}
                  onChange={(e) => setForm({ ...form, periodLabel: e.target.value })}
                  placeholder="Ex: 2023 ou Março 2024"
                  className="h-9 text-xs rounded-xl bg-white dark:bg-white/5"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-[11px] font-bold">Título *</Label>
                <Input
                  value={form.title || ''}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Ex: Inauguração da Primeira Loja"
                  className="h-9 text-xs rounded-xl bg-white dark:bg-white/5"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-[11px] font-bold">Etiqueta (opcional)</Label>
                <Input
                  value={form.badgeText || ''}
                  onChange={(e) => setForm({ ...form, badgeText: e.target.value })}
                  placeholder="Ex: Fundação, Expansão"
                  className="h-9 text-xs rounded-xl bg-white dark:bg-white/5"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] font-bold">Localização (opcional)</Label>
                <Input
                  value={form.location || ''}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder="Ex: Figueira da Foz"
                  className="h-9 text-xs rounded-xl bg-white dark:bg-white/5"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] font-bold">Cor do Destaque</Label>
                <div className="flex items-center gap-2 pt-1">
                  {['#7B1F82', '#E6007A', '#5B9B23', '#84CC16'].map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setForm({ ...form, accentColor: col })}
                      style={{ backgroundColor: col }}
                      className={`h-6 w-6 rounded-full cursor-pointer border-2 ${
                        form.accentColor === col ? 'border-slate-900 scale-110' : 'border-white'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-[11px] font-bold">Descrição</Label>
              <textarea
                rows={3}
                value={form.description || ''}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Conte o que aconteceu neste momento da história..."
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 text-xs"
              />
            </div>

            <MediaUploadField
              label="Foto ou Vídeo do Marco (opcional)"
              value={form.mediaUrl || ''}
              onChange={(url, detected) =>
                setForm({
                  ...form,
                  mediaUrl: url,
                  mediaType: detected || form.mediaType || 'IMAGE',
                })
              }
            />

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setEditingId(null)
                  setShowNewForm(false)
                }}
                className="h-8 text-xs rounded-xl cursor-pointer"
              >
                <X className="h-3.5 w-3.5 mr-1" />
                Cancelar
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={savingEvent}
                onClick={handleSaveEvent}
                className="h-8 text-xs font-bold rounded-xl bg-[#7B1F82] hover:bg-[#591360] text-white cursor-pointer"
              >
                <Check className="h-3.5 w-3.5 mr-1" />
                {savingEvent ? 'A guardar...' : 'Guardar Marco'}
              </Button>
            </div>
          </div>
        )}

        {/* Lista de marcos */}
        <div className="space-y-2">
          {sortedEvents.map((ev, idx) => (
            <div
              key={ev.id}
              className="p-3 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  style={{ backgroundColor: ev.accentColor || '#7B1F82' }}
                  className="px-2.5 py-1 rounded-full text-white text-[10px] font-black shrink-0"
                >
                  {ev.periodLabel}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {ev.title}
                  </div>
                  {ev.location && (
                    <div className="text-[11px] text-slate-500 dark:text-purple-200/70 truncate">
                      {ev.location}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={idx === 0}
                  onClick={() => handleMove(idx, -1)}
                  className="h-7 w-7 cursor-pointer"
                  title="Subir"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={idx === sortedEvents.length - 1}
                  onClick={() => handleMove(idx, 1)}
                  className="h-7 w-7 cursor-pointer"
                  title="Descer"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => handleToggleActive(ev)}
                  className="h-7 w-7 cursor-pointer"
                  title={ev.isActive ? 'Ocultar' : 'Exibir'}
                >
                  {ev.isActive ? (
                    <Eye className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                  )}
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => startEdit(ev)}
                  className="h-7 w-7 cursor-pointer"
                  title="Editar"
                >
                  <Edit3 className="h-3.5 w-3.5 text-purple-600" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => handleDeleteEvent(ev.id)}
                  className="h-7 w-7 cursor-pointer"
                  title="Excluir"
                >
                  <Trash2 className="h-3.5 w-3.5 text-red-500" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* LIVE PREVIEW EM TEMPO REAL */}
      <div className="space-y-2.5 border-t border-purple-100 dark:border-white/10 pt-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-black uppercase tracking-wider text-purple-700 dark:text-pink-300">
            Live Preview ({TIMELINE_LAYOUTS.find((l) => l.value === config.timeline.layout)?.label})
          </span>
          <a
            href="/site/trajetoria"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-bold text-[#7B1F82] dark:text-pink-400 hover:underline"
          >
            Abrir página /trajetoria
          </a>
        </div>
        <div
          style={{ backgroundColor: config.colors.timelineBg || '#FFFFFF' }}
          className="p-5 rounded-3xl border border-purple-200 dark:border-white/15 max-h-[520px] overflow-y-auto text-[#1A0A1C]"
        >
          <TimelineRenderer events={sortedEvents} layout={config.timeline.layout} compact />
        </div>
      </div>
    </div>
  )
}
