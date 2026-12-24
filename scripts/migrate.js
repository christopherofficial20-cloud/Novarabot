"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { Client } = require("pg");

const migrationsDir = path.join(__dirname, "..", "database", "migrations");
const connectionString = process.env.DATABASE_URL_UNPOOLED;

if (!connectionString) {
  throw new Error("DATABASE_URL_UNPOOLED is required. Configure it as a protected CI secret using Neon's direct (non-pooler) connection string.");
}
if (new URL(connectionString).hostname.includes("-pooler")) {
  throw new Error("DATABASE_URL_UNPOOLED must be a direct Neon connection, not a pooled connection.");
}

async function main() {
  const client = new Client({ connectionString, application_name: "novara-migrations" });
  await client.connect();
  try {
    await client.query("SELECT pg_advisory_lock(hashtext('novara_schema_migrations'))");
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.schema_migrations (
        filename text PRIMARY KEY,
        checksum text NOT NULL,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);

    const files = fs.readdirSync(migrationsDir)
      .filter(file => /^\\d+_[a-z0-9_-]+\\.sql$/i.test(file))
      .sort();

    for (const filename of files) {
      const sql = fs.readFileSync(path.join(migrationsDir, filename), "utf8");
      const checksum = crypto.createHash("sha256").update(sql).digest("hex");
      const existing = await client.query(
        "SELECT checksum FROM public.schema_migrations WHERE filename = $1",
        [filename]
      );

      if (existing.rowCount) {
        if (existing.rows[0].checksum !== checksum) {
          throw new Error(`Applied migration ${filename} was modified. Create a new migration instead.`);
        }
        console.log(`[NOVARA/MIGRATIONS] already applied: ${filename}`);
        continue;
      }

      console.log(`[NOVARA/MIGRATIONS] applying: ${filename}`);
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query(
          "INSERT INTO public.schema_migrations (filename, checksum) VALUES ($1, $2)",
          [filename, checksum]
        );
        await client.query("COMMIT");
        console.log(`[NOVARA/MIGRATIONS] applied: ${filename}`);
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    }
    console.log("[NOVARA/MIGRATIONS] migration scan complete");
  } finally {
    try { await client.query("SELECT pg_advisory_unlock(hashtext('novara_schema_migrations'))"); } catch {}
    await client.end();
  }
}

main().catch(error => {
  console.error("[NOVARA/MIGRATIONS] failed:", error.message);
  process.exitCode = 1;
});
