BEGIN;

CREATE TABLE IF NOT EXISTS public.login_rate_limits (
  key_hash char(64) PRIMARY KEY,
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  window_started_at timestamptz NOT NULL DEFAULT now(),
  blocked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS login_rate_limits_updated_idx
  ON public.login_rate_limits (updated_at);

ALTER TABLE public.login_rate_limits ENABLE ROW LEVEL SECURITY;

COMMIT;
