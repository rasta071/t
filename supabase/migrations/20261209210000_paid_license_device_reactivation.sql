-- Paid one-time reactivation: preserve old bindings for audit, then allow one new install.
CREATE TABLE IF NOT EXISTS public.license_device_binding_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  license_id uuid NOT NULL REFERENCES public.licenses(id) ON DELETE CASCADE,
  fingerprint_hash text NOT NULL,
  device_name text,
  activated_at timestamptz NOT NULL,
  last_seen_at timestamptz,
  revoked_at timestamptz,
  reactivation_order_id text NOT NULL,
  archived_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_license_binding_history_license
  ON public.license_device_binding_history (license_id, archived_at DESC);

CREATE TABLE IF NOT EXISTS public.license_reactivation_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_payment_id text NOT NULL UNIQUE,
  event_id text NOT NULL UNIQUE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  license_id uuid NOT NULL REFERENCES public.licenses(id) ON DELETE RESTRICT,
  amount_cents integer CHECK (amount_cents IS NULL OR amount_cents >= 0),
  paid_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.license_device_binding_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.license_reactivation_payments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.license_device_binding_history FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.license_reactivation_payments FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.license_device_binding_history TO service_role;
GRANT SELECT, INSERT ON TABLE public.license_reactivation_payments TO service_role;

CREATE OR REPLACE FUNCTION public.reactivate_license_device_binding(
  p_email text, p_order_id text, p_event_id text, p_amount_cents integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_customer_id uuid;
  v_license_id uuid;
  v_count integer;
BEGIN
  IF p_email IS NULL OR position('@' IN p_email) < 2
     OR p_order_id IS NULL OR length(trim(p_order_id)) = 0
     OR p_event_id IS NULL OR length(trim(p_event_id)) = 0
     OR (p_amount_cents IS NOT NULL AND p_amount_cents < 0) THEN
    RAISE EXCEPTION 'Invalid paid reactivation data';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(lower(trim(p_email)), 0));

  SELECT id INTO v_customer_id FROM public.customers WHERE email = lower(trim(p_email));
  IF v_customer_id IS NULL THEN
    RETURN jsonb_build_object('reactivated', false, 'reason', 'customer_not_found');
  END IF;

  SELECT count(*) INTO v_count
  FROM public.licenses l
  JOIN public.subscriptions s ON s.id = l.subscription_id
  WHERE l.customer_id = v_customer_id AND l.status = 'active'
    AND (l.expires_at IS NULL OR l.expires_at > now())
    AND (s.status = 'active' OR
      (s.status = 'canceled' AND s.cancel_at_period_end = true AND s.current_period_end > now()));
  IF v_count = 0 THEN
    RETURN jsonb_build_object('reactivated', false, 'reason', 'no_active_license');
  ELSIF v_count > 1 THEN
    RETURN jsonb_build_object('reactivated', false, 'reason', 'multiple_active_licenses');
  END IF;

  SELECT l.id INTO v_license_id
  FROM public.licenses l
  JOIN public.subscriptions s ON s.id = l.subscription_id
  WHERE l.customer_id = v_customer_id AND l.status = 'active'
    AND (l.expires_at IS NULL OR l.expires_at > now())
    AND (s.status = 'active' OR
      (s.status = 'canceled' AND s.cancel_at_period_end = true AND s.current_period_end > now()))
  FOR UPDATE OF l;

  INSERT INTO public.license_reactivation_payments
    (provider_payment_id, event_id, customer_id, license_id, amount_cents)
  VALUES (trim(p_order_id), trim(p_event_id), v_customer_id, v_license_id, p_amount_cents)
  ON CONFLICT (provider_payment_id) DO NOTHING;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('reactivated', false, 'reason', 'payment_already_used');
  END IF;

  INSERT INTO public.license_device_binding_history
    (license_id, fingerprint_hash, device_name, activated_at, last_seen_at, revoked_at, reactivation_order_id)
  SELECT license_id, fingerprint_hash, device_name, activated_at, last_seen_at, revoked_at, trim(p_order_id)
  FROM public.devices WHERE license_id = v_license_id;
  DELETE FROM public.devices WHERE license_id = v_license_id;

  RETURN jsonb_build_object('reactivated', true, 'license_id', v_license_id,
    'message', 'Reativação paga confirmada. O próximo computador poderá ser vinculado.');
END;
$$;
REVOKE ALL ON FUNCTION public.reactivate_license_device_binding(text, text, text, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reactivate_license_device_binding(text, text, text, integer)
  TO service_role;
