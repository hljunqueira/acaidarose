import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getAuthUser, hasRole } from '@/lib/api/authGuard'
import { errorResponse } from '@/lib/api/response'
import { createTimelineEvent, listTimelineEvents } from '@/lib/repositories/siteConfigRepository'
import { recordAuditLog } from '@/lib/repositories/auditRepository'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const events = await listTimelineEvents()
    return NextResponse.json(
      { events },
      { status: 200, headers: { 'Cache-Control': 'no-store, max-age=0' } }
    )
  } catch (err: any) {
    return errorResponse(err?.message || 'Erro ao listar marcos da trajetória', 500)
  }
}

export async function POST(request: NextRequest) {
  const user = await getAuthUser(request)
  if (!hasRole(user, ['SUPER_ADMIN', 'FRANCHISOR_ADMIN'])) {
    return errorResponse('Acesso restrito à Franqueadora Master', 403)
  }

  try {
    const body = await request.json()
    const created = await createTimelineEvent(body)
    revalidatePath('/site/trajetoria')
    revalidatePath('/site')

    recordAuditLog({
      tenantId: user?.tenantId || '11111111-1111-1111-1111-111111111111',
      userId: user?.id,
      authorName: user?.name || user?.email || 'FRANCHISOR_ADMIN',
      userRole: user?.role,
      action: 'SITE_TIMELINE_CREATED',
      entity: 'site_timeline_events',
      entityId: created.id,
      message: `Marco criado na trajetória: ${created.periodLabel} - ${created.title}`,
      metadata: { periodLabel: created.periodLabel, title: created.title },
    }).catch(() => {})

    return NextResponse.json({ event: created }, { status: 201 })
  } catch (err: any) {
    return errorResponse(err?.message || 'Erro ao criar marco da trajetória', 400)
  }
}
