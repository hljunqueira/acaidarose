import { query } from '@/lib/db/postgres'
import { AVEIRO_HQ_ID } from '@/lib/repositories/tenantsRepository'
import { recordAuditLog } from '@/lib/repositories/auditRepository'
import { v4 as uuidv4 } from 'uuid'

import { HighlightItem } from '@/types/highlights'
export type { HighlightItem }

let bannerColumnsEnsured = false

async function ensureBannerColumns() {
  if (bannerColumnsEnsured) return
  try {
    await query(`ALTER TABLE store_stories ADD COLUMN IF NOT EXISTS mobile_thumbnail_url TEXT NULL`)
    await query(`ALTER TABLE store_stories ADD COLUMN IF NOT EXISTS mobile_video_url TEXT NULL`)
    await query(`ALTER TABLE store_stories ADD COLUMN IF NOT EXISTS display_mode VARCHAR(20) NOT NULL DEFAULT 'CARD'`)
    await query(`ALTER TABLE store_stories ADD COLUMN IF NOT EXISTS linked_product_id UUID NULL`)
    bannerColumnsEnsured = true
  } catch (err) {
    console.error('Erro ao garantir colunas mobile em store_stories:', err)
  }
}

export async function getHighlightsByTenant(tenantId: string = AVEIRO_HQ_ID): Promise<HighlightItem[]> {
  try {
    await ensureBannerColumns()
    const res = await query(
      `SELECT s.id, s.tenant_id, s.linked_product_id, s.title, s.title_en, s.title_es, s.subtitle, s.subtitle_en, s.subtitle_es, s.video_url, s.thumbnail_url, s.mobile_thumbnail_url, s.mobile_video_url, s.display_mode, s.badge_text, s.badge_text_en, s.badge_text_es, s.badge_color, COALESCE(pc.preco_base, s.price) AS price, s.display_order, s.active, s.available_hours
       FROM store_stories s
       LEFT JOIN product_containers pc ON pc.id::text = s.linked_product_id::text AND pc.deleted_at IS NULL
       WHERE s.tenant_id = $1 AND s.deleted_at IS NULL AND s.active = true
       ORDER BY s.display_order ASC, s.created_at ASC`,
      [tenantId]
    )

    if (!res.rows || res.rows.length === 0) {
      return []
    }

    return res.rows.map((r: any) => ({
      id: r.id,
      tenantId: r.tenant_id,
      linkedProductId: r.linked_product_id || null,
      title: r.title,
      titleEn: r.title_en || null,
      titleEs: r.title_es || null,
      subtitle: r.subtitle || '',
      subtitleEn: r.subtitle_en || null,
      subtitleEs: r.subtitle_es || null,
      badgeLabel: r.badge_text || 'DESTAQUE',
      badgeLabelEn: r.badge_text_en || null,
      badgeLabelEs: r.badge_text_es || null,
      badgeColor: r.badge_color || 'bg-pink-600',
      price: Number(r.price) || 0,
      imageUrl: r.thumbnail_url || '',
      videoUrl: r.video_url || undefined,
      mobileImageUrl: r.mobile_thumbnail_url || null,
      mobileVideoUrl: r.mobile_video_url || null,
      displayMode: r.display_mode === 'BANNER' ? 'BANNER' : 'CARD',
      mediaType: r.video_url ? 'VIDEO' : 'IMAGE',
      active: r.active !== false,
      displayOrder: Number(r.display_order) || 0,
      availableHours: r.available_hours || null,
    }))
  } catch (err) {
    console.error('Erro ao consultar destaques da loja:', err)
    return []
  }
}

export async function getAllHighlightsAdmin(tenantId: string = AVEIRO_HQ_ID): Promise<HighlightItem[]> {
  try {
    await ensureBannerColumns()
    const res = await query(
      `SELECT s.id, s.tenant_id, s.linked_product_id, s.title, s.title_en, s.title_es, s.subtitle, s.subtitle_en, s.subtitle_es, s.video_url, s.thumbnail_url, s.mobile_thumbnail_url, s.mobile_video_url, s.display_mode, s.badge_text, s.badge_text_en, s.badge_text_es, s.badge_color, COALESCE(pc.preco_base, s.price) AS price, s.display_order, s.active, s.available_hours
       FROM store_stories s
       LEFT JOIN product_containers pc ON pc.id::text = s.linked_product_id::text AND pc.deleted_at IS NULL
       WHERE s.tenant_id = $1 AND s.deleted_at IS NULL
       ORDER BY s.display_order ASC, s.created_at ASC`,
      [tenantId]
    )

    if (!res.rows || res.rows.length === 0) {
      return []
    }

    return res.rows.map((r: any) => ({
      id: r.id,
      tenantId: r.tenant_id,
      linkedProductId: r.linked_product_id || null,
      title: r.title,
      titleEn: r.title_en || null,
      titleEs: r.title_es || null,
      subtitle: r.subtitle || '',
      subtitleEn: r.subtitle_en || null,
      subtitleEs: r.subtitle_es || null,
      badgeLabel: r.badge_text || 'DESTAQUE',
      badgeLabelEn: r.badge_text_en || null,
      badgeLabelEs: r.badge_text_es || null,
      badgeColor: r.badge_color || 'bg-pink-600',
      price: Number(r.price) || 0,
      imageUrl: r.thumbnail_url || '',
      videoUrl: r.video_url || undefined,
      mobileImageUrl: r.mobile_thumbnail_url || null,
      mobileVideoUrl: r.mobile_video_url || null,
      displayMode: r.display_mode === 'BANNER' ? 'BANNER' : 'CARD',
      mediaType: r.video_url ? 'VIDEO' : 'IMAGE',
      active: r.active !== false,
      displayOrder: Number(r.display_order) || 0,
      availableHours: r.available_hours || null,
    }))
  } catch (err) {
    console.error('Erro ao consultar destaques admin:', err)
    return []
  }
}

export async function createHighlightItem(tenantId: string, item: Partial<HighlightItem>): Promise<HighlightItem> {
  await ensureBannerColumns()
  const id = item.id && item.id.length === 36 ? item.id : uuidv4()
  const title = item.title || 'Novo Destaque'
  const titleEn = item.titleEn || null
  const titleEs = item.titleEs || null
  const subtitle = item.subtitle || ''
  const subtitleEn = item.subtitleEn || null
  const subtitleEs = item.subtitleEs || null
  const badgeLabel = item.badgeLabel || 'DESTAQUE'
  const badgeLabelEn = item.badgeLabelEn || null
  const badgeLabelEs = item.badgeLabelEs || null
  const badgeColor = item.badgeColor || 'bg-pink-600'
  const price = Number(item.price) || 0
  const imageUrl = item.imageUrl || null
  const videoUrl = item.videoUrl || null
  const mobileImageUrl = item.mobileImageUrl || null
  const mobileVideoUrl = item.mobileVideoUrl || null
  const displayMode = item.displayMode === 'BANNER' ? 'BANNER' : 'CARD'
  const displayOrder = Number(item.displayOrder) || 1
  const active = item.active !== false
  const availableHours = item.availableHours ? (typeof item.availableHours === 'string' ? item.availableHours : JSON.stringify(item.availableHours)) : null
  const linkedProductId = item.linkedProductId || null

  const res = await query(
    `INSERT INTO store_stories (id, tenant_id, linked_product_id, title, title_en, title_es, subtitle, subtitle_en, subtitle_es, badge_text, badge_text_en, badge_text_es, badge_color, price, thumbnail_url, video_url, mobile_thumbnail_url, mobile_video_url, display_mode, display_order, active, available_hours)
     VALUES ($1, $2, $3::uuid, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22)
     RETURNING *`,
    [id, tenantId, linkedProductId, title, titleEn, titleEs, subtitle, subtitleEn, subtitleEs, badgeLabel, badgeLabelEn, badgeLabelEs, badgeColor, price, imageUrl, videoUrl, mobileImageUrl, mobileVideoUrl, displayMode, displayOrder, active, availableHours]
  )

  await recordAuditLog({
    tenantId,
    action: 'HIGHLIGHT_CREATED',
    entity: 'store_stories',
    entityId: id,
    message: `Novo destaque criado: "${title}"`,
    metadata: { title, price, badgeLabel, active, displayMode, linkedProductId },
  })

  const r = res.rows[0]
  return {
    id: r.id,
    tenantId: r.tenant_id,
    linkedProductId: r.linked_product_id || null,
    title: r.title,
    titleEn: r.title_en || null,
    titleEs: r.title_es || null,
    subtitle: r.subtitle,
    subtitleEn: r.subtitle_en || null,
    subtitleEs: r.subtitle_es || null,
    badgeLabel: r.badge_text,
    badgeLabelEn: r.badge_text_en || null,
    badgeLabelEs: r.badge_text_es || null,
    badgeColor: r.badge_color,
    price: Number(r.price) || 0,
    imageUrl: r.thumbnail_url,
    videoUrl: r.video_url || undefined,
    mobileImageUrl: r.mobile_thumbnail_url || null,
    mobileVideoUrl: r.mobile_video_url || null,
    displayMode: r.display_mode === 'BANNER' ? 'BANNER' : 'CARD',
    mediaType: r.video_url ? 'VIDEO' : 'IMAGE',
    active: r.active,
    displayOrder: r.display_order,
    availableHours: r.available_hours || null,
  }
}

export async function updateHighlightItem(id: string, item: Partial<HighlightItem>): Promise<HighlightItem> {
  await ensureBannerColumns()
  const availableHoursParam = item.availableHours !== undefined
    ? (item.availableHours === null ? '__NULL__' : (typeof item.availableHours === 'string' ? item.availableHours : JSON.stringify(item.availableHours)))
    : null

  const imageUrlParam = item.imageUrl !== undefined ? (item.imageUrl || '__NULL__') : null
  const videoUrlParam = item.videoUrl !== undefined ? (item.videoUrl || '__NULL__') : null
  const mobileImageUrlParam = item.mobileImageUrl !== undefined ? (item.mobileImageUrl || '__NULL__') : null
  const mobileVideoUrlParam = item.mobileVideoUrl !== undefined ? (item.mobileVideoUrl || '__NULL__') : null
  const displayModeParam = item.displayMode === 'BANNER' || item.displayMode === 'CARD' ? item.displayMode : null
  const linkedProductIdParam = item.linkedProductId !== undefined ? (item.linkedProductId || '__NULL__') : null

  const res = await query(
    `UPDATE store_stories
     SET title = COALESCE($2, title),
         title_en = COALESCE($3, title_en),
         title_es = COALESCE($4, title_es),
         subtitle = COALESCE($5, subtitle),
         subtitle_en = COALESCE($6, subtitle_en),
         subtitle_es = COALESCE($7, subtitle_es),
         badge_text = COALESCE($8, badge_text),
         badge_text_en = COALESCE($9, badge_text_en),
         badge_text_es = COALESCE($10, badge_text_es),
         badge_color = COALESCE($11, badge_color),
         price = COALESCE($12, price),
         thumbnail_url = CASE WHEN $13::text = '__NULL__' THEN NULL WHEN $13 IS NOT NULL THEN $13 ELSE thumbnail_url END,
         video_url = CASE WHEN $14::text = '__NULL__' THEN NULL WHEN $14 IS NOT NULL THEN $14 ELSE video_url END,
         mobile_thumbnail_url = CASE WHEN $18::text = '__NULL__' THEN NULL WHEN $18 IS NOT NULL THEN $18 ELSE mobile_thumbnail_url END,
         mobile_video_url = CASE WHEN $19::text = '__NULL__' THEN NULL WHEN $19 IS NOT NULL THEN $19 ELSE mobile_video_url END,
         display_mode = COALESCE($20, display_mode),
         linked_product_id = CASE WHEN $21::text = '__NULL__' THEN NULL WHEN $21 IS NOT NULL THEN $21::uuid ELSE linked_product_id END,
         display_order = COALESCE($15, display_order),
         active = COALESCE($16, active),
         available_hours = CASE WHEN $17::text = '__NULL__' THEN NULL WHEN $17 IS NOT NULL THEN $17::jsonb ELSE available_hours END,
         updated_at = timezone('utc'::text, now())
     WHERE id::text = $1 AND deleted_at IS NULL
     RETURNING *`,
    [
      id,
      item.title || null,
      item.titleEn !== undefined ? item.titleEn : null,
      item.titleEs !== undefined ? item.titleEs : null,
      item.subtitle !== undefined ? item.subtitle : null,
      item.subtitleEn !== undefined ? item.subtitleEn : null,
      item.subtitleEs !== undefined ? item.subtitleEs : null,
      item.badgeLabel || null,
      item.badgeLabelEn !== undefined ? item.badgeLabelEn : null,
      item.badgeLabelEs !== undefined ? item.badgeLabelEs : null,
      item.badgeColor || null,
      item.price !== undefined ? Number(item.price) : null,
      imageUrlParam,
      videoUrlParam,
      item.displayOrder !== undefined ? Number(item.displayOrder) : null,
      item.active !== undefined ? Boolean(item.active) : null,
      availableHoursParam,
      mobileImageUrlParam,
      mobileVideoUrlParam,
      displayModeParam,
      linkedProductIdParam,
    ]
  )

  const r = res.rows[0]
  if (!r) throw new Error('Destaque não encontrado')

  await recordAuditLog({
    tenantId: r.tenant_id,
    action: 'HIGHLIGHT_UPDATED',
    entity: 'store_stories',
    entityId: id,
    message: `Destaque atualizado: "${r.title}"`,
    metadata: { id, changes: item },
  })

  return {
    id: r.id,
    tenantId: r.tenant_id,
    linkedProductId: r.linked_product_id || null,
    title: r.title,
    subtitle: r.subtitle,
    badgeLabel: r.badge_text,
    badgeColor: r.badge_color,
    price: Number(r.price) || 0,
    imageUrl: r.thumbnail_url,
    videoUrl: r.video_url || undefined,
    mobileImageUrl: r.mobile_thumbnail_url || null,
    mobileVideoUrl: r.mobile_video_url || null,
    displayMode: r.display_mode === 'BANNER' ? 'BANNER' : 'CARD',
    mediaType: r.video_url ? 'VIDEO' : 'IMAGE',
    active: r.active,
    displayOrder: r.display_order,
    availableHours: r.available_hours || null,
  }
}

export async function deleteHighlightItem(id: string): Promise<boolean> {
  const res = await query(
    `UPDATE store_stories 
     SET deleted_at = timezone('utc'::text, now()), active = false 
     WHERE id::text = $1`,
    [id]
  )

  await recordAuditLog({
    action: 'HIGHLIGHT_DELETED',
    entity: 'store_stories',
    entityId: id,
    message: `Destaque removido (ID: ${id})`,
    metadata: { id },
  })

  return (res.rowCount || 0) > 0
}

export async function syncAllStoresHighlights(payload?: {
  sourceTenantId?: string
  targetTenantIds?: string[]
  userEmail?: string
}): Promise<{ success: boolean; totalStores: number; replicatedHighlightsCount: number }> {
  const sourceTenantId = payload?.sourceTenantId || AVEIRO_HQ_ID

  let targetIds: string[] = []
  if (!payload?.targetTenantIds || payload.targetTenantIds.length === 0) {
    const tenantsRes = await query(`SELECT id FROM tenants WHERE deleted_at IS NULL AND id != $1`, [sourceTenantId])
    targetIds = (tenantsRes.rows || []).map((r: any) => r.id)
  } else {
    targetIds = payload.targetTenantIds.filter((id) => id !== sourceTenantId)
  }

  await ensureBannerColumns()
  const sourceRes = await query(
    `SELECT s.linked_product_id, pc.name AS linked_product_name, s.title, s.subtitle, s.badge_text, s.badge_color, COALESCE(pc.preco_base, s.price) AS price, s.thumbnail_url, s.video_url, s.mobile_thumbnail_url, s.mobile_video_url, s.display_mode, s.display_order, s.active, s.available_hours
     FROM store_stories s
     LEFT JOIN product_containers pc ON pc.id::text = s.linked_product_id::text AND pc.deleted_at IS NULL
     WHERE s.tenant_id = $1 AND s.deleted_at IS NULL AND s.active = true
     ORDER BY s.display_order ASC`,
    [sourceTenantId]
  )

  const highlights = sourceRes.rows || []

  for (const targetId of targetIds) {
    // Remove os antigos e insere os da matriz
    await query(`UPDATE store_stories SET deleted_at = timezone('utc'::text, now()), active = false WHERE tenant_id = $1`, [targetId])

    const targetProductsRes = await query(
      `SELECT id, name FROM product_containers WHERE tenant_id = $1 AND deleted_at IS NULL`,
      [targetId]
    )
    const targetProductMap = new Map<string, string>(
      (targetProductsRes.rows || []).map((p: any) => [String(p.name || '').trim().toLowerCase(), String(p.id)])
    )

    for (const h of highlights) {
      const targetLinkedProductId = h.linked_product_name
        ? targetProductMap.get(String(h.linked_product_name).trim().toLowerCase()) || null
        : null

      await query(
        `INSERT INTO store_stories (id, tenant_id, linked_product_id, title, subtitle, badge_text, badge_color, price, thumbnail_url, video_url, mobile_thumbnail_url, mobile_video_url, display_mode, display_order, active, available_hours)
         VALUES ($1, $2, $3::uuid, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
        [uuidv4(), targetId, targetLinkedProductId, h.title, h.subtitle, h.badge_text, h.badge_color, h.price, h.thumbnail_url, h.video_url, h.mobile_thumbnail_url, h.mobile_video_url, h.display_mode || 'CARD', h.display_order, h.active, h.available_hours]
      )
    }
  }

  await recordAuditLog({
    tenantId: sourceTenantId,
    action: 'HIGHLIGHTS_REPLICATED',
    entity: 'store_stories',
    message: `Destaques e Stories replicados da Franqueadora para ${targetIds.length} filial(is)`,
    userRole: 'FRANCHISOR_ADMIN',
    metadata: {
      targetStoresCount: targetIds.length,
      replicatedHighlightsCount: highlights.length,
      userEmail: payload?.userEmail,
    },
  })

  return {
    success: true,
    totalStores: targetIds.length + 1,
    replicatedHighlightsCount: highlights.length,
  }
}
