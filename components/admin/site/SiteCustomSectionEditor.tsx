'use client'

import React from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  SiteCustomSection,
  SiteLayoutType,
} from '@/types/siteConfig'
import { MediaUploadField, BrandColorPicker } from './MediaUploadField'
import { Plus, Trash2, Copy, Save } from 'lucide-react'

const LAYOUT_OPTIONS: Array<{ value: SiteLayoutType; label: string; desc: string }> = [
  { value: 'SPLIT_IMAGE_RIGHT', label: 'Texto + Foto à Direita', desc: 'Coluna de texto à esquerda e mídia à direita' },
  { value: 'SPLIT_IMAGE_LEFT', label: 'Foto à Esquerda + Texto', desc: 'Mídia à esquerda e coluna de texto à direita' },
  { value: 'CENTER_BANNER', label: 'Banner Central', desc: 'Título, texto e botão centralizados em destaque' },
  { value: 'CARDS_GRID', label: 'Grade de Cards', desc: 'Cards ilimitados em grade responsiva' },
  { value: 'VIDEO_FEATURE', label: 'Vídeo em Destaque', desc: 'Vídeo widescreen 16:9 com título e CTA' },
]

interface SiteCustomSectionEditorProps {
  section: SiteCustomSection
  onChange: (next: SiteCustomSection) => void
  onSave: () => void
  onDuplicate: () => void
  onDelete: () => void
  saving: boolean
}

export default function SiteCustomSectionEditor({
  section,
  onChange,
  onSave,
  onDuplicate,
  onDelete,
  saving,
}: SiteCustomSectionEditorProps) {
  const addCard = () => {
    onChange({
      ...section,
      items: [
        ...(section.items || []),
        {
          id: `card-${Date.now().toString(36)}`,
          tag: 'Destaque',
          title: 'Novo Card',
          description: 'Descrição do card...',
          imageUrl: '',
        },
      ],
    })
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-purple-100 dark:border-white/10">
        <div>
          <div className="text-sm font-black text-slate-900 dark:text-white">
            Seção Personalizada: {section.title}
          </div>
          <div className="text-[11px] font-mono text-slate-500">#{section.slug}</div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onDuplicate}
            className="h-8 text-xs font-bold rounded-xl cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5 mr-1" />
            Duplicar
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onDelete}
            className="h-8 text-xs font-bold rounded-xl text-red-600 border-red-200 hover:bg-red-50 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5 mr-1" />
            Excluir
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={saving}
            onClick={onSave}
            className="h-8 text-xs font-bold rounded-xl bg-[#7B1F82] hover:bg-[#591360] text-white cursor-pointer"
          >
            <Save className="h-3.5 w-3.5 mr-1" />
            {saving ? 'A guardar...' : 'Guardar Seção'}
          </Button>
        </div>
      </div>

      {/* Layout */}
      <div className="space-y-2">
        <Label className="text-xs font-bold">Layout da Seção</Label>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {LAYOUT_OPTIONS.map((opt) => {
            const active = section.layoutType === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange({ ...section, layoutType: opt.value })}
                className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                  active
                    ? 'border-[#7B1F82] bg-purple-50 dark:bg-purple-900/30 ring-2 ring-[#7B1F82]/25'
                    : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:border-purple-300'
                }`}
              >
                <div className="text-xs font-black text-slate-900 dark:text-white">{opt.label}</div>
                <div className="text-[10px] text-slate-500 dark:text-purple-200/70 mt-0.5">
                  {opt.desc}
                </div>
              </button>
            )
          })}
        </div>
      </div>

      <BrandColorPicker
        label="Cor de Fundo da Seção"
        value={section.bgColor || '#FFFFFF'}
        onChange={(c) => onChange({ ...section, bgColor: c })}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label className="text-xs font-bold">Rótulo Superior (opcional)</Label>
          <Input
            value={section.eyebrow || ''}
            onChange={(e) => onChange({ ...section, eyebrow: e.target.value })}
            placeholder="Ex: Novidade, Campanha"
            className="h-9 text-xs rounded-xl"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs font-bold">Título Principal *</Label>
          <Input
            value={section.title}
            onChange={(e) => onChange({ ...section, title: e.target.value })}
            className="h-9 text-xs rounded-xl"
          />
        </div>
      </div>

      <div className="space-y-1">
        <Label className="text-xs font-bold">Subtítulo (opcional)</Label>
        <Input
          value={section.subtitle || ''}
          onChange={(e) => onChange({ ...section, subtitle: e.target.value })}
          className="h-9 text-xs rounded-xl"
        />
      </div>

      <div className="space-y-1">
        <Label className="text-xs font-bold">Texto / Conteúdo</Label>
        <textarea
          rows={4}
          value={section.body || ''}
          onChange={(e) => onChange({ ...section, body: e.target.value })}
          className="w-full p-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 text-xs"
        />
      </div>

      {section.layoutType !== 'CARDS_GRID' && (
        <MediaUploadField
          label="Foto ou Vídeo da Seção"
          value={section.mediaUrl || ''}
          onChange={(url, detected) =>
            onChange({
              ...section,
              mediaUrl: url,
              mediaType: detected || section.mediaType || 'IMAGE',
            })
          }
        />
      )}

      {/* CRUD de Cards quando layoutType === 'CARDS_GRID' */}
      {section.layoutType === 'CARDS_GRID' && (
        <div className="space-y-3 border-t border-purple-100 dark:border-white/10 pt-4">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-black uppercase text-purple-700 dark:text-pink-300">
              Cards da Grade ({(section.items || []).length})
            </Label>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={addCard}
              className="h-8 text-xs font-bold rounded-xl cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 mr-1" />
              Adicionar Card
            </Button>
          </div>

          <div className="space-y-3">
            {(section.items || []).map((card, idx) => (
              <div
                key={card.id || idx}
                className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700 dark:text-purple-200">
                    Card #{idx + 1}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      onChange({
                        ...section,
                        items: (section.items || []).filter((_, i) => i !== idx),
                      })
                    }
                    className="h-7 text-xs text-red-500 cursor-pointer"
                  >
                    Remover
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Input
                    value={card.tag || ''}
                    onChange={(e) => {
                      const next = [...(section.items || [])]
                      next[idx] = { ...card, tag: e.target.value }
                      onChange({ ...section, items: next })
                    }}
                    placeholder="Etiqueta (opcional)"
                    className="h-8 text-xs rounded-xl bg-white dark:bg-white/5"
                  />
                  <Input
                    value={card.title}
                    onChange={(e) => {
                      const next = [...(section.items || [])]
                      next[idx] = { ...card, title: e.target.value }
                      onChange({ ...section, items: next })
                    }}
                    placeholder="Título do Card"
                    className="h-8 text-xs rounded-xl bg-white dark:bg-white/5"
                  />
                </div>

                <textarea
                  rows={2}
                  value={card.description}
                  onChange={(e) => {
                    const next = [...(section.items || [])]
                    next[idx] = { ...card, description: e.target.value }
                    onChange({ ...section, items: next })
                  }}
                  placeholder="Descrição"
                  className="w-full p-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 text-xs"
                />

                <MediaUploadField
                  label="Imagem do Card (opcional)"
                  value={card.imageUrl || ''}
                  accept="image/*"
                  onChange={(url) => {
                    const next = [...(section.items || [])]
                    next[idx] = { ...card, imageUrl: url }
                    onChange({ ...section, items: next })
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Botão CTA opcional */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-purple-100 dark:border-white/10">
        <div className="space-y-1">
          <Label className="text-xs font-bold">Texto do Botão CTA (opcional)</Label>
          <Input
            value={section.ctaLabel || ''}
            onChange={(e) => onChange({ ...section, ctaLabel: e.target.value })}
            placeholder="Ex: Saber Mais"
            className="h-9 text-xs rounded-xl"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs font-bold">Link do Botão CTA</Label>
          <Input
            value={section.ctaUrl || ''}
            onChange={(e) => onChange({ ...section, ctaUrl: e.target.value })}
            placeholder="Ex: #franquia ou https://..."
            className="h-9 text-xs rounded-xl"
          />
        </div>
      </div>
    </div>
  )
}
