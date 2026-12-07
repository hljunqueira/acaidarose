import { NextRequest, NextResponse } from 'next/server';
import { loyaltyRepository } from '@/lib/repositories/loyaltyRepository';
import { loyaltyAuth } from '@/lib/services/loyaltyAuth';
import { formatLoyaltyError } from '@/lib/services/loyaltyErrors';
import { checkRateLimit } from '@/lib/services/rateLimit';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const rl = checkRateLimit(request, 'loyalty_register', 6, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Demasiadas tentativas de registo. Tenta novamente em ${rl.retryAfterSeconds}s.` },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }

  let attemptedUsername = '';
  try {
    const body = await request.json();
    const { phone, name, password, username, nif, referral_code, tenant_id } = body;
    attemptedUsername = String(username || '').trim();

    if (!phone || !name || !password) {
      return NextResponse.json(
        { error: 'Telemóvel, nome e palavra-passe (ou PIN) são obrigatórios.' },
        { status: 400 }
      );
    }

    const cleanPhone = String(phone).trim();
    const cleanName = String(name).trim();
    const cleanPass = String(password).trim();

    if (cleanName.length < 2) {
      return NextResponse.json(
        { error: 'Indica um nome válido.' },
        { status: 400 }
      );
    }

    if (cleanPass.length < 4) {
      return NextResponse.json(
        { error: 'A palavra-passe deve ter pelo menos 4 caracteres.' },
        { status: 400 }
      );
    }

    // Valida se o telemóvel já está registrado
    const existing = await loyaltyRepository.findCustomerByLogin(cleanPhone);
    if (existing) {
      return NextResponse.json(
        { error: 'Este número de telemóvel já se encontra registado. Inicia sessão.' },
        { status: 409 }
      );
    }

    if (username) {
      const cleanUser = String(username).replace(/^@+/, '').trim().toLowerCase();
      if (!/^[a-z0-9._]{3,30}$/.test(cleanUser)) {
        return NextResponse.json(
          { error: 'O @username deve ter entre 3 e 30 caracteres (letras, números, ponto ou _).' },
          { status: 400 }
        );
      }
      const available = await loyaltyRepository.isUsernameAvailable(cleanUser);
      if (!available) {
        return NextResponse.json(
          { error: 'Este nome de utilizador (@username) já se encontra em uso.' },
          { status: 409 }
        );
      }
    }

    if (nif !== undefined && nif !== null && String(nif).trim() !== '') {
      const cleanNif = String(nif).replace(/\s+/g, '').trim();
      if (!/^\d{9}$/.test(cleanNif)) {
        return NextResponse.json(
          { error: 'NIF inválido. Deve conter 9 dígitos.' },
          { status: 400 }
        );
      }
    }

    const passwordHash = loyaltyAuth.hashPassword(cleanPass);

    const customer = await loyaltyRepository.createCustomer({
      phone: cleanPhone,
      name: cleanName,
      password_hash: passwordHash,
      username: username ? String(username).trim() : undefined,
      nif: nif ? String(nif).trim() : undefined,
      tenant_id,
      referral_code_used: referral_code ? String(referral_code).trim() : undefined,
    });

    const accessToken = loyaltyAuth.generateAccessToken(
      customer.id,
      customer.username,
      customer.phone,
      customer.tenant_id
    );
    const refreshToken = loyaltyAuth.generateRefreshToken(customer.id);
    await loyaltyRepository.updateRefreshTokenHash(
      customer.id,
      loyaltyAuth.hashRefreshToken(refreshToken)
    );

    return NextResponse.json(
      {
        customer: {
          id: customer.id,
          username: customer.username,
          phone: customer.phone,
          name: customer.name,
          email: customer.email,
          nif: customer.nif,
          birth_date: customer.birth_date,
          points_balance: customer.points_balance,
          referral_code: customer.referral_code,
          avatar_url: customer.avatar_url,
          tenant_id: customer.tenant_id,
        },
        accessToken,
        refreshToken,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Erro em /api/loyalty/auth/register:', error);
    return NextResponse.json(
      {
        error: formatLoyaltyError(
          error,
          'Não foi possível concluir o teu registo agora. Tenta novamente em instantes.',
          { request, loginIdentifier: attemptedUsername }
        ),
      },
      { status: 500 }
    );
  }
}
