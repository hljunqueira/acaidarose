import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getAuthUser, hasRole } from '@/lib/api/authGuard'
import { errorResponse } from '@/lib/api/response'
import { deleteSiteSection, updateSiteSection } from '@/lib/repositories/siteConfigRepository'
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
    const updated = await updateSiteSection(id, body)
    revalidatePath('/site')
    revalidatePath('/')

    recordAuditLog({
      tenantId: user?.tenantId || '11111111-1111-1111-1111-111111111111',
      userId: user?.id,
      authorName: user?.name || user?.email || 'FRANCHISOR_ADMIN',
      userRole: user?.role,
      action: 'SITE_SECTION_UPDATED',
      entity: 'site_sections',
      entityId: id,
      message: `Seção personalizada atualizada: ${updated.title}`,
      metadata: { title: updated.title, isActive: updated.isActive },
    }).catch(() => {})

    return NextResponse.json({ section: updated }, { status: 200 })
  } catch (err: any) {
    return errorResponse(err?.message || 'Erro ao atualizar seção', 400)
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
    await deleteSiteSection(id)
    revalidatePath('/site')
    revalidatePath('/')

    recordAuditLog({
      tenantId: user?.tenantId || '11111111-1111-1111-1111-111111111111',
      userId: user?.id,
      authorName: user?.name || user?.email || 'FRANCHISOR_ADMIN',
      userRole: user?.role,
      action: 'SITE_SECTION_DELETED',
      entity: 'site_sections',
      entityId: id,
      message: `Seção personalizada excluída (${id})`,
    }).catch(() => {})

    return NextResponse.json({ success: true }, { status: 200 })
  } catch (err: any) {
    return errorResponse(err?.message || 'Erro ao excluir seção', 400)
  }
}
