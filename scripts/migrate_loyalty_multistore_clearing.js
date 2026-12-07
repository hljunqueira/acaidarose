const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

function loadEnvFile(filename) {
  const full = path.join(process.cwd(), filename);
  if (!fs.existsSync(full)) return;
  const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFile('.env.local');
loadEnvFile('.env.production.local');
loadEnvFile('.env');

async function run() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error('DATABASE_URL não definida no ambiente.');
    process.exit(1);
  }

  const sqlPath = path.join(__dirname, 'migrations', 'create_loyalty_multistore_clearing.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');

  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: databaseUrl.includes('sslmode=require') ? { rejectUnauthorized: false } : undefined,
  });

  try {
    console.log('Executando migration create_loyalty_multistore_clearing.sql...');
    await pool.query(sql);
    console.log('Migration concluída com sucesso!');
  } finally {
    await pool.end();
  }
}

run().catch((err) => {
  console.error('Erro na migration:', err);
  process.exit(1);
});
