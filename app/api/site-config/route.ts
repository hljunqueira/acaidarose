import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getAuthUser, hasRole } from '@/lib/api/authGuard'
import { errorResponse } from '@/lib/api/response'
import { getSiteBundle, saveSiteConfig } from '@/lib/repositories/siteConfigRepository'
import { recordAuditLog } from '@/lib/repositories/auditRepository'

export const dynamic = 'force-dynamic'

const NO_CACHE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
  'CDN-Cache-Control': 'no-store',
  'Cloudflare-CDN-Cache-Control': 'no-store',
  Pragma: 'no-cache',
  Expires: '0',
}

export async function GET() {
  try {
    const bundle = await getSiteBundle()
    return NextResponse.json(bundle, {
      status: 200,
      headers: NO_CACHE_HEADERS,
    })
  } catch (err: any) {
    return errorResponse(err?.message || 'Erro ao carregar configuração do site', 500)
  }
}

export async function PUT(request: NextRequest) {
  const user = await getAuthUser(request)
  if (!hasRole(user, ['SUPER_ADMIN', 'FRANCHISOR_ADMIN'])) {
    return errorResponse('Apenas a Franqueadora Master pode alterar o site institucional', 403)
  }

  try {
    const body = await request.json()
    const nextConfig = body?.config || body
    const actor = user?.email || user?.name || 'FRANCHISOR_ADMIN'
    const updated = await saveSiteConfig(nextConfig, actor)

    revalidatePath('/site')
    revalidatePath('/site/trajetoria')
    revalidatePath('/')

    recordAuditLog({
      tenantId: user?.tenantId || '11111111-1111-1111-1111-111111111111',
      userId: user?.id,
      authorName: user?.name || actor,
      userRole: user?.role,
      action: 'SITE_CONFIG_UPDATED',
      entity: 'site_settings',
      entityId: 'main',
      message: `Configuração do site publicada (v${updated.version})`,
      metadata: { version: updated.version },
    }).catch(() => {})

    return NextResponse.json(updated, { status: 200, headers: NO_CACHE_HEADERS })
  } catch (err: any) {
    return errorResponse(err?.message || 'Erro ao salvar configuração do site', 500)
  }
}
