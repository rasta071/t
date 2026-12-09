create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  full_name text,
  kiwify_customer_id text unique,
  created_at timestamptz not null default now()
);

create table if not exists public.licenses (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers(id) on delete cascade,
  license_key text not null unique,
  plan_name text not null default 'J4N Fix Essential',
  status text not null check (status in ('active', 'expired', 'canceled', 'suspended', 'refunded')),
  device_limit integer not null default 2 check (device_limit > 0),
  expires_at timestamptz,
  grace_until timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.license_devices (
  id uuid primary key default gen_random_uuid(),
  license_id uuid not null references public.licenses(id) on delete cascade,
  device_hash text not null,
  device_label text,
  last_seen_at timestamptz not null default now(),
  unique (license_id, device_hash)
);

create table if not exists public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'kiwify',
  event_id text not null unique,
  event_type text not null,
  payload jsonb not null,
  processed_at timestamptz not null default now()
);

alter table public.customers enable row level security;
alter table public.licenses enable row level security;
alter table public.license_devices enable row level security;
alter table public.webhook_events enable row level security;
