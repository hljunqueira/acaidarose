import { NextRequest, NextResponse } from 'next/server'
import { createOrder } from '@/lib/repositories/ordersRepository'
import { getAuthUser } from '@/lib/api/authGuard'
import { query } from '@/lib/db/postgres'
import { getTenantByIdOrSlug } from '@/lib/repositories/tenantsRepository'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const rawTenant =
      request.nextUrl.searchParams.get('loja') ||
      request.nextUrl.searchParams.get('tenantId') ||
      request.nextUrl.searchParams.get('tenant')
    const all = request.nextUrl.searchParams.get('all') === 'true'

    let tenantId = rawTenant
    if (rawTenant) {
      const t = await getTenantByIdOrSlug(rawTenant)
      if (t) tenantId = t.id
    }

    let sql = `SELECT * FROM orders WHERE 1=1`
    const params: any[] = []

    if (tenantId) {
      sql += ` AND tenant_id::text = $${params.length + 1}`
      params.push(tenantId)
    }

    // Regra Operacional de Restauração (Horário de Portugal / Europe/Lisbon):
    // No KDS / Painel ao vivo, mantém apenas pedidos do turno operacional corrente
    // (corte diário às 05:00 da manhã de Portugal) OU pedidos ativos ainda não finalizados.
    if (!all) {
      sql += ` AND (
        ((created_at AT TIME ZONE 'Europe/Lisbon') - interval '5 hours')::date = ((now() AT TIME ZONE 'Europe/Lisbon') - interval '5 hours')::date
        OR status NOT IN ('PAID', 'COMPLETED', 'CANCELLED')
      )`
    }

    sql += ` ORDER BY created_at DESC LIMIT 100`

    const res = await query(sql, params)

    const orders = (res.rows || []).map((o: any) => {
      let items = []
      try {
        items = typeof o.items_json === 'string' ? JSON.parse(o.items_json) : (o.items_json || [])
      } catch {}

      const isQRCode = Boolean(
        o.is_qr_code === true ||
        o.channel === 'QR_CODE' ||
        (o.cashier_name && (o.cashier_name.toLowerCase().includes('qr') || o.cashier_name.toLowerCase().includes('autoatendimento')))
      )

      const isPaid = Boolean(
        (o.payment_status === 'PAID' || o.status === 'PAID' || o.status === 'COMPLETED') &&
        o.status !== 'AWAITING_PAYMENT' &&
        o.status !== 'WAITING_PAYMENT' &&
        o.payment_status !== 'PENDING'
      )

      const bagItem = items.find((it: any) => it.isBagItem || it.containerId === 'saco-transporte')
      const bagQuantity = bagItem ? Math.max(0, Number(bagItem.quantity) || 1) : 0
      const needBag = bagQuantity > 0
      const bagFee = bagItem ? +(Number(bagItem.lineTotal) || 0).toFixed(2) : 0

      const notesStr = String(o.cancel_reason || o.notes || '')
      const isTakeaway =
        o.is_takeaway === true ||
        notesStr.toLowerCase().includes('levar') ||
        notesStr.toLowerCase().includes('takeaway') ||
        bagQuantity > 0
      const consumptionType = isTakeaway ? 'TAKEAWAY' : 'DINE_IN'

      return {
        id: o.id,
        tenantId: o.tenant_id,
        cashierId: o.cashier_id,
        cashierName: o.cashier_name,
        isQRCode,
        customerName: o.customer_name,
        customerPhone: o.customer_phone,
        orderNumber: o.order_number,
        subtotal: Number(o.subtotal) || 0,
        total: Number(o.total) || 0,
        status: o.status,
        paymentStatus: isPaid ? 'PAID' : 'PENDING',
        paymentMethod: o.payment_method || 'MBWAY',
        tableNumber: o.table_number,
        isTableOrder: o.is_table_order !== false,
        loyaltyCustomerId: o.loyalty_customer_id || null,
        loyaltyUsername: o.loyalty_username || null,
        loyaltyVoucherCode: o.loyalty_voucher_code || null,
        consumptionType,
        isTakeaway,
        needBag,
        bagQuantity,
        bagFee,
        notes: notesStr,
        items,
        createdAt: o.created_at,
      }
    })

    return NextResponse.json({
      orders,
      serverTime: new Date().toISOString(),
    })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Erro ao procurar pedidos' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const user = await getAuthUser(request)

    let tenantId = body.tenantId
    if (body.loja) {
      const t = await getTenantByIdOrSlug(body.loja)
      if (t) tenantId = t.id
    }

    const isCustomerQRCode = Boolean(
      body.channel === 'QR_CODE' ||
      body.isQRCode === true ||
      (!user && !body.cashierId)
    )

    // Apenas operadores de caixa ou administradores autenticados podem criar pedidos já marcados como PAGO no balcão.
    // Pedidos de clientes (QR Code / Autoatendimento) nascem SEMPRE como PENDING.
    const isAuthorizedStaff = Boolean(
      user && ['SUPER_ADMIN', 'FRANCHISOR_ADMIN', 'TENANT_ADMIN', 'CASHIER'].includes(user.role)
    )
    const finalPaymentStatus = isAuthorizedStaff && (body.paymentStatus === 'PAID' || body.status === 'PAID' || body.status === 'COMPLETED')
      ? 'PAID'
      : 'PENDING'

    // Resolver identificação de Cashback / Voucher no servidor (nunca credita em pedido PENDING)
    let resolvedLoyaltyCustomerId: string | null = null
    let resolvedLoyaltyUsername: string | null = null
    let resolvedVoucherCode: string | null = null
    let hydratedCustomerName: string | undefined = body.customerName
    let hydratedCustomerPhone: string | undefined = body.customerPhone
    let hydratedCustomerNif: string | undefined = body.customerNif
    const isPointsOrder = String(body.paymentMethod || '').toUpperCase() === 'POINTS'

    if (isPointsOrder) {
      const rawCode = String(body.voucherCode || body.loyaltyVoucherCode || '').trim().toUpperCase()
      if (!rawCode || rawCode.length < 4) {
        return NextResponse.json(
          { error: 'Código de voucher obrigatório para pedidos com pontos.' },
          { status: 400 }
        )
      }
      const vRes = await query(
        `SELECT v.id, v.status, v.expires_at,
                r.tenant_id AS reward_tenant_id,
                c.name AS customer_name, c.phone AS customer_phone, c.nif AS customer_nif
         FROM loyalty_vouchers v
         JOIN loyalty_rewards r ON r.id = v.reward_id
         JOIN loyalty_customers c ON c.id = v.customer_id
         WHERE UPPER(v.voucher_code) = $1
         LIMIT 1`,
        [rawCode]
      )
      const v = vRes.rows[0]
      if (!v) {
        return NextResponse.json(
          { error: 'Voucher de fidelidade não encontrado. Verifica o código na app.' },
          { status: 400 }
        )
      }
      if (v.status === 'REDEEMED') {
        return NextResponse.json(
          { error: 'Este voucher já foi resgatado anteriormente.' },
          { status: 400 }
        )
      }
      if (v.status !== 'ACTIVE' || new Date(v.expires_at) < new Date()) {
        return NextResponse.json(
          { error: 'Este voucher expirou ou não está ativo.' },
          { status: 400 }
        )
      }
      if (tenantId && v.reward_tenant_id && v.reward_tenant_id !== tenantId) {
        return NextResponse.json(
          { error: 'Este voucher é exclusivo de outra loja.' },
          { status: 400 }
        )
      }
      resolvedVoucherCode = rawCode.slice(0, 40)
      // Hidrata automaticamente Nome, Telemóvel e NIF a partir da conta dona do voucher
      if (!hydratedCustomerName || !String(hydratedCustomerName).trim()) {
        hydratedCustomerName = v.customer_name || hydratedCustomerName
      }
      if (!hydratedCustomerPhone || !String(hydratedCustomerPhone).trim()) {
        hydratedCustomerPhone = v.customer_phone || hydratedCustomerPhone
      }
      if (!hydratedCustomerNif || !String(hydratedCustomerNif).trim()) {
        hydratedCustomerNif = v.customer_nif || hydratedCustomerNif
      }
    } else if (tenantId) {
      try {
        const { loyaltyRepository } = await import('@/lib/repositories/loyaltyRepository')
        const storesCfg = await loyaltyRepository.getEnabledStoresConfig()
        const cashbackActiveForStore = !(storesCfg.disabled_tenant_ids || []).includes(tenantId)
        if (cashbackActiveForStore) {
          const rawLogin = String(body.loyaltyUsername || '').trim()
          const phoneFallback =
            !rawLogin && body.customerPhone && String(body.customerPhone).replace(/\D/g, '').length >= 9
              ? String(body.customerPhone).trim()
              : ''
          const lookupTerm = rawLogin
            ? rawLogin.startsWith('@') || rawLogin.replace(/\D/g, '').length >= 9
              ? rawLogin
              : `@${rawLogin}`
            : phoneFallback
          if (lookupTerm) {
            const found = await loyaltyRepository.findCustomerByLogin(lookupTerm)
            if (found) {
              resolvedLoyaltyCustomerId = found.id
              resolvedLoyaltyUsername = found.username
            }
          }
          // Se o cliente optou pelo cadastro automático e tem telemóvel válido, marca para criar conta ao confirmar PAID
          if (
            !resolvedLoyaltyCustomerId &&
            body.autoEnrollCashback === true &&
            body.customerPhone &&
            String(body.customerPhone).replace(/\D/g, '').length >= 9
          ) {
            resolvedLoyaltyUsername = '__AUTO_ENROLL__'
          }
        }
      } catch (loyaltyErr) {
        console.warn('[POST /api/orders] Falha não-bloqueante ao resolver cliente Cashback:', loyaltyErr)
      }
    }

    const payload = {
      ...body,
      customerName: hydratedCustomerName,
      customerPhone: hydratedCustomerPhone,
      customerNif: hydratedCustomerNif,
      tenantId,
      cashierId: isCustomerQRCode ? null : (user?.id || body.cashierId || null),
      cashierName: isCustomerQRCode
        ? (body.cashierName || 'Autoatendimento QR Code')
        : (user ? user.name : (body.cashierName || 'Caixa Balcão')),
      isQRCode: isCustomerQRCode,
      channel: isCustomerQRCode ? 'QR_CODE' : (body.channel || 'POS'),
      paymentStatus: finalPaymentStatus,
      loyaltyCustomerId: resolvedLoyaltyCustomerId,
      loyaltyUsername: resolvedLoyaltyUsername,
      loyaltyVoucherCode: resolvedVoucherCode,
    }

    // Se o pedido for associado a uma mesa física (esplanada/salão), valida no banco de dados se a mesa realmente existe na loja
    const tableNumStr = payload.tableNumber ? String(payload.tableNumber).trim().toLowerCase() : ''
    const isPhysicalTable = Boolean(payload.isTableOrder) && Boolean(payload.tableNumber) && tableNumStr !== 'balcão' && tableNumStr !== 'balcao'

    if (isPhysicalTable) {
      const cleanNum = Number(payload.tableNumber)
      if (!cleanNum || isNaN(cleanNum)) {
        return NextResponse.json(
          { error: 'Número da mesa inválido para pedido na esplanada.' },
          { status: 400 }
        )
      }

      const tableCheck = await query(
        `SELECT id, status FROM tables WHERE tenant_id::text = $1 AND table_number = $2 AND deleted_at IS NULL LIMIT 1`,
        [tenantId, cleanNum]
      )

      if (!tableCheck.rows || tableCheck.rows.length === 0) {
        return NextResponse.json(
          { error: `A Esplanada ${payload.tableNumber} não existe ou não está registada nesta unidade. Por favor, faça o pedido no balcão ou consulte a equipa.` },
          { status: 400 }
        )
      }
    }

    const order = await createOrder(payload)

    // Se o pedido já nasceu pago / em preparo (ex: PDV balcão ou pagamento no ato), enfileira para as impressoras da loja
    if (order.id && (order.paymentStatus === 'PAID' || order.status === 'PAID' || order.status === 'PREPARING')) {
      try {
        const { enqueueOrderPrintJobs } = await import('@/lib/printers/serverPrintQueueService')
        await enqueueOrderPrintJobs(order.id, tenantId).catch((e) => console.warn('[AutoPrint Server] Falha:', e))
      } catch (printErr) {
        console.warn('[AutoPrint Server] Erro ao carregar serviço:', printErr)
      }
    }

    return NextResponse.json(order, { status: 201 })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Erro ao registar pedido' },
      { status: 500 }
    )
  }
}
