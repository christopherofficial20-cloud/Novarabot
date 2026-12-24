-- NOVARA centralized multi-user access requests.
-- Stores only phone metadata and a one-time verification-code hash; never WhatsApp auth.
CREATE TABLE IF NOT EXISTS public.whatsapp_access_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name text NOT NULL,
  phone_e164 text NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','code_issued','verified','approved','rejected','expired')),
  verification_code_hash text,
  verification_expires_at timestamptz,
  verification_attempts integer NOT NULL DEFAULT 0 CHECK (verification_attempts >= 0),
  verified_at timestamptz,
  owner_id text UNIQUE,
  access_token_hash text UNIQUE,
  access_token_issued_at timestamptz,
  reviewed_by text,
  reviewed_at timestamptz,
  rejection_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS whatsapp_access_requests_status_created_idx
  ON public.whatsapp_access_requests (status, created_at DESC);
CREATE INDEX IF NOT EXISTS whatsapp_access_requests_phone_created_idx
  ON public.whatsapp_access_requests (phone_e164, created_at DESC);
