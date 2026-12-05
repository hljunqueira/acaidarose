import { NextRequest, NextResponse } from 'next/server';
import { loyaltyRepository } from '@/lib/repositories/loyaltyRepository';
import { loyaltyAuth } from '@/lib/services/loyaltyAuth';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    const payload = loyaltyAuth.verifyAccessToken(token);

    if (!payload) {
      return NextResponse.json({ success: true }, { status: 200 });
    }

    let revokeRefresh = true;
    try {
      const body = await request.json();
      if (body && body.revokeRefresh === false) {
        revokeRefresh = false;
      }
    } catch {
      // corpo opcional
    }

    await loyaltyRepository.updateCustomerPushToken(payload.customerId, null, null);
    if (revokeRefresh) {
      await loyaltyRepository.updateRefreshTokenHash(payload.customerId, null);
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: any) {
    console.error('Erro em POST /api/loyalty/auth/logout:', error);
    return NextResponse.json({ success: true }, { status: 200 });
  }
}
