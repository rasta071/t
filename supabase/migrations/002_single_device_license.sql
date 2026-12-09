-- J4N Fix: vincula cada licença a um único computador por padrão.
-- Esta migração precisa ser aplicada ao projeto Supabase antes de publicar a Edge Function.

alter table public.licenses
  alter column device_limit set default 1;

create or replace function public.claim_license_device(
  p_license_key text,
  p_device_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_license public.licenses%rowtype;
  v_devices_count integer;
begin
  if coalesce(trim(p_license_key), '') = '' or coalesce(trim(p_device_hash), '') = '' then
    return jsonb_build_object('valid', false, 'status', 'invalid_request', 'message', 'Chave ou identificação do computador ausente.');
  end if;

  select * into v_license
  from public.licenses
  where license_key = upper(trim(p_license_key))
  for update;

  if not found then
    return jsonb_build_object('valid', false, 'status', 'invalid_key', 'message', 'Licença não encontrada.');
  end if;

  if v_license.status <> 'active' then
    return jsonb_build_object('valid', false, 'status', v_license.status, 'message', 'Esta licença não está ativa.');
  end if;

  if v_license.expires_at is not null and v_license.expires_at <= now() then
    update public.licenses set status = 'expired', updated_at = now() where id = v_license.id;
    return jsonb_build_object('valid', false, 'status', 'expired', 'message', 'Esta licença expirou.');
  end if;

  if exists (
    select 1 from public.license_devices
    where license_id = v_license.id and device_hash = p_device_hash
  ) then
    update public.license_devices
      set last_seen_at = now()
      where license_id = v_license.id and device_hash = p_device_hash;
  else
    select count(*) into v_devices_count
    from public.license_devices
    where license_id = v_license.id;

    if v_devices_count >= v_license.device_limit then
      return jsonb_build_object('valid', false, 'status', 'device_limit', 'message', 'Esta licença já está vinculada a outro computador.');
    end if;

    insert into public.license_devices (license_id, device_hash, last_seen_at)
    values (v_license.id, p_device_hash, now());
  end if;

  return jsonb_build_object(
    'valid', true,
    'status', 'active',
    'message', 'Licença validada neste computador.',
    'planName', v_license.plan_name,
    'expiresAt', v_license.expires_at,
    'deviceLimit', v_license.device_limit
  );
end;
$$;

revoke all on function public.claim_license_device(text, text) from public, anon, authenticated;
grant execute on function public.claim_license_device(text, text) to service_role;
