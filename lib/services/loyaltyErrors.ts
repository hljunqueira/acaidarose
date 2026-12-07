import { NextRequest } from 'next/server';
import { loyaltyAuth } from '@/lib/services/loyaltyAuth';

const SUPERADMIN_LOYALTY_HANDLES = new Set(['@hljunqueira', 'hljunqueira']);

export function isSuperAdminLoyaltyContext(
  request?: NextRequest | null,
  loginIdentifier?: string | null,
  adminRole?: string | null
): boolean {
  if (adminRole === 'SUPER_ADMIN') {
    return true;
  }

  const cleanLogin = String(loginIdentifier || '').trim().toLowerCase();
  if (cleanLogin && SUPERADMIN_LOYALTY_HANDLES.has(cleanLogin)) {
    return true;
  }

  if (!request) return false;

  // Verifica token de cliente loyalty (Henrique @hljunqueira)
  const authHeader = request.headers.get('authorization') || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (token) {
    const payload = loyaltyAuth.verifyAccessToken(token);
    const uname = String(payload?.username || '').trim().toLowerCase();
    if (uname && SUPERADMIN_LOYALTY_HANDLES.has(uname)) {
      return true;
    }
  }

  // Fallback header admin em rotas administrativas
  const headerRole = (request.headers.get('x-user-role') || '').trim().toUpperCase();
  if (headerRole === 'SUPER_ADMIN') {
    return true;
  }

  return false;
}

/**
 * Retorna mensagem amigável em PT-PT para clientes comuns e o erro técnico
 * detalhado exclusivamente para o Super Admin (Henrique / @hljunqueira).
 */
export function formatLoyaltyError(
  error: any,
  friendlyMessage: string,
  options?: {
    request?: NextRequest | null;
    loginIdentifier?: string | null;
    adminRole?: string | null;
  }
): string {
  const showTechnical = isSuperAdminLoyaltyContext(
    options?.request,
    options?.loginIdentifier,
    options?.adminRole
  );
  if (showTechnical) {
    const tech = error?.message || String(error || 'Erro desconhecido');
    return `[TI] ${tech}`;
  }
  return friendlyMessage;
}
