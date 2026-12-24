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

function requirePool() {
  const client = getPool();
  if (!client) throw new Error("DATABASE_URL is required for the WhatsApp auth vault.");
  return client;
}

async function loadWhatsAppRegistry() {
  const client = getPool();
  if (!client) return [];
  const result = await client.query(
    "SELECT id, owner_id AS \"ownerId\", created_at AS \"createdAt\", is_active AS \"isActive\" FROM public.whatsapp_session_registry ORDER BY created_at"
  );
  return result.rows.map(row => ({
    id: row.id,
    ownerId: row.ownerId,
    createdAt: new Date(row.createdAt).toISOString(),
    isActive: Boolean(row.isActive)
  }));
}

async function syncWhatsAppRegistry(rows) {
  const client = getPool();
  if (!client) return false;
  if (!Array.isArray(rows) || rows.length === 0) return true;
  const values = [];
  const placeholders = rows.map((row, index) => {
    const offset = index * 4;
    values.push(String(row.id), String(row.ownerId), new Date(row.createdAt || Date.now()), Boolean(row.isActive));
    return `(${offset + 1}, ${offset + 2}, ${offset + 3}, ${offset + 4})`;
  });
  await client.query(
    `INSERT INTO public.whatsapp_session_registry (id, owner_id, created_at, is_active)
     VALUES ${placeholders.join(", ")}
     ON CONFLICT (id) DO UPDATE SET
       owner_id = EXCLUDED.owner_id,
       is_active = EXCLUDED.is_active,
       updated_at = now()`,
    values
  );
  return true;
}

async function deleteWhatsAppSessionData(sessionId) {
  const pool = requirePool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      "DELETE FROM public.whatsapp_session_registry WHERE id = $1 RETURNING id",
      [String(sessionId)]
    );
    if (result.rowCount !== 1) {
      throw new Error("WhatsApp session was not found in Neon; local authentication data was preserved.");
    }
    // Auth files and migration state are removed by their ON DELETE CASCADE
    // foreign keys in the same transaction as the registry row.
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

async function loadWhatsAppAuthFiles(sessionId, fileNames) {
  const client = requirePool();
  if (!Array.isArray(fileNames) || fileNames.length === 0) return [];
  const result = await client.query(
    `SELECT file_name AS "fileName", ciphertext, nonce, auth_tag AS "authTag",
            key_version AS "keyVersion", is_deleted AS "isDeleted"
       FROM public.whatsapp_auth_files
      WHERE session_id = $1 AND file_name = ANY($2::text[])`,
    [String(sessionId), fileNames.map(String)]
  );
  return result.rows;
}

async function saveWhatsAppAuthFiles(sessionId, files) {
  const client = requirePool();
  if (!Array.isArray(files) || files.length === 0) return 0;
  const chunkSize = 500;
  for (let offset = 0; offset < files.length; offset += chunkSize) {
    const chunk = files.slice(offset, offset + chunkSize);
    const values = [];
    const placeholders = chunk.map((file, index) => {
      const base = index * 7;
      values.push(
        String(sessionId), String(file.fileName), file.ciphertext, file.nonce,
        file.authTag, Number(file.keyVersion || 1), Boolean(file.isDeleted)
      );
      return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4},
                $${base + 5}, $${base + 6}, $${base + 7})`;
    });
    await client.query(
      `INSERT INTO public.whatsapp_auth_files
         (session_id, file_name, ciphertext, nonce, auth_tag, key_version, is_deleted)
       VALUES ${placeholders.join(", ")}
       ON CONFLICT (session_id, file_name) DO UPDATE SET
         ciphertext = EXCLUDED.ciphertext,
         nonce = EXCLUDED.nonce,
         auth_tag = EXCLUDED.auth_tag,
         key_version = EXCLUDED.key_version,
         is_deleted = EXCLUDED.is_deleted,
         updated_at = now()`,
      values
    );
  }
  return files.length;
}

async function saveWhatsAppAuthMigrationState(sessionId, state) {
  const client = requirePool();
  await client.query(
    `INSERT INTO public.whatsapp_auth_migration_state
       (session_id, file_count, total_bytes, manifest_sha256, completed_at)
     VALUES ($1, $2, $3, $4, now())
     ON CONFLICT (session_id) DO UPDATE SET
       file_count = EXCLUDED.file_count,
       total_bytes = EXCLUDED.total_bytes,
       manifest_sha256 = EXCLUDED.manifest_sha256,
       completed_at = now()`,
    [String(sessionId), Number(state.fileCount), String(state.totalBytes), String(state.manifestSha256)]
  );
}

async function loadWhatsAppAuthMigrationState(sessionId) {
  const client = requirePool();
  const result = await client.query(
    `SELECT file_count AS "fileCount", total_bytes AS "totalBytes",
            manifest_sha256 AS "manifestSha256", completed_at AS "completedAt"
       FROM public.whatsapp_auth_migration_state WHERE session_id = $1`,
    [String(sessionId)]
  );
  return result.rows[0] || null;
}

async function countWhatsAppAuthFiles(sessionId) {
  const client = requirePool();
  const result = await client.query(
    "SELECT count(*)::int AS count FROM public.whatsapp_auth_files WHERE session_id = $1",
    [String(sessionId)]
  );
  return Number(result.rows[0]?.count || 0);
}


async function createWhatsAppAccessRequest({ displayName, phoneE164 }) {
  const client = requirePool();
  const result = await client.query(
    `INSERT INTO public.whatsapp_access_requests (display_name, phone_e164)
     VALUES ($1, $2)
     RETURNING id, display_name AS "displayName", phone_e164 AS "phoneE164",
               status, created_at AS "createdAt"`,
    [String(displayName), String(phoneE164)]
  );
  return result.rows[0];
}

async function listWhatsAppAccessRequests({ status = "pending", limit = 100 } = {}) {
  const client = requirePool();
  const result = await client.query(
    `SELECT id, display_name AS "displayName", phone_e164 AS "phoneE164",
            status, verification_expires_at AS "verificationExpiresAt",
            verification_attempts AS "verificationAttempts", verified_at AS "verifiedAt",
            owner_id AS "ownerId", reviewed_by AS "reviewedBy",
            reviewed_at AS "reviewedAt", rejection_reason AS "rejectionReason",
            created_at AS "createdAt"
       FROM public.whatsapp_access_requests
      WHERE ($1 = 'all' OR status = $1)
      ORDER BY created_at DESC LIMIT $2`,
    [String(status), Math.min(200, Math.max(1, Number(limit) || 100))]
  );
  return result.rows;
}

async function issueWhatsAppAccessCode(id, codeHash, expiresAt) {
  const client = requirePool();
  const result = await client.query(
    `UPDATE public.whatsapp_access_requests
        SET status = 'code_issued', verification_code_hash = $2,
            verification_expires_at = $3, verification_attempts = 0,
            verified_at = NULL, updated_at = now()
      WHERE id = $1 AND status IN ('pending','code_issued','expired')
      RETURNING id, phone_e164 AS "phoneE164", status, verification_expires_at AS "verificationExpiresAt"`,
    [String(id), String(codeHash), expiresAt]
  );
  return result.rows[0] || null;
}

async function verifyWhatsAppAccessCode(id, codeHash) {
  const client = requirePool();
  const result = await client.query(
    `UPDATE public.whatsapp_access_requests
        SET status = 'verified', verified_at = now(), updated_at = now()
      WHERE id = $1 AND status = 'code_issued'
        AND verification_code_hash = $2
        AND verification_expires_at > now()
        AND verification_attempts < 5
      RETURNING id, phone_e164 AS "phoneE164", status, verified_at AS "verifiedAt"`,
    [String(id), String(codeHash)]
  );
  if (result.rowCount) return result.rows[0];
  await client.query(
    `UPDATE public.whatsapp_access_requests
        SET verification_attempts = verification_attempts + 1,
            status = CASE
              WHEN verification_attempts + 1 >= 5 OR verification_expires_at <= now()
              THEN 'expired' ELSE status END,
            updated_at = now()
      WHERE id = $1 AND status = 'code_issued' AND verification_attempts < 5`,
    [String(id)]
  );
  return null;
}

async function approveWhatsAppAccessRequest({ id, ownerId, accessTokenHash, reviewedBy }) {
  const client = requirePool();
  const result = await client.query(
    `UPDATE public.whatsapp_access_requests
        SET status = 'approved', owner_id = $2, access_token_hash = $3,
            access_token_issued_at = now(), reviewed_by = $4,
            reviewed_at = now(), updated_at = now()
      WHERE id = $1 AND status = 'verified'
      RETURNING id, display_name AS "displayName", phone_e164 AS "phoneE164",
                owner_id AS "ownerId", status, reviewed_at AS "reviewedAt"`,
    [String(id), String(ownerId), String(accessTokenHash), String(reviewedBy)]
  );
  return result.rows[0] || null;
}

async function rejectWhatsAppAccessRequest({ id, reviewedBy, reason }) {
  const client = requirePool();
  const result = await client.query(
    `UPDATE public.whatsapp_access_requests
        SET status = 'rejected', reviewed_by = $2, reviewed_at = now(),
            rejection_reason = $3, updated_at = now()
      WHERE id = $1 AND status IN ('pending','code_issued','verified')
      RETURNING id, status`,
    [String(id), String(reviewedBy), String(reason || "Access request rejected.")]
  );
  return result.rows[0] || null;
}

async function findWhatsAppOwnerByAccessTokenHash(tokenHash) {
  const client = requirePool();
  const result = await client.query(
    `SELECT owner_id AS "ownerId" FROM public.whatsapp_access_requests
      WHERE access_token_hash = $1 AND status = 'approved' LIMIT 1`,
    [String(tokenHash)]
  );
  return result.rows[0]?.ownerId || null;
}

async function getWhatsAppAdminSummary() {
  const client = requirePool();
  const result = await client.query(
    `SELECT
       count(*) FILTER (WHERE status = 'approved')::int AS "totalUsers",
       count(*) FILTER (WHERE status = 'pending')::int AS "pendingRequests",
       count(*) FILTER (WHERE status = 'code_issued')::int AS "awaitingVerification",
       count(*) FILTER (WHERE status = 'verified')::int AS "awaitingApproval",
       count(*) FILTER (WHERE status = 'approved')::int AS "approvedUsers",
       count(*) FILTER (WHERE status = 'rejected')::int AS "rejectedRequests"
     FROM public.whatsapp_access_requests`
  );
  return result.rows[0];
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
  deleteWhatsAppSessionData,
  loadWhatsAppAuthFiles,
  saveWhatsAppAuthFiles,
  saveWhatsAppAuthMigrationState,
  loadWhatsAppAuthMigrationState,
  countWhatsAppAuthFiles,
  createWhatsAppAccessRequest,
  listWhatsAppAccessRequests,
  issueWhatsAppAccessCode,
  verifyWhatsAppAccessCode,
  approveWhatsAppAccessRequest,
  rejectWhatsAppAccessRequest,
  findWhatsAppOwnerByAccessTokenHash,
  getWhatsAppAdminSummary,
  closeDatabase
};
