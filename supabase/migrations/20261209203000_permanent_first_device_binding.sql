-- J4N Fix: binding permanente do primeiro computador.
-- Uma licença que já possui qualquer registro de dispositivo não pode ser
-- reivindicada por outro fingerprint, mesmo após revogação do registro.
create or replace function public.claim_license_device(
  p_license_id uuid,
  p_fingerprint_hash text,
  p_device_name text default null,
  p_max_devices integer default 1
)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog', 'public'
as $function$
declare
  v_existing public.devices%rowtype;
  v_has_binding boolean;
  v_device_limit integer := 1;
begin
  if p_license_id is null
     or p_fingerprint_hash is null
     or length(trim(p_fingerprint_hash)) < 32
     or length(trim(p_fingerprint_hash)) > 128 then
    raise exception 'Invalid device claim parameters';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_license_id::text, 0));
  select * into v_existing
  from public.devices
  where license_id = p_license_id
    and fingerprint_hash = trim(p_fingerprint_hash)
  order by activated_at asc
  limit 1
  for update;
  if v_existing.id is not null then
    if v_existing.revoked_at is not null then
      return jsonb_build_object('allowed', false, 'already_activated', false,
        'active_devices', 0, 'device_limit', v_device_limit, 'reason', 'binding_revoked');
    end if;
    update public.devices
    set last_seen_at = now(),
        device_name = coalesce(nullif(trim(p_device_name), ''), device_name)
    where id = v_existing.id;
    return jsonb_build_object('allowed', true, 'already_activated', true,
      'active_devices', 1, 'device_limit', v_device_limit);
  end if;
  select exists(select 1 from public.devices where license_id = p_license_id)
    into v_has_binding;
  if v_has_binding then
    return jsonb_build_object('allowed', false, 'already_activated', false,
      'active_devices', 1, 'device_limit', v_device_limit, 'reason', 'permanent_device_binding');
  end if;
  insert into public.devices (license_id, fingerprint_hash, device_name, last_seen_at)
  values (p_license_id, trim(p_fingerprint_hash),
    nullif(trim(coalesce(p_device_name, '')), ''), now());
  return jsonb_build_object('allowed', true, 'already_activated', false,
    'active_devices', 1, 'device_limit', v_device_limit);
end;
$function$;
