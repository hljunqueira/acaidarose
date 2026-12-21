'use client'

import React, { useState, useEffect, useRef } from 'react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { formatCurrency } from '@/lib/i18n/formatters'
import { Plus, Minus, Trash2, CheckCircle2, ShoppingBag, Smartphone, CreditCard, Clock, AlertCircle, Gift, QrCode, Banknote, ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'
import { CatalogData, ProductContainer } from '@/types'
import { useCustomerTheme } from '@/lib/hooks/useIsolatedTheme'
import { useLanguageStore } from '@/lib/stores/languageStore'
import { getDisplayStoreLocation } from '@/lib/stores/franchiseStore'
import CustomerRatingModal from '@/components/menu/CustomerRatingModal'
import CartQuickAddView from '@/components/menu/CartQuickAddView'

interface CartItem {
  id: string
  containerId?: string
  containerName?: string
  containerWeight?: number
  container: any
  bases: any[]
  toppings: any[]
  extraBasesCount?: number
  extraToppingsCount?: number
  customSelections?: Record<string, Record<string, number>> | null
  optionGroups?: any[] | null
  quantity: number
  unitPrice: number
  lineTotal: number
  notes?: string
  packagingType?: 'TACA' | 'CAIXA' | string
  containerFormat?: 'TACA' | 'CAIXA' | string
}

interface CustomerCartSheetProps {
  open: boolean
  onClose: () => void
  cart: CartItem[]
  onUpdateQuantity: (index: number, newQty: number) => void
  onRemoveItem: (index: number) => void
  onClearCart: () => void
  tenantId?: string
  tenantName?: string
  isTable?: boolean
  isBalcao?: boolean
  tableNumber?: string | number
  tableLabel?: string
  qrConfig?: any
  catalog?: CatalogData
  onQuickAddProduct?: (product: ProductContainer) => void
  onCustomizeProduct?: (product: ProductContainer) => void
}

type CheckoutStep = 'CART' | 'ADD_ITEMS' | 'MBWAY_WAITING' | 'SUCCESS_PAID' | 'SUCCESS_COUNTER'

function isLargePackagingItem(itemName: string, weight?: number): boolean {
  if (weight && Number(weight) >= 750) return true
  const lower = (itemName || '').toLowerCase()
  return (
    lower.includes('750') ||
    lower.includes('1kg') ||
    lower.includes('1 kg') ||
    lower.includes('sensação') ||
    lower.includes('sensacao') ||
    lower.includes('família') ||
    lower.includes('familia')
  )
}

export type CustomerPaymentOption = 'MBWAY_PHONE' | 'MBWAY_QR' | 'MULTIBANCO' | 'DINHEIRO' | 'POINTS'

export default function CustomerCartSheet({
  open,
  onClose,
  cart,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  tenantId,
  tenantName,
  isTable,
  isBalcao,
  tableNumber,
  tableLabel,
  qrConfig,
  catalog,
  onQuickAddProduct,
  onCustomizeProduct,
}: CustomerCartSheetProps) {
  const { language } = useLanguageStore()
  const isEn = language === 'en'
  const isEs = language === 'es'
  const displayStoreName = tenantName
    ? getDisplayStoreLocation({ name: tenantName } as any)
    : 'Açaí da Rose'
  const { isDark: isCustomerDark } = useCustomerTheme()
  const allowMbway = qrConfig?.allowMbwayPayment !== false
  const [storeCashbackDisabled, setStoreCashbackDisabled] = useState(false)
  const allowPoints = qrConfig?.allowPointsPayment !== false && !storeCashbackDisabled
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [customerEmail, setCustomerEmail] = useState('')
  const [customerNif, setCustomerNif] = useState('')
  const [loyaltyUsername, setLoyaltyUsername] = useState('')
  const [autoEnrollCashback, setAutoEnrollCashback] = useState(true)
  const [loyaltyLookupState, setLoyaltyLookupState] = useState<{
    status: 'IDLE' | 'CHECKING' | 'FOUND' | 'NOT_FOUND'
    firstName?: string
  }>({ status: 'IDLE' })
  const [voucherCode, setVoucherCode] = useState('')
  const [voucherLookupState, setVoucherLookupState] = useState<{
    status: 'IDLE' | 'CHECKING' | 'VALID' | 'INVALID'
    rewardName?: string
    firstName?: string
    message?: string
  }>({ status: 'IDLE' })
  const [paymentMethod, setPaymentMethod] = useState<CustomerPaymentOption | ''>('')
  const [consumptionType, setConsumptionType] = useState<'DINE_IN' | 'TAKEAWAY'>('DINE_IN')
  const [needCutlery, setNeedCutlery] = useState(true)
  const [bagQuantity, setBagQuantity] = useState(0)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<'name' | 'payment' | 'phone' | 'email' | 'voucher' | 'nif', string>>
  >({})
  const [checkoutStep, setCheckoutStep] = useState<CheckoutStep>('CART')

  const clearFieldError = (field: 'name' | 'payment' | 'phone' | 'email' | 'voucher' | 'nif') => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }
  const [createdOrder, setCreatedOrder] = useState<any | null>(null)
  const [submittedOrderSummary, setSubmittedOrderSummary] = useState<{
    total: number
    subtotal: number
    bagFee: number
    bagQuantity: number
    consumptionType: string
    items: any[]
  } | null>(null)
  const [countdown, setCountdown] = useState<number>(240) // 4 min para autorização MB WAY
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false)

  const handleSelectConsumption = (type: 'DINE_IN' | 'TAKEAWAY') => {
    setConsumptionType(type)
    if (type === 'TAKEAWAY') {
      if (bagQuantity === 0) setBagQuantity(1)
    } else {
      setBagQuantity(0)
    }
  }

  // Carrega último @username Cashback guardado no dispositivo do cliente
  useEffect(() => {
    if (!open) return
    try {
      const saved = localStorage.getItem('acaidarose_qr_loyalty_username')
      if (saved && !loyaltyUsername) {
        setLoyaltyUsername(saved)
      }
    } catch { }
  }, [open])

  // Validação instantânea (debounce 400ms) do @username ou telemóvel Cashback sem expor PII/saldo
  useEffect(() => {
    if (!open || storeCashbackDisabled || paymentMethod === 'POINTS') {
      setLoyaltyLookupState({ status: 'IDLE' })
      return
    }
    const rawUser = loyaltyUsername.trim()
    const cleanUser = rawUser.replace(/^@+/, '')
    const userDigits = rawUser.replace(/\D/g, '')
    const phoneDigits = customerPhone.replace(/\D/g, '')

    const useUsername = cleanUser.length >= 3 || userDigits.length >= 9
    const usePhoneFallback = !useUsername && phoneDigits.length >= 9

    if (!useUsername && !usePhoneFallback) {
      setLoyaltyLookupState({ status: 'IDLE' })
      return
    }
    setLoyaltyLookupState({ status: 'CHECKING' })
    const timer = setTimeout(() => {
      const qParam = useUsername
        ? userDigits.length >= 9 && !rawUser.startsWith('@')
          ? rawUser
          : `@${cleanUser}`
        : customerPhone.trim()
      fetch(
        `/api/loyalty/public/verify-customer?q=${encodeURIComponent(qParam)}&tenantId=${encodeURIComponent(tenantId || '')}`,
        { cache: 'no-store' }
      )
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (json?.found) {
            setLoyaltyLookupState({ status: 'FOUND', firstName: json.first_name || '' })
          } else {
            setLoyaltyLookupState({ status: useUsername ? 'NOT_FOUND' : 'IDLE' })
          }
        })
        .catch(() => setLoyaltyLookupState({ status: 'IDLE' }))
    }, 400)
    return () => clearTimeout(timer)
  }, [open, loyaltyUsername, customerPhone, storeCashbackDisabled, paymentMethod, tenantId])

  // Validação instantânea (debounce 400ms) do Código do Voucher + auto-identificação do cliente
  useEffect(() => {
    if (!open || paymentMethod !== 'POINTS') {
      setVoucherLookupState({ status: 'IDLE' })
      return
    }
    const cleanCode = voucherCode.trim().toUpperCase()
    if (cleanCode.length < 4) {
      setVoucherLookupState({ status: 'IDLE' })
      return
    }
    setVoucherLookupState({ status: 'CHECKING' })
    const timer = setTimeout(() => {
      fetch(
        `/api/loyalty/public/verify-voucher?code=${encodeURIComponent(cleanCode)}&tenantId=${encodeURIComponent(tenantId || '')}`,
        { cache: 'no-store' }
      )
        .then((r) => r.json())
        .then((json) => {
          if (json?.valid) {
            setVoucherLookupState({
              status: 'VALID',
              rewardName: json.reward_name || '',
              firstName: json.customer_first_name || '',
            })
            if (json.customer_first_name) {
              setCustomerName((prev) => (prev.trim() ? prev : json.customer_first_name))
            }
          } else {
            setVoucherLookupState({
              status: 'INVALID',
              message: json?.message || 'Voucher inválido ou expirado.',
            })
          }
        })
        .catch(() => setVoucherLookupState({ status: 'IDLE' }))
    }, 400)
    return () => clearTimeout(timer)
  }, [open, paymentMethod, voucherCode, tenantId])

  // Verifica se a loja atual participa do programa de Cashback
  useEffect(() => {
    if (!open || !tenantId) return
    let mounted = true
    fetch('/api/loyalty/settings', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!mounted || !json) return
        const disabledIds: string[] = Array.isArray(json?.stores?.disabled_tenant_ids)
          ? json.stores.disabled_tenant_ids
          : []
        setStoreCashbackDisabled(disabledIds.includes(tenantId))
      })
      .catch(() => { })
    return () => {
      mounted = false
    }
  }, [open, tenantId])

  // Sincroniza forma de pagamento com a configuração do QR Code
  useEffect(() => {
    if (!allowMbway && (paymentMethod === 'MBWAY_PHONE' || paymentMethod === 'MBWAY_QR')) {
      setPaymentMethod(allowPoints ? 'POINTS' : 'MULTIBANCO')
    }
    if (!allowPoints && paymentMethod === 'POINTS') {
      setPaymentMethod('')
    }
  }, [allowMbway, allowPoints, paymentMethod])

  const pollingTimerRef = useRef<NodeJS.Timeout | null>(null)
  const activeOrderIdRef = useRef<string | null>(null)

  const itemsTotal = +(cart.reduce((acc, item) => acc + (Number(item.lineTotal) || 0), 0)).toFixed(2)
  const bagFee = +(bagQuantity * 0.10).toFixed(2)
  const cartTotal = +(itemsTotal + bagFee).toFixed(2)

  // Iniciar polling do status quando estiver aguardando MB WAY
  useEffect(() => {
    if (checkoutStep === 'MBWAY_WAITING' && (createdOrder?.id || activeOrderIdRef.current)) {
      const targetId = createdOrder?.id || activeOrderIdRef.current
      pollingTimerRef.current = setInterval(async () => {
        try {
          const res = await fetch(`/api/orders/${targetId}`)
          if (res.ok) {
            const data = await res.json()
            const ord = data.order || data
            if (ord.paymentStatus === 'PAID' || ord.status === 'PREPARING' || ord.status === 'READY') {
              if (pollingTimerRef.current) clearInterval(pollingTimerRef.current)
              setCheckoutStep('SUCCESS_PAID')
              onClearCart()
              toast.success('Pagamento confirmado com sucesso! Pedido enviado para a cozinha.')
            }
          }
        } catch {
          // silencia falhas pontuais de polling
        }
      }, 3000)

      // Contador regressivo
      const countdownInterval = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(countdownInterval)
            if (pollingTimerRef.current) clearInterval(pollingTimerRef.current)
            toast.error('Tempo limite de aprovação MB WAY expirado.')
            setCheckoutStep('CART')
            return 240
          }
          return prev - 1
        })
      }, 1000)

      return () => {
        if (pollingTimerRef.current) clearInterval(pollingTimerRef.current)
        clearInterval(countdownInterval)
      }
    }
  }, [checkoutStep, createdOrder])

  const isNameRequired = isBalcao || qrConfig?.customerNameRule !== 'OPTIONAL'
  const isPhoneRequired =
    qrConfig?.customerPhoneRule !== 'OPTIONAL' && qrConfig?.customerPhoneRule !== 'NONE'
  const showPhoneField = qrConfig?.customerPhoneRule !== 'NONE' || paymentMethod === 'MBWAY_PHONE'
  const isPointsPayment = paymentMethod === 'POINTS'
  const isNifRequired = qrConfig?.customerNifRule === 'REQUIRED'
  const showNifField = qrConfig?.customerNifRule !== 'NONE'
  const isViewOnly = qrConfig?.mode === 'VIEW_ONLY'

  const handleCheckout = async () => {
    if (isViewOnly) {
      toast.error('A ementa está em modo de apenas visualização. Faça o seu pedido diretamente no balcão.')
      return
    }

    if (cart.length === 0) {
      toast.error('O seu pedido está vazio')
      return
    }

    const errors: Partial<Record<'name' | 'payment' | 'phone' | 'email' | 'voucher' | 'nif', string>> = {}
    const missingLabels: string[] = []
    let firstErrorFieldId: string | null = null

    if (isNameRequired && !customerName.trim()) {
      errors.name = isEn
        ? 'Please enter your name to identify your order.'
        : isEs
          ? 'Por favor, indique su nombre para identificar el pedido.'
          : 'Por favor, informe o seu nome para identificar o pedido.'
      missingLabels.push(isEn ? 'Name' : isEs ? 'Nombre' : 'Nome')
      if (!firstErrorFieldId) firstErrorFieldId = 'cart-field-name'
    }

    if (paymentMethod === 'MBWAY_PHONE') {
      const cleanPhone = customerPhone.replace(/\D/g, '')
      if (cleanPhone.length < 9) {
        errors.phone = isEn
          ? 'Enter a valid 9-digit phone number for MB WAY.'
          : isEs
            ? 'Introduzca un número de móvil válido (9 dígitos) para MB WAY.'
            : 'Informe um número de telemóvel válido (9 dígitos) para o MB WAY.'
        missingLabels.push(isEn ? 'MB WAY phone' : isEs ? 'Teléfono MB WAY' : 'Telemóvel MB WAY')
        if (!firstErrorFieldId) firstErrorFieldId = 'cart-field-phone'
      }
    } else if (isPhoneRequired && !customerPhone.trim() && !(isPointsPayment && voucherLookupState.status === 'VALID')) {
      errors.phone = isEn
        ? 'Please enter your phone number.'
        : isEs
          ? 'Por favor, indique su teléfono de contacto.'
          : 'Por favor, informe o seu contacto telefónico.'
      missingLabels.push(isEn ? 'Phone' : isEs ? 'Teléfono' : 'Contacto Telefónico')
      if (!firstErrorFieldId) firstErrorFieldId = 'cart-field-phone'
    }

    const trimmedEmail = customerEmail.trim()
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = isEn
        ? 'Enter a valid email address or leave blank.'
        : isEs
          ? 'Introduzca un correo válido o déjelo vacío.'
          : 'Informe um e-mail válido ou deixe em branco.'
      missingLabels.push('E-mail')
      if (!firstErrorFieldId) firstErrorFieldId = 'cart-field-email'
    }

    if (isNifRequired && !customerNif.trim() && !(isPointsPayment && voucherLookupState.status === 'VALID')) {
      errors.nif = isEn
        ? 'Please enter your NIF for the invoice.'
        : isEs
          ? 'Por favor, indique su NIF para la factura.'
          : 'Por favor, informe o NIF para a fatura.'
      missingLabels.push('NIF')
      if (!firstErrorFieldId) firstErrorFieldId = 'cart-field-nif'
    }

    if (!paymentMethod) {
      errors.payment = isEn
        ? 'Please select how you will pay at the counter.'
        : isEs
          ? 'Por favor, seleccione la forma de pago en mostrador.'
          : 'Por favor, selecione a forma de pagamento no balcão.'
      missingLabels.push(isEn ? 'Payment method' : isEs ? 'Forma de pago' : 'Pagamento no Balcão')
      if (!firstErrorFieldId) firstErrorFieldId = 'cart-field-payment'
    }

    if (isPointsPayment) {
      const cleanVoucher = voucherCode.trim().toUpperCase()
      if (cleanVoucher.length < 4) {
        errors.voucher = isEn
          ? 'Enter the voucher code generated in the Açaí da Rose Cashback app.'
          : isEs
            ? 'Introduzca el código del cupón generado en la app Açaí da Rose Cashback.'
            : 'Informe o código do voucher gerado na app Açaí da Rose Cashback (ex: ROSE-A7K9X2).'
        missingLabels.push(isEn ? 'Voucher code' : isEs ? 'Código del cupón' : 'Código do Voucher')
        if (!firstErrorFieldId) firstErrorFieldId = 'cart-field-voucher'
      } else if (voucherLookupState.status === 'INVALID') {
        errors.voucher = voucherLookupState.message || 'Este voucher não é válido.'
        missingLabels.push(isEn ? 'Valid voucher' : isEs ? 'Cupón válido' : 'Voucher válido')
        if (!firstErrorFieldId) firstErrorFieldId = 'cart-field-voucher'
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      toast.error(
        isEn
          ? `Required fields missing: ${missingLabels.join(', ')}`
          : isEs
            ? `Campos obligatorios pendientes: ${missingLabels.join(', ')}`
            : `Falta preencher: ${missingLabels.join(', ')}`
      )
      if (firstErrorFieldId) {
        const el = document.getElementById(firstErrorFieldId)
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        const inputEl = el?.querySelector('input') as HTMLInputElement | null
        if (inputEl) {
          setTimeout(() => inputEl.focus(), 250)
        }
      }
      return
    }

    setFieldErrors({})

    setIsSubmitting(true)
    try {
      const itemsPayload = cart.map((item) => ({
        containerId: item.container?.id || item.containerId,
        containerName: item.container?.name || item.containerName,
        categoryId: item.container?.categoryId || (item as any).categoryId || null,
        categoryName: item.container?.categoryName || (item as any).categoryName || null,
        weightGrams: item.container?.weightGrams || item.containerWeight,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: item.lineTotal,
        bases: item.bases?.map((b: any) => ({ id: b.id, name: b.name })) || [],
        toppings: item.toppings?.map((t: any) => ({ id: t.id, name: t.name, category: t.category, isPremium: t.isPremium })) || [],
        customSelections: item.customSelections || null,
        optionGroups: item.optionGroups || null,
        notes: item.notes || '',
      }))

      // Fluxo Pay-First: pedido aguardando liquidação no balcão
      const initialStatus = 'AWAITING_PAYMENT'

      const isTakeaway = consumptionType === 'TAKEAWAY'
      const takeawayLabel = isTakeaway
        ? (isEn
          ? `Takeaway (Cutlery: ${needCutlery ? 'Yes' : 'No'}, Bags: ${bagQuantity})`
          : `Levar para Casa (Talheres: ${needCutlery ? 'Sim' : 'Não'}, Sacos: ${bagQuantity})`)
        : (isEn ? 'Dine-in' : 'Consumir no Local')

      const getPaymentMethodLabel = () => {
        switch (paymentMethod) {
          case 'MBWAY_PHONE': return 'MB WAY (Telemóvel no Balcão)'
          case 'MBWAY_QR': return 'MB WAY (QR Code no Balcão)'
          case 'MULTIBANCO': return 'Multibanco no Balcão'
          case 'DINHEIRO': return 'Dinheiro no Balcão'
          case 'POINTS': return `VOUCHER CASHBACK (${voucherCode.trim().toUpperCase()})`
          default: return 'No Balcão'
        }
      }
      const paymentLabel = getPaymentMethodLabel()

      const cleanLoyaltyUser = loyaltyUsername.trim()
      if (!isPointsPayment && cleanLoyaltyUser) {
        try {
          localStorage.setItem('acaidarose_qr_loyalty_username', cleanLoyaltyUser)
        } catch { }
      }

      const payload = {
        tenantId: tenantId || undefined,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim() || undefined,
        customerEmail: customerEmail.trim().toLowerCase() || undefined,
        customerNif: customerNif.trim() || undefined,
        loyaltyUsername: !isPointsPayment && !storeCashbackDisabled && cleanLoyaltyUser ? cleanLoyaltyUser : undefined,
        autoEnrollCashback: !isPointsPayment && !storeCashbackDisabled && autoEnrollCashback && loyaltyLookupState.status !== 'FOUND',
        voucherCode: isPointsPayment ? voucherCode.trim().toUpperCase() : undefined,
        tableNumber: isBalcao ? 'Balcão' : tableNumber ? String(tableNumber) : null,
        isTableOrder: Boolean(isTable && !isBalcao),
        paymentMethod: paymentMethod,
        paymentStatus: 'PENDING',
        status: initialStatus,
        items: itemsPayload,
        itemsJson: itemsPayload,
        subtotal: itemsTotal,
        total: cartTotal,
        channel: 'QR_CODE',
        isQRCode: true,
        cashierName: 'Autoatendimento QR Code',
        consumptionType,
        isTakeaway,
        needCutlery: isTakeaway ? needCutlery : false,
        needBag: bagQuantity > 0,
        bagQuantity,
        bagFee,
        notes: isBalcao
          ? `Balcão · ${takeawayLabel} · ${paymentLabel}`
          : isTable
            ? `${tableLabel || `Mesa ${tableNumber}`} · ${takeawayLabel} · ${paymentLabel}`
            : `Balcão · ${takeawayLabel} · ${paymentLabel}`,
      }

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const errJson = await res.json().catch(() => null)
        throw new Error(errJson?.error || 'Falha ao registar o pedido no sistema')
      }

      const orderData = await res.json()
      const created = orderData.order || orderData
      const finalOrderId = orderData.id || created?.id
      const finalOrderNumber = orderData.orderNumber || created?.orderNumber || created?.order_number || '001'
      activeOrderIdRef.current = finalOrderId
      setCreatedOrder(created)
      setSubmittedOrderSummary({
        total: cartTotal,
        subtotal: itemsTotal,
        bagFee,
        bagQuantity,
        consumptionType,
        items: [...cart],
      })
      onClearCart()
      setCheckoutStep('SUCCESS_COUNTER')

      // Persistência isolada no smartphone do cliente para notificação seletiva (Zero Alarme Falso)
      if (typeof window !== 'undefined' && finalOrderId) {
        try {
          const activeOrderPayload = {
            orderId: String(finalOrderId),
            orderNumber: String(finalOrderNumber),
            customerName: customerName.trim(),
            origin: isBalcao ? 'BALCAO' : 'ESPLANADA',
            tableLabel: isBalcao ? 'Balcão' : `Esplanada ${tableNumber || ''}`.trim(),
            tenantId: tenantId || '11111111-1111-1111-1111-111111111111',
            status: created?.status || initialStatus,
            total: cartTotal,
            createdAt: new Date().toISOString(),
            notifiedReady: false,
          }
          localStorage.setItem('customer_active_order', JSON.stringify(activeOrderPayload))
          window.dispatchEvent(new Event('customer_order_updated'))
        } catch { }
      }

      if (paymentMethod === 'MBWAY_PHONE') {
        toast.info('Pré-pedido registado com MB WAY! Dirija-se ao caixa para validar o telemóvel e efetuar o pagamento.')
      } else if (paymentMethod === 'MBWAY_QR') {
        toast.info('Pré-pedido registado! No caixa, faça a leitura do QR Code no ecrã para efetuar o pagamento.')
      } else if (paymentMethod === 'MULTIBANCO') {
        toast.info('Pré-pedido registado! Dirija-se ao caixa para efetuar o pagamento com cartão Multibanco.')
      } else if (paymentMethod === 'DINHEIRO') {
        toast.info('Pré-pedido registado! Dirija-se ao caixa para efetuar o pagamento em dinheiro.')
      } else if (paymentMethod === 'POINTS') {
        toast.success('Pedido registado com Pontos! Apresente o aplicativo ou seu NIF no balcão para validar o resgate.')
      }
    } catch (err: any) {
      toast.error(err.message || 'Erro ao processar o seu pedido. Tente novamente.')
    } finally {
      setIsSubmitting(false)
    }
  }

  // Simular aprovação direta (para testes / sandbox quando o webhook não roda local)
  const handleSimulatePaymentApproval = async () => {
    const orderId = createdOrder?.id || activeOrderIdRef.current
    if (orderId) {
      try {
        await fetch(`/api/orders/${orderId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: 'PREPARING',
            paymentStatus: 'PAID',
          }),
        })
      } catch {
        // silencia falha de rede na simulação
      }
    }
    if (pollingTimerRef.current) clearInterval(pollingTimerRef.current)
    setCheckoutStep('SUCCESS_PAID')
    onClearCart()
    toast.success('Pagamento aprovado! Pedido despachado para a cozinha.')
  }

  const totalItemsCount = cart.reduce((acc, item) => acc + (Number(item.quantity) || 1), 0)

  const handleCloseDialog = () => {
    setFieldErrors({})
    if (checkoutStep === 'ADD_ITEMS') {
      setCheckoutStep('CART')
    } else if (checkoutStep === 'SUCCESS_PAID' || checkoutStep === 'SUCCESS_COUNTER') {
      setCheckoutStep('CART')
      setCreatedOrder(null)
      setSubmittedOrderSummary(null)
      setCustomerName('')
      setCustomerNif('')
      setCustomerPhone('')
      setCustomerEmail('')
    }
    onClose()
  }

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60)
    const s = secs % 60
    return `${m}:${s < 10 ? '0' : ''}${s}`
  }

  const handleFieldFocus = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) => {
    const el = e.currentTarget
    setTimeout(() => {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 250)
  }

  return (
    <Dialog open={open} onOpenChange={(val) => !val && handleCloseDialog()}>
      <DialogContent
        className={`fixed inset-x-0 bottom-0 top-auto translate-x-0 translate-y-0 w-full max-w-none rounded-t-3xl rounded-b-none max-h-[90dvh] h-[90dvh] sm:h-auto sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-full sm:max-w-lg sm:max-h-[90vh] sm:rounded-3xl overflow-hidden p-0 flex flex-col shadow-2xl transition-colors duration-200 ${isCustomerDark ? 'dark bg-[#160228] text-white border-white/20' : 'bg-white text-slate-900 border-purple-100'
          }`}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-purple-100 dark:border-white/10 bg-purple-50/80 dark:bg-[#1e0333]/95 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            {checkoutStep === 'ADD_ITEMS' ? (
              <button
                type="button"
                onClick={() => setCheckoutStep('CART')}
                aria-label={isEn ? 'Back to order' : isEs ? 'Volver al pedido' : 'Voltar ao pedido'}
                className="p-2 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-900 dark:bg-white/10 dark:hover:bg-white/20 dark:text-white transition cursor-pointer"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            ) : (
              <div className="p-2 rounded-xl bg-pink-100 text-pink-600 dark:bg-pink-600/20 dark:text-pink-400">
                <ShoppingBag className="h-5 w-5" />
              </div>
            )}
            <div>
              <DialogTitle className="text-base font-bold text-slate-900 dark:text-white">
                {checkoutStep === 'ADD_ITEMS'
                  ? isEn
                    ? 'Add to Order'
                    : isEs
                      ? 'Añadir al Pedido'
                      : 'Adicionar ao Pedido'
                  : checkoutStep === 'MBWAY_WAITING'
                    ? 'Aguardando Pagamento MB WAY'
                    : checkoutStep === 'SUCCESS_PAID'
                      ? 'Pagamento Confirmado'
                      : checkoutStep === 'SUCCESS_COUNTER'
                        ? 'Pré-Pedido Registado'
                        : 'O Seu Pedido'}
              </DialogTitle>
              <span className="text-[11px] text-slate-500 dark:text-purple-200/70">
                {checkoutStep === 'ADD_ITEMS' ? (
                  <>
                    {totalItemsCount}{' '}
                    {totalItemsCount === 1
                      ? isEn ? 'item' : isEs ? 'artículo' : 'item'
                      : isEn ? 'items' : isEs ? 'artículos' : 'itens'}{' '}
                    · {formatCurrency(cartTotal)}
                  </>
                ) : (
                  <>
                    {isTable && tableNumber
                      ? `${tableLabel || `Mesa ${tableNumber}`} · `
                      : isBalcao
                        ? 'Balcão · '
                        : ''}
                    {displayStoreName}
                  </>
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Corpo com overscroll e padding inferior para não esconder campos sob teclado e rodapé */}
        <div className="overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4 sm:space-y-5 flex-1 text-slate-900 dark:text-white pb-36 sm:pb-6">
          {/* TELA 1: AGUARDANDO MB WAY */}
          {checkoutStep === 'MBWAY_WAITING' && (
            <div className="py-6 text-center space-y-4">
              <div className="mx-auto w-16 h-16 rounded-full bg-pink-100 border border-pink-300 dark:bg-pink-500/20 dark:border-pink-500/40 flex items-center justify-center text-pink-600 dark:text-pink-400 animate-pulse">
                <Smartphone className="h-8 w-8" />
              </div>

              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Autorize na sua App MB WAY</h3>
                <p className="text-xs text-slate-600 dark:text-purple-200/80 mt-1 max-w-sm mx-auto">
                  Enviámos uma solicitação de <strong>{formatCurrency(cartTotal)}</strong> para o telemóvel <strong>{customerPhone}</strong>.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-purple-50 border border-purple-100 dark:bg-white/5 dark:border-white/10 max-w-xs mx-auto space-y-1">
                <div className="text-[10px] text-slate-500 dark:text-purple-300 uppercase font-bold">Tempo Restante:</div>
                <div className="text-2xl font-mono font-bold text-pink-600 dark:text-pink-400 flex items-center justify-center gap-1.5">
                  <Clock className="h-5 w-5" />
                  <span>{formatTime(countdown)}</span>
                </div>
              </div>

              {/* Botão de Sandbox / Confirmação Manual para Demonstração */}
              <div className="pt-3 max-w-sm mx-auto">
                <Button
                  type="button"
                  onClick={handleSimulatePaymentApproval}
                  className="w-full h-11 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white font-black text-xs sm:text-sm shadow-lg shadow-emerald-600/25 cursor-pointer flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Confirmar Pagamento Imediato (Teste)</span>
                </Button>
                <p className="text-[10px] text-slate-400 dark:text-purple-300/60 mt-1.5 text-center">
                  Use este botão em ambiente de testes para avançar imediatamente para a cozinha e TV.
                </p>
              </div>
            </div>
          )}

          {/* TELA 2: SUCESSO PAGO VIA MB WAY */}
          {checkoutStep === 'SUCCESS_PAID' && (
            <div className="py-6 text-center space-y-4">
              <div className="mx-auto w-16 h-16 rounded-full bg-emerald-100 border border-emerald-300 dark:bg-emerald-500/20 dark:border-emerald-500/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-10 w-10" />
              </div>

              <div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">Pagamento Confirmado!</h3>
                <p className="text-xs text-slate-600 dark:text-purple-200/80 mt-1">
                  O seu pedido foi recebido pela cozinha e já está a ser preparado.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-purple-50 border border-purple-100 dark:bg-white/5 dark:border-white/10 max-w-xs mx-auto space-y-1.5">
                <div className="text-[10px] text-slate-500 dark:text-purple-300 uppercase font-bold">Senha de Chamada na TV</div>
                <div className="text-3xl font-black text-pink-600 dark:text-pink-400 font-mono">
                  #{String(createdOrder?.orderNumber || createdOrder?.daily_order_seq || 1).padStart(3, '0')}
                </div>
                {isTable && tableNumber && (
                  <div className="text-xs text-slate-600 dark:text-purple-200 font-medium">
                    Mesa {tableNumber} · {customerName}
                  </div>
                )}
              </div>

              {/* Resumo Completo dos Itens do Pedido */}
              <div className="p-3.5 rounded-2xl bg-white dark:bg-purple-950/40 border border-purple-150 dark:border-white/10 max-w-xs sm:max-w-sm mx-auto text-left space-y-2.5 shadow-xs">
                <div className="flex items-center justify-between pb-2 border-b border-purple-100 dark:border-white/10">
                  <span className="text-[11px] font-black uppercase tracking-wider text-purple-950 dark:text-purple-200">
                    {isEn ? 'Order Items' : 'Itens do Pedido'}
                  </span>
                  <span className="text-xs font-black font-mono text-fuchsia-600 dark:text-pink-400">
                    {formatCurrency(submittedOrderSummary?.total ?? (createdOrder?.total !== undefined ? Number(createdOrder.total) : cartTotal))}
                  </span>
                </div>

                <div className="max-h-52 overflow-y-auto space-y-2.5 pr-1 divide-y divide-purple-100/60 dark:divide-white/5">
                  {(submittedOrderSummary?.items?.length ? submittedOrderSummary.items : (createdOrder?.items || [])).map((item: any, idx: number) => {
                    const itemName = item.containerName || item.container?.name || item.name || 'Açaí'
                    const itemPackaging = item.packagingType || item.containerFormat
                    const lineTotal = item.lineTotal ?? (Number(item.unitPrice || 0) * (item.quantity || 1))
                    return (
                      <div key={idx} className="pt-2 first:pt-0 space-y-1 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                            <span>{item.quantity}x {itemName}</span>
                            {isLargePackagingItem(itemName, item.containerWeight) && itemPackaging && (
                              <span className="text-[9px] bg-purple-200/80 text-purple-900 dark:bg-purple-800/80 dark:text-purple-100 font-black px-1.5 py-0.5 rounded-md uppercase">
                                {itemPackaging === 'CAIXA' ? 'Caixinha' : 'Taça'}
                              </span>
                            )}
                          </div>
                          <span className="font-bold font-mono text-fuchsia-600 dark:text-pink-400 shrink-0">
                            {formatCurrency(lineTotal)}
                          </span>
                        </div>

                        {/* Bases e Acompanhamentos */}
                        {item.bases?.length > 0 && (
                          <div className="text-[10px] text-slate-600 dark:text-purple-200/70">
                            <span className="font-semibold text-purple-900 dark:text-purple-300">Bases: </span>
                            {item.bases.map((b: any) => b.name).join(', ')}
                          </div>
                        )}
                        {item.toppings?.length > 0 && (
                          <div className="text-[10px] text-slate-600 dark:text-purple-200/70">
                            <span className="font-semibold text-purple-900 dark:text-purple-300">Acompanhamentos: </span>
                            {item.toppings.map((t: any) => t.name).join(', ')}
                          </div>
                        )}
                        {item.notes && (
                          <div className="text-[10px] italic text-slate-500 dark:text-purple-300/60">
                            Obs: {item.notes}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>

                {/* Sacos de Transporte */}
                {(submittedOrderSummary?.bagFee || 0) > 0 && (
                  <div className="flex items-center justify-between pt-1.5 border-t border-purple-100 dark:border-white/10 text-[11px] text-slate-600 dark:text-purple-200 font-medium">
                    <span>{submittedOrderSummary?.bagQuantity}x Saco de Transporte</span>
                    <span className="font-mono font-bold">{formatCurrency(submittedOrderSummary?.bagFee || 0)}</span>
                  </div>
                )}

                {createdOrder?.loyaltyUsername && createdOrder.loyaltyUsername !== '__AUTO_ENROLL__' && (
                  <div className="pt-2 border-t border-purple-100 dark:border-white/10 text-[11px] text-purple-900 dark:text-purple-200 font-semibold">
                    {isEn
                      ? `Cashback linked (${createdOrder.loyaltyUsername}): points will be credited once payment is confirmed at the counter.`
                      : `Cashback vinculado (${createdOrder.loyaltyUsername}): os pontos serão creditados ao confirmar o pagamento no balcão.`}
                  </div>
                )}

                {createdOrder?.loyaltyUsername === '__AUTO_ENROLL__' && (
                  <div className="pt-2.5 border-t border-purple-100 dark:border-white/10 space-y-2">
                    <p className="text-[11px] text-purple-900 dark:text-purple-200 font-semibold leading-snug">
                      {isEn
                        ? 'Your free Cashback account will be activated with your points as soon as payment is confirmed at the counter.'
                        : 'A tua conta gratuita de Cashback será ativada com os teus pontos assim que pagares no balcão.'}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <a
                        href="https://apps.apple.com/app/id6845846819"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center h-9 px-3 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-[11px] font-bold transition-colors"
                      >
                        {isEn ? 'App Store (iOS)' : 'App Store (iPhone)'}
                      </a>
                      <a
                        href="https://play.google.com/store/apps/details?id=pt.acaidarose.fidelidade"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center h-9 px-3 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-950 dark:bg-white/10 dark:hover:bg-white/20 dark:text-white text-[11px] font-bold transition-colors"
                      >
                        {isEn ? 'Google Play' : 'Google Play'}
                      </a>
                    </div>
                  </div>
                )}
              </div>

              <p className="text-[11px] text-slate-500 dark:text-purple-300/80 max-w-sm mx-auto">
                Acompanhe o estado do seu açaí no ecrã da Smart TV no salão.
              </p>

              <div className="pt-2">
                <Button
                  type="button"
                  onClick={() => setFeedbackModalOpen(true)}
                  className="h-10 px-4 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-950 dark:bg-white/10 dark:hover:bg-white/20 dark:text-white font-bold text-xs border border-purple-200 dark:border-white/15 cursor-pointer shadow-xs"
                >
                  {isEn ? 'Rate your Experience' : 'Avaliar Atendimento da Loja'}
                </Button>
              </div>
            </div>
          )}

          {/* TELA 3: SUCESSO PAGAR NO BALCÃO */}
          {checkoutStep === 'SUCCESS_COUNTER' && (
            <div className="py-6 text-center space-y-4">
              <div className="mx-auto w-16 h-16 rounded-full bg-amber-100 border border-amber-300 dark:bg-amber-500/20 dark:border-amber-500/40 flex items-center justify-center text-amber-600 dark:text-amber-400">
                <AlertCircle className="h-10 w-10" />
              </div>

              <div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                  {paymentMethod === 'POINTS' ? 'Pedido com Pontos Registado!' : 'Pedido Registado com Sucesso!'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-purple-200/80 mt-1 max-w-sm mx-auto">
                  {paymentMethod === 'POINTS' ? (
                    <>
                      Apresente o seu NIF <strong>{customerNif}</strong> ou a app Açaí da Rose Cashback no balcão para validar o resgate de pontos.
                    </>
                  ) : (
                    <>
                      Dirija-se ao balcão para efetuar o pagamento de{' '}
                      <strong className="text-pink-600 dark:text-pink-400 font-mono text-sm">
                        {formatCurrency(submittedOrderSummary?.total ?? (createdOrder?.total !== undefined ? Number(createdOrder.total) : cartTotal))}
                      </strong>.
                    </>
                  )}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-purple-50 border border-purple-100 dark:bg-white/5 dark:border-white/10 max-w-xs mx-auto space-y-1.5">
                <div className="text-[10px] text-amber-600 dark:text-amber-300 uppercase font-bold">Número da Comanda</div>
                <div className="text-3xl font-black text-amber-600 dark:text-amber-400 font-mono">
                  #{String(createdOrder?.orderNumber || createdOrder?.daily_order_seq || 1).padStart(3, '0')}
                </div>
                {isTable && tableNumber && (
                  <div className="text-xs text-slate-600 dark:text-purple-200 font-medium">
                    Mesa {tableNumber} · {customerName}
                  </div>
                )}
                <div className="text-[11px] font-bold text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-900/40 py-1.5 px-2.5 rounded-lg mt-2">
                  {paymentMethod === 'MBWAY_PHONE' && 'Pagamento: MB WAY por Número (no Balcão)'}
                  {paymentMethod === 'MBWAY_QR' && 'Pagamento: MB WAY por QR Code (no Balcão)'}
                  {paymentMethod === 'MULTIBANCO' && 'Pagamento: Cartão Multibanco (no Balcão)'}
                  {paymentMethod === 'DINHEIRO' && 'Pagamento: Dinheiro / Numerário (no Balcão)'}
                  {paymentMethod === 'POINTS' && 'Pagamento: Resgate de Pontos (App)'}
                </div>
              </div>

              {/* Resumo Completo dos Itens do Pedido */}
              <div className="p-3.5 rounded-2xl bg-white dark:bg-purple-950/40 border border-purple-150 dark:border-white/10 max-w-xs sm:max-w-sm mx-auto text-left space-y-2.5 shadow-xs">
                <div className="flex items-center justify-between pb-2 border-b border-purple-100 dark:border-white/10">
                  <span className="text-[11px] font-black uppercase tracking-wider text-purple-950 dark:text-purple-200">
                    {isEn ? 'Order Items' : 'Itens do Pedido'}
                  </span>
                  <span className="text-xs font-black font-mono text-fuchsia-600 dark:text-pink-400">
                    {formatCurrency(submittedOrderSummary?.total ?? (createdOrder?.total !== undefined ? Number(createdOrder.total) : cartTotal))}
                  </span>
                </div>

                <div className="max-h-52 overflow-y-auto space-y-2.5 pr-1 divide-y divide-purple-100/60 dark:divide-white/5">
                  {(submittedOrderSummary?.items?.length ? submittedOrderSummary.items : (createdOrder?.items || [])).map((item: any, idx: number) => {
                    const itemName = item.containerName || item.container?.name || item.name || 'Açaí'
                    const itemPackaging = item.packagingType || item.containerFormat
                    const lineTotal = item.lineTotal ?? (Number(item.unitPrice || 0) * (item.quantity || 1))
                    return (
                      <div key={idx} className="pt-2 first:pt-0 space-y-1 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                            <span>{item.quantity}x {itemName}</span>
                            {isLargePackagingItem(itemName, item.containerWeight) && itemPackaging && (
                              <span className="text-[9px] bg-purple-200/80 text-purple-900 dark:bg-purple-800/80 dark:text-purple-100 font-black px-1.5 py-0.5 rounded-md uppercase">
                                {itemPackaging === 'CAIXA' ? 'Caixinha' : 'Taça'}
                              </span>
                            )}
                          </div>
                          <span className="font-bold font-mono text-fuchsia-600 dark:text-pink-400 shrink-0">
                            {formatCurrency(lineTotal)}
                          </span>
                        </div>

                        {/* Bases e Acompanhamentos */}
                        {item.bases?.length > 0 && (
                          <div className="text-[10px] text-slate-600 dark:text-purple-200/70">
                            <span className="font-semibold text-purple-900 dark:text-purple-300">Bases: </span>
                            {item.bases.map((b: any) => b.name).join(', ')}
                          </div>
                        )}
                        {item.toppings?.length > 0 && (
                          <div className="text-[10px] text-slate-600 dark:text-purple-200/70">
                            <span className="font-semibold text-purple-900 dark:text-purple-300">Acompanhamentos: </span>
                            {item.toppings.map((t: any) => t.name).join(', ')}
                          </div>
                        )}
                        {item.notes && (
                          <div className="text-[10px] italic text-slate-500 dark:text-purple-300/60">
                            Obs: {item.notes}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>

                {/* Sacos de Transporte */}
                {(submittedOrderSummary?.bagFee || 0) > 0 && (
                  <div className="flex items-center justify-between pt-1.5 border-t border-purple-100 dark:border-white/10 text-[11px] text-slate-600 dark:text-purple-200 font-medium">
                    <span>{submittedOrderSummary?.bagQuantity}x Saco de Transporte</span>
                    <span className="font-mono font-bold">{formatCurrency(submittedOrderSummary?.bagFee || 0)}</span>
                  </div>
                )}

                {createdOrder?.loyaltyUsername && createdOrder.loyaltyUsername !== '__AUTO_ENROLL__' && (
                  <div className="pt-2 border-t border-purple-100 dark:border-white/10 text-[11px] text-purple-900 dark:text-purple-200 font-semibold">
                    {isEn
                      ? `Cashback linked (${createdOrder.loyaltyUsername}): points will be credited once payment is confirmed at the counter.`
                      : `Cashback vinculado (${createdOrder.loyaltyUsername}): os pontos serão creditados ao confirmar o pagamento no balcão.`}
                  </div>
                )}

                {createdOrder?.loyaltyUsername === '__AUTO_ENROLL__' && (
                  <div className="pt-2.5 border-t border-purple-100 dark:border-white/10 space-y-2">
                    <p className="text-[11px] text-purple-900 dark:text-purple-200 font-semibold leading-snug">
                      {isEn
                        ? 'Your free Cashback account will be activated with your points as soon as payment is confirmed at the counter.'
                        : 'A tua conta gratuita de Cashback será ativada com os teus pontos assim que pagares no balcão.'}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <a
                        href="https://apps.apple.com/app/id6845846819"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center h-9 px-3 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-[11px] font-bold transition-colors"
                      >
                        {isEn ? 'App Store (iOS)' : 'App Store (iPhone)'}
                      </a>
                      <a
                        href="https://play.google.com/store/apps/details?id=pt.acaidarose.fidelidade"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center h-9 px-3 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-950 dark:bg-white/10 dark:hover:bg-white/20 dark:text-white text-[11px] font-bold transition-colors"
                      >
                        {isEn ? 'Google Play' : 'Google Play'}
                      </a>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 dark:bg-amber-950/40 dark:border-amber-500/30 text-[11px] text-amber-800 dark:text-amber-200 text-left max-w-sm mx-auto">
                <strong>Atenção:</strong>{' '}
                {paymentMethod === 'POINTS'
                  ? 'A preparação do seu açaí na copa terá início logo após o operador validar o seu saldo de pontos no caixa da loja.'
                  : 'A preparação do seu pedido na copa e a emissão das comandas terão início logo após a validação do pagamento no balcão.'}
              </div>

              <div className="pt-2">
                <Button
                  type="button"
                  onClick={() => setFeedbackModalOpen(true)}
                  className="h-10 px-4 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-950 dark:bg-white/10 dark:hover:bg-white/20 dark:text-white font-bold text-xs border border-purple-200 dark:border-white/15 cursor-pointer shadow-xs"
                >
                  {isEn ? 'Rate your Experience' : 'Avaliar Atendimento da Loja'}
                </Button>
              </div>
            </div>
          )}

          {/* TELA 3.5: ADICIONAR MAIS ITENS DENTRO DO PEDIDO */}
          {checkoutStep === 'ADD_ITEMS' && catalog && onQuickAddProduct && onCustomizeProduct && (
            <CartQuickAddView
              catalog={catalog}
              onQuickAdd={onQuickAddProduct}
              onCustomizeProduct={(product) => {
                setCheckoutStep('CART')
                onCustomizeProduct(product)
              }}
            />
          )}

          {/* TELA 4: CARRINHO NORMAL */}
          {checkoutStep === 'CART' && (
            <>
              {cart.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <div className="mx-auto w-12 h-12 rounded-full bg-purple-50 dark:bg-white/5 flex items-center justify-center text-purple-400 dark:text-purple-300/50">
                    <ShoppingBag className="h-6 w-6" />
                  </div>
                  <p className="text-xs text-slate-600 dark:text-purple-200/70">O seu pedido está vazio.</p>
                  <p className="text-[11px] text-slate-400 dark:text-purple-300/50">
                    Escolha um dos nossos copos ou opções para personalizar o seu açaí.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Aviso de confirmação pendente */}
                  <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200/80 dark:bg-amber-500/10 dark:border-amber-400/25 text-left">
                    <p className="text-[11px] font-semibold text-amber-900 dark:text-amber-200 leading-snug">
                      {isEn
                        ? 'Almost done — confirm below to send your order.'
                        : isEs
                          ? 'Solo falta confirmar abajo para enviar tu pedido.'
                          : 'Falta apenas confirmar abaixo para enviar o seu pedido.'}
                    </p>
                  </div>

                  {/* Lista de Itens */}
                  <div className="space-y-2.5">
                    {cart.map((item, idx) => (
                      <div
                        key={item.id || idx}
                        className="p-3.5 rounded-2xl bg-purple-50/60 border border-purple-100 dark:bg-white/5 dark:border-white/10 space-y-2 text-left"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                              <span>{item.container?.name || item.containerName || 'Açaí Personalizado'}</span>
                              {isLargePackagingItem(item.container?.name || item.containerName || '', item.containerWeight) && (item.packagingType || item.containerFormat) && (
                                <span className="text-[9px] bg-purple-200/80 text-purple-900 dark:bg-purple-800/80 dark:text-purple-100 font-black px-1.5 py-0.5 rounded-md uppercase">
                                  {(item.packagingType || item.containerFormat) === 'CAIXA' ? 'Caixinha Plástica' : 'Taça'}
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-pink-600 dark:text-pink-300 font-mono font-bold mt-0.5">
                              {formatCurrency(item.unitPrice)} un.
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => onRemoveItem(idx)}
                            className="text-slate-400 hover:text-red-500 dark:text-purple-300/50 dark:hover:text-red-400 p-1 transition cursor-pointer"
                            title="Remover item"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {/* Detalhes dos Ingredientes (exibe apenas quando há seleções ou observações) */}
                        {(() => {
                          const hasCustomGroups = Boolean(
                            item.optionGroups &&
                              item.customSelections &&
                              item.optionGroups.some((grp: any) => {
                                const sel = item.customSelections?.[grp.id || grp.name] || {}
                                return (grp.options || []).some((o: any) => (sel[o.id] || 0) > 0)
                              })
                          )
                          const unitOptions = Array.isArray((item as any).selectedOptions)
                            ? (item as any).selectedOptions
                            : []
                          const itemNote = item.notes || (item as any).observations || ''
                          const hasDetails =
                            hasCustomGroups ||
                            unitOptions.length > 0 ||
                            (item.bases && item.bases.length > 0) ||
                            (item.toppings && item.toppings.length > 0) ||
                            Boolean(itemNote)

                          if (!hasDetails) return null

                          return (
                            <div className="text-[11px] text-slate-600 dark:text-purple-200/70 space-y-1 bg-white dark:bg-purple-950/30 p-2 rounded-xl border border-purple-100 dark:border-white/5">
                              {hasCustomGroups ? (
                                item.optionGroups!.map((grp: any, gIdx: number) => {
                                  const sel = item.customSelections?.[grp.id || grp.name] || {}
                                  const chosenOpts = (grp.options || []).filter((o: any) => (sel[o.id] || 0) > 0)
                                  if (chosenOpts.length === 0) return null
                                  return (
                                    <div key={grp.id || gIdx} className="leading-tight">
                                      <span className="font-bold text-purple-900 dark:text-purple-300">{grp.name}: </span>
                                      <span>
                                        {chosenOpts
                                          .map((o: any) => {
                                            const q = sel[o.id]
                                            return q > 1 ? `${o.name} (${q}x)` : o.name
                                          })
                                          .join(', ')}
                                      </span>
                                    </div>
                                  )
                                })
                              ) : (
                                <>
                                  {item.bases?.length > 0 && (
                                    <div>
                                      <span className="font-bold text-purple-900 dark:text-purple-300">Base: </span>
                                      <span>{item.bases.map((b: any) => b.name).join(', ')}</span>
                                    </div>
                                  )}
                                  {item.toppings?.length > 0 && (
                                    <div>
                                      <span className="font-bold text-purple-900 dark:text-purple-300">Acompanhamentos: </span>
                                      <span>{item.toppings.map((t: any) => t.name).join(', ')}</span>
                                    </div>
                                  )}
                                  {unitOptions.length > 0 && (
                                    <div>
                                      <span className="font-bold text-purple-900 dark:text-purple-300">Opções: </span>
                                      <span>{unitOptions.map((o: any) => o.name).join(', ')}</span>
                                    </div>
                                  )}
                                </>
                              )}
                              {itemNote && (
                                <div>
                                  <span className="font-bold text-purple-900 dark:text-purple-300">Obs: </span>
                                  <span className="italic">{itemNote}</span>
                                </div>
                              )}
                            </div>
                          )
                        })()}

                        {/* Quantidade e Total da Linha */}
                        <div className="flex items-center justify-between pt-1">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(idx, Math.max(1, item.quantity - 1))}
                              className="h-6 w-6 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-950 dark:bg-white/10 dark:hover:bg-white/20 flex items-center justify-center text-xs font-bold cursor-pointer dark:text-white"
                            >
                              <Minus className="h-2.5 w-2.5" />
                            </button>
                            <span className="font-mono font-bold text-xs text-slate-900 dark:text-white px-1">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(idx, item.quantity + 1)}
                              className="h-6 w-6 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-700 flex items-center justify-center text-xs font-bold cursor-pointer text-white"
                            >
                              <Plus className="h-2.5 w-2.5" />
                            </button>
                          </div>

                          <div className="font-bold text-xs font-mono text-fuchsia-600 dark:text-fuchsia-300">
                            {formatCurrency(item.lineTotal)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Ação clara para adicionar mais itens na mesma tela */}
                  <button
                    type="button"
                    onClick={() => {
                      if (catalog && onQuickAddProduct && onCustomizeProduct) {
                        setCheckoutStep('ADD_ITEMS')
                      } else {
                        onClose()
                      }
                    }}
                    className="w-full h-10 rounded-xl border border-dashed border-purple-300 dark:border-purple-500/40 bg-white hover:bg-purple-50 dark:bg-white/5 dark:hover:bg-white/10 text-purple-800 dark:text-purple-200 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>
                      {isEn
                        ? 'Add more items'
                        : isEs
                          ? 'Añadir más artículos'
                          : 'Adicionar mais itens'}
                    </span>
                  </button>

                  {/* Dados do Pedido e Identificação */}
                  <div className="p-4 rounded-2xl bg-purple-50/60 border border-purple-100 dark:bg-white/5 dark:border-white/10 space-y-3.5 text-left">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {isEn ? 'Order Type & Consumption' : 'Consumo do Pedido'}
                      </div>
                      <span className="text-[10px] font-bold text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-900/40 px-2.5 py-0.5 rounded-lg">
                        {qrConfig?.pickupModel === 'TABLE_SERVICE'
                          ? (isEn ? 'Table Service' : 'Serviço de Mesa')
                          : (isEn ? 'Order Screen' : 'Painel de Chamada')}
                      </span>
                    </div>

                    {/* Seletor: Consumir no Local vs Levar para Casa (Design Clean, sem emojis) */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleSelectConsumption('DINE_IN')}
                        className={`p-2.5 rounded-xl border text-xs font-bold transition text-center cursor-pointer ${consumptionType === 'DINE_IN'
                            ? 'bg-purple-900 text-white border-purple-900 dark:bg-pink-600 dark:border-pink-500 shadow-xs'
                            : 'bg-white dark:bg-white/5 text-slate-700 dark:text-purple-200 border-purple-200/80 dark:border-white/10 hover:bg-purple-50 dark:hover:bg-white/10'
                          }`}
                      >
                        {isEn ? 'Dine-in' : 'Consumir no Local'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectConsumption('TAKEAWAY')}
                        className={`p-2.5 rounded-xl border text-xs font-bold transition text-center cursor-pointer ${consumptionType === 'TAKEAWAY'
                            ? 'bg-purple-900 text-white border-purple-900 dark:bg-pink-600 dark:border-pink-500 shadow-xs'
                            : 'bg-white dark:bg-white/5 text-slate-700 dark:text-purple-200 border-purple-200/80 dark:border-white/10 hover:bg-purple-50 dark:hover:bg-white/10'
                          }`}
                      >
                        {isEn ? 'Takeaway' : 'Levar para Casa'}
                      </button>
                    </div>

                    {/* Opções de Consumo: Apenas para Takeaway (Talheres e Sacos de Transporte) */}
                    {consumptionType === 'TAKEAWAY' && (
                      <div className="p-3 rounded-xl bg-white dark:bg-purple-950/40 border border-purple-200/80 dark:border-white/10 space-y-2 animate-in fade-in duration-150">
                        <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-purple-200 select-none">
                          <div className="leading-tight">
                            <div>{isEn ? 'Transport bags (+€0.10 each)' : 'Sacos de transporte (+0,10€ un.)'}</div>
                            <div className="text-[10px] text-slate-500 dark:text-purple-300/60 font-normal">
                              {bagQuantity > 0
                                ? (isEn ? `${bagQuantity} bag(s) = +€${(bagQuantity * 0.10).toFixed(2)}` : `${bagQuantity} saco(s) = +${(bagQuantity * 0.10).toFixed(2)}€`)
                                : (isEn ? 'No bags requested' : 'Sem saco')}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 bg-purple-50 dark:bg-white/10 p-1 rounded-lg border border-purple-200 dark:border-white/15">
                            <button
                              type="button"
                              onClick={() => setBagQuantity((q) => Math.max(0, q - 1))}
                              className="w-6 h-6 rounded bg-white dark:bg-purple-900/60 hover:bg-purple-100 text-purple-950 dark:text-white font-black text-xs flex items-center justify-center cursor-pointer border border-purple-200 dark:border-white/20 transition-colors"
                              title="Diminuir sacos"
                            >
                              -
                            </button>
                            <span className="w-5 text-center font-mono font-black text-xs text-purple-950 dark:text-white">
                              {bagQuantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => setBagQuantity((q) => q + 1)}
                              className="w-6 h-6 rounded bg-purple-900 dark:bg-pink-600 hover:bg-purple-800 text-white font-black text-xs flex items-center justify-center cursor-pointer transition-colors"
                              title="Aumentar sacos"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* BLOCO 1: OS SEUS DADOS (Nome → Telemóvel → E-mail → NIF → Cashback) */}
                    <div id="cart-field-name" className="space-y-1 pt-1">
                      <label className="text-xs text-slate-600 dark:text-purple-200 font-bold">
                        {isNameRequired
                          ? (isEn ? 'Your Name (Required):' : 'O seu Nome (Obrigatório):')
                          : (isEn ? 'Your Name (Optional):' : 'O seu Nome (Opcional):')}
                      </label>
                      <input
                        type="text"
                        value={customerName}
                        onChange={(e) => {
                          setCustomerName(e.target.value)
                          clearFieldError('name')
                        }}
                        onFocus={handleFieldFocus}
                        aria-invalid={Boolean(fieldErrors.name)}
                        className={`w-full h-11 px-3.5 rounded-xl bg-white border dark:bg-white/5 text-base sm:text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-purple-300/40 focus:ring-2 focus:outline-none font-medium ${
                          fieldErrors.name
                            ? 'border-red-500 ring-1 ring-red-500/30 focus:ring-red-500'
                            : 'border-purple-200 dark:border-white/15 focus:ring-fuchsia-500'
                        }`}
                      />
                      {fieldErrors.name && (
                        <p className="text-[11px] font-semibold text-red-600 dark:text-red-400 flex items-center gap-1 pt-0.5">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          <span>{fieldErrors.name}</span>
                        </p>
                      )}
                    </div>

                    {/* Campo Telemóvel (oculto automaticamente quando voucher já identificou o cliente) */}
                    {showPhoneField && !(isPointsPayment && voucherLookupState.status === 'VALID') && (
                      <div id="cart-field-phone" className="space-y-1 pt-1">
                        <label className="text-xs text-slate-600 dark:text-purple-200 font-bold">
                          {paymentMethod === 'MBWAY_PHONE'
                            ? 'Nº Telemóvel MB WAY (9 dígitos, Obrigatório):'
                            : isPhoneRequired
                              ? (isEn ? 'Phone Number (Required):' : isEs ? 'Teléfono (Obligatorio):' : 'Telemóvel (Obrigatório):')
                              : (isEn ? 'Phone Number (Optional):' : isEs ? 'Teléfono (Opcional):' : 'Telemóvel (Opcional):')}
                        </label>
                        <input
                          type="tel"
                          inputMode="tel"
                          value={customerPhone}
                          onChange={(e) => {
                            setCustomerPhone(e.target.value)
                            clearFieldError('phone')
                          }}
                          onFocus={handleFieldFocus}
                          placeholder="912 345 678"
                          aria-invalid={Boolean(fieldErrors.phone)}
                          className={`w-full h-11 px-3.5 rounded-xl bg-white border dark:bg-white/5 text-base sm:text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-purple-300/40 focus:ring-2 focus:outline-none font-mono ${
                            fieldErrors.phone
                              ? 'border-red-500 ring-1 ring-red-500/30 focus:ring-red-500'
                              : 'border-purple-200 dark:border-white/15 focus:ring-fuchsia-500'
                          }`}
                        />
                        {fieldErrors.phone && (
                          <p className="text-[11px] font-semibold text-red-600 dark:text-red-400 flex items-center gap-1 pt-0.5">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            <span>{fieldErrors.phone}</span>
                          </p>
                        )}
                      </div>
                    )}

                    {/* Campo E-mail (Opcional) */}
                    {!(isPointsPayment && voucherLookupState.status === 'VALID') && (
                      <div id="cart-field-email" className="space-y-1 pt-1">
                        <label className="text-xs text-slate-600 dark:text-purple-200 font-bold">
                          {isEn ? 'Email (Optional):' : isEs ? 'Correo electrónico (Opcional):' : 'E-mail (Opcional):'}
                        </label>
                        <input
                          type="email"
                          inputMode="email"
                          value={customerEmail}
                          onChange={(e) => {
                            setCustomerEmail(e.target.value)
                            clearFieldError('email')
                          }}
                          onFocus={handleFieldFocus}
                          placeholder={isEn ? 'Ex: name@email.com' : 'Ex: nome@email.com'}
                          autoCapitalize="none"
                          autoCorrect="off"
                          aria-invalid={Boolean(fieldErrors.email)}
                          className={`w-full h-11 px-3.5 rounded-xl bg-white border dark:bg-white/5 text-base sm:text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-purple-300/40 focus:ring-2 focus:outline-none font-medium ${
                            fieldErrors.email
                              ? 'border-red-500 ring-1 ring-red-500/30 focus:ring-red-500'
                              : 'border-purple-200 dark:border-white/15 focus:ring-fuchsia-500'
                          }`}
                        />
                        {fieldErrors.email && (
                          <p className="text-[11px] font-semibold text-red-600 dark:text-red-400 flex items-center gap-1 pt-0.5">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            <span>{fieldErrors.email}</span>
                          </p>
                        )}
                      </div>
                    )}

                    {/* Campo NIF (Opcional — oculto quando voucher já identificou o cliente) */}
                    {showNifField && !(isPointsPayment && voucherLookupState.status === 'VALID') && (
                      <div id="cart-field-nif" className="space-y-1 pt-1 animate-in fade-in duration-150">
                        <label className="text-xs text-slate-600 dark:text-purple-200 font-bold">
                          {isNifRequired
                            ? 'NIF na Fatura (Obrigatório):'
                            : 'NIF na Fatura (Opcional):'}
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={customerNif}
                          onChange={(e) => {
                            setCustomerNif(e.target.value)
                            clearFieldError('nif')
                          }}
                          onFocus={handleFieldFocus}
                          placeholder="Ex: 123456789"
                          maxLength={9}
                          aria-invalid={Boolean(fieldErrors.nif)}
                          className={`w-full h-11 px-3.5 rounded-xl bg-white border dark:bg-white/5 text-base sm:text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-purple-300/40 focus:ring-2 focus:outline-none font-mono ${
                            fieldErrors.nif
                              ? 'border-red-500 ring-1 ring-red-500/30 focus:ring-red-500'
                              : 'border-purple-200 dark:border-white/15 focus:ring-fuchsia-500'
                          }`}
                        />
                        {fieldErrors.nif && (
                          <p className="text-[11px] font-semibold text-red-600 dark:text-red-400 flex items-center gap-1 pt-0.5">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            <span>{fieldErrors.nif}</span>
                          </p>
                        )}
                      </div>
                    )}

                    {/* Campo @username Cashback (Opcional — apenas em pagamentos normais quando loja participa) */}
                    {!isPointsPayment && !storeCashbackDisabled && (
                      <div className="space-y-1 pt-1 animate-in fade-in duration-150">
                        <div className="flex items-center justify-between">
                          <label className="text-xs text-slate-600 dark:text-purple-200 font-bold">
                            {isEn ? 'Cashback @username (Optional):' : '@username Cashback (Opcional):'}
                          </label>
                          <span className="text-[10px] font-bold text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-900/50 px-2 py-0.5 rounded-md">
                            Acumular Pontos
                          </span>
                        </div>
                        <input
                          type="text"
                          value={loyaltyUsername}
                          onChange={(e) => setLoyaltyUsername(e.target.value)}
                          onFocus={handleFieldFocus}
                          placeholder={isEn ? 'Ex: @yourname' : 'Ex: @seuutilizador'}
                          maxLength={60}
                          autoCapitalize="none"
                          autoCorrect="off"
                          className="w-full h-11 px-3.5 rounded-xl bg-white border border-purple-200 dark:bg-white/5 dark:border-white/15 text-base sm:text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-purple-300/40 focus:ring-2 focus:ring-fuchsia-500 focus:outline-none"
                        />
                        {loyaltyLookupState.status === 'CHECKING' && (
                          <p className="text-[10.5px] text-slate-500 dark:text-purple-300/70">
                            {isEn ? 'Checking account...' : 'A verificar conta Cashback...'}
                          </p>
                        )}
                        {loyaltyLookupState.status === 'FOUND' && (
                          <p className="text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-400">
                            {isEn
                              ? `Account confirmed${loyaltyLookupState.firstName ? `: ${loyaltyLookupState.firstName}` : ''}. Points will be credited upon payment at the counter.`
                              : `Conta confirmada${loyaltyLookupState.firstName ? `: ${loyaltyLookupState.firstName}` : ''}. Os pontos entram ao pagar no balcão.`}
                          </p>
                        )}
                        {loyaltyLookupState.status === 'NOT_FOUND' && (
                          <p className="text-[10.5px] text-amber-700 dark:text-amber-400">
                            {isEn
                              ? 'Account not found. Leave the option below checked to create one automatically with your phone number.'
                              : '@username não encontrado. Mantém a opção abaixo marcada para criar a tua conta automaticamente com o teu telemóvel.'}
                          </p>
                        )}
                        {loyaltyLookupState.status !== 'FOUND' && (
                          <label className="mt-2 flex items-start gap-2.5 p-2.5 rounded-xl bg-purple-50/70 dark:bg-white/5 border border-purple-200/80 dark:border-white/10 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={autoEnrollCashback}
                              onChange={(e) => setAutoEnrollCashback(e.target.checked)}
                              className="mt-0.5 h-4 w-4 rounded border-purple-300 text-purple-700 focus:ring-fuchsia-500"
                            />
                            <span className="text-[11px] leading-snug text-slate-700 dark:text-purple-100">
                              <strong className="text-purple-950 dark:text-white">
                                {isEn ? 'Earn points on this order' : 'Quero acumular pontos nesta compra'}
                              </strong>
                              <span className="block text-[10px] text-slate-500 dark:text-purple-300/80 mt-0.5">
                                {isEn
                                  ? 'If you do not have an account yet, we will create one for free using your name and phone number upon payment.'
                                  : 'Se ainda não tens conta, criamos gratuitamente com o teu nome e telemóvel ao confirmar o pagamento.'}
                              </span>
                            </span>
                          </label>
                        )}
                      </div>
                    )}

                    {/* BLOCO 2: PAGAMENTO NO BALCÃO (Seleção visual em 1 toque) */}
                    <div id="cart-field-payment" className="space-y-2 pt-3 border-t border-purple-200/70 dark:border-white/10">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-700 dark:text-purple-200 font-bold">
                          {isEn ? 'Payment at Counter (Required):' : isEs ? 'Pago en Mostrador (Obligatorio):' : 'Pagamento no Balcão (Obrigatório):'}
                        </span>
                        <span className="text-[10px] text-amber-700 dark:text-amber-400 font-semibold bg-amber-100/70 dark:bg-amber-900/40 px-2 py-0.5 rounded-md">
                          {isEn ? 'Pay upon pickup' : isEs ? 'Paga al recoger' : 'Paga ao levantar'}
                        </span>
                      </div>

                      <div
                        role="radiogroup"
                        aria-label="Pagamento no Balcão"
                        className={`grid grid-cols-2 gap-2 rounded-2xl transition ${
                          fieldErrors.payment ? 'p-1.5 bg-red-50/70 dark:bg-red-950/20 ring-1 ring-red-500/50' : ''
                        }`}
                      >
                        {allowMbway && (
                          <>
                            <button
                              type="button"
                              role="radio"
                              aria-checked={paymentMethod === 'MBWAY_PHONE'}
                              onClick={() => {
                                setPaymentMethod('MBWAY_PHONE')
                                clearFieldError('payment')
                              }}
                              className={`p-2.5 rounded-xl border text-left transition flex items-center gap-2.5 cursor-pointer ${
                                paymentMethod === 'MBWAY_PHONE'
                                  ? 'bg-purple-900 text-white border-purple-900 dark:bg-pink-600 dark:border-pink-500 shadow-sm'
                                  : 'bg-white dark:bg-white/5 text-slate-800 dark:text-purple-100 border-purple-200/80 dark:border-white/10 hover:border-purple-400 hover:bg-purple-50/70 dark:hover:bg-white/10'
                              }`}
                            >
                              <div
                                className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                                  paymentMethod === 'MBWAY_PHONE'
                                    ? 'bg-white/15 text-white'
                                    : 'bg-pink-50 dark:bg-pink-500/15 text-pink-600 dark:text-pink-400'
                                }`}
                              >
                                <Smartphone className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-bold leading-tight">MB WAY</div>
                                <div
                                  className={`text-[10px] leading-tight mt-0.5 truncate ${
                                    paymentMethod === 'MBWAY_PHONE'
                                      ? 'text-purple-100/90'
                                      : 'text-slate-500 dark:text-purple-300/70'
                                  }`}
                                >
                                  {isEn ? 'Phone number' : isEs ? 'Por teléfono' : 'Telemóvel'}
                                </div>
                              </div>
                            </button>

                            <button
                              type="button"
                              role="radio"
                              aria-checked={paymentMethod === 'MBWAY_QR'}
                              onClick={() => {
                                setPaymentMethod('MBWAY_QR')
                                clearFieldError('payment')
                              }}
                              className={`p-2.5 rounded-xl border text-left transition flex items-center gap-2.5 cursor-pointer ${
                                paymentMethod === 'MBWAY_QR'
                                  ? 'bg-purple-900 text-white border-purple-900 dark:bg-pink-600 dark:border-pink-500 shadow-sm'
                                  : 'bg-white dark:bg-white/5 text-slate-800 dark:text-purple-100 border-purple-200/80 dark:border-white/10 hover:border-purple-400 hover:bg-purple-50/70 dark:hover:bg-white/10'
                              }`}
                            >
                              <div
                                className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                                  paymentMethod === 'MBWAY_QR'
                                    ? 'bg-white/15 text-white'
                                    : 'bg-pink-50 dark:bg-pink-500/15 text-pink-600 dark:text-pink-400'
                                }`}
                              >
                                <QrCode className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-bold leading-tight">MB WAY QR</div>
                                <div
                                  className={`text-[10px] leading-tight mt-0.5 truncate ${
                                    paymentMethod === 'MBWAY_QR'
                                      ? 'text-purple-100/90'
                                      : 'text-slate-500 dark:text-purple-300/70'
                                  }`}
                                >
                                  {isEn ? 'QR at counter' : isEs ? 'QR en caja' : 'QR no balcão'}
                                </div>
                              </div>
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          role="radio"
                          aria-checked={paymentMethod === 'MULTIBANCO'}
                          onClick={() => {
                            setPaymentMethod('MULTIBANCO')
                            clearFieldError('payment')
                          }}
                          className={`p-2.5 rounded-xl border text-left transition flex items-center gap-2.5 cursor-pointer ${
                            paymentMethod === 'MULTIBANCO'
                              ? 'bg-purple-900 text-white border-purple-900 dark:bg-pink-600 dark:border-pink-500 shadow-sm'
                              : 'bg-white dark:bg-white/5 text-slate-800 dark:text-purple-100 border-purple-200/80 dark:border-white/10 hover:border-purple-400 hover:bg-purple-50/70 dark:hover:bg-white/10'
                          }`}
                        >
                          <div
                            className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                              paymentMethod === 'MULTIBANCO'
                                ? 'bg-white/15 text-white'
                                : 'bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            <CreditCard className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold leading-tight">Multibanco</div>
                            <div
                              className={`text-[10px] leading-tight mt-0.5 truncate ${
                                paymentMethod === 'MULTIBANCO'
                                  ? 'text-purple-100/90'
                                  : 'text-slate-500 dark:text-purple-300/70'
                              }`}
                            >
                              {isEn ? 'Debit / Credit' : isEs ? 'Tarjeta TPA' : 'Cartão (TPA)'}
                            </div>
                          </div>
                        </button>

                        <button
                          type="button"
                          role="radio"
                          aria-checked={paymentMethod === 'DINHEIRO'}
                          onClick={() => {
                            setPaymentMethod('DINHEIRO')
                            clearFieldError('payment')
                          }}
                          className={`p-2.5 rounded-xl border text-left transition flex items-center gap-2.5 cursor-pointer ${
                            paymentMethod === 'DINHEIRO'
                              ? 'bg-purple-900 text-white border-purple-900 dark:bg-pink-600 dark:border-pink-500 shadow-sm'
                              : 'bg-white dark:bg-white/5 text-slate-800 dark:text-purple-100 border-purple-200/80 dark:border-white/10 hover:border-purple-400 hover:bg-purple-50/70 dark:hover:bg-white/10'
                          }`}
                        >
                          <div
                            className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                              paymentMethod === 'DINHEIRO'
                                ? 'bg-white/15 text-white'
                                : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            <Banknote className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold leading-tight">
                              {isEn ? 'Cash' : isEs ? 'Efectivo' : 'Dinheiro'}
                            </div>
                            <div
                              className={`text-[10px] leading-tight mt-0.5 truncate ${
                                paymentMethod === 'DINHEIRO'
                                  ? 'text-purple-100/90'
                                  : 'text-slate-500 dark:text-purple-300/70'
                              }`}
                            >
                              {isEn ? 'At counter' : isEs ? 'En mostrador' : 'Numerário'}
                            </div>
                          </div>
                        </button>

                        {allowPoints && (
                          <button
                            type="button"
                            role="radio"
                            aria-checked={paymentMethod === 'POINTS'}
                            onClick={() => {
                              setPaymentMethod('POINTS')
                              clearFieldError('payment')
                            }}
                            className={`col-span-2 p-2.5 rounded-xl border text-left transition flex items-center justify-between gap-2.5 cursor-pointer ${
                              paymentMethod === 'POINTS'
                                ? 'bg-purple-900 text-white border-purple-900 dark:bg-pink-600 dark:border-pink-500 shadow-sm'
                                : 'bg-white dark:bg-white/5 text-slate-800 dark:text-purple-100 border-purple-200/80 dark:border-white/10 hover:border-purple-400 hover:bg-purple-50/70 dark:hover:bg-white/10'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                                  paymentMethod === 'POINTS'
                                    ? 'bg-white/15 text-white'
                                    : 'bg-purple-100 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300'
                                }`}
                              >
                                <Gift className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-bold leading-tight">
                                  {isEn ? 'Redeem Voucher' : isEs ? 'Canjear Cupón' : 'Resgatar Voucher'}
                                </div>
                                <div
                                  className={`text-[10px] leading-tight mt-0.5 truncate ${
                                    paymentMethod === 'POINTS'
                                      ? 'text-purple-100/90'
                                      : 'text-slate-500 dark:text-purple-300/70'
                                  }`}
                                >
                                  {isEn ? 'Açaí da Rose Cashback App' : isEs ? 'App Açaí da Rose Cashback' : 'App Açaí da Rose Cashback'}
                                </div>
                              </div>
                            </div>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 ${
                                paymentMethod === 'POINTS'
                                  ? 'bg-white/20 text-white'
                                  : 'bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-200'
                              }`}
                            >
                              Cashback
                            </span>
                          </button>
                        )}
                      </div>
                      {fieldErrors.payment && (
                        <p className="text-[11px] font-semibold text-red-600 dark:text-red-400 flex items-center gap-1 pt-0.5">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          <span>{fieldErrors.payment}</span>
                        </p>
                      )}
                    </div>

                    {/* Campo Código do Voucher (App Cashback — aparece logo abaixo da forma de pagamento e auto-identifica o cliente) */}
                    {isPointsPayment && (
                      <div id="cart-field-voucher" className="space-y-1.5 pt-1 animate-in fade-in duration-150">
                        <div className="flex items-center justify-between">
                          <label className="text-xs text-slate-600 dark:text-purple-200 font-bold">
                            {isEn ? 'Voucher Code (Required):' : 'Código do Voucher (Obrigatório):'}
                          </label>
                          <span className="text-[10px] font-bold text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-900/50 px-2 py-0.5 rounded-md">
                            App Cashback
                          </span>
                        </div>
                        <input
                          type="text"
                          value={voucherCode}
                          onChange={(e) => {
                            setVoucherCode(e.target.value.toUpperCase())
                            clearFieldError('voucher')
                          }}
                          onFocus={handleFieldFocus}
                          placeholder="Ex: ROSE-A7K9X2"
                          maxLength={24}
                          aria-invalid={Boolean(fieldErrors.voucher)}
                          className={`w-full h-11 px-3.5 rounded-xl bg-purple-50/40 dark:bg-purple-950/20 border text-base sm:text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-purple-300/40 focus:ring-2 focus:outline-none font-mono uppercase ${
                            fieldErrors.voucher
                              ? 'border-red-500 ring-1 ring-red-500/30 focus:ring-red-500'
                              : 'border-purple-400 dark:border-purple-500 focus:ring-fuchsia-500'
                          }`}
                        />
                        {fieldErrors.voucher && (
                          <p className="text-[11px] font-semibold text-red-600 dark:text-red-400 flex items-center gap-1 pt-0.5">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            <span>{fieldErrors.voucher}</span>
                          </p>
                        )}
                        {voucherLookupState.status === 'CHECKING' && (
                          <p className="text-[10.5px] text-slate-500 dark:text-purple-300/70">
                            {isEn ? 'Validating voucher...' : 'A validar voucher...'}
                          </p>
                        )}
                        {voucherLookupState.status === 'VALID' && (
                          <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-500/30 text-[11px] text-emerald-900 dark:text-emerald-200 leading-snug">
                            <div className="font-bold">
                              {isEn
                                ? `Valid voucher: ${voucherLookupState.rewardName}`
                                : `Voucher válido: ${voucherLookupState.rewardName}`}
                            </div>
                            <div className="text-[10.5px] text-emerald-700 dark:text-emerald-300 mt-0.5">
                              {isEn
                                ? `Customer identified${voucherLookupState.firstName ? `: ${voucherLookupState.firstName}` : ''}. Phone and NIF filled automatically.`
                                : `Cliente identificado${voucherLookupState.firstName ? `: ${voucherLookupState.firstName}` : ''}. Telemóvel e NIF preenchidos automaticamente.`}
                            </div>
                          </div>
                        )}
                        {voucherLookupState.status === 'INVALID' && (
                          <p className="text-[10.5px] font-semibold text-rose-600 dark:text-rose-400">
                            {voucherLookupState.message}
                          </p>
                        )}
                        {voucherLookupState.status === 'IDLE' && (
                          <p className="text-[10.5px] text-purple-800 dark:text-purple-300/90 leading-tight">
                            {isEn
                              ? 'Enter the voucher code generated in the Açaí da Rose Cashback app to identify your account automatically.'
                              : 'Introduz o código gerado na app Açaí da Rose Cashback para identificar a tua conta automaticamente.'}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Aviso fixo de campos obrigatórios pendentes acima do rodapé */}
        {checkoutStep === 'CART' && Object.keys(fieldErrors).length > 0 && (
          <div className="px-5 py-2 bg-red-50 dark:bg-red-950/60 border-t border-red-200 dark:border-red-500/30 flex items-center gap-2 text-[11px] font-semibold text-red-700 dark:text-red-200 shrink-0">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400" />
            <span>
              {isEn
                ? 'Please fill in the highlighted required fields above.'
                : isEs
                  ? 'Complete los campos obligatorios resaltados arriba.'
                  : 'Preencha os campos obrigatórios assinalados acima para concluir.'}
            </span>
          </div>
        )}

        {/* Rodapé Fixo */}
        <div className="px-5 py-3.5 sm:py-4 border-t border-purple-100 dark:border-white/10 bg-purple-50/95 dark:bg-[#1e0333]/95 backdrop-blur-md flex items-center justify-between gap-3 shrink-0 z-20">
          {checkoutStep === 'ADD_ITEMS' ? (
            <>
              <Button
                type="button"
                variant="ghost"
                onClick={handleCloseDialog}
                className="text-xs font-bold text-slate-600 dark:text-purple-200 hover:text-purple-950 dark:hover:text-white cursor-pointer"
              >
                {isEn ? 'View Menu' : isEs ? 'Ver Carta' : 'Ver Ementa'}
              </Button>
              <Button
                type="button"
                onClick={() => setCheckoutStep('CART')}
                className="h-11 px-5 rounded-2xl bg-gradient-to-r from-fuchsia-600 to-purple-700 hover:from-fuchsia-500 hover:to-purple-600 text-white font-bold text-xs shadow-md shadow-fuchsia-600/30 cursor-pointer"
              >
                {isEn
                  ? `Back to Order (${totalItemsCount} · ${formatCurrency(cartTotal)})`
                  : isEs
                    ? `Volver al Pedido (${totalItemsCount} · ${formatCurrency(cartTotal)})`
                    : `Voltar ao Pedido (${totalItemsCount} · ${formatCurrency(cartTotal)})`}
              </Button>
            </>
          ) : checkoutStep !== 'CART' ? (
            <Button
              type="button"
              onClick={handleCloseDialog}
              className="w-full h-11 rounded-2xl bg-gradient-to-r from-pink-600 via-fuchsia-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white font-bold text-xs cursor-pointer shadow-md"
            >
              Concluir e Voltar à Ementa
            </Button>
          ) : (
            <>
              <div>
                <div className="text-[10px] text-slate-500 dark:text-purple-300 font-medium uppercase">Total do Pedido</div>
                <div className="text-xl font-bold text-fuchsia-600 dark:text-fuchsia-300 font-mono">
                  {formatCurrency(cartTotal)}
                </div>
                {bagQuantity > 0 && (
                  <div className="text-[9.5px] text-slate-500 dark:text-purple-300/80 font-medium">
                    {isEn
                      ? `Includes ${bagQuantity}x bag (+€${(bagQuantity * 0.10).toFixed(2)})`
                      : `Inclui ${bagQuantity}x saco (+${(bagQuantity * 0.10).toFixed(2)}€)`}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleCloseDialog}
                  className="text-xs font-bold text-slate-600 dark:text-purple-200 hover:text-purple-950 dark:hover:text-white cursor-pointer"
                >
                  {isEn ? 'View Menu' : isEs ? 'Ver Carta' : 'Ver Ementa'}
                </Button>
                <Button
                  type="button"
                  disabled={cart.length === 0 || isSubmitting || (isPointsPayment && voucherLookupState.status === 'INVALID')}
                  onClick={handleCheckout}
                  className="h-11 px-5 rounded-2xl bg-gradient-to-r from-fuchsia-600 to-purple-700 hover:from-fuchsia-500 hover:to-purple-600 text-white font-bold text-xs shadow-md shadow-fuchsia-600/30 cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting
                    ? 'A registar...'
                    : paymentMethod === 'POINTS'
                      ? 'Concluir com Pontos'
                      : 'Concluir Pedido no Balcão'}
                </Button>
              </div>
            </>
          )}
        </div>
      </DialogContent>

      <CustomerRatingModal
        open={feedbackModalOpen}
        onOpenChange={setFeedbackModalOpen}
        tenantId={tenantId || ''}
        orderId={createdOrder?.id || null}
        initialTable={tableNumber ? String(tableNumber) : null}
        initialCustomerName={customerName}
        initialCustomerPhone={customerPhone}
      />
    </Dialog>
  )
}
