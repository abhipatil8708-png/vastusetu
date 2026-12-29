-- ============================================================================
-- VahanaSetu Migration 003: Complete Booking Lifecycle, Geofence & Family Watch
-- Additive migration — preserves migrations 001 & 002 completely.
-- ============================================================================

alter table public.trips
  add column if not exists booking_state text not null default 'searching'
    check (booking_state in (
      'searching', 'driver_assigned', 'driver_accepted', 'driver_approaching',
      'driver_arrived', 'trip_started', 'trip_completed',
      'no_drivers_available', 'driver_rejected', 'driver_cancelled',
      'passenger_cancelled', 'timed_out', 'passenger_no_show', 'interrupted'
    )),
  add column if not exists pickup_landmark text,
  add column if not exists driver_assigned_at timestamptz,
  add column if not exists driver_accepted_at timestamptz,
  add column if not exists driver_arrived_at timestamptz,
  add column if not exists cancelled_by text check (cancelled_by in ('passenger', 'driver', 'system', 'admin')),
  add column if not exists cancellation_reason text,
  add column if not exists rejected_driver_ids uuid[] not null default array[]::uuid[],
  add column if not exists vehicle_confirmed_by_passenger boolean not null default false,
  add column if not exists receipt_number text unique,
  add column if not exists delay_alert_count integer not null default 0;

create table if not exists public.booking_status_history (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  from_state text,
  to_state text not null,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_role text not null,
  note text,
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.trip_shares
  add column if not exists revoked_at timestamptz,
  add column if not exists can_view_live_location boolean not null default true;

create index if not exists idx_trips_booking_state on public.trips(booking_state);
create index if not exists idx_booking_history_trip on public.booking_status_history(trip_id, created_at desc);
create index if not exists idx_trip_shares_token on public.trip_shares(share_token) where is_active = true and revoked_at is null;

alter table public.booking_status_history enable row level security;

create policy "Authorized trip participants view booking history" on public.booking_status_history
  for select using (
    public.current_user_role() = 'admin'
    or exists (
      select 1 from public.trips t
      where t.id = booking_status_history.trip_id
        and (
          t.passenger_id = auth.uid()
          or exists (select 1 from public.drivers d where d.id = t.driver_id and d.profile_id = auth.uid())
        )
    )
  );

create policy "Authenticated participants append booking history" on public.booking_status_history
  for insert with check (
    public.current_user_role() = 'admin'
    or exists (
      select 1 from public.trips t
      where t.id = booking_status_history.trip_id
        and (
          t.passenger_id = auth.uid()
          or exists (select 1 from public.drivers d where d.id = t.driver_id and d.profile_id = auth.uid())
        )
    )
  );

-- NOTE: Revocable expiring family-share links should be resolved via a SECURITY DEFINER
-- RPC or Edge Function validating (share_token, is_active = true, revoked_at is null, expires_at > now()).
