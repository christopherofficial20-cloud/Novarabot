-- Track which WhatsApp sessions should be restored after restart.
-- Existing sessions remain inactive by default; no legacy auth is started automatically.
ALTER TABLE public.whatsapp_session_registry
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS whatsapp_session_registry_active_idx
  ON public.whatsapp_session_registry (is_active, owner_id)
  WHERE is_active = true;
CREATE UNIQUE INDEX IF NOT EXISTS whatsapp_session_registry_one_active_per_owner_idx
  ON public.whatsapp_session_registry (owner_id)
  WHERE is_active = true;
