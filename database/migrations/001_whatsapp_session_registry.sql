CREATE TABLE IF NOT EXISTS public.whatsapp_session_registry (
  id text PRIMARY KEY,
  owner_id text NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS whatsapp_session_registry_owner_created_idx
  ON public.whatsapp_session_registry (owner_id, created_at);
