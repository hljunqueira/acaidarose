import { NextRequest } from 'next/server'
import { jsonResponse, errorResponse } from '@/lib/api/response'
import { getOrderById, cancelOrder } from '@/lib/repositories/ordersRepository'
import { getTenantById } from '@/lib/repositories/tenantsRepository'
import { query } from '@/lib/db/postgres'
import { getAuthUser } from '@/lib/api/authGuard'

export const dynamic = 'force-dynamic'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const order = await getOrderById(id)
    if (!order) return errorResponse('Comanda não encontrada', 404)

    const tenant = await getTenantById(order.tenantId)
    return jsonResponse({ order, tenant })
  } catch (err: any) {
    return errorResponse(err?.message || 'Erro ao carregar pedido', 500)
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await request.json()
    const user = await getAuthUser(request)
    if (!user) {
      return errorResponse('Autenticação obrigatória para alterar pedidos', 401)
    }

    const existingOrder = await getOrderById(id)
    if (!existingOrder) {
      return errorResponse('Comanda não encontrada', 404)
    }

    // 🛡️ Segurança Franqueadora: Franqueado não pode alterar pedidos de outra loja nem o preço base arbitrariamente
    const isMaster = user.role === 'SUPER_ADMIN' || user.role === 'FRANCHISOR_ADMIN'
    if (!isMaster && user.tenantId && existingOrder.tenantId && existingOrder.tenantId !== user.tenantId) {
      return errorResponse('Sem permissão para alterar pedidos de outra loja', 403)
    }

    const authorName = user.name
    const authorRole = user.role

    const tableNum = body.tableNumber !== undefined ? (parseInt(String(body.tableNumber), 10) || null) : undefined
    
    // Apenas SUPER_ADMIN ou FRANCHISOR_ADMIN podem sobrescrever total diretamente
    const totalVal = isMaster && body.total !== undefined ? Number(body.total) : undefined

    const itemsJson = body.items !== undefined ? JSON.stringify(body.items) : null
    const notesVal = body.notes !== undefined ? String(body.notes) : null
    const paymentStatusVal = body.paymentStatus !== undefined
      ? body.paymentStatus
      : (body.status === 'PAID' || body.status === 'COMPLETED' ? 'PAID' : null)

    const willBecomePaid =
      paymentStatusVal === 'PAID' || body.status === 'PAID' || body.status === 'COMPLETED'
    const wasAlreadyPaid =
      existingOrder.paymentStatus === 'PAID' ||
      existingOrder.status === 'PAID' ||
      existingOrder.status === 'COMPLETED'
    const effectivePaymentMethod = String(
      body.paymentMethod || existingOrder.paymentMethod || ''
    ).toUpperCase()

    // Se o pedido for resgate de Voucher (POINTS) e estiver a ser confirmado agora,
    // valida e queima o voucher atómicamente ANTES de marcar a comanda como PAID (gera Clearing B2B FIFO).
    if (
      willBecomePaid &&
      !wasAlreadyPaid &&
      effectivePaymentMethod === 'POINTS' &&
      existingOrder.loyaltyVoucherCode
    ) {
      try {
        const { loyaltyRepository } = await import('@/lib/repositories/loyaltyRepository')
        await loyaltyRepository.redeemVoucherInPDV({
          voucher_code: existingOrder.loyaltyVoucherCode,
          tenant_id: existingOrder.tenantId,
          order_id: id,
          cashier_user_id: user.id,
        })
      } catch (voucherErr: any) {
        return errorResponse(
          voucherErr?.message || 'Voucher inválido, expirado ou já resgatado.',
          400
        )
      }
    }

    const res = await query(
      `UPDATE orders 
       SET status = COALESCE($2, status),
           payment_method = COALESCE($3, payment_method),
           customer_name = COALESCE($4, customer_name),
           customer_phone = COALESCE($5, customer_phone),
           table_number = COALESCE($6, table_number),
           total = COALESCE($7, total),
           items_json = CASE WHEN $8::text IS NOT NULL THEN $8::jsonb ELSE items_json END,
           cancel_reason = COALESCE($9, cancel_reason),
           payment_status = COALESCE($10, payment_status)
       WHERE id::text = $1
       RETURNING *`,
      [
        id,
        body.status || null,
        body.paymentMethod || null,
        body.customerName || null,
        body.customerPhone || null,
        tableNum !== undefined ? tableNum : null,
        totalVal !== undefined ? totalVal : null,
        itemsJson,
        notesVal,
        paymentStatusVal,
      ]
    )

    if (!res.rows || res.rows.length === 0) {
      return errorResponse('Comanda não encontrada', 404)
    }

    const updatedRow = res.rows[0]

    // Registra evento no log de auditoria da Franqueadora Master / TI
    try {
      const { recordAuditLog } = await import('@/lib/repositories/auditRepository')
      await recordAuditLog({
        tenantId: updatedRow.tenant_id,
        authorName: authorName,
        userRole: authorRole,
        action: body.status ? `UPDATE_ORDER_STATUS_${body.status}` : 'UPDATE_ORDER',
        entity: 'ORDER',
        entityId: id,
        message: `Comanda #${updatedRow.order_number || id.slice(-4).toUpperCase()} alterada para ${updatedRow.status} por ${authorName}`,
        metadata: {
          orderId: id,
          orderNumber: updatedRow.order_number,
          status: updatedRow.status,
          customerName: updatedRow.customer_name,
          tableNumber: updatedRow.table_number,
          total: updatedRow.total,
          notes: notesVal,
        },
      })
    } catch {}

    if (body.status === 'CANCELLED') {
      try {
        const { loyaltyRepository } = await import('@/lib/repositories/loyaltyRepository')
        await loyaltyRepository.reverseOrderLoyaltyPoints(id, notesVal || 'Pedido cancelado')
      } catch (e) {
        console.warn('[Loyalty Reversal] Falha ao estornar pontos no cancelamento:', e)
      }
    }

    // O fluxo automático de impressão ocorre estritamente quando o pedido entra em preparação ou tem pagamento confirmado.
    // Movimentações operacionais subsequentes (Pronto/Chamada na TV ou Finalização/Entregue) NUNCA disparam impressão.
    const isFinishingOrCalling = body.status === 'READY' || body.status === 'COMPLETED' || body.status === 'CALLED'
    const isEnteringPreparation = (body.status === 'PREPARING' || body.status === 'PAID' || body.paymentStatus === 'PAID') && !isFinishingOrCalling

    if (isEnteringPreparation) {
      try {
        const { enqueueOrderPrintJobs } = await import('@/lib/printers/serverPrintQueueService')
        await enqueueOrderPrintJobs(id, updatedRow.tenant_id).catch((e) => console.warn('[AutoPrint Server] Falha:', e))
      } catch {}
    }

    // Crédito automático e idempotente de Cashback quando comanda com @username / telemóvel é confirmada como PAID
    let loyaltyPointsCredited = 0
    let loyaltyUsername: string | null = updatedRow.loyalty_username || null
    if (willBecomePaid && effectivePaymentMethod !== 'POINTS' && body.status !== 'CANCELLED') {
      try {
        const { creditLoyaltyPointsForPaidOrder } = await import('@/lib/services/orderLoyaltyService')
        const creditOutcome = await creditLoyaltyPointsForPaidOrder(id, user.id)
        if (creditOutcome.credited && creditOutcome.pointsCredited > 0) {
          loyaltyPointsCredited = creditOutcome.pointsCredited
          loyaltyUsername = creditOutcome.username || loyaltyUsername
        }
      } catch (loyaltyErr) {
        console.warn('[Loyalty AutoCredit] Falha não-bloqueante ao creditar pontos:', loyaltyErr)
      }
    }

    const updated = await getOrderById(id)
    return jsonResponse({
      order: updated,
      loyaltyPointsCredited,
      loyaltyUsername,
      message: 'Pedido e auditoria atualizados com sucesso',
    })
  } catch (err: any) {
    return errorResponse(err?.message || 'Erro ao atualizar pedido', 500)
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return PUT(request, context)
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await getAuthUser(request)
    if (!user) {
      return errorResponse('Autenticação obrigatória para cancelar/excluir pedidos', 401)
    }

    const existing = await getOrderById(id)
    const isMaster = user.role === 'SUPER_ADMIN' || user.role === 'FRANCHISOR_ADMIN'
    if (existing && !isMaster && user.tenantId && existing.tenantId && existing.tenantId !== user.tenantId) {
      return errorResponse('Sem permissão para cancelar pedidos de outra loja', 403)
    }

    let cancelReason = 'Cancelado pelo operador'
    let isPermanent = false
    try {
      const body = await request.json()
      if (body?.reason) cancelReason = body.reason
      if (body?.permanent || body?.delete) isPermanent = true
    } catch {}

    const authorName = user.name
    const authorRole = user.role

    if (isPermanent) {
      if (!isMaster) {
        return errorResponse('Exclusão permanente restrita à Franqueadora Master', 403)
      }
      try {
        const { loyaltyRepository } = await import('@/lib/repositories/loyaltyRepository')
        await loyaltyRepository.reverseOrderLoyaltyPoints(id, 'Comanda excluída definitivamente')
      } catch (e) {
        console.warn('[Loyalty Reversal] Falha ao estornar pontos na exclusão:', e)
      }
      await query(`DELETE FROM orders WHERE id::text = $1`, [id])

      try {
        const { recordAuditLog } = await import('@/lib/repositories/auditRepository')
        await recordAuditLog({
          tenantId: existing?.tenantId,
          authorName,
          userRole: authorRole,
          action: 'DELETE_ORDER_PERMANENT',
          entity: 'ORDER',
          entityId: id,
          level: 'WARN',
          message: `Comanda #${existing?.orderNumber || id.slice(-4).toUpperCase()} excluída definitivamente da base por ${authorName}`,
          metadata: { orderId: id, orderNumber: existing?.orderNumber, customerName: existing?.customerName },
        })
      } catch {}

      return jsonResponse({ success: true, message: 'Comanda excluída definitivamente' })
    }

    const order = await cancelOrder(id, cancelReason, user)
    try {
      const { loyaltyRepository } = await import('@/lib/repositories/loyaltyRepository')
      await loyaltyRepository.reverseOrderLoyaltyPoints(id, cancelReason)
    } catch (e) {
      console.warn('[Loyalty Reversal] Falha ao estornar pontos no cancelamento:', e)
    }
    if (!order) {
      // Se não encontrou para update, tenta deletar diretamente
      await query(`DELETE FROM orders WHERE id::text = $1`, [id])
      return jsonResponse({ success: true, message: 'Comanda removida' })
    }

    try {
      const { recordAuditLog } = await import('@/lib/repositories/auditRepository')
      await recordAuditLog({
        tenantId: order.tenantId,
        authorName,
        userRole: authorRole,
        action: 'CANCEL_ORDER',
        entity: 'ORDER',
        entityId: id,
        level: 'WARN',
        message: `Comanda #${order.orderNumber || id.slice(-4).toUpperCase()} cancelada: ${cancelReason} (por ${authorName})`,
        metadata: { orderId: id, orderNumber: order.orderNumber, reason: cancelReason },
      })
    } catch {}

    return jsonResponse({ success: true, message: 'Pedido cancelado com sucesso', order })
  } catch (err: any) {
    return errorResponse(err?.message || 'Erro ao processar exclusão da comanda', 500)
  }
}
