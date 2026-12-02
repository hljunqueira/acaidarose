import { query } from '@/lib/db/postgres'
import {
  DEFAULT_SITE_CONFIG,
  mergeSiteConfig,
  SiteBundleResponse,
  SiteConfig,
  SiteCustomSection,
  SiteTimelineEvent,
} from '@/types/siteConfig'

let tablesEnsured = false

export async function ensureSiteTables(): Promise<void> {
  if (tablesEnsured) return
  try {
    await query(`
      CREATE TABLE IF NOT EXISTS site_settings (
        id TEXT PRIMARY KEY DEFAULT 'main',
        config JSONB NOT NULL DEFAULT '{}'::jsonb,
        previous_config JSONB,
        version INTEGER NOT NULL DEFAULT 1,
        updated_by TEXT,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `)

    await query(`
      CREATE TABLE IF NOT EXISTS site_sections (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        slug VARCHAR(80) UNIQUE NOT NULL,
        title VARCHAR(180) NOT NULL,
        eyebrow VARCHAR(120),
        subtitle TEXT,
        body TEXT,
        layout_type VARCHAR(30) NOT NULL DEFAULT 'SPLIT_IMAGE_RIGHT',
        media_url TEXT,
        media_type VARCHAR(20) NOT NULL DEFAULT 'IMAGE',
        cta_label VARCHAR(120),
        cta_url TEXT,
        bg_color VARCHAR(30) NOT NULL DEFAULT '#FFFFFF',
        text_color VARCHAR(30) NOT NULL DEFAULT '#1A0A1C',
        items_json JSONB NOT NULL DEFAULT '[]'::jsonb,
        display_order INTEGER NOT NULL DEFAULT 100,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `)

    await query(`
      CREATE TABLE IF NOT EXISTS site_timeline_events (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        period_label VARCHAR(60) NOT NULL,
        title VARCHAR(180) NOT NULL,
        badge_text VARCHAR(80),
        description TEXT,
        media_url TEXT,
        media_type VARCHAR(20) NOT NULL DEFAULT 'IMAGE',
        location VARCHAR(120),
        accent_color VARCHAR(30) DEFAULT '#7B1F82',
        display_order INTEGER NOT NULL DEFAULT 10,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `)

    tablesEnsured = true
  } catch (err) {
    console.error('[siteConfigRepository] Erro ao garantir tabelas:', err)
  }
}

function mapSectionRow(r: any): SiteCustomSection {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    eyebrow: r.eyebrow || null,
    subtitle: r.subtitle || null,
    body: r.body || null,
    layoutType: r.layout_type || 'SPLIT_IMAGE_RIGHT',
    mediaUrl: r.media_url || null,
    mediaType: r.media_type === 'VIDEO' ? 'VIDEO' : 'IMAGE',
    ctaLabel: r.cta_label || null,
    ctaUrl: r.cta_url || null,
    bgColor: r.bg_color || '#FFFFFF',
    textColor: r.text_color || '#1A0A1C',
    items: Array.isArray(r.items_json) ? r.items_json : [],
    displayOrder: Number(r.display_order ?? 100),
    isActive: r.is_active !== false,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }
}

function mapTimelineRow(r: any): SiteTimelineEvent {
  return {
    id: r.id,
    periodLabel: r.period_label,
    title: r.title,
    badgeText: r.badge_text || null,
    description: r.description || null,
    mediaUrl: r.media_url || null,
    mediaType: r.media_type === 'VIDEO' ? 'VIDEO' : 'IMAGE',
    location: r.location || null,
    accentColor: r.accent_color || '#7B1F82',
    displayOrder: Number(r.display_order ?? 10),
    isActive: r.is_active !== false,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }
}

export async function listSiteSections(): Promise<SiteCustomSection[]> {
  await ensureSiteTables()
  try {
    const res = await query(
      `SELECT * FROM site_sections ORDER BY display_order ASC, created_at ASC`
    )
    return (res.rows || []).map(mapSectionRow)
  } catch {
    return []
  }
}

export async function listTimelineEvents(): Promise<SiteTimelineEvent[]> {
  await ensureSiteTables()
  try {
    const res = await query(
      `SELECT * FROM site_timeline_events ORDER BY display_order ASC, created_at ASC`
    )
    return (res.rows || []).map(mapTimelineRow)
  } catch {
    return []
  }
}

export async function getSiteBundle(): Promise<SiteBundleResponse> {
  await ensureSiteTables()
  try {
    const [settingsRes, customSections, timelineEvents] = await Promise.all([
      query(`SELECT config, previous_config, version, updated_by, updated_at FROM site_settings WHERE id = 'main'`),
      listSiteSections(),
      listTimelineEvents(),
    ])
    const row = settingsRes.rows?.[0]
    const config = mergeSiteConfig(row?.config)

    return {
      config,
      customSections,
      timelineEvents,
      version: Number(row?.version || 1),
      hasRollback: Boolean(row?.previous_config),
      updatedAt: row?.updated_at || null,
      updatedBy: row?.updated_by || null,
    }
  } catch {
    return {
      config: mergeSiteConfig(null),
      customSections: [],
      timelineEvents: [],
      version: 1,
      hasRollback: false,
      updatedAt: null,
      updatedBy: null,
    }
  }
}

export async function saveSiteConfig(
  nextConfig: Partial<SiteConfig>,
  updatedBy: string
): Promise<SiteBundleResponse> {
  await ensureSiteTables()
  const merged = mergeSiteConfig(nextConfig)

  const existing = await query(`SELECT config, version FROM site_settings WHERE id = 'main'`)
  if (existing.rows.length === 0) {
    await query(
      `INSERT INTO site_settings (id, config, previous_config, version, updated_by, updated_at)
       VALUES ('main', $1::jsonb, NULL, 1, $2, NOW())`,
      [JSON.stringify(merged), updatedBy]
    )
  } else {
    const prevConfig = existing.rows[0].config
    const nextVersion = Number(existing.rows[0].version || 1) + 1
    await query(
      `UPDATE site_settings
       SET previous_config = $1::jsonb,
           config = $2::jsonb,
           version = $3,
           updated_by = $4,
           updated_at = NOW()
       WHERE id = 'main'`,
      [JSON.stringify(prevConfig), JSON.stringify(merged), nextVersion, updatedBy]
    )
  }

  return getSiteBundle()
}

export async function rollbackSiteConfig(updatedBy: string): Promise<SiteBundleResponse> {
  await ensureSiteTables()
  const existing = await query(`SELECT config, previous_config, version FROM site_settings WHERE id = 'main'`)
  const row = existing.rows?.[0]
  if (!row || !row.previous_config) {
    throw new Error('Não existe versão anterior disponível para desfazer.')
  }

  const nextVersion = Number(row.version || 1) + 1
  await query(
    `UPDATE site_settings
     SET config = $1::jsonb,
         previous_config = $2::jsonb,
         version = $3,
         updated_by = $4,
         updated_at = NOW()
     WHERE id = 'main'`,
    [JSON.stringify(row.previous_config), JSON.stringify(row.config), nextVersion, updatedBy]
  )

  return getSiteBundle()
}

export async function resetSiteConfig(updatedBy: string): Promise<SiteBundleResponse> {
  return saveSiteConfig(DEFAULT_SITE_CONFIG, updatedBy)
}

function makeSlug(text: string): string {
  const base = (text || 'secao')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50)
  return `${base || 'secao'}-${Date.now().toString(36).slice(-4)}`
}

export async function createSiteSection(data: Partial<SiteCustomSection>): Promise<SiteCustomSection> {
  await ensureSiteTables()
  const title = (data.title || '').trim()
  if (!title) throw new Error('Título da seção é obrigatório')

  const slug = data.slug?.trim() ? makeSlug(data.slug) : makeSlug(title)
  const res = await query(
    `INSERT INTO site_sections (
       slug, title, eyebrow, subtitle, body, layout_type,
       media_url, media_type, cta_label, cta_url,
       bg_color, text_color, items_json, display_order, is_active
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14,$15)
     RETURNING *`,
    [
      slug,
      title,
      data.eyebrow || null,
      data.subtitle || null,
      data.body || null,
      data.layoutType || 'SPLIT_IMAGE_RIGHT',
      data.mediaUrl || null,
      data.mediaType === 'VIDEO' ? 'VIDEO' : 'IMAGE',
      data.ctaLabel || null,
      data.ctaUrl || null,
      data.bgColor || '#FFFFFF',
      data.textColor || '#1A0A1C',
      JSON.stringify(Array.isArray(data.items) ? data.items : []),
      Number(data.displayOrder ?? 100),
      data.isActive !== false,
    ]
  )
  return mapSectionRow(res.rows[0])
}

export async function updateSiteSection(
  id: string,
  data: Partial<SiteCustomSection>
): Promise<SiteCustomSection> {
  await ensureSiteTables()
  const existingRes = await query(`SELECT * FROM site_sections WHERE id = $1`, [id])
  if (existingRes.rows.length === 0) throw new Error('Seção não encontrada')
  const cur = mapSectionRow(existingRes.rows[0])

  const res = await query(
    `UPDATE site_sections
     SET title = $1,
         eyebrow = $2,
         subtitle = $3,
         body = $4,
         layout_type = $5,
         media_url = $6,
         media_type = $7,
         cta_label = $8,
         cta_url = $9,
         bg_color = $10,
         text_color = $11,
         items_json = $12::jsonb,
         display_order = $13,
         is_active = $14,
         updated_at = NOW()
     WHERE id = $15
     RETURNING *`,
    [
      data.title !== undefined ? data.title : cur.title,
      data.eyebrow !== undefined ? data.eyebrow : cur.eyebrow,
      data.subtitle !== undefined ? data.subtitle : cur.subtitle,
      data.body !== undefined ? data.body : cur.body,
      data.layoutType !== undefined ? data.layoutType : cur.layoutType,
      data.mediaUrl !== undefined ? data.mediaUrl : cur.mediaUrl,
      data.mediaType !== undefined ? data.mediaType : cur.mediaType,
      data.ctaLabel !== undefined ? data.ctaLabel : cur.ctaLabel,
      data.ctaUrl !== undefined ? data.ctaUrl : cur.ctaUrl,
      data.bgColor !== undefined ? data.bgColor : cur.bgColor,
      data.textColor !== undefined ? data.textColor : cur.textColor,
      JSON.stringify(data.items !== undefined ? data.items : cur.items),
      data.displayOrder !== undefined ? Number(data.displayOrder) : cur.displayOrder,
      data.isActive !== undefined ? Boolean(data.isActive) : cur.isActive,
      id,
    ]
  )
  return mapSectionRow(res.rows[0])
}

export async function deleteSiteSection(id: string): Promise<void> {
  await ensureSiteTables()
  await query(`DELETE FROM site_sections WHERE id = $1`, [id])
}

export async function createTimelineEvent(
  data: Partial<SiteTimelineEvent>
): Promise<SiteTimelineEvent> {
  await ensureSiteTables()
  const periodLabel = (data.periodLabel || '').trim()
  const title = (data.title || '').trim()
  if (!periodLabel || !title) throw new Error('Período/Ano e Título são obrigatórios')

  const res = await query(
    `INSERT INTO site_timeline_events (
       period_label, title, badge_text, description, media_url,
       media_type, location, accent_color, display_order, is_active
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     RETURNING *`,
    [
      periodLabel,
      title,
      data.badgeText || null,
      data.description || null,
      data.mediaUrl || null,
      data.mediaType === 'VIDEO' ? 'VIDEO' : 'IMAGE',
      data.location || null,
      data.accentColor || '#7B1F82',
      Number(data.displayOrder ?? 10),
      data.isActive !== false,
    ]
  )
  return mapTimelineRow(res.rows[0])
}

export async function updateTimelineEvent(
  id: string,
  data: Partial<SiteTimelineEvent>
): Promise<SiteTimelineEvent> {
  await ensureSiteTables()
  const existingRes = await query(`SELECT * FROM site_timeline_events WHERE id = $1`, [id])
  if (existingRes.rows.length === 0) throw new Error('Marco da trajetória não encontrado')
  const cur = mapTimelineRow(existingRes.rows[0])

  const res = await query(
    `UPDATE site_timeline_events
     SET period_label = $1,
         title = $2,
         badge_text = $3,
         description = $4,
         media_url = $5,
         media_type = $6,
         location = $7,
         accent_color = $8,
         display_order = $9,
         is_active = $10,
         updated_at = NOW()
     WHERE id = $11
     RETURNING *`,
    [
      data.periodLabel !== undefined ? data.periodLabel : cur.periodLabel,
      data.title !== undefined ? data.title : cur.title,
      data.badgeText !== undefined ? data.badgeText : cur.badgeText,
      data.description !== undefined ? data.description : cur.description,
      data.mediaUrl !== undefined ? data.mediaUrl : cur.mediaUrl,
      data.mediaType !== undefined ? data.mediaType : cur.mediaType,
      data.location !== undefined ? data.location : cur.location,
      data.accentColor !== undefined ? data.accentColor : cur.accentColor,
      data.displayOrder !== undefined ? Number(data.displayOrder) : cur.displayOrder,
      data.isActive !== undefined ? Boolean(data.isActive) : cur.isActive,
      id,
    ]
  )
  return mapTimelineRow(res.rows[0])
}

export async function deleteTimelineEvent(id: string): Promise<void> {
  await ensureSiteTables()
  await query(`DELETE FROM site_timeline_events WHERE id = $1`, [id])
}
