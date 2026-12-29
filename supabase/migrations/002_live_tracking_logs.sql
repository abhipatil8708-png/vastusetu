-- ============================================================================
-- VahanaSetu Migration 002: Real-Time GPS Tracking & Route Deviation Events
-- Additive migration — preserves 001_initial_schema.sql completely.
-- ============================================================================

alter table public.trips
  drop constraint if exists trips_status_check;

alter table public.trips
  add constraint trips_status_check
  check (status in ('estimated', 'requested', 'accepted', 'in_progress', 'completed', 'cancelled'));

alter table public.trips
  add column if not exists end_lat double precision,
  add column if not exists end_lng double precision,
  add column if not exists distance_travelled_km numeric(7, 2) default 0,
  add column if not exists reroute_count integer default 0,
  add column if not exists route_deviation_detected boolean default false;

create table if not exists public.driver_live_locations (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  driver_id uuid not null references public.drivers(id) on delete cascade,
  latitude double precision not null,
  longitude double precision not null,
  accuracy_meters numeric(8, 2),
  heading numeric(6, 2),
  speed_kmh numeric(6, 2),
  distance_off_route_m numeric(8, 2) default 0,
  route_status text not null default 'on_route' check (route_status in ('on_route', 'checking', 'deviated')),
  is_demo_simulation boolean not null default false,
  recorded_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.trip_route_events (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  event_type text not null check (event_type in ('trip_started', 'checking_route', 'deviation_detected', 'rerouted', 'back_on_route', 'trip_completed')),
  message text not null,
  distance_off_route_m numeric(8, 2),
  latitude double precision,
  longitude double precision,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_live_loc_trip_time on public.driver_live_locations(trip_id, recorded_at desc);
create index if not exists idx_route_events_trip on public.trip_route_events(trip_id, created_at desc);

alter table public.driver_live_locations enable row level security;
alter table public.trip_route_events enable row level security;

-- Strict authorization: ONLY trip passenger, assigned driver, or admin
create policy "Authorized trip participants read live locations" on public.driver_live_locations
  for select using (
    public.current_user_role() = 'admin'
    or exists (
      select 1 from public.trips t
      where t.id = driver_live_locations.trip_id
        and (
          t.passenger_id = auth.uid()
          or exists (select 1 from public.drivers d where d.id = t.driver_id and d.profile_id = auth.uid())
        )
    )
  );

create policy "Assigned driver writes live locations during active trip" on public.driver_live_locations
  for insert with check (
    exists (
      select 1 from public.drivers d
      join public.trips t on t.driver_id = d.id
      where d.id = driver_live_locations.driver_id
        and d.profile_id = auth.uid()
        and t.id = driver_live_locations.trip_id
        and t.status = 'in_progress'
    )
  );

create policy "Authorized trip participants read route events" on public.trip_route_events
  for select using (
    public.current_user_role() = 'admin'
    or exists (
      select 1 from public.trips t
      where t.id = trip_route_events.trip_id
        and (
          t.passenger_id = auth.uid()
          or exists (select 1 from public.drivers d where d.id = t.driver_id and d.profile_id = auth.uid())
        )
    )
  );

create policy "Driver or admin inserts route events" on public.trip_route_events
  for insert with check (
    public.current_user_role() = 'admin'
    or exists (
      select 1 from public.trips t
      join public.drivers d on d.id = t.driver_id
      where t.id = trip_route_events.trip_id and d.profile_id = auth.uid()
    )
  );
