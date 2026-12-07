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

    const { searchParams } = new URL(request.url);
    const parsedLimit = parseInt(searchParams.get('limit') || '20', 10);
    const parsedOffset = parseInt(searchParams.get('offset') || '0', 10);
    const limit = Math.min(100, Math.max(1, Number.isFinite(parsedLimit) ? parsedLimit : 20));
    const offset = Math.max(0, Number.isFinite(parsedOffset) ? parsedOffset : 0);

    const customer = await loyaltyRepository.findCustomerById(payload.customerId);
    if (!customer || customer.status !== 'ACTIVE') {
      return NextResponse.json(
        { error: 'Conta inativa ou não encontrada.' },
        { status: 401 }
      );
    }

    const transactions = await loyaltyRepository.listCustomerTransactions(
      payload.customerId,
      limit,
      offset
    );

    return NextResponse.json(
      {
        balance: customer.points_balance ?? 0,
        transactions,
      },
      { status: 200, headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (error: any) {
    console.error('Erro em /api/loyalty/transactions:', error);
    return NextResponse.json(
      {
        error: formatLoyaltyError(
          error,
          'Não foi possível carregar o teu extrato agora. Tenta novamente.',
          { request }
        ),
      },
      { status: 500 }
    );
  }
}
