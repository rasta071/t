CREATE TABLE IF NOT EXISTS public.assistant_usage_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  license_id uuid NOT NULL REFERENCES public.licenses(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.assistant_usage_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.assistant_usage_events FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.assistant_usage_events TO service_role;

CREATE INDEX IF NOT EXISTS idx_assistant_usage_license_created
  ON public.assistant_usage_events (license_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.consume_assistant_usage(
  p_license_id uuid,
  p_hourly_limit integer DEFAULT 30
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_count integer;
  v_limit integer;
BEGIN
  IF p_license_id IS NULL THEN
    RETURN false;
  END IF;

  v_limit := least(greatest(coalesce(p_hourly_limit, 30), 1), 120);
  PERFORM pg_advisory_xact_lock(hashtextextended(p_license_id::text, 0));

  SELECT count(*)::integer INTO v_count
  FROM public.assistant_usage_events
  WHERE license_id = p_license_id
    AND created_at >= now() - interval '1 hour';

  IF v_count >= v_limit THEN
    RETURN false;
  END IF;

  INSERT INTO public.assistant_usage_events (license_id) VALUES (p_license_id);

  -- Opportunistic retention keeps the event table bounded without storing chat text.
  IF random() < 0.02 THEN
    DELETE FROM public.assistant_usage_events
    WHERE created_at < now() - interval '14 days';
  END IF;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_assistant_usage(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_assistant_usage(uuid, integer) TO service_role;
