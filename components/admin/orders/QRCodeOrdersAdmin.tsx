'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Order, OrderStatus } from '@/types'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatCurrency } from '@/lib/i18n/formatters'
import { toast } from 'sonner'
import { useAuthStore } from '@/lib/stores/authStore'
import { useFranchiseStore } from '@/lib/stores/franchiseStore'
import {
  Smartphone,
  Clock,
  CheckCircle2,
  ChefHat,
  Bell,
  RefreshCw,
  Search,
  Volume2,
  VolumeX,
  User,
  GripVertical,
  SlidersHorizontal,
  FileText,
  AlertCircle,
  Printer,
  Store,
  Layers,
  XCircle,
  Trash2,
  LayoutGrid,
  ListOrdered,
  History,
} from 'lucide-react'

import { playOrderNotificationSound, announceTVCall, getTVSoundConfig } from '@/lib/utils/soundNotification'
import { broadcastTVCall, broadcastTVClearCall } from '@/lib/utils/tvBroadcast'
import OrderHistoryAuditModal from './OrderHistoryAuditModal'
import OrderEditDialog from './OrderEditDialog'
import CancelReasonDialog from './CancelReasonDialog'
import OrderItemsModal from './OrderItemsModal'
import KitchenOrderPrintModal from './KitchenOrderPrintModal'
import ConfirmActionDialog from '@/components/ui/ConfirmActionDialog'
import { StorePrinterSetting } from '@/types/printer'
import { checkAgentStatus } from '@/lib/printers/windowsPrintAgentClient'
import { printOrderDirectly } from '@/lib/printers/autoPrintService'

interface QRCodeOrdersAdminProps {
  tenantId: string
  onOpenPDV?: () => void
  onOpenHistory?: () => void
}

interface KanbanColumn {
  id: OrderStatus
  title: string
  subtitle: string
  color: string
  bgLight: string
  borderLight: string
  accentColor: string
  icon: React.ReactNode
}

const KANBAN_COLUMNS: KanbanColumn[] = [
  {
    id: 'NEW',
    title: 'Aguardando Pagamento / Novos',
    subtitle: 'Caixa balcão ou novo pedido',
    color: 'text-amber-950 dark:text-white',
    bgLight: 'bg-amber-500/10 dark:bg-amber-950/25 backdrop-blur-md',
    borderLight: 'border-amber-300 dark:border-amber-500/40',
    accentColor: 'bg-amber-500 text-black font-black',
    icon: <Bell className="h-4 w-4 text-amber-600 dark:text-amber-400" />,
  },
  {
    id: 'PREPARING',
    title: 'Em Montagem (Pagos)',
    subtitle: 'Bancada de montagem / cozinha',
    color: 'text-purple-950 dark:text-white',
    bgLight: 'bg-purple-500/10 dark:bg-purple-950/30 backdrop-blur-md',
    borderLight: 'border-purple-300 dark:border-purple-500/40',
    accentColor: 'bg-purple-700 dark:bg-fuchsia-600 text-white font-black',
    icon: <ChefHat className="h-4 w-4 text-purple-700 dark:text-fuchsia-400" />,
  },
  {
    id: 'READY',
    title: 'Prontos p/ Entrega',
    subtitle: 'Pronto para servir à esplanada/balcão',
    color: 'text-emerald-950 dark:text-white',
    bgLight: 'bg-emerald-500/10 dark:bg-emerald-950/25 backdrop-blur-md',
    borderLight: 'border-emerald-300 dark:border-emerald-500/40',
    accentColor: 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-black font-black',
    icon: <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />,
  },
  {
    id: 'PAID',
    title: 'Finalizados',
    subtitle: 'Entregues e com conta liquidada',
    color: 'text-slate-900 dark:text-white',
    bgLight: 'bg-slate-500/10 dark:bg-white/[0.04] backdrop-blur-md',
    borderLight: 'border-slate-300 dark:border-white/20',
    accentColor: 'bg-slate-700 dark:bg-zinc-700 text-white font-black',
    icon: <FileText className="h-4 w-4 text-slate-700 dark:text-zinc-300" />,
  },
  {
    id: 'CANCELLED',
    title: 'Cancelados',
    subtitle: 'Comandas estornadas / canceladas',
    color: 'text-red-950 dark:text-red-300',
    bgLight: 'bg-red-500/10 dark:bg-red-950/25 backdrop-blur-md',
    borderLight: 'border-red-300 dark:border-red-500/40',
    accentColor: 'bg-red-600 dark:bg-red-700 text-white font-black',
    icon: <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" />,
  },
]

export default function QRCodeOrdersAdmin({ tenantId, onOpenPDV, onOpenHistory }: QRCodeOrdersAdminProps) {
  const router = useRouter()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [viewMode, setViewMode] = useState<'KANBAN' | 'LIST'>('KANBAN')
  const [searchQuery, setSearchQuery] = useState('')
  const [originFilter, setOriginFilter] = useState<'ALL' | 'TABLES' | 'COUNTER'>('ALL')
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [prevCount, setPrevCount] = useState(0)
  const [serverTimeOffset, setServerTimeOffset] = useState<number>(0)

  const handleOpenNewOrder = () => {
    if (onOpenPDV) {
      onOpenPDV()
    } else {
      if (typeof window !== 'undefined') {
        localStorage.setItem('acaidarose_admin_view', 'pdv')
      }
      router.push('/?view=pdv')
    }
  }

  // Drag and Drop state
  const [draggedOrderId, setDraggedOrderId] = useState<string | null>(null)
  const [dragOverColumn, setDragOverColumn] = useState<OrderStatus | null>(null)

  // Modal states
  const [selectedOrderForAudit, setSelectedOrderForAudit] = useState<Order | null>(null)
  const [selectedOrderForItems, setSelectedOrderForItems] = useState<Order | null>(null)
  const [selectedOrderForEdit, setSelectedOrderForEdit] = useState<Order | null>(null)
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false)
  const [orderToCancel, setOrderToCancel] = useState<Order | null>(null)
  const [cancelLoading, setCancelLoading] = useState(false)
  const [orderForKitchenPrint, setOrderForKitchenPrint] = useState<Order | null>(null)

  // Estado e Controle de Impressão Térmica Automática via Servidor Windows
  const [storePrinters, setStorePrinters] = useState<StorePrinterSetting[]>([])
  const [agentOnline, setAgentOnline] = useState(false)
  const [autoPrintEnabled, setAutoPrintEnabled] = useState(true)

  const printedOrdersSetRef = React.useRef<Set<string>>(new Set())
  const isFirstLoadRef = React.useRef(true)
  const storePrintersRef = React.useRef<StorePrinterSetting[]>([])
  const autoPrintEnabledRef = React.useRef(true)

  React.useEffect(() => {
    storePrintersRef.current = storePrinters
  }, [storePrinters])

  React.useEffect(() => {
    autoPrintEnabledRef.current = autoPrintEnabled
  }, [autoPrintEnabled])

  const { authFetch } = useAuthStore()
  const { currentTenant } = useFranchiseStore()

  // Carrega configuração de impressoras da loja e verifica o Servidor de Impressão Windows
  const fetchStorePrinters = useCallback(async () => {
    try {
      const res = await authFetch(`/api/tenants/${encodeURIComponent(tenantId)}/printers`)
      if (res.ok) {
        const data = await res.json()
        const list: StorePrinterSetting[] = data.printers || []
        setStorePrinters(list)
        try {
          const agent = await checkAgentStatus(tenantId)
          setAgentOnline(agent.online)
        } catch {
          setAgentOnline(false)
        }
      }
    } catch {
      // silencia erro de rede inicial
    }
  }, [tenantId, authFetch])

  // Verifica conexão com Servidor de Impressão Windows localmente ou via nuvem sob demanda
  const checkAgentConnection = useCallback(async () => {
    try {
      const agent = await checkAgentStatus(tenantId)
      setAgentOnline(agent.online)
    } catch {
      setAgentOnline(false)
    }
  }, [tenantId])

  React.useEffect(() => {
    fetchStorePrinters()

    const onPrintersUpdated = () => {
      fetchStorePrinters()
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('printers-updated', onPrintersUpdated)
      window.addEventListener('storage', onPrintersUpdated)
    }
    const interval = setInterval(fetchStorePrinters, 30000)

    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('printers-updated', onPrintersUpdated)
        window.removeEventListener('storage', onPrintersUpdated)
      }
      clearInterval(interval)
    }
  }, [fetchStorePrinters, checkAgentConnection])

  const loadOrders = useCallback(async () => {
    try {
      const res = await authFetch(`/api/orders?tenantId=${encodeURIComponent(tenantId)}`)
      const data = await res.json()
      if (data.serverTime) {
        const sTime = new Date(data.serverTime).getTime()
        if (!isNaN(sTime)) {
          setServerTimeOffset(Date.now() - sTime)
        }
      }
      if (data.orders) {
        const newOrders: Order[] = data.orders
        const newCount = newOrders.filter(
          (o) => o.status === 'NEW' || !o.status || o.status === 'WAITING_PAYMENT' || o.status === 'AWAITING_PAYMENT' || o.status === 'PENDING' || o.status === 'OPEN'
        ).length

        // Na primeira carga após abrir a tela, memorizamos os IDs já existentes no banco
        if (isFirstLoadRef.current) {
          newOrders.forEach((o) => printedOrdersSetRef.current.add(o.id))
          isFirstLoadRef.current = false
        } else {
          // Nas consultas seguintes, memoriza novos pedidos (o servidor já enfileira a impressão automaticamente no backend)
          newOrders.forEach((o) => printedOrdersSetRef.current.add(o.id))
        }

        if (newCount > prevCount && prevCount > 0 && soundEnabled) {
          playOrderNotificationSound()
          toast.info('Novo pedido recebido via QR Code!')
        }
        setPrevCount(newCount)
        setOrders(newOrders)
      }
    } catch {
      toast.error('Erro ao carregar pedidos')
    } finally {
      setLoading(false)
    }
  }, [tenantId, authFetch, prevCount, soundEnabled, currentTenant?.name])

  useEffect(() => {
    loadOrders()
    const interval = setInterval(loadOrders, 8000)
    return () => clearInterval(interval)
  }, [loadOrders])

  // Atualização de Status rápida
  const updateOrderStatus = async (
    orderId: string,
    status: OrderStatus,
    paymentStatus?: 'PAID' | 'PENDING'
  ) => {
    try {
      const res = await authFetch(`/api/orders/${orderId}`, {
        method: 'PUT',
        body: JSON.stringify({
          status,
          ...(paymentStatus ? { paymentStatus } : {}),
        }),
      })
      if (!res.ok) throw new Error('Falha ao atualizar pedido')
      
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? { ...o, status, ...(paymentStatus ? { paymentStatus } : {}) }
            : o
        )
      )
      const getStatusLabelPT = (s: OrderStatus) => {
        switch (s) {
          case 'NEW': return 'Novos Pedidos'
          case 'PREPARING': return 'Em Preparação'
          case 'READY': return 'Prontos para Retirar'
          case 'PAID': return 'Finalizados'
          case 'CANCELLED': return 'Cancelados'
          default: return s
        }
      }
      toast.success(`Comanda movida para: ${getStatusLabelPT(status)}`)
    } catch (err: any) {
      toast.error(err.message || 'Erro ao atualizar comanda')
    }
  }

  // Criação de pedido manual
  const handleCreateOrder = async (payload: any) => {
    const res = await authFetch('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    if (!res.ok) throw new Error('Erro ao criar comanda manual')
    toast.success('Nova comanda manual registada com sucesso!')
    loadOrders()
  }

  // Edição completa de pedido
  const handleSaveEditedOrder = async (orderId: string, updatedData: Partial<Order>) => {
    const res = await authFetch(`/api/orders/${orderId}`, {
      method: 'PUT',
      body: JSON.stringify(updatedData),
    })
    if (!res.ok) throw new Error('Erro ao guardar alterações da comanda')
    toast.success('Alterações da comanda guardadas com sucesso!')
    loadOrders()
  }

  // Cancelamento seguro de pedido com motivo para auditoria
  const handleConfirmCancel = async (orderId: string, reason: string) => {
    setCancelLoading(true)
    const formattedNum = String(orderToCancel?.orderNumber || 1).padStart(3, '0')
    try {
      const res = await authFetch(`/api/orders/${orderId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      })
      if (!res.ok) throw new Error('Erro ao cancelar comanda')
      broadcastTVClearCall(orderToCancel?.tenantId)
      if (orderToCancel) {
        broadcastTVCall(
          {
            ticket: String(orderToCancel.orderNumber || 1),
            customerName: orderToCancel.customerName || undefined,
            status: 'CANCELLED',
          },
          orderToCancel.tenantId
        )
      }
      toast.success(`Comanda #${formattedNum} cancelada: ${reason}`)
      setCancelConfirmOpen(false)
      setSelectedOrderForAudit(null)
      loadOrders()
    } catch (err: any) {
      toast.error(err.message || 'Erro ao cancelar comanda')
    } finally {
      setCancelLoading(false)
    }
  }

  // Impressão da comanda de montagem para a cozinha (Silenciosa via Servidor Windows ou modal manual)
  const handlePrintOrder = async (e: React.MouseEvent | null, order: Order) => {
    if (e) e.stopPropagation()
    const activePrinters = storePrinters.filter((p) => p.isActive)
    if (activePrinters.length > 0) {
      try {
        const res = await printOrderDirectly(order, activePrinters, {
          forceReprint: true,
          storeInfo: {
            name: currentTenant?.name || 'Açaí da Rose',
            nif: currentTenant?.nif || '',
            address: currentTenant?.address || '',
            phone: currentTenant?.phone || '',
          },
        })
        if (res.success) {
          toast.success(`Comanda #${String(order.orderNumber || 1).padStart(3, '0')} enviada para impressão (${res.printersNames.join(', ')})`)
          return
        }
      } catch (err: any) {
        console.warn('Falha na impressão via Servidor Windows:', err)
      }
    }
    setOrderForKitchenPrint(order)
  }

  const [orderToDelete, setOrderToDelete] = useState<Order | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deleteLoading, setDeleteLoading] = useState(false)

  // Dispara abertura do modal estilizado de exclusão definitiva
  const handleDeleteOrderPermanently = (order: Order) => {
    setOrderToDelete(order)
    setDeleteDialogOpen(true)
  }

  // Execução da exclusão definitiva após confirmação no modal
  const handleConfirmDeletePermanently = async () => {
    if (!orderToDelete) return
    setDeleteLoading(true)
    const formattedNum = String(orderToDelete.orderNumber || 1).padStart(3, '0')
    try {
      const res = await authFetch(`/api/orders/${orderToDelete.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Exclusão direta pelo operador', permanent: true }),
      })
      if (!res.ok) throw new Error('Falha ao excluir comanda')
      broadcastTVClearCall(orderToDelete.tenantId)
      broadcastTVCall(
        {
          ticket: String(orderToDelete.orderNumber || 1),
          customerName: orderToDelete.customerName || undefined,
          status: 'CANCELLED',
        },
        orderToDelete.tenantId
      )
      setOrders((prev) => prev.filter((o) => o.id !== orderToDelete.id))
      setSelectedOrderForItems(null)
      setSelectedOrderForAudit(null)
      setDeleteDialogOpen(false)
      setOrderToDelete(null)
      toast.success(`Comanda #${formattedNum} excluída com sucesso!`)
    } catch (err: any) {
      toast.error(err.message || 'Erro ao excluir comanda')
    } finally {
      setDeleteLoading(false)
    }
  }

  // Confirmação de Pagamento no Balcão (preserva POINTS/Voucher, MB WAY, Multibanco ou Dinheiro)
  const handleConfirmCounterPayment = async (order: Order) => {
    try {
      const preservedMethod = order.paymentMethod || 'CASH'
      const res = await authFetch(`/api/orders/${order.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentStatus: 'PAID',
          paymentMethod: preservedMethod,
          status: 'PREPARING',
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json?.error || 'Falha ao registrar pagamento')

      const updatedOrder: Order = {
        ...order,
        paymentStatus: 'PAID',
        paymentMethod: preservedMethod,
        status: 'PREPARING',
      }

      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? updatedOrder : o))
      )
      setSelectedOrderForItems(null)
      toast.success(`Pagamento do Ticket #${order.orderNumber || 100} (${order.customerName || 'Cliente'}) confirmado no caixa. Pedido em Preparação.`)
      if (json?.loyaltyPointsCredited > 0) {
        toast.success(`+${json.loyaltyPointsCredited} pts de Cashback creditados${json.loyaltyUsername ? ` em ${json.loyaltyUsername}` : ''}.`)
      }

      // Marca o pedido como impresso
      printedOrdersSetRef.current.add(order.id)
    } catch (err: any) {
      toast.error(err.message || 'Erro ao confirmar pagamento')
    }
  }

  // Transmissão de chamada de senha em tempo real para o Painel TV e avanço para READY (Pronto)
  const handleCallTicketOnTV = async (order: Order) => {
    const formattedNum = String(order.orderNumber || 1).padStart(3, '0')
    const ticketNum = `#${formattedNum}`
    const isTableOrder = order.isTableOrder !== false && !!order.tableNumber && String(order.tableNumber).toLowerCase() !== 'balcão' && String(order.tableNumber).toLowerCase() !== 'balcao'
    const clientName = order.customerName || (isTableOrder ? `Esplanada ${order.tableNumber}` : 'Balcão')

    broadcastTVCall(
      {
        ticket: ticketNum,
        customerName: order.customerName || clientName,
        tableNumber: order.tableNumber,
        status: 'READY',
        isQRCode: true,
      },
      order.tenantId
    )

    const soundConfig = getTVSoundConfig()
    if (soundConfig.enabled !== false) {
      announceTVCall(ticketNum, order.customerName || clientName, soundConfig.gender)
    }

    if (order.status === 'PREPARING') {
      await updateOrderStatus(order.id, 'READY')
      toast.success(`Senha ${ticketNum} (${clientName}) chamada na TV e movida para Pronto!`)
    } else {
      toast.success(`Senha ${ticketNum} (${clientName}) re-chamada no Painel TV!`)
    }
  }

  // --- Handlers de Drag and Drop (Cards e Scroll com Mouse) ---
  const kanbanContainerRef = React.useRef<HTMLDivElement>(null)
  const [isPanning, setIsPanning] = useState(false)
  const [panStartX, setPanStartX] = useState(0)
  const [panScrollLeft, setPanScrollLeft] = useState(0)

  const handleMouseDownOnContainer = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement
    // Apenas ativa arraste de rolagem se o clique não for num card, botão ou input
    if (target.closest('button, input, select, textarea, [draggable="true"]')) return

    setIsPanning(true)
    if (kanbanContainerRef.current) {
      setPanStartX(e.pageX - kanbanContainerRef.current.offsetLeft)
      setPanScrollLeft(kanbanContainerRef.current.scrollLeft)
    }
  }

  const handleMouseMoveOnContainer = (e: React.MouseEvent) => {
    if (!isPanning || !kanbanContainerRef.current) return
    e.preventDefault()
    const x = e.pageX - kanbanContainerRef.current.offsetLeft
    const walk = (x - panStartX) * 1.5
    kanbanContainerRef.current.scrollLeft = panScrollLeft - walk
  }

  const handleMouseUpOrLeaveContainer = () => {
    setIsPanning(false)
  }

  const handleDragStart = (e: React.DragEvent, order: Order) => {
    setDraggedOrderId(order.id)
    e.dataTransfer.setData('text/plain', order.id)
    e.dataTransfer.effectAllowed = 'move'
  }

  const handleDragOver = (e: React.DragEvent, colStatus: OrderStatus) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (dragOverColumn !== colStatus) {
      setDragOverColumn(colStatus)
    }
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
  }

  const handleDrop = async (e: React.DragEvent, targetStatus: OrderStatus) => {
    e.preventDefault()
    const orderId = e.dataTransfer.getData('text/plain') || draggedOrderId
    setDraggedOrderId(null)
    setDragOverColumn(null)

    if (!orderId) return
    const order = orders.find((o) => o.id === orderId)
    if (order && order.status !== targetStatus) {
      if (targetStatus === 'CANCELLED') {
        setOrderToCancel(order)
        setCancelConfirmOpen(true)
        return
      }

      // Regra Pay-First Mandatória: O pedido deve ser pago primeiro antes de ir para a montagem
      if ((targetStatus === 'PREPARING' || targetStatus === 'READY') && order.paymentStatus !== 'PAID') {
        toast.error(`O pedido #${order.orderNumber || 100} precisa ser pago no caixa antes de ir para a montagem!`)
        handleConfirmCounterPayment(order)
        return
      }

      // Se for movido para PRONTO (READY), dispara a chamada de voz na TV automaticamente
      if (targetStatus === 'READY') {
        const formattedNum = String(order.orderNumber || 1).padStart(3, '0')
        const ticketNum = `#${formattedNum}`
        const isTableOrder = order.isTableOrder !== false && !!order.tableNumber && String(order.tableNumber).toLowerCase() !== 'balcão' && String(order.tableNumber).toLowerCase() !== 'balcao'
        const clientName = order.customerName || (isTableOrder ? `Esplanada ${order.tableNumber}` : 'Balcão')
        broadcastTVCall(
          {
            ticket: ticketNum,
            customerName: clientName,
            status: 'READY',
          },
          order.tenantId
        )
        const soundConfig = getTVSoundConfig()
        if (soundConfig.enabled !== false) {
          announceTVCall(ticketNum, clientName, soundConfig.gender)
        }
      }

      const paymentStatus: 'PAID' | 'PENDING' =
        targetStatus === 'PAID'
          ? 'PAID'
          : order.paymentStatus === 'PAID'
          ? 'PAID'
          : 'PENDING'
      await updateOrderStatus(orderId, targetStatus, paymentStatus)
    }
  }

  // Filtro de pesquisa e de origem
  const filteredOrders = orders.filter((o) => {
    // Filtro de Origem
    const isTable = o.isTableOrder !== false && !!o.tableNumber && String(o.tableNumber).toLowerCase() !== 'balcão' && String(o.tableNumber).toLowerCase() !== 'balcao'
    if (originFilter === 'TABLES' && !isTable) return false
    if (originFilter === 'COUNTER' && isTable) return false

    // Busca textual
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase()
    const matchNumber = String(o.orderNumber || '').includes(q)
    const matchTable = (o.tableNumber || '').toLowerCase().includes(q)
    const matchCustomer = (o.customerName || '').toLowerCase().includes(q)
    return matchNumber || matchTable || matchCustomer
  })
  // Agrupamento por coluna Kanban (Regra Pay-First)
  const getOrdersForColumn = (status: OrderStatus) => {
    return filteredOrders.filter((o) => {
      const isPaid = o.paymentStatus === 'PAID' || o.status === 'PAID' || o.status === 'COMPLETED'
      if (status === 'NEW') {
        // Coluna 1: Novos pedidos e pedidos aguardando pagamento no caixa
        return !isPaid || o.status === 'NEW' || !o.status || o.status === 'WAITING_PAYMENT' || o.status === 'AWAITING_PAYMENT' || o.status === 'PENDING' || o.status === 'OPEN'
      }
      if (status === 'PREPARING') {
        // Coluna 2: Em Montagem (apenas pedidos PAGOS entram na bancada!)
        return o.status === 'PREPARING' && isPaid
      }
      if (status === 'READY') return o.status === 'READY'
      if (status === 'PAID') return o.status === 'PAID' || o.status === 'COMPLETED'
      return o.status === status
    })
  }

  // Cálculo de tempo decorrido oficial sincronizado com o fuso de Portugal
  const calculateElapsedMinutes = (dateStr: string | Date | undefined | null) => {
    if (!dateStr) return 0
    const currentServerNow = Date.now() - serverTimeOffset
    const orderTime = new Date(dateStr).getTime()
    if (isNaN(orderTime)) return 0

    const diffMs = currentServerNow - orderTime
    const minutes = Math.floor(diffMs / 60000)

    return Math.max(0, minutes)
  }

  // Helper de SLA
  const getSlaBadge = (elapsedMinutes: number) => {
    if (elapsedMinutes <= 5) {
      return {
        label: `${elapsedMinutes}m`,
        className: 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30',
        dotClass: 'bg-emerald-500',
      }
    }
    if (elapsedMinutes <= 10) {
      return {
        label: `${elapsedMinutes}m`,
        className: 'bg-amber-50 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30',
        dotClass: 'bg-amber-500',
      }
    }
    return {
      label: `${elapsedMinutes}m`,
      className: 'bg-red-50 dark:bg-red-500/20 text-red-800 dark:text-red-300 border-red-200 dark:border-red-500/30 animate-pulse font-black',
      dotClass: 'bg-red-500',
    }
  }

  const countTables = orders.filter((o) => o.isTableOrder !== false && !!o.tableNumber && String(o.tableNumber).toLowerCase() !== 'balcão' && String(o.tableNumber).toLowerCase() !== 'balcao').length
  const countCounter = orders.filter((o) => o.isTableOrder === false || !o.tableNumber || String(o.tableNumber).toLowerCase() === 'balcão' || String(o.tableNumber).toLowerCase() === 'balcao').length

  const handleManualRefresh = async () => {
    setLoading(true)
    await loadOrders()
    toast.success('Pedidos e comandas atualizados!')
  }

  return (
    <div className="w-full space-y-2.5">
      {/* Linha 1: Título e Ações Rápidas */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-purple-100 dark:border-white/10">
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="text-base font-black text-purple-950 dark:text-white tracking-tight shrink-0">
            Pedidos QR Code | Balcão
          </h1>
          <span className="text-[11px] font-bold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/40 px-2 py-0.5 rounded-lg border border-purple-200 dark:border-white/10 flex items-center gap-1 shrink-0">
            <Clock className="h-3 w-3 text-purple-600 dark:text-pink-400" />
            <span>Hoje • Turno 05h PT</span>
          </span>
        </div>

        {/* Ações Alinhadas em Linha Única */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <div className="relative w-36 sm:w-44">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-purple-400 dark:text-purple-300/60" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar senha, esplanada, cliente..."
              className="h-8 text-xs pl-8 pr-2 bg-white dark:bg-white/5 border-purple-200 dark:border-white/15 text-purple-950 dark:text-white placeholder:text-purple-400 dark:placeholder:text-purple-300/50 rounded-xl"
            />
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setSoundEnabled(!soundEnabled)
              toast.info(soundEnabled ? 'Som desativado' : 'Som de alertas ativado!')
            }}
            title={soundEnabled ? 'Silenciar alertas' : 'Ativar alertas sonoros'}
            className={`h-8 px-2.5 text-xs font-bold rounded-xl border cursor-pointer ${
              soundEnabled
                ? 'border-purple-200 dark:border-white/15 bg-white dark:bg-white/10 text-purple-950 dark:text-white'
                : 'border-red-200 bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-300'
            }`}
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-purple-700 dark:text-pink-400" /> : <VolumeX className="h-3.5 w-3.5 text-red-500" />}
          </Button>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              const nextVal = !autoPrintEnabled
              setAutoPrintEnabled(nextVal)
              toast.info(nextVal ? 'Impressão automática ativada!' : 'Impressão automática pausada.')
            }}
            title={autoPrintEnabled ? 'Impressão automática ativa' : 'Impressão automática pausada'}
            className={`h-8 px-2.5 text-xs font-bold rounded-xl border cursor-pointer flex items-center gap-1.5 ${
              autoPrintEnabled
                ? 'border-purple-300 dark:border-purple-500/30 bg-purple-50 dark:bg-purple-950/40 text-purple-950 dark:text-purple-200'
                : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 text-slate-500 dark:text-slate-400'
            }`}
          >
            <Printer className={`h-3.5 w-3.5 ${autoPrintEnabled ? 'text-purple-700 dark:text-pink-400' : 'text-slate-400'}`} />
            <span className="hidden sm:inline">Auto-Imprimir: {autoPrintEnabled ? 'ON' : 'OFF'}</span>
            <span
              className={`h-2 w-2 rounded-full ${
                agentOnline ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'
              }`}
              title={agentOnline ? 'Servidor de Impressão Conectado' : 'Servidor de Impressão Desconectado'}
            />
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={handleManualRefresh}
            title="Atualizar pedidos agora"
            className="h-8 px-2.5 text-xs font-bold rounded-xl border-purple-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-purple-50 dark:hover:bg-white/10 text-purple-800 dark:text-purple-100 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </Button>

          {onOpenHistory && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onOpenHistory}
              title="Consultar pedidos e auditoria de dias anteriores"
              className="h-8 px-2.5 text-xs font-bold rounded-xl border-purple-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-purple-50 dark:hover:bg-white/10 text-purple-800 dark:text-purple-100 cursor-pointer flex items-center gap-1.5"
            >
              <History className="h-3.5 w-3.5 text-purple-600 dark:text-pink-400" />
              <span className="hidden sm:inline">Histórico</span>
            </Button>
          )}

          <Button
            size="sm"
            onClick={handleOpenNewOrder}
            className="h-8 text-xs font-black bg-gradient-to-r from-purple-700 to-pink-600 dark:from-pink-600 dark:to-purple-600 hover:from-purple-800 hover:to-pink-700 text-white shadow-sm rounded-xl cursor-pointer px-3.5"
          >
            <span>Nova Comanda (PDV)</span>
          </Button>
        </div>
      </div>

      {/* Linha 2: Filtros de Origem Segmentados + Seletor Kanban vs Lista */}
      <div className="flex flex-wrap items-center justify-between gap-2 py-1">
        <div className="flex items-center gap-1.5 bg-purple-50/80 dark:bg-white/5 p-1 rounded-2xl border border-purple-150 dark:border-white/10 shrink-0">
          <button
            type="button"
            onClick={() => setOriginFilter('ALL')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              originFilter === 'ALL'
                ? 'bg-purple-700 dark:bg-pink-600 text-white shadow-xs'
                : 'text-purple-900 dark:text-purple-200 hover:text-purple-950 dark:hover:text-white'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Todos os Pedidos</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20 font-mono">
              {orders.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setOriginFilter('TABLES')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              originFilter === 'TABLES'
                ? 'bg-purple-700 dark:bg-pink-600 text-white shadow-xs'
                : 'text-purple-900 dark:text-purple-200 hover:text-purple-950 dark:hover:text-white'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span>Esplanadas / QR Code</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20 font-mono">
              {countTables}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setOriginFilter('COUNTER')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              originFilter === 'COUNTER'
                ? 'bg-purple-700 dark:bg-pink-600 text-white shadow-xs'
                : 'text-purple-900 dark:text-purple-200 hover:text-purple-950 dark:hover:text-white'
            }`}
          >
            <Store className="h-3.5 w-3.5" />
            <span>Balcão / Take-Away</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20 font-mono">
              {countCounter}
            </span>
          </button>
        </div>

        {/* Seletor de Modo Kanban / Lista */}
        <div className="flex items-center gap-1 bg-purple-50/80 dark:bg-white/5 p-1 rounded-2xl border border-purple-150 dark:border-white/10 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('KANBAN')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'KANBAN'
                ? 'bg-purple-700 dark:bg-pink-600 text-white shadow-xs'
                : 'text-purple-900 dark:text-purple-200 hover:text-purple-950 dark:hover:text-white'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Kanban</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('LIST')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'LIST'
                ? 'bg-purple-700 dark:bg-pink-600 text-white shadow-xs'
                : 'text-purple-900 dark:text-purple-200 hover:text-purple-950 dark:hover:text-white'
            }`}
          >
            <ListOrdered className="h-3.5 w-3.5" />
            <span>Lista</span>
          </button>
        </div>
      </div>

      {/* Visualização Condicional: MODO LISTA vs MODO KANBAN */}
      {viewMode === 'LIST' ? (
        <div className="bg-white dark:bg-[#18022b]/95 rounded-3xl border border-purple-150 dark:border-white/15 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-purple-100 dark:border-white/10 bg-purple-50/50 dark:bg-white/[0.02] text-purple-950/70 dark:text-purple-200/70 font-extrabold uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-4">Senha / Ticket</th>
                  <th className="py-3 px-3">Origem & Ponto</th>
                  <th className="py-3 px-3">Cliente</th>
                  <th className="py-3 px-3">Tempo / SLA</th>
                  <th className="py-3 px-3">Itens</th>
                  <th className="py-3 px-3">Total / Pagamento</th>
                  <th className="py-3 px-3">Etapa Atual</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-purple-100/60 dark:divide-white/5 font-medium">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-muted-foreground text-xs font-bold">
                      Nenhum pedido encontrado com os filtros atuais.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => {
                    const isTable = order.isTableOrder !== false && !!order.tableNumber && String(order.tableNumber).toLowerCase() !== 'balcão' && String(order.tableNumber).toLowerCase() !== 'balcao'
                    const elapsedMinutes = calculateElapsedMinutes(order.createdAt)
                    const sla = getSlaBadge(elapsedMinutes)
                    const items = order.items || []
                    const isPaid = order.paymentStatus === 'PAID' || order.status === 'PAID' || order.status === 'COMPLETED'
                    const isPreparing = order.status === 'PREPARING'
                    const isReady = order.status === 'READY'

                    return (
                      <tr
                        key={order.id}
                        className="hover:bg-purple-50/40 dark:hover:bg-white/[0.02] transition-colors"
                      >
                        {/* Senha */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            <span className="font-black text-sm font-mono text-purple-950 dark:text-white">
                              #{String(order.orderNumber || 100).padStart(3, '0')}
                            </span>
                            {order.isQRCode ? (
                              <Badge className="bg-pink-100 text-pink-900 dark:bg-pink-950/60 dark:text-pink-200 text-[9px] font-bold border-0">
                                QR Code
                              </Badge>
                            ) : (
                              <Badge className="bg-purple-100 text-purple-900 dark:bg-purple-950/60 dark:text-purple-200 text-[9px] font-bold border-0">
                                Balcão
                              </Badge>
                            )}
                          </div>
                        </td>

                        {/* Origem & Mesa */}
                        <td className="py-3 px-3">
                          <div className="flex flex-col gap-1 items-start">
                            {isTable ? (
                              <Badge className="bg-purple-700 text-white font-extrabold text-[10px] px-2 py-0.5 rounded-lg">
                                Esplanada {order.tableNumber}
                              </Badge>
                            ) : (
                              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                                Balcão
                              </span>
                            )}
                            {order.isTakeaway || order.consumptionType === 'TAKEAWAY' ? (
                              <span className="inline-flex items-center text-[10px] font-black px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200 border border-amber-300/60 dark:border-amber-700/40">
                                Levar{order.bagQuantity ? ` (${order.bagQuantity}x saco)` : ''}
                              </span>
                            ) : (
                              <span className="inline-flex items-center text-[10px] font-bold px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300">
                                Local
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Cliente */}
                        <td className="py-3 px-3">
                          <div className="font-bold text-xs text-purple-950 dark:text-white">
                            {order.customerName || 'Cliente'}
                          </div>
                          {order.customerPhone && (
                            <div className="text-[10px] text-muted-foreground font-mono">
                              {order.customerPhone}
                            </div>
                          )}
                        </td>

                        {/* Tempo / SLA */}
                        <td className="py-3 px-3">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${sla.className}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${sla.dotClass}`} />
                            {sla.label}
                          </span>
                        </td>

                        {/* Itens */}
                        <td className="py-3 px-3">
                          <button
                            type="button"
                            onClick={() => setSelectedOrderForItems(order)}
                            className="text-xs font-bold text-purple-700 dark:text-pink-400 hover:underline cursor-pointer flex items-center gap-1"
                          >
                            <span>{items.length} {items.length === 1 ? 'item' : 'itens'}</span>
                            {(items[0]?.container?.name || (items[0] as any)?.containerName || (items[0] as any)?.productName || (items[0] as any)?.name) && (
                              <span className="text-[10px] text-muted-foreground">
                                ({items[0]?.container?.name || (items[0] as any)?.containerName || (items[0] as any)?.productName || (items[0] as any)?.name})
                              </span>
                            )}
                          </button>
                        </td>

                        {/* Total / Pagamento */}
                        <td className="py-3 px-3">
                          <div className="font-black text-xs font-mono text-purple-950 dark:text-white">
                            {formatCurrency(order.total || 0)}
                          </div>
                          <div>
                            {isPaid ? (
                              <span className="text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400">
                                ✓ Pago ({order.paymentMethod === 'CASH' ? 'Dinheiro' : order.paymentMethod === 'MULTIBANCO' ? 'Multibanco' : order.paymentMethod || 'Balcão'})
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                                A Pagar no Caixa
                              </span>
                            )}
                          </div>
                          {order.loyaltyUsername && (
                            <div className="mt-0.5 text-[10px] font-bold text-purple-700 dark:text-purple-300">
                              {order.loyaltyUsername === '__AUTO_ENROLL__'
                                ? 'Cashback: Novo cadastro ao pagar'
                                : `Cashback: ${order.loyaltyUsername}`}
                            </div>
                          )}
                          {order.loyaltyVoucherCode && (
                            <div className="mt-0.5 text-[10px] font-mono font-bold text-fuchsia-700 dark:text-pink-300">
                              Voucher: {order.loyaltyVoucherCode}
                            </div>
                          )}
                        </td>

                        {/* Etapa Atual com Seletor Rápido */}
                        <td className="py-3 px-3">
                          <select
                            value={order.status || 'NEW'}
                            onChange={(e) => updateOrderStatus(order.id, e.target.value as OrderStatus)}
                            className="h-7 px-2 text-[11px] font-bold rounded-lg border border-purple-200 dark:border-white/15 bg-white dark:bg-[#200538] text-purple-950 dark:text-white cursor-pointer"
                          >
                            <option value="NEW">Novo</option>
                            <option value="PREPARING">Em Preparação</option>
                            <option value="READY">Pronto</option>
                            <option value="PAID">Finalizado</option>
                            <option value="CANCELLED">Cancelado</option>
                          </select>
                        </td>

                        {/* Ações */}
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => handleCallTicketOnTV(order)}
                              className="h-7 px-2 text-[10px] font-bold border-purple-200 dark:border-white/15 bg-purple-50 dark:bg-white/5 hover:bg-purple-100 dark:hover:bg-white/10 text-purple-900 dark:text-white rounded-lg cursor-pointer"
                            >
                              <span>Chamar TV</span>
                            </Button>

                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={(e) => handlePrintOrder(e, order)}
                              className="h-7 px-2 text-[10px] font-bold border-purple-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-purple-50 text-purple-800 dark:text-purple-200 rounded-lg cursor-pointer"
                            >
                              <Printer className="h-3 w-3" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* 2. Colunas do Kanban com Arraste do Mouse e Cards Largos */
        <div
          ref={kanbanContainerRef}
          onMouseDown={handleMouseDownOnContainer}
          onMouseMove={handleMouseMoveOnContainer}
          onMouseUp={handleMouseUpOrLeaveContainer}
          onMouseLeave={handleMouseUpOrLeaveContainer}
          className={`flex items-start gap-4 overflow-x-auto pb-6 pt-1 px-1 min-w-full select-none ${
            isPanning ? 'cursor-grabbing select-none' : 'cursor-grab'
          }`}
        >
        {KANBAN_COLUMNS.map((col) => {
          const colOrders = getOrdersForColumn(col.id)
          const isOver = dragOverColumn === col.id

          return (
            <div
              key={col.id}
              onDragOver={(e) => handleDragOver(e, col.id)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, col.id)}
              className={`flex flex-col min-h-[640px] w-[300px] md:w-[320px] xl:w-auto xl:flex-1 xl:min-w-[275px] shrink-0 xl:shrink rounded-3xl border transition-all p-3.5 space-y-3 shadow-xs ${
                isOver
                  ? 'border-purple-600 dark:border-pink-500 bg-purple-100/50 dark:bg-pink-950/40 shadow-xl ring-2 ring-purple-500/30 dark:ring-pink-500/30'
                  : `${col.borderLight} ${col.bgLight}`
              }`}
            >
              {/* Header da Coluna */}
              <div className="flex items-center justify-between pb-2 border-b border-purple-200/60 dark:border-white/10">
                <div className="flex items-center gap-1.5 min-w-0">
                  <div className="p-1 rounded-lg bg-white/70 dark:bg-white/10 shadow-xs shrink-0">
                    {col.icon}
                  </div>
                  <div className="min-w-0">
                    <h2 className={`text-xs font-black truncate ${col.color}`}>
                      {col.title}
                    </h2>
                    <p className="text-[9px] text-purple-800/80 dark:text-purple-100 font-semibold truncate">
                      {col.subtitle}
                    </p>
                  </div>
                </div>

                <Badge className={`text-[10px] font-black px-2 py-0.2 rounded-full shrink-0 ml-1 ${col.accentColor}`}>
                  {colOrders.length}
                </Badge>
              </div>

              {/* Lista de Cards da Coluna */}
              <div className="flex-1 space-y-2 overflow-y-auto max-h-[720px] pr-0.5">
                {colOrders.length === 0 ? (
                  <div className="h-28 border border-dashed border-purple-200 dark:border-white/20 rounded-2xl flex flex-col items-center justify-center text-center p-3 text-purple-700 dark:text-purple-200">
                    <p className="text-xs font-bold text-purple-950 dark:text-white">Sem pedidos aqui</p>
                    <p className="text-[10px] mt-0.5 text-purple-700/80 dark:text-purple-200/80">Arraste um card para esta etapa</p>
                  </div>
                ) : (
                  colOrders.map((order) => {
                    const isTable = order.isTableOrder !== false && !!order.tableNumber && String(order.tableNumber).toLowerCase() !== 'balcão' && String(order.tableNumber).toLowerCase() !== 'balcao'
                    const elapsedMinutes = calculateElapsedMinutes(order.createdAt)
                    const sla = getSlaBadge(elapsedMinutes)
                    const isDraggingThis = draggedOrderId === order.id
                    const isCancelled = order.status === 'CANCELLED'

                    return (
                      <Card
                        key={order.id}
                        draggable={true}
                        onDragStart={(e) => handleDragStart(e, order)}
                        onClick={() => setSelectedOrderForAudit(order)}
                        className={`p-3 bg-white dark:bg-[#18022b]/95 border rounded-2xl shadow-xs dark:shadow-lg hover:shadow-md transition-all cursor-grab active:cursor-grabbing group relative select-none text-slate-900 dark:text-white ${
                          isCancelled
                            ? 'border-red-200 dark:border-red-500/30 opacity-75 bg-red-50/20'
                            : 'border-purple-150 dark:border-white/15 hover:border-purple-400 dark:hover:border-pink-500/50'
                        } ${
                          isDraggingThis ? 'opacity-40 scale-95 border-purple-600 dark:border-pink-500' : ''
                        }`}
                      >
                        {/* Header do Card */}
                        <div className="flex items-center justify-between gap-1.5 pb-1.5 border-b border-purple-100 dark:border-white/10">
                          <div className="flex items-center gap-1 min-w-0 flex-wrap">
                            <GripVertical className="h-3 w-3 text-purple-400/60 dark:text-purple-400/40 group-hover:text-purple-700 dark:group-hover:text-pink-400 transition shrink-0" />
                            <span className="font-black text-xs text-purple-950 dark:text-white shrink-0 mr-0.5">
                              #{order.orderNumber || 100}
                            </span>
                            
                            {/* Ponto de Pedido: Esplanada se houver */}
                            {isTable ? (
                              <Badge className="bg-purple-700 dark:bg-pink-600 text-white font-extrabold text-[9px] py-0 px-1.5 rounded-md border-0 shrink-0">
                                Esplanada {String(order.tableNumber).replace(/\D/g, '') || order.tableNumber}
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="border-purple-200 dark:border-white/20 bg-purple-50/50 dark:bg-white/5 text-purple-900 dark:text-purple-200 text-[8.5px] font-bold py-0 px-1.5 rounded-md shrink-0 flex items-center gap-0.5">
                                <Store className="h-2.5 w-2.5" />
                                <span>Balcão</span>
                              </Badge>
                            )}

                            {/* Origem: QR Code vs Balcão */}
                            {order.isQRCode ? (
                              <Badge className="bg-pink-100 dark:bg-pink-950/60 text-pink-700 dark:text-pink-300 border border-pink-300 dark:border-pink-500/40 text-[8.5px] font-extrabold py-0 px-1.5 rounded-md shrink-0 flex items-center gap-0.5">
                                <Smartphone className="h-2.5 w-2.5" />
                                <span>QR Code</span>
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="border-purple-200 dark:border-white/20 bg-purple-50/50 dark:bg-white/5 text-purple-900 dark:text-purple-200 text-[8.5px] font-bold py-0 px-1.5 rounded-md shrink-0 flex items-center gap-0.5">
                                <Store className="h-2.5 w-2.5" />
                                <span>Balcão</span>
                              </Badge>
                            )}

                            {/* Consumo: Local vs Levar */}
                            {order.isTakeaway || order.consumptionType === 'TAKEAWAY' ? (
                              <Badge className="bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700/40 text-[8.5px] font-black py-0 px-1.5 rounded-md shrink-0">
                                Levar{order.bagQuantity ? ` (${order.bagQuantity}x)` : ''}
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 text-[8.5px] font-bold py-0 px-1.5 rounded-md shrink-0">
                                Local
                              </Badge>
                            )}
                          </div>

                          {/* Lado Direito do Topo: SLA + Botão Discreto de Excluir */}
                          <div className="flex items-center gap-1.5 shrink-0">
                            {isCancelled ? (
                              <div className="text-[9px] font-black px-1.5 py-0.2 rounded-md border bg-red-100 dark:bg-red-950/40 text-red-800 dark:text-red-300 border-red-300 dark:border-red-500/40 shrink-0">
                                Cancelado
                              </div>
                            ) : (
                              <div
                                className={`text-[9px] font-black px-1.5 py-0.2 rounded-full border flex items-center gap-1 shrink-0 ${sla.className}`}
                                title={`${elapsedMinutes} min desde o envio`}
                              >
                                <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${sla.dotClass}`} />
                                <span>{sla.label}</span>
                              </div>
                            )}

                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleDeleteOrderPermanently(order)
                              }}
                              className="h-5 w-5 p-0 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-md cursor-pointer transition shrink-0"
                              title="Eliminar comanda"
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>

                        {/* Cliente e Resumo de Itens */}
                        <div className="py-1.5 space-y-1">
                          <div className="flex items-center justify-between gap-1 text-xs font-bold text-purple-950 dark:text-white">
                            <span className="truncate flex items-center gap-1 min-w-0">
                              <User className="h-3 w-3 text-purple-700 dark:text-pink-400 shrink-0" />
                              <span className="truncate font-extrabold text-[11px]">{order.customerName || (isTable ? 'Cliente na Esplanada' : 'Cliente Balcão')}</span>
                            </span>
                            {order.paymentStatus === 'PAID' && (
                              <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/30 shrink-0 whitespace-nowrap">
                                ✓ {order.paymentMethod === 'MBWAY' ? 'MB WAY' : 'Pago'}
                              </span>
                            )}
                          </div>

                          {/* Lista resumida de itens */}
                          <div className="bg-purple-50/60 dark:bg-white/5 border border-purple-100 dark:border-white/10 p-2 rounded-xl text-[11px] text-purple-950 dark:text-purple-100 space-y-0.5">
                            {order.items && order.items.length > 0 ? (
                              order.items.slice(0, 2).map((item, i) => (
                                <div key={i} className="flex justify-between items-center gap-1 text-[10.5px]">
                                  <span className="truncate font-semibold min-w-0">
                                    {item.quantity || 1}x {item.container?.name || (item as any).containerName || (item as any).productName || (item as any).name || ''}
                                  </span>
                                  <span className="font-bold text-purple-700 dark:text-pink-300 ml-1 shrink-0 font-mono text-[10px]">
                                    {formatCurrency(item.lineTotal || 0)}
                                  </span>
                                </div>
                              ))
                            ) : (
                              <div className="font-semibold text-[10.5px] text-muted-foreground">—</div>
                            )}
                            {order.items && order.items.length > 2 && (
                              <div className="text-[9px] text-purple-600/70 dark:text-purple-300/60 font-medium">
                                +{order.items.length - 2} outro(s) item(ns)...
                              </div>
                            )}
                          </div>

                          {order.cancelReason && (
                            <div className="text-[9px] text-red-800 dark:text-red-300 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-500/30 px-1.5 py-0.5 rounded-lg line-clamp-1 italic font-medium flex items-center gap-1">
                              <AlertCircle className="h-3 w-3 text-red-600 dark:text-red-400 shrink-0" />
                              <span className="truncate">Motivo: {order.cancelReason}</span>
                            </div>
                          )}

                          {order.notes && !order.cancelReason && (
                            <div className="text-[9px] text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/25 px-1.5 py-0.5 rounded-lg line-clamp-1 italic font-medium flex items-center gap-1">
                              <AlertCircle className="h-3 w-3 text-amber-600 dark:text-amber-400 shrink-0" />
                              <span className="truncate">{order.notes}</span>
                            </div>
                          )}

                          {/* Botões de Ação Rápida no Card (Layout Limpo e Alinhado) */}
                          <div className="flex items-center gap-1.5 pt-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(e) => {
                                e.stopPropagation()
                                setSelectedOrderForItems(order)
                              }}
                              className="h-7 flex-1 px-2 rounded-lg border-purple-200 dark:border-white/10 hover:bg-purple-50 dark:hover:bg-white/5 text-[10.5px] font-bold text-purple-950 dark:text-white cursor-pointer"
                            >
                              <span>Ver Itens</span>
                            </Button>

                            {/* Botão Chamar TV: Exibido em PREPARING e READY apenas se o pedido estiver PAGO */}
                            {(order.paymentStatus === 'PAID' && (order.status === 'PREPARING' || order.status === 'READY')) && (
                              <Button
                                type="button"
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleCallTicketOnTV(order)
                                }}
                                className="h-7 px-2 rounded-lg bg-purple-700 hover:bg-purple-800 text-white text-[10.5px] font-black cursor-pointer shrink-0"
                                title="Chamar senha na Smart TV e marcar como Pronto"
                              >
                                <span>{order.status === 'READY' ? 'Re-chamar' : 'Chamar TV'}</span>
                              </Button>
                            )}

                            {order.paymentStatus !== 'PAID' && order.status !== 'CANCELLED' && (
                              <Button
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleConfirmCounterPayment(order)
                                }}
                                className="h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-black shadow-xs cursor-pointer shrink-0"
                              >
                                <span>Receber</span>
                              </Button>
                            )}
                          </div>
                        </div>

                        {/* Rodapé do Card: Total, Status de Pagamento e Impressão */}
                        <div className="pt-1.5 border-t border-purple-100 dark:border-white/10 flex items-center justify-between gap-1">
                          <div className="min-w-0 shrink-0">
                            <span className="text-[9px] text-purple-600/70 dark:text-purple-300/60 block leading-none font-medium mb-0.5">Total</span>
                            <span className="text-xs font-black text-purple-950 dark:text-white font-mono whitespace-nowrap">
                              {formatCurrency(order.total || order.totalAmount || 0)}
                            </span>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {isCancelled ? (
                              <Badge className="bg-red-100 dark:bg-red-950/40 text-red-800 dark:text-red-300 border border-red-300 dark:border-red-500/40 font-black text-[9px] py-0.5 px-1.5 rounded-md whitespace-nowrap">
                                ESTORNADO
                              </Badge>
                            ) : order.paymentStatus === 'PAID' ? (
                              <>
                                <Badge className="bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 font-black text-[9px] py-0.5 px-1.5 rounded-md whitespace-nowrap">
                                  PAGO
                                </Badge>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={(e) => handlePrintOrder(e, order)}
                                  title="Imprimir comanda de montagem"
                                  className="h-6 w-6 p-0 text-purple-700 dark:text-purple-200 hover:text-purple-950 dark:hover:text-white rounded-lg cursor-pointer shrink-0"
                                >
                                  <Printer className="h-3 w-3" />
                                </Button>
                              </>
                            ) : (
                              <Badge className="bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 font-black text-[9px] py-0.5 px-1.5 rounded-md whitespace-nowrap">
                                A PAGAR
                              </Badge>
                            )}
                          </div>
                        </div>
                      </Card>
                    )
                  })
                )}
              </div>
            </div>
          )
        })}
        </div>
      )}

      {/* Modal de Detalhes dos Itens do Pedido (Raio-X de Ingredientes) */}
      <OrderItemsModal
        order={selectedOrderForItems}
        open={Boolean(selectedOrderForItems)}
        onOpenChange={(open) => !open && setSelectedOrderForItems(null)}
        onConfirmPayment={handleConfirmCounterPayment}
        onDeleteOrder={handleDeleteOrderPermanently}
        onPrintOrder={(o) => handlePrintOrder(null, o)}
        onCallTV={handleCallTicketOnTV}
      />

      {/* 4. Modal de Impressão Térmica de Produção para a Cozinha (80mm) */}
      <KitchenOrderPrintModal
        open={Boolean(orderForKitchenPrint)}
        onOpenChange={(open) => !open && setOrderForKitchenPrint(null)}
        order={orderForKitchenPrint}
        storeName={currentTenant?.name || 'Açaí da Rose'}
      />

      {/* 4. Modal de Histórico e Auditoria do Pedido */}
      <OrderHistoryAuditModal
        order={selectedOrderForAudit}
        open={!!selectedOrderForAudit}
        onOpenChange={(open: boolean) => !open && setSelectedOrderForAudit(null)}
        onEditOrder={(order: Order) => {
          setSelectedOrderForAudit(null)
          setSelectedOrderForEdit(order)
        }}
        onRequestCancel={(order: Order) => {
          setOrderToCancel(order)
          setCancelConfirmOpen(true)
        }}
        onUpdateStatus={updateOrderStatus}
      />

      {/* 5. Modal de Edição Completa do Pedido */}
      <OrderEditDialog
        order={selectedOrderForEdit}
        open={!!selectedOrderForEdit}
        onOpenChange={(open) => !open && setSelectedOrderForEdit(null)}
        onSave={handleSaveEditedOrder}
      />

      {/* 6. Dialog de Cancelamento com Motivo */}
      <CancelReasonDialog
        open={cancelConfirmOpen}
        onOpenChange={setCancelConfirmOpen}
        order={orderToCancel}
        onConfirmCancel={handleConfirmCancel}
        loading={cancelLoading}
      />

      {/* 8. Modal de Confirmação de Exclusão Definitiva de Comanda */}
      <ConfirmActionDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title={`Excluir Comanda #${orderToDelete ? String(orderToDelete.orderNumber || 1).padStart(3, '0') : ''}?`}
        description={`Tem certeza que deseja remover permanentemente o pedido de "${orderToDelete?.customerName || 'Cliente'}"? Esta ação não pode ser desfeita.`}
        confirmLabel="Sim, Excluir Pedido"
        cancelLabel="Voltar"
        variant="destructive"
        loading={deleteLoading}
        onConfirm={handleConfirmDeletePermanently}
      />
    </div>
  )
}
