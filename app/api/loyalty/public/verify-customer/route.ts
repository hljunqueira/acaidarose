import { NextRequest, NextResponse } from 'next/server';
import { loyaltyRepository } from '@/lib/repositories/loyaltyRepository';

export const dynamic = 'force-dynamic';

// Rate limit simples em memória por IP (anti-enumeração: 20 req/min)
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 20;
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
 * GET /api/loyalty/public/verify-customer?q=@username&tenantId=...
 * Validação pública e mínima para o checkout QR Code (/menu).
 * Devolve APENAS { found, first_name } — zero vazamento de saldo, telemóvel, email ou ID.
 */
export async function GET(request: NextRequest) {
  const ip =
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown';

  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      { error: 'Muitas tentativas. Aguarda um minuto e tenta novamente.' },
      { status: 429 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const rawQ = String(searchParams.get('q') || '').trim();
    const tenantId = String(searchParams.get('tenantId') || '').trim();

    if (tenantId) {
      const storesCfg = await loyaltyRepository.getEnabledStoresConfig();
      if ((storesCfg.disabled_tenant_ids || []).includes(tenantId)) {
        return NextResponse.json({ found: false, disabled: true }, { status: 200 });
      }
    }

    const digits = rawQ.replace(/\D/g, '');
    const isPhoneQuery = digits.length >= 9 && !rawQ.startsWith('@');
    const cleanUsername = rawQ.replace(/^@+/, '').trim();

    if (!isPhoneQuery && cleanUsername.length < 3) {
      return NextResponse.json({ found: false }, { status: 200 });
    }

    const lookupValue = isPhoneQuery ? rawQ : `@${cleanUsername}`;
    const customer = await loyaltyRepository.findCustomerByLogin(lookupValue);

    if (!customer) {
      return NextResponse.json({ found: false }, { status: 200 });
    }

    const firstName = String(customer.name || '').trim().split(/\s+/)[0] || '';
    return NextResponse.json(
      {
        found: true,
        first_name: firstName,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Erro em GET /api/loyalty/public/verify-customer:', error);
    return NextResponse.json({ found: false }, { status: 200 });
  }
}
