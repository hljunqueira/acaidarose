'use client'

import React, { useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { BRAND_BG_PRESETS } from '@/types/siteConfig'

interface MediaUploadFieldProps {
  label: string
  value: string
  onChange: (url: string, detectedType?: 'IMAGE' | 'VIDEO') => void
  accept?: string
  allowClear?: boolean
}

export function MediaUploadField({
  label,
  value,
  onChange,
  accept = 'image/*,video/mp4,video/webm',
  allowClear = true,
}: MediaUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)

  const isVideo = /\.(mp4|webm|mov)$/i.test(value || '')

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await fetch('/api/upload', { method: 'POST', body: formData })
      const data = await res.json()
      if (!res.ok || !data?.url) {
        throw new Error(data?.error || 'Erro no upload do ficheiro')
      }
      const detected: 'IMAGE' | 'VIDEO' = file.type.startsWith('video/') ? 'VIDEO' : 'IMAGE'
      onChange(data.url, detected)
      toast.success('Mídia carregada com sucesso')
    } catch (err: any) {
      toast.error(err?.message || 'Falha ao enviar mídia')
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div className="space-y-2">
      <Label className="text-xs font-bold text-slate-700 dark:text-purple-200">{label}</Label>

      <div className="flex flex-col sm:flex-row gap-3 items-start">
        {value ? (
          <div className="w-28 h-20 rounded-xl overflow-hidden border border-purple-200 dark:border-white/15 bg-slate-100 dark:bg-black/40 shrink-0">
            {isVideo ? (
              <video
                src={value}
                autoPlay
                muted
                loop
                playsInline
                className="w-full h-full object-cover"
              />
            ) : (
              <img src={value} alt={label} className="w-full h-full object-cover" />
            )}
          </div>
        ) : null}

        <div className="flex-1 w-full space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept={accept}
              onChange={handleFile}
              className="hidden"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="h-8 text-xs font-bold rounded-xl cursor-pointer"
            >
              {uploading ? 'A enviar...' : 'Enviar Ficheiro'}
            </Button>

            {allowClear && value && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => onChange('')}
                className="h-8 text-xs text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-xl cursor-pointer"
              >
                Remover
              </Button>
            )}
          </div>

          <Input
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder="/uploads/... ou URL"
            className="h-8 text-xs font-mono rounded-xl bg-white dark:bg-white/5"
          />
        </div>
      </div>
    </div>
  )
}

interface BrandColorPickerProps {
  label: string
  value: string
  onChange: (color: string) => void
}

export function BrandColorPicker({ label, value, onChange }: BrandColorPickerProps) {
  return (
    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-purple-100 dark:border-white/10 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <Label className="text-xs font-bold text-slate-700 dark:text-purple-200">{label}</Label>
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#FFFFFF'}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            className="h-7 w-9 rounded cursor-pointer border border-slate-300 bg-transparent"
            title="Escolher cor personalizada"
          />
          <span className="text-[11px] font-mono font-bold text-slate-600 dark:text-purple-200">
            {value}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {BRAND_BG_PRESETS.map((preset) => {
          const selected = (value || '').toUpperCase() === preset.value.toUpperCase()
          return (
            <button
              key={preset.value}
              type="button"
              onClick={() => onChange(preset.value)}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 border transition cursor-pointer ${
                selected
                  ? 'border-[#7B1F82] ring-2 ring-[#7B1F82]/30 bg-white dark:bg-white/15 text-slate-900 dark:text-white'
                  : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-slate-700 dark:text-purple-200 hover:border-purple-300'
              }`}
            >
              <span
                style={{ backgroundColor: preset.value }}
                className="h-3.5 w-3.5 rounded-full border border-slate-300 shrink-0"
              />
              <span>{preset.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
