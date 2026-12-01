-- 0045_push_subscriptions.sql
-- Web Push (the only notification channel that reaches a device for free):
-- one row per browser/device the creator enabled notifications on.
--
-- A subscription is the W3C PushSubscription the browser hands us after the
-- user grants permission: the push-service endpoint plus the two keys
-- (p256dh, auth) RFC 8291 payload encryption needs. Existence of a row IS the
-- opt-in; disabling notifications deletes the row(s).
--
-- Writes go through the service role in /api/push/subscribe|unsubscribe,
-- scoped to the session's own id (never taken from input), the same boundary
-- pattern 0021/0044 use. authenticated may read and delete only its own rows
-- so the account-level "my devices" view and self-service removal work under
-- RLS; it cannot insert (the server does that after validating the session).

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_used_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS push_subscriptions_profile_idx
  ON public.push_subscriptions (profile_id);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

-- Owner may see and remove their own devices; no INSERT/UPDATE grant, so a
-- signed-in user cannot write directly via PostgREST (same lesson as 0022).
DROP POLICY IF EXISTS push_subscriptions_select_own ON public.push_subscriptions;
CREATE POLICY push_subscriptions_select_own ON public.push_subscriptions
  FOR SELECT TO authenticated
  USING (profile_id = auth.uid());

DROP POLICY IF EXISTS push_subscriptions_delete_own ON public.push_subscriptions;
CREATE POLICY push_subscriptions_delete_own ON public.push_subscriptions
  FOR DELETE TO authenticated
  USING (profile_id = auth.uid());

-- This project grants new public tables ALL to authenticated by default, so
-- revoke first and hand back only SELECT/DELETE — the server (service role)
-- does every INSERT/UPDATE after validating the session (same intent as 0022).
REVOKE ALL ON public.push_subscriptions FROM authenticated;
GRANT SELECT, DELETE ON public.push_subscriptions TO authenticated;
