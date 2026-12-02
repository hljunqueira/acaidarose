'use client'

import React, { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { CheckCircle2, Send, TrendingUp, Users, Award } from 'lucide-react'
import { DEFAULT_SITE_CONFIG, SiteConfig } from '@/types/siteConfig'

interface LandingFranchiseProps {
  config?: SiteConfig
}

const DISTRITOS_PT = [
  'Aveiro',
  'Beja',
  'Braga',
  'Bragança',
  'Castelo Branco',
  'Coimbra',
  'Évora',
  'Faro',
  'Guarda',
  'Leiria',
  'Lisboa',
  'Portalegre',
  'Porto',
  'Santarém',
  'Setúbal',
  'Viana do Castelo',
  'Vila Real',
  'Viseu',
  'Açores',
  'Madeira',
  'Outro País / Espanha',
]

export default function LandingFranchise({ config = DEFAULT_SITE_CONFIG }: LandingFranchiseProps) {
  const fr = config.franchise || DEFAULT_SITE_CONFIG.franchise
  const [investOptions, setInvestOptions] = useState<string[]>([
    'Delivery: 10.000€',
    'Loja pequena até 20 metros quadrados: 15.000€ a 20.000€',
    'Loja até 60 metros quadrados: 25.000€ a 30.000€',
  ])

  const [form, setForm] = useState({
    nome: '',
    email: '',
    telefone: '',
    cidade: '',
    distrito: 'Coimbra',
    motivo: '',
    investimento: 'Delivery: 10.000€',
    preferenciaContato: {
      whatsapp: true,
      telefone: false,
      email: false,
    },
    termosAceitos: false,
  })

  useEffect(() => {
    fetch('/api/franchise-options')
      .then((res) => res.json())
      .then((data) => {
        if (data && Array.isArray(data.options)) {
          const activeOpts = data.options
            .filter((o: any) => o.active)
            .map((o: any) => `${o.name}: ${o.valueText}`)

          if (activeOpts.length > 0) {
            setInvestOptions(activeOpts)
            setForm((prev) => ({
              ...prev,
              investimento:
                prev.investimento === 'Delivery: 10.000€' || prev.investimento === '5.000€'
                  ? activeOpts[0]
                  : prev.investimento,
            }))
          }
        }
      })
      .catch((err) => console.error('Erro ao carregar opções de investimento:', err))
  }, [])

  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.nome || !form.email || !form.telefone) {
      toast.error('Preencha os campos obrigatórios')
      return
    }
    if (!form.termosAceitos) {
      toast.error('É necessário aceitar os Termos e Condições')
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/franchise-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          type: 'FRANCHISE_APPLICATION',
        }),
      })

      if (!res.ok) throw new Error('Falha ao enviar candidatura')
      setSubmitted(true)
      toast.success('Candidatura enviada com sucesso! A equipa da Franqueadora entrará em contacto.')
    } catch (err: any) {
      toast.error(err.message || 'Erro ao enviar candidatura')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section
      id="franquia"
      style={{ backgroundColor: config.colors.franchiseBg || '#FFFFFF' }}
      className="py-16 sm:py-20"
    >
      <div className="max-w-[1536px] mx-auto px-6 sm:px-12 lg:px-16 space-y-12">
        {/* Cabeçalho da Seção */}
        <div className="text-left space-y-2 border-b border-[#E6CBE9] pb-4">
          <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#E6007A]">
            {fr.eyebrow}
          </span>
          <h2 className="text-3xl sm:text-5xl font-black text-[#1A0A1C] tracking-tight font-['Outfit']">
            {fr.title}
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Coluna de Apresentação & Pilares */}
          <div className="lg:col-span-5 space-y-6 text-left">
            <div className="rounded-3xl overflow-hidden border border-[#E6CBE9] shadow-[0_12px_32px_-8px_rgba(123,31,130,0.14)] bg-white group">
              <div className="relative w-full aspect-[4/3.9] sm:aspect-[4/3.6] overflow-hidden bg-[#FBF5FC]">
                <img
                  src={fr.photoUrl || '/images/official/franchisado-vava-e-rose-1.webp'}
                  alt={fr.cardTitle}
                  className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-700 block"
                />
              </div>

              <div className="p-4 sm:p-5 bg-white border-t border-[#E6CBE9] space-y-1 text-left">
                <span className="text-[11px] font-black uppercase text-[#E6007A] tracking-wider block">
                  {fr.cardEyebrow}
                </span>
                <div className="text-base sm:text-lg font-black text-[#1A0A1C] font-['Outfit']">
                  {fr.cardTitle}
                </div>
                <p className="text-xs text-[#5C4A5E] leading-relaxed">{fr.cardDesc}</p>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-2xl sm:text-3xl font-black text-[#1A0A1C] leading-tight font-['Outfit']">
                {fr.heading}
              </h3>

              {fr.paragraph1 && (
                <p className="text-sm sm:text-base text-[#5C4A5E] leading-relaxed">
                  {fr.paragraph1}
                </p>
              )}
              {fr.paragraph2 && (
                <p className="text-sm sm:text-base text-[#5C4A5E] leading-relaxed">
                  {fr.paragraph2}
                </p>
              )}

              {fr.highlightBox && (
                <div className="p-5 rounded-2xl bg-gradient-to-r from-[#FBF5FC] via-[#FFF0F8] to-[#F6FDE9] border border-[#E6CBE9] text-[#591360] font-bold text-sm sm:text-base leading-relaxed">
                  {fr.highlightBox}
                </div>
              )}
            </div>

            {/* Destaques da Franquia */}
            <div className="space-y-3 pt-2">
              {(fr.benefits || []).map((b, idx) => {
                const Icon = idx === 0 ? Award : idx === 1 ? TrendingUp : Users
                const iconClass =
                  idx === 0
                    ? 'bg-[#FBF5FC] text-[#7B1F82]'
                    : idx === 1
                    ? 'bg-[#F6FDE9] text-[#5B9B23]'
                    : 'bg-[#FFF0F8] text-[#E6007A]'
                const borderClass =
                  idx === 0 ? 'border-[#E6CBE9]' : idx === 1 ? 'border-[#D7F2A6]' : 'border-[#FBC6E2]'
                return (
                  <div
                    key={idx}
                    className={`p-4 rounded-2xl bg-white border ${borderClass} flex items-center gap-3.5 shadow-xs`}
                  >
                    <div
                      className={`h-11 w-11 rounded-xl ${iconClass} flex items-center justify-center shrink-0`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-[#1A0A1C]">{b.title}</div>
                      <div className="text-xs text-[#5C4A5E]">{b.desc}</div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Coluna do Formulário Oficial (Modo Claro) */}
          <div className="lg:col-span-7 bg-white border border-[#E6CBE9] rounded-3xl p-6 sm:p-10 shadow-[0_12px_36px_-10px_rgba(123,31,130,0.14)]">
            <div className="mb-6">
              <h4 className="text-xl sm:text-2xl font-black text-[#1A0A1C] font-['Outfit']">
                {fr.formTitle}
              </h4>
              <p className="text-xs sm:text-sm text-[#5C4A5E] mt-1">{fr.formSubtitle}</p>
            </div>

            {submitted ? (
              <div className="py-12 text-center space-y-4">
                <div className="h-16 w-16 rounded-full bg-emerald-50 text-[#10B981] flex items-center justify-center mx-auto border border-emerald-200">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <h4 className="text-2xl font-black text-[#1A0A1C] font-['Outfit']">
                  {fr.successTitle}
                </h4>
                <p className="text-sm text-[#5C4A5E] max-w-md mx-auto">{fr.successMessage}</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 text-left">
                <div className="space-y-1.5">
                  <Label className="text-sm font-bold text-[#1A0A1C]">Nome Completo *</Label>
                  <Input
                    value={form.nome}
                    onChange={(e) => setForm({ ...form, nome: e.target.value })}
                    placeholder="Seu nome completo"
                    required
                    className="bg-[#FAF7FA] border-[#E9DFEB] text-[#1A0A1C] placeholder:text-[#8A798C] rounded-xl h-12 text-sm focus:border-[#6B1D73]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-sm font-bold text-[#1A0A1C]">E-mail *</Label>
                    <Input
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="email@exemplo.com"
                      required
                      className="bg-[#FAF7FA] border-[#E9DFEB] text-[#1A0A1C] placeholder:text-[#8A798C] rounded-xl h-12 text-sm focus:border-[#6B1D73]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-sm font-bold text-[#1A0A1C]">Telemóvel / WhatsApp *</Label>
                    <Input
                      value={form.telefone}
                      onChange={(e) => setForm({ ...form, telefone: e.target.value })}
                      placeholder="+351 9XX XXX XXX"
                      required
                      className="bg-[#FAF7FA] border-[#E9DFEB] text-[#1A0A1C] placeholder:text-[#8A798C] rounded-xl h-12 text-sm focus:border-[#6B1D73]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-sm font-bold text-[#1A0A1C]">Cidade Pretendida</Label>
                    <Input
                      value={form.cidade}
                      onChange={(e) => setForm({ ...form, cidade: e.target.value })}
                      placeholder="Exemplo: Porto, Lisboa"
                      className="bg-[#FAF7FA] border-[#E9DFEB] text-[#1A0A1C] placeholder:text-[#8A798C] rounded-xl h-12 text-sm focus:border-[#6B1D73]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-sm font-bold text-[#1A0A1C]">
                      Se Portugal – Selecione o Distrito:
                    </Label>
                    <select
                      value={form.distrito}
                      onChange={(e) => setForm({ ...form, distrito: e.target.value })}
                      className="w-full bg-[#FAF7FA] border border-[#E9DFEB] text-[#1A0A1C] rounded-xl h-12 text-sm px-3.5 focus:outline-none focus:border-[#6B1D73] cursor-pointer"
                    >
                      {DISTRITOS_PT.map((d) => (
                        <option key={d} value={d} className="bg-white text-[#1A0A1C]">
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-sm font-bold text-[#1A0A1C]">
                    Por que deseja abrir uma loja do Açaí da Rose?
                  </Label>
                  <textarea
                    rows={3}
                    value={form.motivo}
                    onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                      setForm({ ...form, motivo: e.target.value })
                    }
                    placeholder="Conte-nos sobre o seu interesse e experiência..."
                    className="w-full p-3.5 bg-[#FAF7FA] border border-[#E9DFEB] text-[#1A0A1C] placeholder:text-[#8A798C] rounded-xl text-sm focus:outline-none focus:border-[#6B1D73]"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-sm font-bold text-[#1A0A1C]">
                    Investimento inicial estimado
                  </Label>
                  <select
                    value={form.investimento}
                    onChange={(e) => setForm({ ...form, investimento: e.target.value })}
                    className="w-full bg-[#FAF7FA] border border-[#E9DFEB] text-[#1A0A1C] rounded-xl h-12 text-sm px-3.5 focus:outline-none focus:border-[#6B1D73] cursor-pointer"
                  >
                    {investOptions.map((inv) => (
                      <option key={inv} value={inv} className="bg-white text-[#1A0A1C]">
                        {inv}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Preferência de Contacto */}
                <div className="space-y-2 pt-1">
                  <Label className="text-sm font-bold text-[#1A0A1C]">Prefere Contacto por:</Label>
                  <div className="flex flex-wrap items-center gap-6 text-sm text-[#5C4A5E]">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.preferenciaContato.whatsapp}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            preferenciaContato: {
                              ...form.preferenciaContato,
                              whatsapp: e.target.checked,
                            },
                          })
                        }
                        className="h-4 w-4 rounded accent-[#6B1D73] cursor-pointer"
                      />
                      <span>WhatsApp</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.preferenciaContato.telefone}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            preferenciaContato: {
                              ...form.preferenciaContato,
                              telefone: e.target.checked,
                            },
                          })
                        }
                        className="h-4 w-4 rounded accent-[#6B1D73] cursor-pointer"
                      />
                      <span>Telemóvel</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.preferenciaContato.email}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            preferenciaContato: {
                              ...form.preferenciaContato,
                              email: e.target.checked,
                            },
                          })
                        }
                        className="h-4 w-4 rounded accent-[#6B1D73] cursor-pointer"
                      />
                      <span>E-mail</span>
                    </label>
                  </div>
                </div>

                {/* Termos e Condições */}
                <div className="pt-2 border-t border-[#E9DFEB]">
                  <label className="flex items-start gap-3 text-xs text-[#5C4A5E] cursor-pointer leading-relaxed">
                    <input
                      type="checkbox"
                      checked={form.termosAceitos}
                      onChange={(e) => setForm({ ...form, termosAceitos: e.target.checked })}
                      className="h-4 w-4 mt-0.5 rounded accent-[#6B1D73] shrink-0 cursor-pointer"
                      required
                    />
                    <span>
                      Ao enviar este formulário, declaro que li e aceito os Termos e Condições relacionados ao processo de franchising. Estou ciente de que todas as informações fornecidas serão utilizadas para análise da minha solicitação.
                    </span>
                  </label>
                </div>

                <div className="pt-2">
                  <Button
                    type="submit"
                    disabled={loading}
                    className="w-full h-13 rounded-2xl bg-gradient-to-r from-[#E6007A] to-[#7B1F82] hover:from-[#C70069] hover:to-[#591360] text-white font-black text-sm sm:text-base shadow-lg shadow-[#E6007A]/25 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Send className="h-4 w-4" />
                    <span>{loading ? 'A enviar candidatura...' : 'Enviar Candidatura'}</span>
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
