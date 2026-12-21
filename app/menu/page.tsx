'use client'

import React, { useEffect, useState, useMemo, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { CatalogData, ProductContainer, Tenant } from '@/types'
import { formatCurrency } from '@/lib/i18n/formatters'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'

// Sub-componentes
import CustomerBottomNav, { CustomerTabId } from '@/components/menu/CustomerBottomNav'
import CustomerMenuHeader from '@/components/menu/CustomerMenuHeader'
import CustomerMenuHome from '@/components/menu/CustomerMenuHome'
import CustomerMenuSearch from '@/components/menu/CustomerMenuSearch'
import CustomerMenuMore from '@/components/menu/CustomerMenuMore'
import CustomerProductDetail from '@/components/menu/CustomerProductDetail'
import CustomerItemDetailModal from '@/components/menu/CustomerItemDetailModal'
import CustomerCartSheet from '@/components/menu/CustomerCartSheet'
import CustomerMediaModal from '@/components/menu/CustomerMediaModal'
import CallWaiterModal from '@/components/menu/CallWaiterModal'
import SwitchTableModal from '@/components/menu/SwitchTableModal'
import CustomerOrderLiveTracker from '@/components/menu/CustomerOrderLiveTracker'
import { Info, Clock } from 'lucide-react'
import { useCustomerTheme } from '@/lib/hooks/useIsolatedTheme'
import { subscribeCatalogSync } from '@/lib/utils/catalogSync'
import { getActiveVacationNotice } from '@/lib/utils/storeVacation'

function checkStoreOpenStatus(openingHours: any): { isOpen: boolean; scheduleText: string } {
  if (!openingHours) return { isOpen: true, scheduleText: '' }
  try {
    const vacation = getActiveVacationNotice(openingHours)
    if (vacation) {
      return {
        isOpen: false,
        scheduleText: `Em férias de ${vacation.startFormatted} a ${vacation.endFormatted}`,
      }
    }

    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Europe/Lisbon',
      hour: 'numeric',
      minute: 'numeric',
      weekday: 'short',
      hour12: false,
    })
    const parts = formatter.formatToParts(new Date())
    const weekdayMap: Record<string, string> = {
      Sun: 'dom',
      Mon: 'seg',
      Tue: 'ter',
      Wed: 'qua',
      Thu: 'qui',
      Fri: 'sex',
      Sat: 'sab',
    }
    const weekdayPart = parts.find((p) => p.type === 'weekday')?.value || 'Mon'
    const dayKey = weekdayMap[weekdayPart] || 'seg'
    const today = openingHours[dayKey]

    if (!today || today.closed) {
      return { isOpen: false, scheduleText: 'Fechado hoje' }
    }

    const hourPart = Number(parts.find((p) => p.type === 'hour')?.value) || 0
    const minutePart = Number(parts.find((p) => p.type === 'minute')?.value) || 0
    const currentMinutes = hourPart * 60 + minutePart

    const [openH, openM] = (today.open || '12:00').split(':').map(Number)
    const [closeH, closeM] = (today.close || '22:00').split(':').map(Number)
    const openMinutes = openH * 60 + openM
    const closeMinutes = closeH * 60 + closeM

    const isOpen = currentMinutes >= openMinutes && currentMinutes <= closeMinutes
    return {
      isOpen,
      scheduleText: `${today.open || '12:00'} às ${today.close || '22:00'}`,
    }
  } catch {
    return { isOpen: true, scheduleText: '' }
  }
}

function MenuContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { isDark: isCustomerDark } = useCustomerTheme()
  const rawLoja = searchParams.get('loja') || searchParams.get('tenantId') || searchParams.get('tenant') || '1'
  const paramNumero = searchParams.get('numero') || searchParams.get('mesa') || searchParams.get('table') || ''
  const paramToken = searchParams.get('token') || searchParams.get('hash') || searchParams.get('t') || ''
  const paramTipo = searchParams.get('tipo') || ''

  // Sincronização explícita do tema escuro no documento HTML (para que Portais e Modais herdem o tema)
  useEffect(() => {
    if (typeof document !== 'undefined') {
      if (isCustomerDark) {
        document.documentElement.classList.add('dark')
        document.body.classList.add('dark')
      } else {
        document.documentElement.classList.remove('dark')
        document.body.classList.remove('dark')
      }
    }
  }, [isCustomerDark])

  // Estado dinâmico da mesa e da loja ativa
  const [activeLoja, setActiveLoja] = useState(rawLoja)
  const [currentTableNum, setCurrentTableNum] = useState(paramNumero)
  const [currentTableType, setCurrentTableType] = useState<string>(
    paramTipo === 'esplanada' ? 'ESPLANADA' : 'MESA'
  )

  // Identificação de Balcão vs Mesa / Esplanada
  const isBalcao =
    paramTipo === 'balcao' ||
    paramNumero.toLowerCase() === 'balcao' ||
    paramNumero.toLowerCase() === 'balcão' ||
    currentTableNum.toLowerCase() === 'balcao' ||
    currentTableNum.toLowerCase() === 'balcão'

  // Sincroniza se o searchParam inicial de loja mudar
  useEffect(() => {
    if (rawLoja) setActiveLoja(rawLoja)
  }, [rawLoja])

  // Resolução de Mesa/Esplanada e Filial via Token / Hash Criptográfico
  useEffect(() => {
    if (paramToken) {
      fetch(`/api/tables/token/${encodeURIComponent(paramToken)}`)
        .then((res) => res.json())
        .then((data) => {
          if (data?.table) {
            if (data.table.number) {
              const tableNumStr = String(data.table.number).padStart(2, '0')
              setCurrentTableNum(tableNumStr)
            }
            if (data.table.type) {
              setCurrentTableType(data.table.type)
            }
            if (data.table.storeSlug || data.table.tenantId) {
              setActiveLoja(data.table.storeSlug || data.table.tenantId)
            }
          } else {
            setCurrentTableNum('')
          }
        })
        .catch(() => {
          setCurrentTableNum('')
        })
    }
  }, [paramToken])

  // Validação dinâmica se a mesa realmente existe no salão da loja ativa
  useEffect(() => {
    // Se o cliente acessou por token de QR Code validado pelo banco ou for Balcão, não precisa revalidar mesa
    if (paramToken || isBalcao) return

    if (currentTableNum && activeLoja) {
      fetch(`/api/tables?loja=${encodeURIComponent(activeLoja)}&_t=${Date.now()}`, { cache: 'no-store' })
        .then((r) => r.json())
        .then((data) => {
          if (data && Array.isArray(data.tables)) {
            const num = Number(currentTableNum)
            const matched = data.tables.find((t: any) => Number(t.number) === num || Number(t.tableNumber) === num)
            if (matched) {
              if (matched.type) setCurrentTableType(matched.type)
            } else {
              console.warn(`[Menu] Mesa/Esplanada ${currentTableNum} não registada na loja ${activeLoja}. Redirecionando para Catálogo Digital.`)
              setCurrentTableNum('')
            }
          }
        })
        .catch(() => {})
    }
  }, [currentTableNum, activeLoja, paramToken, isBalcao])

  // Configurações do QR Code da loja
  const [qrConfig, setQrConfig] = useState<any>({ mode: 'ORDER_EMISSION', allowTableTransfer: true })

  // Se o cliente acessou diretamente sem mesa/balcão ou se o modo da loja for VIEW_ONLY, abre em modo Catálogo Vitrine (Read-Only)
  const isTable = Boolean(currentTableNum) && !isBalcao
  const isCatalogOnly = (!isTable && !isBalcao) || qrConfig.mode === 'VIEW_ONLY'

  const [tenant, setTenant] = useState<Tenant | null>(null)
  const [catalog, setCatalog] = useState<CatalogData>({ containers: [], bases: [], toppings: [] })
  const [loading, setLoading] = useState(true)

  // Navegação de Abas
  const [activeTab, setActiveTab] = useState<CustomerTabId>('menu')

  // Produto Selecionado para Detalhe / Customizador
  const [selectedContainer, setSelectedContainer] = useState<ProductContainer | null>(null)
  const [selectedUnitProduct, setSelectedUnitProduct] = useState<ProductContainer | null>(null)
  const [infoModalProduct, setInfoModalProduct] = useState<ProductContainer | null>(null)

  // Carrinho do Cliente & Modais
  const [cart, setCart] = useState<any[]>([])
  const [cartOpen, setCartOpen] = useState(false)
  const [waiterModalOpen, setWaiterModalOpen] = useState(false)
  const [switchTableModalOpen, setSwitchTableModalOpen] = useState(false)

  const isOutdoor = currentTableType === 'ESPLANADA' || paramTipo === 'esplanada'
  const tablePrefix = isOutdoor ? 'Esplanada' : 'Mesa'
  const tableLabel = isBalcao
    ? 'Balcão'
    : isTable
    ? `${tablePrefix} ${currentTableNum}`
    : 'Catálogo Digital'
  const cartTotal = cart.reduce((acc, item) => acc + (Number(item.lineTotal) || 0), 0)
  const cartItemCount = cart.reduce((acc, item) => acc + (Number(item.quantity) || 1), 0)

  // Status de Aberto/Fechado da Loja no fuso de Portugal
  const storeStatus = useMemo(() => {
    return checkStoreOpenStatus(tenant?.openingHours)
  }, [tenant?.openingHours])

  // Sincroniza se o searchParam inicial de número mudar
  useEffect(() => {
    if (paramNumero) setCurrentTableNum(paramNumero)
  }, [paramNumero])

  const loadCatalog = (targetVersion?: number) => {
    const v = targetVersion !== undefined ? targetVersion : (catalogVersion || 1)
    fetch(`/api/products?loja=${encodeURIComponent(activeLoja)}&v=${v}&_t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        setCatalog(data)
        setTenant({
          id: data.tenantId || '11111111-1111-1111-1111-111111111111',
          name: data.tenantName || 'Açaí da Rose',
          slug: data.tenantSlug || 'loja',
          nif: data.tenantNif || '500123456',
          currency: 'EUR',
          openingHours: data.tenantOpeningHours || null,
          active: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        })
      })
      .catch(() => {
        toast.error('Erro ao carregar o cardápio da loja')
      })
      .finally(() => {
        setLoading(false)
      })
  }

  const [catalogVersion, setCatalogVersion] = useState<number>(0)

  // Carregar dados da loja e configurações de QR Code com escuta em tempo real
  useEffect(() => {
    setLoading(true)
    loadCatalog()

    // 1. Consulta inicial e registro da versão do catálogo
    fetch(`/api/catalog/version?loja=${encodeURIComponent(activeLoja)}&_t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (data?.version) setCatalogVersion(data.version)
      })
      .catch(() => {})

    // 2. Configurações de QR Code da Unidade
    fetch(`/api/qrcode-config?loja=${encodeURIComponent(activeLoja)}&_t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (data.config) {
          setQrConfig(data.config)
        }
      })
      .catch(() => {})

    const unsubscribe = subscribeCatalogSync(() => {
      loadCatalog()
    })

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        loadCatalog()
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    // Polling leve a cada 15s para sincronizar Smart TVs, telemóveis e outros navegadores
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/catalog/version?loja=${encodeURIComponent(activeLoja)}&_t=${Date.now()}`, {
          cache: 'no-store',
        })
        if (!res.ok) return
        const data = await res.json()
        if (data?.version && data.version > catalogVersion) {
          setCatalogVersion(data.version)
          loadCatalog(data.version)
        }
      } catch {}
    }, 15000)

    return () => {
      unsubscribe()
      clearInterval(interval)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [activeLoja, catalogVersion])

  const handleSelectContainer = (container: ProductContainer, showInfoOnly = false) => {
    if (showInfoOnly || isCatalogOnly) {
      setInfoModalProduct(container)
    } else {
      setSelectedContainer(container)
    }
  }

  const handleAddToCart = (item: any) => {
    if (isCatalogOnly) return
    if (!storeStatus.isOpen) {
      toast.warning(`A loja está fechada no momento (${storeStatus.scheduleText}). A ementa está em modo de consulta.`)
      return
    }
    setCart((prev) => [...prev, item])
    setSelectedContainer(null)
    setSelectedUnitProduct(null)
    setCartOpen(true)
  }

  const handleQuickAddProduct = (product: ProductContainer) => {
    if (isCatalogOnly || !storeStatus.isOpen) return
    const unitPrice = Number(product.precoBase || 0)
    setCart((prev) => {
      const existingIdx = prev.findIndex(
        (item) =>
          item.containerId === product.id &&
          (!item.bases || item.bases.length === 0) &&
          (!item.toppings || item.toppings.length === 0) &&
          (!item.selectedOptions || item.selectedOptions.length === 0) &&
          !item.customSelections &&
          !item.notes &&
          !item.observations
      )
      if (existingIdx >= 0) {
        const next = [...prev]
        const current = next[existingIdx]
        const newQty = (Number(current.quantity) || 1) + 1
        next[existingIdx] = {
          ...current,
          quantity: newQty,
          lineTotal: +(Number(current.unitPrice) * newQty).toFixed(2),
        }
        return next
      }
      return [
        ...prev,
        {
          id: `${product.id}-${Date.now()}`,
          containerId: product.id,
          containerName: product.name,
          containerWeight: product.weightGrams || undefined,
          container: product,
          bases: [],
          toppings: [],
          selectedOptions: [],
          options: [],
          quantity: 1,
          unitPrice,
          baseUnitPrice: unitPrice,
          lineTotal: +unitPrice.toFixed(2),
          notes: '',
        },
      ]
    })
  }

  const handleCustomizeFromCart = (product: ProductContainer) => {
    setCartOpen(false)
    const isAcaiContainer =
      product.productType === 'CONTAINER' ||
      (product.weightGrams !== null && product.weightGrams !== undefined && Number(product.weightGrams) > 0)
    if (isAcaiContainer) {
      setSelectedContainer(product)
    } else {
      setSelectedUnitProduct(product)
    }
  }

  const handleTableSwitched = (newTableNumber: string) => {
    setCurrentTableNum(newTableNumber)
    const url = new URL(window.location.href)
    url.searchParams.set('numero', newTableNumber)
    router.replace(url.pathname + url.search)
  }

  return (
    <div className={`min-h-dvh flex flex-col selection:bg-pink-500 selection:text-white transition-colors duration-200 overflow-x-hidden max-w-full ${isCustomerDark ? 'dark bg-[#0E0117] text-white' : 'bg-[#f8f5fc] text-slate-900'}`}>
      {/* 1. Header do Cardápio com Troca de Mesa */}
      <CustomerMenuHeader
        tenant={tenant}
        isTable={isTable}
        tableLabel={tableLabel}
        cartCount={cartItemCount}
        onOpenCart={() => {
          if (!storeStatus.isOpen) {
            toast.warning(`A loja está fechada no momento (${storeStatus.scheduleText}). O cardápio está em modo de consulta.`)
            return
          }
          setCartOpen(true)
        }}
        allowTableTransfer={qrConfig.allowTableTransfer !== false}
        onOpenSwitchTable={() => setSwitchTableModalOpen(true)}
      />

      {/* Banner de Loja Fechada */}
      {!storeStatus.isOpen && (
        <div className="bg-amber-600 dark:bg-amber-700 text-white px-4 py-3 text-center text-xs font-bold flex items-center justify-center gap-2 shadow-md">
          <Clock className="h-4 w-4 shrink-0" />
          <span>
            Loja fechada no momento ({storeStatus.scheduleText}). O cardápio está em modo de consulta.
          </span>
        </div>
      )}

      {/* Aviso de Modo Catálogo Vitrine (quando acessado diretamente sem QR Code de mesa ou balcão) */}
      {isCatalogOnly && !isBalcao && storeStatus.isOpen && (
        <div className="bg-purple-100 text-purple-950 dark:bg-purple-950/80 dark:text-purple-200 border-b border-purple-200 dark:border-purple-800/40 px-4 py-2.5 text-center text-xs flex items-center justify-center gap-2">
          <Info className="h-4 w-4 text-pink-500 shrink-0" />
          <span>
            <strong>Modo Catálogo Digital:</strong> Para fazer pedidos e pagamentos, faça a leitura do QR Code da sua mesa/esplanada ou da placa do balcão.
          </span>
        </div>
      )}

      {/* 2. Conteúdo Principal por Aba */}
      <main className="flex-1 w-full max-w-full pb-20">
        {activeTab === 'menu' && (
          <CustomerMenuHome
            catalog={catalog}
            tenantId={tenant?.id || activeLoja}
            onSelectContainer={handleSelectContainer}
            onAddToCart={handleAddToCart}
            isTable={isTable || isBalcao}
            isCatalogOnly={isCatalogOnly || !storeStatus.isOpen}
          />
        )}
        {activeTab === 'search' && (
          <CustomerMenuSearch
            catalog={catalog}
            onSelectContainer={handleSelectContainer}
          />
        )}
        {activeTab === 'more' && (
          <CustomerMenuMore
            tenant={tenant}
          />
        )}
      </main>

      {/* 3. Navegação Inferior Fixa */}
      <CustomerBottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        cartCount={cartItemCount}
        cartTotal={cartTotal}
        onOpenCart={() => setCartOpen(true)}
        isTable={isTable || isBalcao}
        onCallWaiter={() => setWaiterModalOpen(true)}
      />

      {/* 4. Modal Customizador / Detalhes de Recipiente de Açaí */}
      {selectedContainer && (
        <CustomerProductDetail
          container={selectedContainer}
          catalog={catalog}
          viewOnly={isCatalogOnly}
          onClose={() => setSelectedContainer(null)}
          onAddToCart={handleAddToCart}
        />
      )}

      {/* 4.5. Modal de Produto Unitário com Opções (aberto a partir do seletor rápido do pedido) */}
      {selectedUnitProduct && (
        <CustomerItemDetailModal
          product={selectedUnitProduct}
          viewOnly={isCatalogOnly}
          onClose={() => setSelectedUnitProduct(null)}
          onAddToCart={handleAddToCart}
        />
      )}

      {/* 5. Modal de Mídia Exclusiva (Foto ou Vídeo Ampliado sem modificadores) */}
      {infoModalProduct && (
        <CustomerMediaModal
          product={infoModalProduct}
          onClose={() => setInfoModalProduct(null)}
        />
      )}

      {/* 6. Gaveta / Modal do Carrinho e Pedido */}
      <CustomerCartSheet
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        onUpdateQuantity={(index, newQty) => {
          setCart((prev) => {
            const next = [...prev]
            if (next[index]) {
              next[index] = {
                ...next[index],
                quantity: newQty,
                lineTotal: +(next[index].unitPrice * newQty).toFixed(2),
              }
            }
            return next
          })
        }}
        onRemoveItem={(index) => {
          setCart((prev) => prev.filter((_, i) => i !== index))
          toast.info('Item removido do pedido')
        }}
        onClearCart={() => setCart([])}
        tenantId={tenant?.id}
        tenantName={tenant?.name}
        isTable={isTable}
        isBalcao={isBalcao}
        tableNumber={isBalcao ? 'Balcão' : currentTableNum}
        tableLabel={tableLabel}
        qrConfig={qrConfig}
        catalog={catalog}
        onQuickAddProduct={handleQuickAddProduct}
        onCustomizeProduct={handleCustomizeFromCart}
      />

      {/* 7. Modal Chamada de Atendimento (Mesa ou Balcão) */}
      {(isTable || isBalcao) && (
        <CallWaiterModal
          open={waiterModalOpen}
          onOpenChange={setWaiterModalOpen}
          tableLabel={isBalcao ? 'Balcão' : tableLabel}
          tenantId={tenant?.id || ''}
        />
      )}

      {/* 8. Modal Simples de Troca de Mesa */}
      {isTable && (
        <SwitchTableModal
          open={switchTableModalOpen}
          onOpenChange={setSwitchTableModalOpen}
          currentTableNumber={currentTableNum}
          tenantId={tenant?.id || '11111111-1111-1111-1111-111111111111'}
          onTableSwitched={handleTableSwitched}
        />
      )}

      {/* 9. Rastreamento e Alerta ao Vivo no Smartphone do Cliente (Zero Notificação Cruzada) */}
      <CustomerOrderLiveTracker />
    </div>
  )
}

export default function MenuPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0E0117] flex items-center justify-center text-white">
          <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-pink-500" />
        </div>
      }
    >
      <MenuContent />
    </Suspense>
  )
}
