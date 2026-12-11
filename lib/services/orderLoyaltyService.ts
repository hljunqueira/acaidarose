import { query } from '@/lib/db/postgres';
import { loyaltyRepository } from '@/lib/repositories/loyaltyRepository';
import { notifyLoyaltyCustomer } from '@/lib/services/expoPush';
import { loyaltyAuth } from '@/lib/services/loyaltyAuth';
import crypto from 'crypto';

export const AUTO_ENROLL_MARKER = '__AUTO_ENROLL__';

export interface CreditPaidOrderResult {
  credited: boolean;
  alreadyProcessed?: boolean;
  pointsCredited: number;
  newBalance?: number;
  username?: string | null;
}

/**
 * Credita pontos de Cashback de forma 100% idempotente quando uma comanda
 * (QR Code, Mesa ou Webhook Ifthenpay) é confirmada como PAID.
 *
 * Regras de segurança:
 * - Nunca credita pedidos pagos com Voucher ('POINTS').
 * - Nunca credita se payment_status !== 'PAID' e status não for PAID/COMPLETED.
 * - Respeita disabled_tenant_ids e elegibilidade real cashback_enabled por produto.
 * - Exclui sacos de transporte.
 * - Usa chave determinística ORDER_PAID_<orderId> contra duplo crédito.
 */
export async function creditLoyaltyPointsForPaidOrder(
  orderId: string,
  cashierUserId?: string | null
): Promise<CreditPaidOrderResult> {
  if (!orderId) {
    return { credited: false, pointsCredited: 0 };
  }

  const ordRes = await query(
    `SELECT id, tenant_id, status, payment_status, payment_method, items_json,
            loyalty_customer_id, loyalty_username, customer_name, customer_phone, customer_nif
     FROM orders
     WHERE id::text = $1
     LIMIT 1`,
    [orderId]
  );

  const order = ordRes.rows[0];
  if (!order) {
    return { credited: false, pointsCredited: 0 };
  }

  const isPaid =
    order.payment_status === 'PAID' ||
    order.status === 'PAID' ||
    order.status === 'COMPLETED';

  if (!isPaid) {
    return { credited: false, pointsCredited: 0 };
  }

  if (String(order.payment_method || '').toUpperCase() === 'POINTS') {
    return { credited: false, pointsCredited: 0 };
  }

  const tenantId = String(order.tenant_id || '').trim();
  if (!tenantId) {
    return { credited: false, pointsCredited: 0 };
  }

  const storesCfg = await loyaltyRepository.getEnabledStoresConfig();
  if ((storesCfg.disabled_tenant_ids || []).includes(tenantId)) {
    return { credited: false, pointsCredited: 0 };
  }

  // Resolve cliente fidelidade: prioridade para loyalty_customer_id salvo na comanda,
  // com fallback para loyalty_username ou customer_phone (>= 9 dígitos).
  // Se o cliente marcou opt-in (AUTO_ENROLL_MARKER) e ainda não tem conta, cria agora no momento do PAID.
  let customerId: string | null = order.loyalty_customer_id || null;
  let customerUsername: string | null =
    order.loyalty_username && order.loyalty_username !== AUTO_ENROLL_MARKER
      ? order.loyalty_username
      : null;
  const wantsAutoEnroll = order.loyalty_username === AUTO_ENROLL_MARKER;

  if (!customerId) {
    const loginCandidate =
      (customerUsername && String(customerUsername).trim()) ||
      (order.customer_phone && String(order.customer_phone).replace(/\D/g, '').length >= 9
        ? String(order.customer_phone).trim()
        : '');

    if (loginCandidate) {
      const found = await loyaltyRepository.findCustomerByLogin(loginCandidate);
      if (found) {
        customerId = found.id;
        customerUsername = found.username;
        await query(
          `UPDATE orders SET loyalty_customer_id = $1, loyalty_username = $2 WHERE id = $3`,
          [customerId, customerUsername, order.id]
        ).catch(() => {});
      }
    }
  }

  if (!customerId && wantsAutoEnroll && order.customer_phone) {
    const digits = String(order.customer_phone).replace(/\D/g, '');
    if (digits.length >= 9) {
      const normalizedPhone = digits.length === 9 ? `+351${digits}` : `+${digits}`;
      try {
        const created = await loyaltyRepository.createCustomer({
          phone: normalizedPhone,
          name: String(order.customer_name || 'Cliente Açaí da Rose').trim(),
          password_hash: loyaltyAuth.hashPassword(crypto.randomBytes(16).toString('hex')),
          nif: order.customer_nif ? String(order.customer_nif).trim() : undefined,
          tenant_id: tenantId,
        });
        customerId = created.id;
        customerUsername = created.username;
        await query(
          `UPDATE orders SET loyalty_customer_id = $1, loyalty_username = $2 WHERE id = $3`,
          [customerId, customerUsername, order.id]
        ).catch(() => {});
      } catch (enrollErr) {
        console.warn('[Loyalty AutoEnroll] Falha ao criar conta automática no PAID:', enrollErr);
      }
    }
  }

  if (!customerId) {
    return { credited: false, pointsCredited: 0 };
  }

  let rawItems: any[] = [];
  try {
    rawItems =
      typeof order.items_json === 'string'
        ? JSON.parse(order.items_json)
        : Array.isArray(order.items_json)
          ? order.items_json
          : [];
  } catch {
    rawItems = [];
  }

  const nonBagItems = rawItems.filter(
    (it: any) => !it?.isBagItem && it?.id !== 'bag-item' && it?.containerId !== 'saco-transporte'
  );

  if (nonBagItems.length === 0) {
    return { credited: false, pointsCredited: 0, username: customerUsername };
  }

  const containerIds = Array.from(
    new Set(
      nonBagItems
        .map((it: any) => it.product_container_id || it.containerId || it.product_id)
        .filter((v: any): v is string => typeof v === 'string' && v.trim().length > 0)
    )
  );

  const eligibilityMap = new Map<string, boolean>();
  if (containerIds.length > 0) {
    const prodRes = await query(
      `SELECT id, cashback_enabled FROM product_containers WHERE id::text = ANY($1::text[])`,
      [containerIds]
    );
    for (const row of prodRes.rows || []) {
      eligibilityMap.set(String(row.id), row.cashback_enabled !== false);
    }
  }

  const resolvedItems = nonBagItems.map((it: any) => {
    const cid = it.product_container_id || it.containerId || it.product_id;
    const dbEligible =
      cid && eligibilityMap.has(String(cid)) ? eligibilityMap.get(String(cid))! : undefined;
    return {
      product_id: String(cid || ''),
      name: String(it.containerName || it.name || 'Item'),
      line_total: Number(it.line_total ?? it.lineTotal ?? 0),
      cashback_enabled: dbEligible !== undefined ? dbEligible : it.cashback_enabled !== false,
    };
  });

  const activeCampaign = await loyaltyRepository.getActiveCampaign(tenantId);
  const campaignMultiplier = activeCampaign ? Number(activeCampaign.multiplier) : 1.0;

  const result = await loyaltyRepository.creditPointsForOrder({
    tenant_id: tenantId,
    customer_id: customerId,
    order_id: order.id,
    items: resolvedItems,
    idempotency_key: `ORDER_PAID_${order.id}`,
    cashier_user_id: cashierUserId || undefined,
    campaign_multiplier: campaignMultiplier,
  });

  if (!result.alreadyProcessed && result.pointsCredited > 0) {
    notifyLoyaltyCustomer(customerId, {
      title: `Ganhaste +${result.pointsCredited} pontos!`,
      body: activeCampaign
        ? `${activeCampaign.title} aplicada. O teu novo saldo é ${result.newBalance} pts.`
        : `Obrigado pela tua visita! O teu novo saldo é ${result.newBalance} pts.`,
      data: {
        type: 'POINTS_CREDITED',
        points: result.pointsCredited,
        balance: result.newBalance,
      },
    }).catch(() => {});
  }

  return {
    credited: !result.alreadyProcessed && result.pointsCredited > 0,
    alreadyProcessed: result.alreadyProcessed,
    pointsCredited: result.pointsCredited,
    newBalance: result.newBalance,
    username: customerUsername,
  };
}
