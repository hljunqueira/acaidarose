import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getAuthUser, hasRole } from '@/lib/api/authGuard'
import { errorResponse } from '@/lib/api/response'
import { deleteTimelineEvent, updateTimelineEvent } from '@/lib/repositories/siteConfigRepository'
import { recordAuditLog } from '@/lib/repositories/auditRepository'

export const dynamic = 'force-dynamic'

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser(request)
  if (!hasRole(user, ['SUPER_ADMIN', 'FRANCHISOR_ADMIN'])) {
    return errorResponse('Acesso restrito à Franqueadora Master', 403)
  }

  try {
    const { id } = await params
    const body = await request.json()
    const updated = await updateTimelineEvent(id, body)
    revalidatePath('/site/trajetoria')
    revalidatePath('/site')

    recordAuditLog({
      tenantId: user?.tenantId || '11111111-1111-1111-1111-111111111111',
      userId: user?.id,
      authorName: user?.name || user?.email || 'FRANCHISOR_ADMIN',
      userRole: user?.role,
      action: 'SITE_TIMELINE_UPDATED',
      entity: 'site_timeline_events',
      entityId: id,
      message: `Marco atualizado na trajetória: ${updated.periodLabel} - ${updated.title}`,
      metadata: { periodLabel: updated.periodLabel, title: updated.title },
    }).catch(() => {})

    return NextResponse.json({ event: updated }, { status: 200 })
  } catch (err: any) {
    return errorResponse(err?.message || 'Erro ao atualizar marco da trajetória', 400)
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser(request)
  if (!hasRole(user, ['SUPER_ADMIN', 'FRANCHISOR_ADMIN'])) {
    return errorResponse('Acesso restrito à Franqueadora Master', 403)
  }

  try {
    const { id } = await params
    await deleteTimelineEvent(id)
    revalidatePath('/site/trajetoria')
    revalidatePath('/site')

    recordAuditLog({
      tenantId: user?.tenantId || '11111111-1111-1111-1111-111111111111',
      userId: user?.id,
      authorName: user?.name || user?.email || 'FRANCHISOR_ADMIN',
      userRole: user?.role,
      action: 'SITE_TIMELINE_DELETED',
      entity: 'site_timeline_events',
      entityId: id,
      message: `Marco excluído da trajetória (${id})`,
    }).catch(() => {})

    return NextResponse.json({ success: true }, { status: 200 })
  } catch (err: any) {
    return errorResponse(err?.message || 'Erro ao excluir marco da trajetória', 400)
  }
}
