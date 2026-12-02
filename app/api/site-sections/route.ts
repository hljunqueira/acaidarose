import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getAuthUser, hasRole } from '@/lib/api/authGuard'
import { errorResponse } from '@/lib/api/response'
import { createSiteSection, listSiteSections } from '@/lib/repositories/siteConfigRepository'
import { recordAuditLog } from '@/lib/repositories/auditRepository'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const sections = await listSiteSections()
    return NextResponse.json(
      { sections },
      { status: 200, headers: { 'Cache-Control': 'no-store, max-age=0' } }
    )
  } catch (err: any) {
    return errorResponse(err?.message || 'Erro ao listar seções', 500)
  }
}

export async function POST(request: NextRequest) {
  const user = await getAuthUser(request)
  if (!hasRole(user, ['SUPER_ADMIN', 'FRANCHISOR_ADMIN'])) {
    return errorResponse('Acesso restrito à Franqueadora Master', 403)
  }

  try {
    const body = await request.json()
    const created = await createSiteSection(body)
    revalidatePath('/site')
    revalidatePath('/')

    recordAuditLog({
      tenantId: user?.tenantId || '11111111-1111-1111-1111-111111111111',
      userId: user?.id,
      authorName: user?.name || user?.email || 'FRANCHISOR_ADMIN',
      userRole: user?.role,
      action: 'SITE_SECTION_CREATED',
      entity: 'site_sections',
      entityId: created.id,
      message: `Seção personalizada criada: ${created.title}`,
      metadata: { title: created.title, layoutType: created.layoutType },
    }).catch(() => {})

    return NextResponse.json({ section: created }, { status: 201 })
  } catch (err: any) {
    return errorResponse(err?.message || 'Erro ao criar seção personalizada', 400)
  }
}
