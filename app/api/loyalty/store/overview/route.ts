import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db/postgres';
import { getAuthUser, getAuthorizedTenantId, hasRole } from '@/lib/api/authGuard';
import { formatLoyaltyError } from '@/lib/services/loyaltyErrors';

export const dynamic = 'force-dynamic';

/**
 * GET /api/loyalty/store/overview
 * Painel de Cashback isolado estritamente à loja do utilizador (TENANT_ADMIN).
 * Ex.: Aveiro vê apenas os movimentos, solicitações e compensações B2B de Aveiro.
 */
export async function GET(request: NextRequest) {
  const user = await getAuthUser(request);
  if (!hasRole(user, ['SUPER_ADMIN', 'FRANCHISOR_ADMIN', 'TENANT_ADMIN'])) {
    return NextResponse.json({ error: 'Acesso não autorizado.' }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const requestedTenantId = searchParams.get('tenantId');
    const tenantId = getAuthorizedTenantId(user, requestedTenantId);

    if (!tenantId) {
      return NextResponse.json(
        { error: 'Nenhuma loja vinculada a esta sessão.' },
        { status: 403 }
      );
    }

    const [tenantRes, statsRes, requestsRes, transactionsRes, clearingRes] = await Promise.all([
      query(`SELECT id, name, city FROM tenants WHERE id = $1 LIMIT 1`, [tenantId]),
      query(
        `SELECT
           (SELECT COALESCE(SUM(points), 0)::int FROM loyalty_transactions WHERE tenant_id = $1 AND type = 'CREDIT' AND status = 'APPROVED') AS total_points_issued,
           (SELECT COALESCE(SUM(remaining_points), 0)::int FROM loyalty_transactions WHERE tenant_id = $1 AND type = 'CREDIT' AND status = 'APPROVED') AS unspent_points_liability,
           (SELECT COUNT(*)::int FROM loyalty_point_requests WHERE tenant_id = $1 AND status = 'PENDING') AS pending_requests_count,
           (SELECT COALESCE(SUM(cost_amount), 0)::float FROM loyalty_clearing_settlements WHERE redeeming_tenant_id = $1 AND status = 'PENDING') AS receivable_clearing_eur,
           (SELECT COALESCE(SUM(cost_amount), 0)::float FROM loyalty_clearing_settlements WHERE issuing_tenant_id = $1 AND status = 'PENDING') AS payable_clearing_eur`,
        [tenantId]
      ),
      query(
        `SELECT pr.*,
                c.name AS customer_name,
                c.username AS customer_username,
                c.phone AS customer_phone
         FROM loyalty_point_requests pr
         JOIN loyalty_customers c ON c.id = pr.customer_id
         WHERE pr.tenant_id = $1
         ORDER BY
           CASE pr.status WHEN 'PENDING' THEN 0 ELSE 1 END ASC,
           pr.created_at DESC
         LIMIT 100`,
        [tenantId]
      ),
      query(
        `SELECT t.id, t.type, t.points, t.remaining_points, t.funding_source,
                t.description, t.order_id, t.status, t.created_at,
                c.name AS customer_name, c.username AS customer_username
         FROM loyalty_transactions t
         JOIN loyalty_customers c ON c.id = t.customer_id
         WHERE t.tenant_id = $1
         ORDER BY t.created_at DESC
         LIMIT 100`,
        [tenantId]
      ),
      query(
        `SELECT s.id, s.issuing_tenant_id, s.redeeming_tenant_id, s.points_covered,
                s.cost_amount, s.status, s.settled_at, s.created_at,
                v.voucher_code,
                r.name AS reward_name,
                it.name AS issuing_tenant_name,
                rt.name AS redeeming_tenant_name
         FROM loyalty_clearing_settlements s
         JOIN loyalty_vouchers v ON v.id = s.voucher_id
         LEFT JOIN loyalty_rewards r ON r.id = v.reward_id
         LEFT JOIN tenants it ON it.id = s.issuing_tenant_id
         LEFT JOIN tenants rt ON rt.id = s.redeeming_tenant_id
         WHERE s.issuing_tenant_id = $1 OR s.redeeming_tenant_id = $1
         ORDER BY
           CASE s.status WHEN 'NEEDS_COST_REVIEW' THEN 0 WHEN 'PENDING' THEN 1 ELSE 2 END ASC,
           s.created_at DESC
         LIMIT 100`,
        [tenantId]
      ),
    ]);

    return NextResponse.json(
      {
        tenant: tenantRes.rows[0] || { id: tenantId, name: '', city: null },
        stats: statsRes.rows[0] || {
          total_points_issued: 0,
          unspent_points_liability: 0,
          pending_requests_count: 0,
          receivable_clearing_eur: 0,
          payable_clearing_eur: 0,
        },
        requests: requestsRes.rows || [],
        transactions: transactionsRes.rows || [],
        clearing: clearingRes.rows || [],
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Erro em GET /api/loyalty/store/overview:', error);
    return NextResponse.json(
      {
        error: formatLoyaltyError(
          error,
          'Não foi possível carregar o painel de cashback da loja.',
          { request, adminRole: user?.role }
        ),
      },
      { status: 500 }
    );
  }
}
