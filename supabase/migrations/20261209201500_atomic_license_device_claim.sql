CREATE OR REPLACE FUNCTION public.claim_license_device(
  p_license_id uuid,
  p_fingerprint_hash text,
  p_device_name text DEFAULT NULL,
  p_max_devices integer DEFAULT 1
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_existing public.devices%ROWTYPE;
  v_active_count integer;
  v_device_limit integer;
BEGIN
  IF p_license_id IS NULL
     OR p_fingerprint_hash IS NULL
     OR length(trim(p_fingerprint_hash)) < 32
     OR length(trim(p_fingerprint_hash)) > 128 THEN
    RAISE EXCEPTION 'Invalid device claim parameters';
  END IF;

  v_device_limit := least(greatest(coalesce(p_max_devices, 1), 1), 10);

  -- Serializes all claims for the same license, preventing simultaneous
  -- requests from exceeding the device limit.
  PERFORM pg_advisory_xact_lock(hashtextextended(p_license_id::text, 0));

  SELECT *
  INTO v_existing
  FROM public.devices
  WHERE license_id = p_license_id
    AND fingerprint_hash = trim(p_fingerprint_hash)
  FOR UPDATE;

  SELECT count(*)::integer
  INTO v_active_count
  FROM public.devices
  WHERE license_id = p_license_id
    AND revoked_at IS NULL;

  IF FOUND AND v_existing.id IS NOT NULL THEN
    IF v_existing.revoked_at IS NULL THEN
      UPDATE public.devices
      SET last_seen_at = now(),
          device_name = coalesce(nullif(trim(p_device_name), ''), device_name)
      WHERE id = v_existing.id;

      RETURN jsonb_build_object(
        'allowed', true,
        'already_activated', true,
        'active_devices', v_active_count,
        'device_limit', v_device_limit
      );
    END IF;

    IF v_active_count >= v_device_limit THEN
      RETURN jsonb_build_object(
        'allowed', false,
        'already_activated', false,
        'active_devices', v_active_count,
        'device_limit', v_device_limit
      );
    END IF;

    UPDATE public.devices
    SET revoked_at = NULL,
        activated_at = now(),
        last_seen_at = now(),
        device_name = coalesce(nullif(trim(p_device_name), ''), device_name)
    WHERE id = v_existing.id;

    RETURN jsonb_build_object(
      'allowed', true,
      'already_activated', false,
      'active_devices', v_active_count + 1,
      'device_limit', v_device_limit
    );
  END IF;

  IF v_active_count >= v_device_limit THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'already_activated', false,
      'active_devices', v_active_count,
      'device_limit', v_device_limit
    );
  END IF;

  INSERT INTO public.devices (
    license_id, fingerprint_hash, device_name, last_seen_at
  )
  VALUES (
    p_license_id,
    trim(p_fingerprint_hash),
    nullif(trim(coalesce(p_device_name, '')), ''),
    now()
  );

  RETURN jsonb_build_object(
    'allowed', true,
    'already_activated', false,
    'active_devices', v_active_count + 1,
    'device_limit', v_device_limit
  );
END;
$$;

REVOKE ALL ON FUNCTION public.claim_license_device(uuid, text, text, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_license_device(uuid, text, text, integer)
  TO service_role;
