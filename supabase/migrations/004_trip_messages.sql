-- ============================================================================
-- VahanaSetu Migration 004: Real-Time In-App Passenger-Driver Trip Messaging
-- Additive migration — preserves migrations 001, 002, and 003 completely.
-- ============================================================================

create table if not exists public.trip_messages (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  sender_role text not null check (sender_role in ('passenger', 'driver', 'admin')),
  sender_name text not null,
  body text not null check (char_length(body) > 0 and char_length(body) <= 500),
  delivery_status text not null default 'sent' check (delivery_status in ('sent', 'delivered', 'read')),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_trip_messages_trip_time on public.trip_messages(trip_id, created_at asc);

alter table public.trip_messages enable row level security;

-- Strict authorization: ONLY the assigned passenger or assigned driver (never unrelated users)
create policy "Only assigned passenger or driver reads trip messages" on public.trip_messages
  for select using (
    exists (
      select 1 from public.trips t
      where t.id = trip_messages.trip_id
        and (
          t.passenger_id = auth.uid()
          or exists (
            select 1 from public.drivers d
            where d.id = t.driver_id and d.profile_id = auth.uid()
          )
        )
    )
  );

create policy "Only assigned passenger or driver sends trip messages" on public.trip_messages
  for insert with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.trips t
      where t.id = trip_messages.trip_id
        and (
          t.passenger_id = auth.uid()
          or exists (
            select 1 from public.drivers d
            where d.id = t.driver_id and d.profile_id = auth.uid()
          )
        )
    )
  );

-- Enable Supabase Realtime replication for live chat messages (run once if needed):
-- alter publication supabase_realtime add table public.trip_messages;
