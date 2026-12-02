import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getAuthUser, hasRole } from '@/lib/api/authGuard'
import { errorResponse } from '@/lib/api/response'
import { resetSiteConfig } from '@/lib/repositories/siteConfigRepository'
import { recordAuditLog } from '@/lib/repositories/auditRepository'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  const user = await getAuthUser(request)
  if (!hasRole(user, ['SUPER_ADMIN', 'FRANCHISOR_ADMIN'])) {
    return errorResponse('Acesso restrito à Franqueadora Master', 403)
  }

  try {
    const actor = user?.email || user?.name || 'FRANCHISOR_ADMIN'
    const updated = await resetSiteConfig(actor)
    revalidatePath('/site')
    revalidatePath('/site/trajetoria')
    revalidatePath('/')

    recordAuditLog({
      tenantId: user?.tenantId || '11111111-1111-1111-1111-111111111111',
      userId: user?.id,
      authorName: user?.name || actor,
      userRole: user?.role,
      action: 'SITE_CONFIG_RESET',
      entity: 'site_settings',
      entityId: 'main',
      message: `Configuração padrão do site restaurada (v${updated.version})`,
      metadata: { version: updated.version },
    }).catch(() => {})

    return NextResponse.json(updated, { status: 200 })
  } catch (err: any) {
    return errorResponse(err?.message || 'Erro ao restaurar padrão do site', 500)
  }
}
