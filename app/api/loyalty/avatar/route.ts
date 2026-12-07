import { NextRequest, NextResponse } from 'next/server';
import { mkdir, unlink, writeFile } from 'fs/promises';
import path from 'path';
import { loyaltyRepository } from '@/lib/repositories/loyaltyRepository';
import { loyaltyAuth } from '@/lib/services/loyaltyAuth';
import { formatLoyaltyError } from '@/lib/services/loyaltyErrors';

export const dynamic = 'force-dynamic';

const MAX_AVATAR_BYTES = 3 * 1024 * 1024; // 3MB

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

function detectImageExtByMagicBytes(buf: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  // WebP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return 'webp';
  }
  return null;
}

function extractCustomerId(request: NextRequest): string | null {
  const authHeader = request.headers.get('authorization') || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  const payload = loyaltyAuth.verifyAccessToken(token);
  return payload?.customerId || null;
}

export async function POST(request: NextRequest) {
  try {
    const customerId = extractCustomerId(request);
    if (!customerId) {
      return NextResponse.json({ error: 'Sessão expirada ou não autorizada.' }, { status: 401 });
    }

    const existing = await loyaltyRepository.findCustomerById(customerId);
    if (!existing || existing.status !== 'ACTIVE') {
      return NextResponse.json({ error: 'Conta não encontrada.' }, { status: 404 });
    }

    const contentType = request.headers.get('content-type') || '';
    let buffer: Buffer | null = null;
    let ext = 'jpg';

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = (formData as any).get('file') as File | null;
      if (!file) {
        return NextResponse.json({ error: 'Nenhuma imagem enviada.' }, { status: 400 });
      }
      const mappedExt = MIME_TO_EXT[(file.type || '').toLowerCase()];
      if (!mappedExt) {
        return NextResponse.json(
          { error: 'Formato inválido. Usa JPG, PNG ou WebP.' },
          { status: 400 }
        );
      }
      ext = mappedExt;
      buffer = Buffer.from(await file.arrayBuffer());
    } else {
      const body = await request.json();
      const rawBase64 = String(body?.imageBase64 || '').trim();
      if (!rawBase64) {
        return NextResponse.json({ error: 'Imagem em base64 obrigatória.' }, { status: 400 });
      }

      let detectedMime = String(body?.mimeType || 'image/jpeg').toLowerCase();
      let cleanBase64 = rawBase64;
      const dataUrlMatch = rawBase64.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
      if (dataUrlMatch) {
        detectedMime = dataUrlMatch[1].toLowerCase();
        cleanBase64 = dataUrlMatch[2];
      }

      const mappedExt = MIME_TO_EXT[detectedMime];
      if (!mappedExt) {
        return NextResponse.json(
          { error: 'Formato inválido. Usa JPG, PNG ou WebP.' },
          { status: 400 }
        );
      }
      ext = mappedExt;
      buffer = Buffer.from(cleanBase64, 'base64');
    }

    if (!buffer || buffer.length === 0) {
      return NextResponse.json({ error: 'Ficheiro de imagem vazio.' }, { status: 400 });
    }
    if (buffer.length > MAX_AVATAR_BYTES) {
      return NextResponse.json(
        { error: 'A imagem excede o tamanho máximo de 3 MB.' },
        { status: 400 }
      );
    }

    const verifiedExt = detectImageExtByMagicBytes(buffer);
    if (!verifiedExt) {
      return NextResponse.json(
        { error: 'Ficheiro de imagem corrompido ou formato não suportado. Usa JPG, PNG ou WebP.' },
        { status: 400 }
      );
    }
    ext = verifiedExt;

    const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'avatars');
    await mkdir(uploadDir, { recursive: true });

    const filename = `${customerId}_${Date.now()}.${ext}`;
    const filePath = path.join(uploadDir, filename);
    await writeFile(filePath, buffer);

    // Remove avatar anterior do disco para evitar acumulação de ficheiros órfãos
    if (
      existing.avatar_url &&
      existing.avatar_url.startsWith('/uploads/avatars/') &&
      !existing.avatar_url.includes('..')
    ) {
      const oldName = path.basename(existing.avatar_url);
      if (oldName && oldName !== filename) {
        unlink(path.join(uploadDir, oldName)).catch(() => {});
      }
    }

    const avatarUrl = `/uploads/avatars/${filename}`;
    const [updated, referralsCount] = await Promise.all([
      loyaltyRepository.updateCustomerProfile(customerId, { avatar_url: avatarUrl }),
      loyaltyRepository.countCustomerReferrals(customerId),
    ]);

    const c = updated || existing;
    return NextResponse.json(
      {
        avatar_url: avatarUrl,
        customer: {
          id: c.id,
          username: c.username,
          phone: c.phone,
          name: c.name,
          email: c.email,
          nif: c.nif,
          birth_date: c.birth_date,
          points_balance: c.points_balance,
          referral_code: c.referral_code,
          avatar_url: c.avatar_url,
          tenant_id: c.tenant_id,
          referrals_count: referralsCount,
        },
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Erro em POST /api/loyalty/avatar:', error);
    return NextResponse.json(
      {
        error: formatLoyaltyError(
          error,
          'Não foi possível guardar a foto de perfil agora. Tenta novamente.',
          { request }
        ),
      },
      { status: 500 }
    );
  }
}
