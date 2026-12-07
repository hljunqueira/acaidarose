import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db/postgres';
import { getAuthUser, hasRole } from '@/lib/api/authGuard';

export const dynamic = 'force-dynamic';

export async function PATCH(request: NextRequest) {
  const user = await getAuthUser(request);
  if (!hasRole(user, ['SUPER_ADMIN', 'FRANCHISOR_ADMIN'])) {
    return NextResponse.json({ error: 'Acesso restrito à Franqueadora.' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const id = String(body?.id || '').trim();
    if (!id) {
      return NextResponse.json({ error: 'ID do lançamento é obrigatório.' }, { status: 400 });
    }

    const action = String(body?.action || 'SETTLE').toUpperCase();

    if (action === 'UPDATE_COST') {
      const parsedCost = Number(String(body?.cost_amount ?? '').replace(',', '.'));
      if (!Number.isFinite(parsedCost) || parsedCost <= 0) {
        return NextResponse.json(
          { error: 'Indica um valor de compensação (€) maior que 0.' },
          { status: 400 }
        );
      }
      const rounded = Math.round(parsedCost * 100) / 100;
      const res = await query(
        `UPDATE loyalty_clearing_settlements
         SET cost_amount = $1,
             status = CASE WHEN status = 'NEEDS_COST_REVIEW' THEN 'PENDING' ELSE status END
         WHERE id = $2
         RETURNING *`,
        [rounded, id]
      );
      if (!res.rows[0]) {
        return NextResponse.json({ error: 'Lançamento não encontrado.' }, { status: 404 });
      }
      return NextResponse.json({ settlement: res.rows[0] }, { status: 200 });
    }

    // Ação SETTLE: permite definir o custo no mesmo passo se ainda estiver em NEEDS_COST_REVIEW
    let explicitCost: number | null = null;
    if (body?.cost_amount !== undefined && body?.cost_amount !== null && String(body.cost_amount).trim() !== '') {
      const parsedCost = Number(String(body.cost_amount).replace(',', '.'));
      if (!Number.isFinite(parsedCost) || parsedCost < 0) {
        return NextResponse.json({ error: 'Valor de compensação (€) inválido.' }, { status: 400 });
      }
      explicitCost = Math.round(parsedCost * 100) / 100;
    }

    const res = await query(
      `UPDATE loyalty_clearing_settlements
       SET cost_amount = COALESCE($2, cost_amount),
           status = 'SETTLED_IN_ROYALTIES',
           settled_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [id, explicitCost]
    );

    if (!res.rows[0]) {
      return NextResponse.json({ error: 'Lançamento não encontrado.' }, { status: 404 });
    }

    return NextResponse.json({ settlement: res.rows[0] }, { status: 200 });
  } catch (error: any) {
    console.error('Erro em PATCH /api/loyalty/admin/clearing:', error);
    return NextResponse.json(
      { error: error?.message || 'Erro ao liquidar compensação.' },
      { status: 500 }
    );
  }
}
