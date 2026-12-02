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

const TORRES_NOVAS_ID = '22222222-2222-2222-2222-222222222222'
const VACATION_PAYLOAD = {
  enabled: true,
  startDate: '2026-12-01',
  endDate: '2027-02-01',
  message: 'Em férias de 01/12/2026 a 01/02/2027. Voltamos em breve!',
}

async function run() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    console.error('DATABASE_URL não configurada.')
    process.exit(1)
  }

  const pool = new Pool({ connectionString })
  try {
    const res = await pool.query(
      `UPDATE tenants
       SET opening_hours = COALESCE(opening_hours, '{}'::jsonb) || jsonb_build_object('vacation', $1::jsonb),
           updated_at = NOW()
       WHERE id = $2 OR slug = 'torres-novas'
       RETURNING id, name, opening_hours->'vacation' AS vacation`,
      [JSON.stringify(VACATION_PAYLOAD), TORRES_NOVAS_ID]
    )
    console.log('Atualizado:', res.rows)
  } finally {
    await pool.end()
  }
}

run().catch((err) => {
  console.error('Erro ao configurar férias de Torres Novas:', err.message)
  process.exit(1)
})
