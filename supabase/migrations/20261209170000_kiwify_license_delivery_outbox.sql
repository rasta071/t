CREATE TABLE IF NOT EXISTS public.license_delivery_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id text NOT NULL UNIQUE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  subscription_id uuid NOT NULL REFERENCES public.subscriptions(id) ON DELETE CASCADE,
  recipient_email text NOT NULL,
  key_ciphertext text NOT NULL,
  key_iv text NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'sent', 'failed')),
  attempt_count integer NOT NULL DEFAULT 0,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz
);

ALTER TABLE public.license_delivery_outbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.license_delivery_outbox FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.license_delivery_outbox TO service_role;

CREATE INDEX IF NOT EXISTS idx_license_delivery_outbox_pending
  ON public.license_delivery_outbox (status, created_at)
  WHERE status <> 'sent';

CREATE OR REPLACE FUNCTION public.provision_kiwify_sale(
  p_event_id text,
  p_order_id text,
  p_provider_subscription_id text,
  p_email text,
  p_full_name text,
  p_plan text,
  p_period_end timestamptz,
  p_key_hash text,
  p_key_ciphertext text,
  p_key_iv text,
  p_amount_cents integer DEFAULT NULL,
  p_max_devices integer DEFAULT 1
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_customer_id uuid;
  v_subscription_id uuid;
  v_license_id uuid;
  v_outbox_id uuid;
BEGIN
  IF p_event_id IS NULL OR length(trim(p_event_id)) = 0
     OR p_provider_subscription_id IS NULL OR length(trim(p_provider_subscription_id)) = 0
     OR p_email IS NULL OR position('@' IN p_email) < 2
     OR p_plan NOT IN ('basic', 'plus', 'ultimate')
     OR p_period_end IS NULL OR p_period_end <= now()
     OR p_max_devices < 1 OR p_max_devices > 10 THEN
    RAISE EXCEPTION 'Invalid Kiwify license provisioning data';
  END IF;

  INSERT INTO public.customers (email, full_name)
  VALUES (lower(trim(p_email)), nullif(trim(coalesce(p_full_name, '')), ''))
  ON CONFLICT (email) DO UPDATE
    SET full_name = coalesce(EXCLUDED.full_name, public.customers.full_name)
  RETURNING id INTO v_customer_id;

  INSERT INTO public.subscriptions (
    customer_id, provider, provider_subscription_id, plan,
    status, current_period_end, cancel_at_period_end, updated_at
  )
  VALUES (
    v_customer_id, 'kiwify', trim(p_provider_subscription_id), p_plan,
    'active', p_period_end, false, now()
  )
  ON CONFLICT (provider_subscription_id) DO NOTHING
  RETURNING id INTO v_subscription_id;

  IF v_subscription_id IS NULL THEN
    SELECT id INTO v_subscription_id
    FROM public.subscriptions
    WHERE provider = 'kiwify'
      AND provider_subscription_id = trim(p_provider_subscription_id)
    FOR UPDATE;

    UPDATE public.subscriptions
    SET plan = p_plan,
        status = 'active',
        current_period_end = p_period_end,
        cancel_at_period_end = false,
        updated_at = now()
    WHERE id = v_subscription_id;

    UPDATE public.licenses
    SET plan = p_plan,
        status = 'active',
        expires_at = p_period_end
    WHERE subscription_id = v_subscription_id;

    SELECT id INTO v_license_id
    FROM public.licenses
    WHERE subscription_id = v_subscription_id;

    INSERT INTO public.payments (
      subscription_id, provider_payment_id, amount_cents, currency, status, paid_at
    )
    VALUES (v_subscription_id, p_order_id, p_amount_cents, 'BRL', 'paid', now())
    ON CONFLICT (provider_payment_id) DO NOTHING;

    RETURN jsonb_build_object(
      'created', false,
      'subscription_id', v_subscription_id,
      'license_id', v_license_id,
      'outbox_id', NULL
    );
  END IF;

  INSERT INTO public.licenses (
    customer_id, subscription_id, key_hash, plan, status, expires_at, max_devices
  )
  VALUES (
    v_customer_id, v_subscription_id, p_key_hash, p_plan, 'active', p_period_end, p_max_devices
  )
  RETURNING id INTO v_license_id;

  INSERT INTO public.license_delivery_outbox (
    event_id, customer_id, subscription_id, recipient_email,
    key_ciphertext, key_iv, status
  )
  VALUES (
    p_event_id, v_customer_id, v_subscription_id, lower(trim(p_email)),
    p_key_ciphertext, p_key_iv, 'pending'
  )
  RETURNING id INTO v_outbox_id;

  INSERT INTO public.payments (
    subscription_id, provider_payment_id, amount_cents, currency, status, paid_at
  )
  VALUES (v_subscription_id, p_order_id, p_amount_cents, 'BRL', 'paid', now())
  ON CONFLICT (provider_payment_id) DO NOTHING;

  RETURN jsonb_build_object(
    'created', true,
    'subscription_id', v_subscription_id,
    'license_id', v_license_id,
    'outbox_id', v_outbox_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.provision_kiwify_sale(
  text, text, text, text, text, text, timestamptz, text, text, text, integer, integer
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.provision_kiwify_sale(
  text, text, text, text, text, text, timestamptz, text, text, text, integer, integer
) TO service_role;
