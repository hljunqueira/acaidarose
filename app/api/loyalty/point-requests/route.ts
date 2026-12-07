import { NextRequest, NextResponse } from 'next/server';
import { query, withTransaction } from '@/lib/db/postgres';
import { getAuthUser, getAuthorizedTenantId, hasRole } from '@/lib/api/authGuard';
import { notifyLoyaltyCustomer } from '@/lib/services/expoPush';
import { formatLoyaltyError } from '@/lib/services/loyaltyErrors';

export const dynamic = 'force-dynamic';

/**
 * GET /api/loyalty/point-requests
 * - TENANT_ADMIN: vê EXCLUSIVAMENTE solicitações da própria loja (user.tenantId obrigatório).
 * - FRANCHISOR_ADMIN / SUPER_ADMIN: vê todas as lojas (ou filtra por ?tenantId=...&status=...).
 */
export async function GET(request: NextRequest) {
  const user = await getAuthUser(request);
  if (!hasRole(user, ['SUPER_ADMIN', 'FRANCHISOR_ADMIN', 'TENANT_ADMIN'])) {
    return NextResponse.json({ error: 'Acesso não autorizado.' }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const requestedTenantId = searchParams.get('tenantId');
    const statusFilter = searchParams.get('status')?.toUpperCase() || null;

    const isMaster = hasRole(user, ['SUPER_ADMIN', 'FRANCHISOR_ADMIN']);
    const effectiveTenantId = isMaster
      ? requestedTenantId && requestedTenantId !== 'ALL'
        ? requestedTenantId
        : null
      : getAuthorizedTenantId(user, requestedTenantId);

    if (!isMaster && !effectiveTenantId) {
      return NextResponse.json(
        { error: 'Utilizador sem loja associada.' },
        { status: 403 }
      );
    }

    const conditions: string[] = [];
    const params: any[] = [];
    let idx = 1;

    if (effectiveTenantId) {
      conditions.push(`pr.tenant_id = $${idx++}`);
      params.push(effectiveTenantId);
    }
    if (statusFilter && ['PENDING', 'APPROVED', 'REJECTED'].includes(statusFilter)) {
      conditions.push(`pr.status = $${idx++}`);
      params.push(statusFilter);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const res = await query(
      `SELECT pr.*,
              t.name AS tenant_name,
              c.name AS customer_name,
              c.username AS customer_username,
              c.phone AS customer_phone
       FROM loyalty_point_requests pr
       LEFT JOIN tenants t ON t.id = pr.tenant_id
       JOIN loyalty_customers c ON c.id = pr.customer_id
       ${whereClause}
       ORDER BY
         CASE pr.status WHEN 'PENDING' THEN 0 ELSE 1 END ASC,
         pr.created_at DESC
       LIMIT 200`,
      params
    );

    return NextResponse.json({ requests: res.rows || [] }, { status: 200 });
  } catch (error: any) {
    console.error('Erro em GET /api/loyalty/point-requests:', error);
    return NextResponse.json(
      {
        error: formatLoyaltyError(
          error,
          'Não foi possível carregar as solicitações de pontos.',
          { request, adminRole: user?.role }
        ),
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/loyalty/point-requests
 * - Cria uma solicitação de pontos para um cliente (sempre vinculada à loja do utilizador).
 * - TENANT_ADMIN nunca credita direto: cria com status PENDING para aprovação da Matriz.
 */
export async function POST(request: NextRequest) {
  const user = await getAuthUser(request);
  if (!hasRole(user, ['SUPER_ADMIN', 'FRANCHISOR_ADMIN', 'TENANT_ADMIN'])) {
    return NextResponse.json({ error: 'Acesso não autorizado.' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const customerId = String(body?.customer_id || '').trim();
    const pointsDelta = Math.round(Number(body?.points_delta));
    const reason = String(body?.reason || '').trim();
    const orderReference = body?.order_reference ? String(body.order_reference).trim().slice(0, 80) : null;

    const tenantId = getAuthorizedTenantId(user, body?.tenant_id);
    if (!tenantId) {
      return NextResponse.json({ error: 'Loja não identificada para esta solicitação.' }, { status: 400 });
    }
    if (!customerId) {
      return NextResponse.json({ error: 'Seleciona um cliente válido.' }, { status: 400 });
    }
    if (!Number.isFinite(pointsDelta) || pointsDelta <= 0 || pointsDelta > 50000) {
      return NextResponse.json(
        { error: 'Indica uma quantidade de pontos válida (maior que 0).' },
        { status: 400 }
      );
    }
    if (reason.length < 4) {
      return NextResponse.json(
        { error: 'Indica o motivo da solicitação (mínimo 4 caracteres).' },
        { status: 400 }
      );
    }

    const custRes = await query(
      `SELECT id, name, username FROM loyalty_customers WHERE id = $1 AND status = 'ACTIVE' LIMIT 1`,
      [customerId]
    );
    if (!custRes.rows[0]) {
      return NextResponse.json({ error: 'Cliente não encontrado ou inativo.' }, { status: 404 });
    }

    const insertRes = await query(
      `INSERT INTO loyalty_point_requests (
         tenant_id, customer_id, requested_by_user_id, requested_by_name,
         points_delta, order_reference, reason, status
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'PENDING')
       RETURNING *`,
      [
        tenantId,
        customerId,
        user?.id || null,
        user?.name || null,
        pointsDelta,
        orderReference,
        reason,
      ]
    );

    return NextResponse.json({ request: insertRes.rows[0] }, { status: 201 });
  } catch (error: any) {
    console.error('Erro em POST /api/loyalty/point-requests:', error);
    return NextResponse.json(
      {
        error: formatLoyaltyError(
          error,
          'Não foi possível criar a solicitação de pontos.',
          { request, adminRole: user?.role }
        ),
      },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/loyalty/point-requests
 * - Exclusivo Matriz (FRANCHISOR_ADMIN / SUPER_ADMIN).
 * - Aprova (credita pontos com tenant_id = loja solicitante + remaining_points = points_delta) ou Rejeita.
 */
export async function PATCH(request: NextRequest) {
  const user = await getAuthUser(request);
  if (!hasRole(user, ['SUPER_ADMIN', 'FRANCHISOR_ADMIN'])) {
    return NextResponse.json(
      { error: 'Apenas a Franqueadora Master pode aprovar ou rejeitar solicitações.' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const id = String(body?.id || '').trim();
    const action = String(body?.action || '').trim().toUpperCase();
    const reviewNotes = body?.review_notes ? String(body.review_notes).trim() : null;

    if (!id || !['APPROVE', 'REJECT'].includes(action)) {
      return NextResponse.json(
        { error: 'Parâmetros inválidos. Usa action APPROVE ou REJECT.' },
        { status: 400 }
      );
    }

    const txOutcome = await withTransaction(async (client) => {
      const reqRes = await client.query(
        `SELECT pr.*, c.name AS customer_name, t.name AS tenant_name
         FROM loyalty_point_requests pr
         JOIN loyalty_customers c ON c.id = pr.customer_id
         LEFT JOIN tenants t ON t.id = pr.tenant_id
         WHERE pr.id = $1
         FOR UPDATE OF pr`,
        [id]
      );
      const pr = reqRes.rows[0];
      if (!pr) {
        throw new Error('NOT_FOUND');
      }
      if (pr.status !== 'PENDING') {
        throw new Error(`ALREADY_REVIEWED:${pr.status}`);
      }

      if (action === 'REJECT') {
        const upd = await client.query(
          `UPDATE loyalty_point_requests
           SET status = 'REJECTED',
               reviewed_by_user_id = $1,
               reviewed_by_name = $2,
               review_notes = $3,
               reviewed_at = NOW()
           WHERE id = $4
           RETURNING *`,
          [user?.id || null, user?.name || null, reviewNotes, id]
        );
        return { updated: upd.rows[0], credited: false, customerId: pr.customer_id, points: 0, newBalance: null };
      }

      // APPROVE: credita pontos na carteira do cliente com origem = pr.tenant_id
      const custRes = await client.query(
        `SELECT points_balance FROM loyalty_customers WHERE id = $1 AND status = 'ACTIVE' FOR UPDATE`,
        [pr.customer_id]
      );
      if (!custRes.rows[0]) {
        throw new Error('CUSTOMER_INACTIVE');
      }

      const newBalance = Number(custRes.rows[0].points_balance || 0) + Number(pr.points_delta);

      await client.query(
        `UPDATE loyalty_customers
         SET points_balance = $1, updated_at = NOW()
         WHERE id = $2`,
        [newBalance, pr.customer_id]
      );

      const refSuffix = pr.order_reference ? ` (Ref: ${pr.order_reference})` : '';
      const desc = `Solicitação aprovada — ${pr.reason}${refSuffix}`;

      await client.query(
        `INSERT INTO loyalty_transactions (
           tenant_id, customer_id, type, points, remaining_points, funding_source,
           description, idempotency_key, cashier_user_id, status
         ) VALUES ($1, $2, 'CREDIT', $3, $3, 'STORE_REQUEST', $4, $5, $6, 'APPROVED')`,
        [
          pr.tenant_id,
          pr.customer_id,
          pr.points_delta,
          desc,
          `POINT_REQUEST_${pr.id}`,
          user?.id || null,
        ]
      );

      const upd = await client.query(
        `UPDATE loyalty_point_requests
         SET status = 'APPROVED',
             reviewed_by_user_id = $1,
             reviewed_by_name = $2,
             review_notes = $3,
             reviewed_at = NOW()
         WHERE id = $4
         RETURNING *`,
        [user?.id || null, user?.name || null, reviewNotes, id]
      );

      return {
        updated: upd.rows[0],
        credited: true,
        customerId: pr.customer_id,
        points: Number(pr.points_delta),
        newBalance,
        reason: pr.reason,
      };
    });

    if (txOutcome.credited) {
      notifyLoyaltyCustomer(txOutcome.customerId, {
        title: `Recebeste +${txOutcome.points} pontos!`,
        body: `${txOutcome.reason}. Novo saldo: ${txOutcome.newBalance} pts.`,
        data: { type: 'POINT_REQUEST_APPROVED', points: txOutcome.points, balance: txOutcome.newBalance },
      }).catch(() => {});
    }

    return NextResponse.json(
      { request: txOutcome.updated, new_balance: txOutcome.newBalance },
      { status: 200 }
    );
  } catch (error: any) {
    if (error?.message === 'NOT_FOUND') {
      return NextResponse.json({ error: 'Solicitação não encontrada.' }, { status: 404 });
    }
    if (error?.message?.startsWith('ALREADY_REVIEWED:')) {
      return NextResponse.json(
        { error: 'Esta solicitação já foi analisada anteriormente.' },
        { status: 409 }
      );
    }
    if (error?.message === 'CUSTOMER_INACTIVE') {
      return NextResponse.json(
        { error: 'O cliente associado já não está ativo.' },
        { status: 400 }
      );
    }
    console.error('Erro em PATCH /api/loyalty/point-requests:', error);
    return NextResponse.json(
      {
        error: formatLoyaltyError(
          error,
          'Não foi possível processar a decisão da solicitação.',
          { request, adminRole: user?.role }
        ),
      },
      { status: 500 }
    );
  }
}
