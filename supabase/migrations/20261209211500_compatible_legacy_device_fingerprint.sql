-- Preserve current activations while upgrading from the old hostname/user fingerprint.
CREATE OR REPLACE FUNCTION public.claim_license_device_compatible(
  p_license_id uuid,
  p_fingerprint_hash text,
  p_legacy_fingerprint_hash text,
  p_device_name text DEFAULT NULL,
  p_max_devices integer DEFAULT 1
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_existing public.devices%rowtype;
  v_device_limit integer := 1;
BEGIN
  IF p_license_id IS NULL
     OR p_fingerprint_hash IS NULL
     OR length(trim(p_fingerprint_hash)) < 32
     OR length(trim(p_fingerprint_hash)) > 128
     OR (p_legacy_fingerprint_hash IS NOT NULL AND
         (length(trim(p_legacy_fingerprint_hash)) < 32 OR length(trim(p_legacy_fingerprint_hash)) > 128)) THEN
    RAISE EXCEPTION 'Invalid device claim parameters';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(p_license_id::text, 0));

  SELECT * INTO v_existing
  FROM public.devices
  WHERE license_id = p_license_id AND fingerprint_hash = trim(p_fingerprint_hash)
  ORDER BY activated_at ASC
  LIMIT 1
  FOR UPDATE;

  IF v_existing.id IS NOT NULL THEN
    IF v_existing.revoked_at IS NOT NULL THEN
      RETURN jsonb_build_object('allowed', false, 'already_activated', false,
        'active_devices', 0, 'device_limit', v_device_limit, 'reason', 'binding_revoked');
    END IF;
    UPDATE public.devices
    SET last_seen_at = now(),
        device_name = coalesce(nullif(trim(p_device_name), ''), device_name)
    WHERE id = v_existing.id;
    RETURN jsonb_build_object('allowed', true, 'already_activated', true,
      'active_devices', 1, 'device_limit', v_device_limit);
  END IF;

  -- One-time migration: only the exact previous identity already stored for
  -- this license can be upgraded. This prevents existing customers being
  -- locked out by the stronger v2 fingerprint.
  IF p_legacy_fingerprint_hash IS NOT NULL THEN
    SELECT * INTO v_existing
    FROM public.devices
    WHERE license_id = p_license_id
      AND fingerprint_hash = trim(p_legacy_fingerprint_hash)
    ORDER BY activated_at ASC
    LIMIT 1
    FOR UPDATE;

    IF v_existing.id IS NOT NULL THEN
      IF v_existing.revoked_at IS NOT NULL THEN
        RETURN jsonb_build_object('allowed', false, 'already_activated', false,
          'active_devices', 0, 'device_limit', v_device_limit, 'reason', 'binding_revoked');
      END IF;
      UPDATE public.devices
      SET fingerprint_hash = trim(p_fingerprint_hash),
          last_seen_at = now(),
          device_name = coalesce(nullif(trim(p_device_name), ''), device_name)
      WHERE id = v_existing.id;
      RETURN jsonb_build_object('allowed', true, 'already_activated', true,
        'active_devices', 1, 'device_limit', v_device_limit, 'migrated_legacy_binding', true);
    END IF;
  END IF;

  IF EXISTS (SELECT 1 FROM public.devices WHERE license_id = p_license_id) THEN
    RETURN jsonb_build_object('allowed', false, 'already_activated', false,
      'active_devices', 1, 'device_limit', v_device_limit, 'reason', 'permanent_device_binding');
  END IF;

  INSERT INTO public.devices (license_id, fingerprint_hash, device_name, last_seen_at)
  VALUES (p_license_id, trim(p_fingerprint_hash),
    nullif(trim(coalesce(p_device_name, '')), ''), now());

  RETURN jsonb_build_object('allowed', true, 'already_activated', false,
    'active_devices', 1, 'device_limit', v_device_limit);
END;
$$;

REVOKE ALL ON FUNCTION public.claim_license_device_compatible(uuid, text, text, text, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_license_device_compatible(uuid, text, text, text, integer)
  TO service_role;
