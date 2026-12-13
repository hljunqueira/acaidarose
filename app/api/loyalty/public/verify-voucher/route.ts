import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db/postgres';
import { loyaltyRepository } from '@/lib/repositories/loyaltyRepository';
import { getActiveVacationNotice } from '@/lib/utils/storeVacation';

export const dynamic = 'force-dynamic';

// Rate limit em memória por IP (anti-enumeração: 15 req/min)
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 15;
const ipHits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = ipHits.get(ip);
  if (!entry || now > entry.resetAt) {
    ipHits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX) {
    return false;
  }
  entry.count += 1;
  return true;
}

/**
 * GET /api/loyalty/public/verify-voucher?code=ROSE-XXXXXX&tenantId=...
 * Valida o voucher no checkout QR Code (/menu) sem expor dados sensíveis (sem telefone/NIF/email/saldo).
 */
export async function GET(request: NextRequest) {
  const ip =
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown';

  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      { valid: false, reason: 'RATE_LIMIT', message: 'Muitas tentativas. Aguarda um minuto e tenta novamente.' },
      { status: 429 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const cleanCode = String(searchParams.get('code') || '').trim().toUpperCase();
    const tenantId = String(searchParams.get('tenantId') || '').trim();

    if (cleanCode.length < 4) {
      return NextResponse.json(
        { valid: false, reason: 'INVALID_FORMAT', message: 'Código de voucher incompleto.' },
        { status: 200 }
      );
    }

    if (tenantId) {
      const storesCfg = await loyaltyRepository.getEnabledStoresConfig();
      if ((storesCfg.disabled_tenant_ids || []).includes(tenantId)) {
        return NextResponse.json(
          { valid: false, reason: 'DISABLED', message: 'Esta loja não participa no programa de Cashback.' },
          { status: 200 }
        );
      }

      const tenantRes = await query(
        `SELECT name, opening_hours FROM tenants WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
        [tenantId]
      );
      const tenantRow = tenantRes.rows[0];
      const vacationNotice = getActiveVacationNotice(tenantRow?.opening_hours);
      if (vacationNotice) {
        return NextResponse.json(
          {
            valid: false,
            reason: 'STORE_VACATION',
            message: `Esta loja encontra-se em férias de ${vacationNotice.startFormatted} a ${vacationNotice.endFormatted}. O resgate de vouchers está temporariamente indisponível.`,
          },
          { status: 200 }
        );
      }
    }

    const res = await query(
      `SELECT v.id, v.status, v.expires_at,
              r.name AS reward_name, r.tenant_id AS reward_tenant_id,
              c.name AS customer_name
       FROM loyalty_vouchers v
       JOIN loyalty_rewards r ON r.id = v.reward_id
       JOIN loyalty_customers c ON c.id = v.customer_id
       WHERE UPPER(v.voucher_code) = $1
       LIMIT 1`,
      [cleanCode]
    );

    const voucher = res.rows[0];
    if (!voucher) {
      return NextResponse.json(
        { valid: false, reason: 'NOT_FOUND', message: 'Voucher não encontrado. Verifica o código na app.' },
        { status: 200 }
      );
    }

    if (voucher.status === 'REDEEMED') {
      return NextResponse.json(
        { valid: false, reason: 'REDEEMED', message: 'Este voucher já foi resgatado anteriormente.' },
        { status: 200 }
      );
    }

    if (voucher.status === 'EXPIRED' || voucher.status === 'REFUNDED' || new Date(voucher.expires_at) < new Date()) {
      return NextResponse.json(
        { valid: false, reason: 'EXPIRED', message: 'Este voucher expirou. Gera um novo na app Cashback.' },
        { status: 200 }
      );
    }

    if (voucher.status !== 'ACTIVE') {
      return NextResponse.json(
        { valid: false, reason: 'INACTIVE', message: 'Este voucher não está ativo.' },
        { status: 200 }
      );
    }

    if (tenantId && voucher.reward_tenant_id && voucher.reward_tenant_id !== tenantId) {
      return NextResponse.json(
        { valid: false, reason: 'WRONG_STORE', message: 'Este voucher é exclusivo de outra loja.' },
        { status: 200 }
      );
    }

    const firstName = String(voucher.customer_name || '').trim().split(/\s+/)[0] || '';
    return NextResponse.json(
      {
        valid: true,
        reward_name: voucher.reward_name,
        customer_first_name: firstName,
        expires_at: voucher.expires_at,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Erro em GET /api/loyalty/public/verify-voucher:', error);
    return NextResponse.json(
      { valid: false, reason: 'ERROR', message: 'Não foi possível validar o voucher agora.' },
      { status: 200 }
    );
  }
}
