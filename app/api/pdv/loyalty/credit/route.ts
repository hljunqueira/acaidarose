import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db/postgres';
import { loyaltyRepository } from '@/lib/repositories/loyaltyRepository';
import { getAuthUser, getAuthorizedTenantId, hasRole } from '@/lib/api/authGuard';
import { notifyLoyaltyCustomer } from '@/lib/services/expoPush';
import { formatLoyaltyError } from '@/lib/services/loyaltyErrors';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const user = await getAuthUser(request);
  if (!hasRole(user, ['SUPER_ADMIN', 'FRANCHISOR_ADMIN', 'TENANT_ADMIN', 'CASHIER'])) {
    return NextResponse.json(
      { error: 'Acesso restrito a operadores autenticados do PDV.' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const idempotencyKey = request.headers.get('x-idempotency-key') || body?.idempotency_key;

    const { tenant_id: requestedTenantId, customer_id, order_id, items } = body;
    const effectiveTenantId = getAuthorizedTenantId(user, requestedTenantId);

    if (!effectiveTenantId || !customer_id || !Array.isArray(items)) {
      return NextResponse.json(
        { error: 'Campos obrigatórios ausentes ou loja não autorizada.' },
        { status: 400 }
      );
    }

    // Filtra itens de saco e resolve cashback_enabled real a partir de product_containers no banco
    const nonBagItems = items.filter(
      (it: any) =>
        it &&
        !it.isBagItem &&
        it.id !== 'bag-item' &&
        it.containerId !== 'saco-transporte' &&
        it.product_container_id !== 'saco-transporte'
    );
    const containerIds = Array.from(
      new Set(
        nonBagItems
          .map((it: any) => it.product_container_id || it.containerId)
          .filter((v: any): v is string => typeof v === 'string' && v.trim().length > 0)
      )
    );
    const eligibilityMap = new Map<string, boolean>();
    if (containerIds.length > 0) {
      const prodRes = await query(
        `SELECT id, cashback_enabled FROM product_containers WHERE id = ANY($1::text[])`,
        [containerIds]
      ).catch(() => ({ rows: [] as any[] }));
      for (const row of prodRes.rows || []) {
        eligibilityMap.set(String(row.id), row.cashback_enabled !== false);
      }
    }

    const resolvedItems = nonBagItems.map((it: any) => {
      const cid = it.product_container_id || it.containerId || it.product_id;
      const dbEligible = cid && eligibilityMap.has(String(cid)) ? eligibilityMap.get(String(cid))! : undefined;
      return {
        product_id: String(cid || ''),
        name: String(it.name || it.containerName || 'Item'),
        line_total: Number(it.line_total ?? it.lineTotal ?? 0),
        cashback_enabled: dbEligible !== undefined ? dbEligible : it.cashback_enabled !== false,
      };
    });

    // Busca se há campanha promocional com multiplicador ativo, config do recibo e lojas habilitadas
    const [activeCampaign, receiptCfg, storesCfg] = await Promise.all([
      loyaltyRepository.getActiveCampaign(effectiveTenantId),
      loyaltyRepository.getReceiptConfig(),
      loyaltyRepository.getEnabledStoresConfig(),
    ]);

    if ((storesCfg.disabled_tenant_ids || []).includes(effectiveTenantId)) {
      return NextResponse.json(
        { error: 'Esta loja não participa do programa de Cashback.' },
        { status: 403 }
      );
    }
    const campaignMultiplier = activeCampaign ? Number(activeCampaign.multiplier) : 1.0;

    const result = await loyaltyRepository.creditPointsForOrder({
      tenant_id: effectiveTenantId,
      customer_id,
      order_id,
      items: resolvedItems,
      idempotency_key: idempotencyKey,
      cashier_user_id: user?.id,
      campaign_multiplier: campaignMultiplier,
    });

    if (!result.alreadyProcessed && result.pointsCredited > 0) {
      notifyLoyaltyCustomer(customer_id, {
        title: `Ganhaste +${result.pointsCredited} pontos!`,
        body: activeCampaign
          ? `${activeCampaign.title} aplicada. O teu novo saldo é ${result.newBalance} pts.`
          : `Obrigado pela tua visita! O teu novo saldo é ${result.newBalance} pts.`,
        data: { type: 'POINTS_CREDITED', points: result.pointsCredited, balance: result.newBalance },
      }).catch(() => {});
    }

    return NextResponse.json(
      {
        success: true,
        pointsCredited: result.pointsCredited,
        newBalance: result.newBalance,
        alreadyProcessed: result.alreadyProcessed ?? false,
        campaignApplied: activeCampaign?.title || null,
        showPointsOnReceipt: receiptCfg.show_points_on_receipt,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Erro em /api/pdv/loyalty/credit:', error);
    return NextResponse.json(
      {
        error: formatLoyaltyError(
          error,
          'Não foi possível creditar os pontos neste momento.',
          { request, adminRole: user?.role }
        ),
      },
      { status: 500 }
    );
  }
}
