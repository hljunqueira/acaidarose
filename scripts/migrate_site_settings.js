const fs = require('fs')
const path = require('path')
const { Pool } = require('pg')

function loadEnv() {
  for (const file of ['.env.local', '.env.production.local', '.env']) {
    const full = path.join(__dirname, '..', file)
    if (!fs.existsSync(full)) continue
    const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/)
    for (const line of lines) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/)
      if (!m) continue
      const key = m[1]
      let val = m[2].trim()
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1)
      }
      if (!process.env[key]) process.env[key] = val
    }
  }
}

loadEnv()

async function run() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    console.error('DATABASE_URL não configurada.')
    process.exit(1)
  }

  const pool = new Pool({ connectionString })
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS site_settings (
        id TEXT PRIMARY KEY DEFAULT 'main',
        config JSONB NOT NULL DEFAULT '{}'::jsonb,
        previous_config JSONB,
        version INTEGER NOT NULL DEFAULT 1,
        updated_by TEXT,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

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
    console.log('Tabelas site_settings, site_sections e site_timeline_events criadas/validadas com sucesso.')
  } finally {
    await pool.end()
  }
}

run().catch((err) => {
  console.error('Erro na migração de site_settings:', err.message)
  process.exit(1)
})
