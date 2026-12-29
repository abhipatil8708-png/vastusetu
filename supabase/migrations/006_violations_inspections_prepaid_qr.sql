-- =============================================================================
-- VahanaSetu Migration 006 — PS 6 Full-Stack Modules
-- Adds: violations, inspections, vehicle QR lifecycle, prepaid counter PIN slip,
--       secure shared-trip RPC, and Realtime publication setup.
-- Idempotent / incremental: preserves migrations 001–005 untouched.
-- =============================================================================

-- 1. Vehicle QR lifecycle management (Module 4)
alter table public.vehicles
  add column if not exists qr_status text not null default 'active'
    check (qr_status in ('active', 'revoked', 'expired')),
  add column if not exists qr_revoked_at timestamptz,
  add column if not exists qr_revoked_reason text,
  add column if not exists qr_reissued_count integer not null default 0;

create index if not exists idx_vehicles_qr_status on public.vehicles (qr_status);

-- 2. Prepaid Auto Counter & Digital PIN Slip fields on trips (Module 2 & 3)
alter table public.trips
  add column if not exists is_prepaid boolean not null default false,
  add column if not exists prepaid_pin text,
  add column if not exists prepaid_pin_verified boolean not null default false,
  add column if not exists prepaid_counter_name text,
  add column if not exists prepaid_paid_at timestamptz,
  add column if not exists receipt_issued_at timestamptz;

create index if not exists idx_trips_is_prepaid on public.trips (is_prepaid);

-- 3. Traffic Police Violations & Warnings table (Module 6)
create table if not exists public.violations (
  id uuid primary key default gen_random_uuid(),
  reference_number text not null unique,
  driver_id uuid references public.drivers(id) on delete set null,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  vehicle_registration text not null,
  complaint_id uuid references public.complaints(id) on delete set null,
  violation_type text not null
    check (violation_type in (
      'overcharging',
      'refusal_of_service',
      'expired_permit',
      'expired_insurance',
      'uncalibrated_meter',
      'unsafe_driving',
      'missing_qr_display',
      'document_mismatch',
      'other'
    )),
  severity text not null default 'medium'
    check (severity in ('low', 'medium', 'high', 'critical')),
  action_taken text not null default 'warning'
    check (action_taken in ('warning', 'notice', 'fine_recorded', 'suspension_recommended', 'dismissed')),
  description text not null,
  fine_amount numeric(10, 2) not null default 0 check (fine_amount >= 0),
  status text not null default 'open'
    check (status in ('open', 'under_review', 'resolved', 'appealed')),
  issued_by uuid references public.profiles(id) on delete set null,
  issued_by_name text,
  issued_at timestamptz not null default now(),
  resolution_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_violations_driver_id on public.violations (driver_id);
create index if not exists idx_violations_vehicle_id on public.violations (vehicle_id);
create index if not exists idx_violations_status on public.violations (status);

alter table public.violations enable row level security;

drop policy if exists "Admins manage violations" on public.violations;
create policy "Admins manage violations"
  on public.violations for all
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

drop policy if exists "Drivers read own violations" on public.violations;
create policy "Drivers read own violations"
  on public.violations for select
  using (
    exists (
      select 1 from public.drivers d
      where d.id = violations.driver_id and d.profile_id = auth.uid()
    )
  );

-- 4. Vehicle & Meter Inspections table (Module 6)
create table if not exists public.inspections (
  id uuid primary key default gen_random_uuid(),
  reference_number text not null unique,
  driver_id uuid references public.drivers(id) on delete set null,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  vehicle_registration text not null,
  inspector_id uuid references public.profiles(id) on delete set null,
  inspector_name text,
  inspection_date date not null default current_date,
  meter_status text not null default 'ok'
    check (meter_status in ('ok', 'needs_calibration', 'tampered', 'missing')),
  permit_status text not null default 'valid'
    check (permit_status in ('valid', 'expiring_soon', 'expired')),
  insurance_status text not null default 'valid'
    check (insurance_status in ('valid', 'expiring_soon', 'expired')),
  fitness_status text not null default 'valid'
    check (fitness_status in ('valid', 'expiring_soon', 'expired')),
  safety_items_ok boolean not null default true,
  result text not null default 'passed'
    check (result in ('passed', 'warning', 'failed')),
  notes text,
  next_due_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_inspections_driver_id on public.inspections (driver_id);
create index if not exists idx_inspections_vehicle_id on public.inspections (vehicle_id);
create index if not exists idx_inspections_result on public.inspections (result);

alter table public.inspections enable row level security;

drop policy if exists "Admins manage inspections" on public.inspections;
create policy "Admins manage inspections"
  on public.inspections for all
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

drop policy if exists "Drivers read own inspections" on public.inspections;
create policy "Drivers read own inspections"
  on public.inspections for select
  using (
    exists (
      select 1 from public.drivers d
      where d.id = inspections.driver_id and d.profile_id = auth.uid()
    )
  );

-- 5. Keep updated_at fresh on new tables
create or replace function public.vs_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_violations_updated_at on public.violations;
create trigger trg_violations_updated_at
  before update on public.violations
  for each row execute function public.vs_set_updated_at();

drop trigger if exists trg_inspections_updated_at on public.inspections;
create trigger trg_inspections_updated_at
  before update on public.inspections
  for each row execute function public.vs_set_updated_at();

-- 6. Secure Family Live Watch RPC (revoked or expired links return zero rows)
create or replace function public.get_shared_trip(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_result jsonb;
begin
  select jsonb_build_object(
    'share_token', ts.share_token,
    'recipient_name', ts.recipient_name,
    'expires_at', ts.expires_at,
    'trip_reference', t.reference_code,
    'pickup_name', t.pickup_name,
    'destination_name', t.destination_name,
    'status', t.status,
    'booking_state', t.booking_state,
    'vehicle_registration', v.registration_number,
    'driver_name', p.full_name,
    'driver_verified', (d.verification_status = 'verified'),
    'estimated_fare', t.estimated_fare,
    'distance_km', t.distance_km
  )
  into v_result
  from public.trip_shares ts
  join public.trips t on t.id = ts.trip_id
  left join public.drivers d on d.id = t.driver_id
  left join public.profiles p on p.id = d.profile_id
  left join public.vehicles v on v.id = t.vehicle_id
  where ts.share_token = p_token
    and ts.is_active = true
    and ts.revoked_at is null
    and ts.expires_at > now()
  limit 1;

  return v_result;
end;
$$;

grant execute on function public.get_shared_trip(text) to anon, authenticated;

-- 7. Safe Supabase Realtime publication registration (skip if already added)
do $$
declare
  t text;
begin
  foreach t in array array[
    'trips',
    'complaints',
    'trip_messages',
    'driver_live_locations',
    'violations',
    'inspections'
  ] loop
    if exists (
      select 1 from pg_tables where schemaname = 'public' and tablename = t
    ) and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
