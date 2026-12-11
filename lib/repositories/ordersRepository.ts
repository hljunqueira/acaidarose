import { Order, DayReportSummary } from '@/types'
import { query } from '@/lib/db/postgres'
import { v4 as uuidv4 } from 'uuid'
import { getTenantByIdOrSlug } from './tenantsRepository'
import { decrementEstimatedStock } from './inventoryRepository'

export async function createOrder(payload: any): Promise<Order> {
  const orderId = payload.id || uuidv4()
  
  // Resolver Tenant ID dinamicamente a partir da tabela tenants (zero UUID hardcoded)
  let tenantId = ''
  if (payload.tenantId || payload.loja) {
    const resolvedTenant = await getTenantByIdOrSlug(payload.tenantId || payload.loja)
    if (resolvedTenant) tenantId = resolvedTenant.id
  }
  if (!tenantId) {
    const hqRes = await query(
      `SELECT id FROM tenants WHERE is_headquarters = TRUE AND active = TRUE AND deleted_at IS NULL ORDER BY created_at ASC LIMIT 1`
    )
    tenantId = hqRes.rows[0]?.id || ''
  }
  if (!tenantId) {
    throw new Error('Loja (tenant_id) obrigatória e nenhuma matriz ativa encontrada.')
  }

  const consumptionType = payload.consumptionType === 'TAKEAWAY' || payload.isTakeaway ? 'TAKEAWAY' : 'DINE_IN'
  const isTakeaway = consumptionType === 'TAKEAWAY'
  const bagQuantity = payload.bagQuantity !== undefined ? Math.max(0, Number(payload.bagQuantity) || 0) : (payload.needBag ? 1 : 0)
  const needBag = bagQuantity > 0
  const bagFee = +(bagQuantity * 0.10).toFixed(2)

  // Garante que o saco de transporte esteja discriminado na lista de itens para que nenhum cálculo fique defasado
  const rawItems = Array.isArray(payload.items || payload.itemsJson) ? [...(payload.items || payload.itemsJson)] : []
  if (bagQuantity > 0 && !rawItems.some((it: any) => it.isBagItem || it.containerId === 'saco-transporte')) {
    rawItems.push({
      id: `bag-${orderId.slice(0, 8)}`,
      containerId: 'saco-transporte',
      containerName: 'Saco de Transporte',
      quantity: bagQuantity,
      unitPrice: 0.10,
      lineTotal: bagFee,
      isBagItem: true,
    })
  }

  const subtotal = rawItems.reduce((s: number, i: any) => s + (Number(i.lineTotal) || 0), 0)
  const total = +subtotal.toFixed(2)
  const vatTotal = +(total * 0.13).toFixed(2) // IVA taxa padrão restauração Portugal (13%)
  const tableNum = payload.tableNumber ? parseInt(String(payload.tableNumber).replace(/\D/g, ''), 10) || null : null

  // Calcular próximo order_number diário no fuso de Portugal
  const seqRes = await query(
    `SELECT COALESCE(MAX(order_number), 0) + 1 AS next_seq 
     FROM orders 
     WHERE tenant_id::text = $1 
       AND (created_at AT TIME ZONE 'Europe/Lisbon')::date = (now() AT TIME ZONE 'Europe/Lisbon')::date`,
    [tenantId]
  )
  const orderNumber = Number(seqRes.rows[0]?.next_seq) || 1

  const itemsJson = JSON.stringify(rawItems)

  const isQRCode = Boolean(
    payload.isQRCode === true ||
    payload.channel === 'QR_CODE' ||
    (payload.cashierName && (payload.cashierName.toLowerCase().includes('qr') || payload.cashierName.toLowerCase().includes('autoatendimento')))
  )
  const channel = isQRCode ? 'QR_CODE' : (payload.channel || 'POS')
  // Pedidos de autoatendimento QR Code nascem sempre como PENDING até confirmação pelo operador de caixa ou gateway
  const paymentStatus = isQRCode
    ? 'PENDING'
    : (payload.paymentStatus === 'PAID' || payload.status === 'PAID' || payload.status === 'COMPLETED' ? 'PAID' : 'PENDING')
  const cashierName = isQRCode ? 'Autoatendimento QR Code' : (payload.cashierName || 'Caixa Balcão')
  const cashierId = isQRCode ? null : (payload.cashierId || null)

  // Inserção na tabela principal orders
  const res = await query(
    `INSERT INTO orders (
      id, tenant_id, cashier_id, cashier_name, customer_name, customer_phone, customer_nif,
      order_number, subtotal, vat_total, total, status, payment_method,
      payment_reference, is_table_order, table_number, items_json,
      payment_status, is_qr_code, channel,
      loyalty_customer_id, loyalty_username, loyalty_voucher_code, created_at
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7,
      $8, $9, $10, $11, $12, $13,
      $14, $15, $16, $17,
      $18, $19, $20,
      $21, $22, $23, NOW()
    ) RETURNING *`,
    [
      orderId,
      tenantId,
      cashierId,
      cashierName,
      payload.customerName ? String(payload.customerName).trim() : null,
      payload.customerPhone ? String(payload.customerPhone).trim() : null,
      payload.customerNif ? String(payload.customerNif).trim() : null,
      orderNumber,
      total,
      vatTotal,
      total,
      payload.status || 'PREPARING',
      payload.paymentMethod || 'MBWAY',
      payload.paymentReference || null,
      payload.isTableOrder !== false,
      tableNum,
      itemsJson,
      paymentStatus,
      isQRCode,
      channel,
      payload.loyaltyCustomerId || null,
      payload.loyaltyUsername ? String(payload.loyaltyUsername).trim() : null,
      payload.loyaltyVoucherCode ? String(payload.loyaltyVoucherCode).trim().toUpperCase() : null,
    ]
  )

  // Atualizar a comanda da mesa no salão se for pedido em mesa
  if (tableNum && tenantId) {
    try {
      const tableRes = await query(
        `SELECT id, status, total_amount, items_json FROM tables WHERE tenant_id::text = $1 AND table_number = $2 AND deleted_at IS NULL LIMIT 1`,
        [tenantId, tableNum]
      )
      if (tableRes.rows?.[0]) {
        const t = tableRes.rows[0]
        let existingItems = []
        try {
          existingItems = typeof t.items_json === 'string' ? JSON.parse(t.items_json) : (t.items_json || [])
        } catch {}
        const newItems = [...existingItems, ...rawItems]
        const newTableTotal = +(Number(t.total_amount || 0) + total).toFixed(2)
        await query(
          `UPDATE tables 
           SET status = 'OCCUPIED', 
               total_amount = $1, 
               items_json = $2, 
               current_order_id = $3,
               activated_at = COALESCE(activated_at, to_char(now() AT TIME ZONE 'Europe/Lisbon', 'HH24:MI')),
               updated_at = now() 
           WHERE id = $4`,
          [newTableTotal, JSON.stringify(newItems), orderId, t.id]
        )
      }
    } catch (err) {
      console.error('Erro ao atualizar mesa do pedido:', err)
    }
  }

  const row = res.rows[0]

  // Disparo assíncrono em segundo plano para dedução estimada de estoque e logs do TI (nunca bloqueia o pedido)
  // Filtra itens especiais (como saco) para não afetar insumos de alimentos
  const foodItems = rawItems.filter((it: any) => !it.isBagItem && it.containerId !== 'saco-transporte')
  decrementEstimatedStock(tenantId, orderId, orderNumber, foodItems).catch((err) =>
    console.error('Falha na baixa estimada de estoque em segundo plano:', err)
  )

  const formattedNotes = payload.notes
    ? payload.notes
    : isTakeaway
    ? bagQuantity > 0
      ? `[PARA LEVAR · ${bagQuantity}x SACO (${bagFee.toFixed(2)}€)]`
      : `[PARA LEVAR · SEM SACO]`
    : `[CONSUMO NO LOCAL]`

  return {
    id: row.id,
    tenantId: row.tenant_id,
    cashierId: row.cashier_id,
    cashierName: row.cashier_name,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    orderNumber: row.order_number || orderNumber,
    subtotal: Number(row.subtotal) || total,
    total: Number(row.total) || total,
    status: row.status,
    paymentStatus: row.payment_status || paymentStatus,
    paymentMethod: row.payment_method,
    tableNumber: row.table_number,
    isTableOrder: row.is_table_order !== false,
    isQRCode: Boolean(row.is_qr_code ?? isQRCode),
    channel: row.channel || channel,
    loyaltyCustomerId: row.loyalty_customer_id || null,
    loyaltyUsername: row.loyalty_username || null,
    loyaltyVoucherCode: row.loyalty_voucher_code || null,
    consumptionType,
    isTakeaway,
    needBag,
    bagQuantity,
    bagFee,
    notes: formattedNotes,
    items: rawItems,
    createdAt: row.created_at,
  }
}

export async function getOrderById(id: string): Promise<Order | null> {
  const res = await query(
    `SELECT * FROM orders WHERE id::text = $1 LIMIT 1`,
    [id]
  )
  if (res.rows && res.rows.length > 0) {
    const o = res.rows[0]
    let items = []
    try {
      items = typeof o.items_json === 'string' ? JSON.parse(o.items_json) : (o.items_json || [])
    } catch {}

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

    const isQR = Boolean(
      o.is_qr_code === true ||
      o.channel === 'QR_CODE' ||
      (o.cashier_name && (o.cashier_name.toLowerCase().includes('qr') || o.cashier_name.toLowerCase().includes('autoatendimento')))
    )

    return {
      id: o.id,
      tenantId: o.tenant_id,
      cashierId: o.cashier_id,
      cashierName: o.cashier_name,
      customerName: o.customer_name,
      customerPhone: o.customer_phone,
      orderNumber: o.order_number,
      subtotal: Number(o.subtotal) || 0,
      total: Number(o.total) || 0,
      status: o.status,
      paymentStatus: o.payment_status || (o.status === 'PAID' || o.status === 'COMPLETED' ? 'PAID' : 'PENDING'),
      paymentMethod: o.payment_method,
      tableNumber: o.table_number,
      isTableOrder: o.is_table_order !== false,
      isQRCode: isQR,
      channel: o.channel || (isQR ? 'QR_CODE' : 'POS'),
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
  }
  return null
}

export async function cancelOrder(id: string, reason: string, user: any): Promise<Order | null> {
  const userName = user?.name || 'Operador KDS'
  const res = await query(
    `UPDATE orders 
     SET status = 'CANCELLED', 
         cancel_reason = $2,
         cancelled_at = timezone('utc'::text, now()),
         cancelled_by_name = $3
     WHERE id::text = $1
     RETURNING *`,
    [id, reason, userName]
  )
  if (res.rows && res.rows.length > 0) {
    const o = res.rows[0]
    return {
      id: o.id,
      tenantId: o.tenant_id,
      orderNumber: o.order_number,
      subtotal: Number(o.subtotal) || 0,
      total: Number(o.total) || 0,
      status: 'CANCELLED',
      paymentStatus: 'CANCELLED',
      paymentMethod: o.payment_method,
      items: [],
      createdAt: o.created_at,
    }
  }
  return null
}

export async function getDayReport(tenantId: string, dateStr?: string): Promise<DayReportSummary> {
  const start = dateStr ? new Date(dateStr + 'T00:00:00') : new Date()
  start.setHours(0, 0, 0, 0)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)

  const res = await query(
    `SELECT id, daily_order_seq, status, payment_status, payment_method, total_amount, created_at 
     FROM orders 
     WHERE (tenant_id::text = $1 OR $1 IS NULL) 
       AND created_at >= $2 AND created_at < $3 
       AND deleted_at IS NULL
     ORDER BY created_at DESC`,
    [tenantId || null, start.toISOString(), end.toISOString()]
  )

  const list = res.rows || []
  const byMethod: Record<string, { count: number; total: number }> = {
    NUMERARIO: { count: 0, total: 0 },
    MULTIBANCO: { count: 0, total: 0 },
    MB_WAY: { count: 0, total: 0 },
    PLATAFORMA: { count: 0, total: 0 },
  }

  let total = 0
  let paidCount = 0
  let cancelledTotal = 0
  let cancelledCount = 0
  const byHour: Record<string, number> = {}

  for (const o of list) {
    const orderVal = Number(o.total_amount) || 0
    if (o.status === 'CANCELLED') {
      cancelledCount += 1
      cancelledTotal += orderVal
      continue
    }

    paidCount += 1
    total += orderVal

    const meth =
      o.payment_method === 'MBWAY'
        ? 'MB_WAY'
        : o.payment_method === 'CASH'
        ? 'NUMERARIO'
        : o.payment_method || 'NUMERARIO'

    if (!byMethod[meth]) {
      byMethod[meth] = { count: 0, total: 0 }
    }
    byMethod[meth].count += 1
    byMethod[meth].total += orderVal

    const h = new Date(o.created_at).getHours().toString().padStart(2, '0') + ':00'
    byHour[h] = +((byHour[h] || 0) + orderVal).toFixed(2)
  }

  Object.values(byMethod).forEach((b) => {
    b.total = +b.total.toFixed(2)
  })

  return {
    date: start.toISOString().slice(0, 10),
    count: paidCount,
    total: +total.toFixed(2),
    cancelledCount,
    cancelledTotal: +cancelledTotal.toFixed(2),
    byMethod,
    byHour,
    orders: list.map((o: any) => ({
      id: o.id,
      tenantId,
      orderNumber: o.daily_order_seq,
      total: Number(o.total_amount) || 0,
      status: o.status,
      paymentStatus: o.payment_status,
      paymentMethod: o.payment_method,
      createdAt: o.created_at,
      items: [],
    })),
  }
}
