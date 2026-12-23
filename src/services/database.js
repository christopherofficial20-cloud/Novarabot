"use strict";

const { Pool } = require("pg");

let pool;

function getPool() {
  if (!process.env.DATABASE_URL) return null;
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: Number(process.env.NEON_POOL_MAX || 3),
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
      keepAlive: true
    });
    pool.on("error", error => {
      console.error("[NOVARA/DB] idle PostgreSQL client error:", error?.message || error);
    });
  }
  return pool;
}

async function loadWhatsAppRegistry() {
  const client = getPool();
  if (!client) return [];
  const result = await client.query(
    "SELECT id, owner_id AS \"ownerId\", created_at AS \"createdAt\" FROM public.whatsapp_session_registry ORDER BY created_at"
  );
  return result.rows.map(row => ({
    id: row.id,
    ownerId: row.ownerId,
    createdAt: new Date(row.createdAt).toISOString()
  }));
}

async function syncWhatsAppRegistry(rows) {
  const client = getPool();
  if (!client) return false;
  if (!Array.isArray(rows) || rows.length === 0) return true;
  const values = [];
  const placeholders = rows.map((row, index) => {
    const offset = index * 3;
    values.push(String(row.id), String(row.ownerId), new Date(row.createdAt || Date.now()));
    return `($${offset + 1}, $${offset + 2}, $${offset + 3})`;
  });
  await client.query(
    `INSERT INTO public.whatsapp_session_registry (id, owner_id, created_at)
     VALUES ${placeholders.join(", ")}
     ON CONFLICT (id) DO UPDATE SET
       owner_id = EXCLUDED.owner_id,
       updated_at = now()`,
    values
  );
  return true;
}

async function removeWhatsAppRegistryEntry(id) {
  const client = getPool();
  if (!client) return false;
  await client.query("DELETE FROM public.whatsapp_session_registry WHERE id = $1", [String(id)]);
  return true;
}

async function closeDatabase() {
  if (!pool) return;
  const current = pool;
  pool = null;
  await current.end();
}

module.exports = {
  loadWhatsAppRegistry,
  syncWhatsAppRegistry,
  removeWhatsAppRegistryEntry,
  closeDatabase
};
