import { NextRequest, NextResponse } from 'next/server';
import { loyaltyRepository } from '@/lib/repositories/loyaltyRepository';
import { loyaltyAuth } from '@/lib/services/loyaltyAuth';
import { formatLoyaltyError } from '@/lib/services/loyaltyErrors';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();

    const payload = loyaltyAuth.verifyAccessToken(token);
    if (!payload) {
      return NextResponse.json(
        { error: 'Sessão expirada ou não autorizada.' },
        { status: 401 }
      );
    }

    const customer = await loyaltyRepository.findCustomerById(payload.customerId);
    if (!customer || customer.status !== 'ACTIVE') {
      return NextResponse.json(
        { error: 'Conta inativa ou não encontrada.' },
        { status: 401 }
      );
    }

    const vouchers = await loyaltyRepository.listCustomerVouchers(payload.customerId);

    return NextResponse.json(
      { vouchers },
      { status: 200, headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (error: any) {
    console.error('Erro em /api/loyalty/vouchers:', error);
    return NextResponse.json(
      {
        error: formatLoyaltyError(
          error,
          'Não foi possível carregar os teus vouchers agora. Tenta novamente.',
          { request }
        ),
      },
      { status: 500 }
    );
  }
}
