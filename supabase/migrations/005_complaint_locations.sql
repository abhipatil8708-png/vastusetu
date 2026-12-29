-- ============================================================================
-- VahanaSetu Migration 005: Complaint Geographic Coordinates & Hotspot Fields
-- Additive migration — preserves migrations 001–004 and existing complaints.
-- ============================================================================

alter table public.complaints
  add column if not exists latitude double precision,
  add column if not exists longitude double precision,
  add column if not exists address text,
  add column if not exists landmark text,
  add column if not exists ward text,
  add column if not exists location_accuracy numeric(8, 2),
  add column if not exists location_source text not null default 'unavailable'
    check (location_source in ('gps', 'manual_map', 'demo_seed', 'unavailable'));

-- Backfill existing nullable incident_lat/incident_lng if present without overwriting newer values
update public.complaints
set
  latitude = coalesce(latitude, incident_lat),
  longitude = coalesce(longitude, incident_lng),
  location_source = case
    when (latitude is not null or incident_lat is not null) then 'demo_seed'
    else 'unavailable'
  end
where latitude is null and incident_lat is not null;

create index if not exists idx_complaints_geo
  on public.complaints(latitude, longitude)
  where latitude is not null and longitude is not null;

create index if not exists idx_complaints_ward on public.complaints(ward);

-- Note: Enable Supabase Realtime for live Police Hotspot Map updates:
-- alter publication supabase_realtime add table public.complaints;
-- RLS policies from migration 001 already restrict complaint reads to:
--   reporter_id = auth.uid() | assigned driver | current_user_role() = 'admin'
-- Unrelated passengers cannot read another passenger's complaint coordinates or evidence.
