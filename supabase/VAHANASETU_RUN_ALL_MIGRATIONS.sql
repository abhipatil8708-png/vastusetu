-- ============================================================================
-- VahanaSetu — CONSOLIDATED IDEMPOTENT SUPABASE MIGRATION SCRIPT (001–007)
-- Safe to run once or re-run in Supabase Dashboard -> SQL Editor.
-- Preserves all existing auth.users and table rows (NO DROP TABLE / DELETE).
-- Creates all 23 tables, RLS policies, triggers, get_shared_trip RPC,
-- Realtime publication entries, and non-destructively backfills profiles.
-- ============================================================================

-- >>>>>>>>>>>>>>>> BEGIN 001_initial_schema.sql >>>>>>>>>>>>>>>>
-- ============================================================================
-- VahanaSetu: Karnataka Auto-Rickshaw Transport Management & Passenger Protection
-- Migration 001: Complete Relational Schema, Indexes, Triggers & RLS Policies
-- NOTE: Hackathon prototype schema — not an official Government of Karnataka DB.
-- ============================================================================

create extension if not exists "pgcrypto";

-- Helper function for automatic updated_at timestamps
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. profiles (linked to auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  phone text,
  role text not null check (role in ('passenger', 'driver', 'admin', 'fare_mitra')),
  preferred_language text not null default 'en' check (preferred_language in ('en', 'kn')),
  city text not null default 'Shivamogga',
  emergency_contact_name text,
  emergency_contact_phone text,
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 2. auto_stands
-- ----------------------------------------------------------------------------
create table if not exists public.auto_stands (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name_en text not null,
  name_kn text not null,
  city text not null default 'Shivamogga',
  area text not null,
  latitude double precision not null,
  longitude double precision not null,
  capacity integer not null default 20 check (capacity > 0),
  is_participating boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 3. fare_mitra_locations
-- ----------------------------------------------------------------------------
create table if not exists public.fare_mitra_locations (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name_en text not null,
  name_kn text not null,
  location_type text not null check (location_type in ('auto_stand', 'bus_station', 'hospital', 'govt_service_centre', 'local_shop', 'railway_station')),
  address text not null,
  city text not null default 'Shivamogga',
  latitude double precision not null,
  longitude double precision not null,
  operating_hours text not null default '07:00 AM - 09:00 PM',
  contact_phone text,
  partner_name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 4. drivers
-- ----------------------------------------------------------------------------
create table if not exists public.drivers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  license_number text not null unique,
  license_expiry date not null,
  badge_number text unique,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected', 'suspended')),
  rejection_reason text,
  verified_by uuid references public.profiles(id) on delete set null,
  verified_at timestamptz,
  is_available boolean not null default false,
  current_stand_id uuid references public.auto_stands(id) on delete set null,
  years_experience integer not null default 0 check (years_experience >= 0),
  languages_spoken text[] not null default array['Kannada', 'English'],
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 5. vehicles
-- ----------------------------------------------------------------------------
create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.drivers(id) on delete cascade,
  registration_number text not null unique,
  make_model text not null,
  fuel_type text not null check (fuel_type in ('LPG', 'CNG', 'Electric', 'Petrol')),
  manufacture_year integer not null check (manufacture_year >= 1995 and manufacture_year <= 2030),
  permit_number text not null,
  permit_expiry date not null,
  insurance_policy_number text not null,
  insurance_expiry date not null,
  fitness_expiry date,
  meter_calibrated_at date,
  qr_code_token text not null unique,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected', 'suspended')),
  last_latitude double precision,
  last_longitude double precision,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 6. vehicle_documents
-- ----------------------------------------------------------------------------
create table if not exists public.vehicle_documents (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.drivers(id) on delete cascade,
  vehicle_id uuid references public.vehicles(id) on delete cascade,
  document_type text not null check (document_type in ('driving_license', 'rc_book', 'permit', 'insurance', 'fitness_certificate', 'meter_calibration')),
  file_name text not null,
  storage_path text not null,
  mime_type text,
  expiry_date date,
  review_status text not null default 'pending' check (review_status in ('pending', 'approved', 'rejected', 'mismatch_flagged')),
  ocr_extracted_json jsonb,
  ocr_mismatch_flags text[] not null default array[]::text[],
  ocr_mode text not null default 'demo' check (ocr_mode in ('live', 'demo')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 7. fare_tariffs
-- ----------------------------------------------------------------------------
create table if not exists public.fare_tariffs (
  id uuid primary key default gen_random_uuid(),
  version_code text not null unique,
  city text not null default 'Shivamogga',
  title text not null,
  is_sample_demo boolean not null default true,
  minimum_fare numeric(10, 2) not null check (minimum_fare >= 0),
  included_distance_km numeric(6, 2) not null check (included_distance_km >= 0),
  per_km_rate numeric(10, 2) not null check (per_km_rate >= 0),
  waiting_charge_per_15min numeric(10, 2) not null default 0 check (waiting_charge_per_15min >= 0),
  night_surcharge_percent numeric(5, 2) not null default 0 check (night_surcharge_percent >= 0 and night_surcharge_percent <= 100),
  night_start_hour integer not null default 22 check (night_start_hour between 0 and 23),
  night_end_hour integer not null default 5 check (night_end_hour between 0 and 23),
  luggage_charge numeric(10, 2) not null default 0 check (luggage_charge >= 0),
  applicable_conditions_en text not null,
  applicable_conditions_kn text not null,
  effective_from date not null,
  status text not null default 'draft' check (status in ('draft', 'active', 'archived')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 8. trips
-- ----------------------------------------------------------------------------
create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique,
  passenger_id uuid references public.profiles(id) on delete set null,
  driver_id uuid references public.drivers(id) on delete set null,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  tariff_id uuid references public.fare_tariffs(id) on delete set null,
  pickup_name text not null,
  pickup_lat double precision not null,
  pickup_lng double precision not null,
  destination_name text not null,
  destination_lat double precision not null,
  destination_lng double precision not null,
  distance_km numeric(7, 2) not null check (distance_km >= 0),
  waiting_minutes integer not null default 0 check (waiting_minutes >= 0),
  is_night_trip boolean not null default false,
  estimated_fare numeric(10, 2) not null check (estimated_fare >= 0),
  quoted_fare numeric(10, 2),
  final_fare_paid numeric(10, 2),
  fare_discrepancy_flagged boolean not null default false,
  status text not null default 'requested' check (status in ('estimated', 'requested', 'in_progress', 'completed', 'cancelled')),
  passenger_rating integer check (passenger_rating between 1 and 5),
  passenger_feedback text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 9. trip_shares
-- ----------------------------------------------------------------------------
create table if not exists public.trip_shares (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  shared_by uuid not null references public.profiles(id) on delete cascade,
  share_token text not null unique,
  recipient_name text not null,
  recipient_phone text not null,
  channel text not null default 'link' check (channel in ('link', 'sms_preview', 'whatsapp_preview')),
  expires_at timestamptz not null,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 10. complaints
-- ----------------------------------------------------------------------------
create table if not exists public.complaints (
  id uuid primary key default gen_random_uuid(),
  reference_number text not null unique,
  reporter_id uuid references public.profiles(id) on delete set null,
  reporter_role text not null default 'passenger' check (reporter_role in ('passenger', 'fare_mitra', 'driver', 'anonymous')),
  reporter_name text not null,
  reporter_phone text,
  trip_id uuid references public.trips(id) on delete set null,
  driver_id uuid references public.drivers(id) on delete set null,
  vehicle_registration text not null,
  is_vehicle_registered boolean not null default false,
  category text not null check (category in ('overcharging', 'refusal_of_service', 'harassment', 'lost_property', 'unsafe_driving', 'other')),
  description text not null,
  pickup_location text,
  destination_location text,
  incident_lat double precision,
  incident_lng double precision,
  estimated_fare numeric(10, 2),
  quoted_fare numeric(10, 2),
  final_fare_paid numeric(10, 2),
  status text not null default 'submitted' check (status in ('submitted', 'under_review', 'investigating', 'driver_responded', 'resolved', 'dismissed')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  ai_category text,
  ai_summary text,
  ai_urgency_indicators text[] not null default array[]::text[],
  ai_suggested_department text,
  ai_confidence numeric(4, 3) check (ai_confidence between 0 and 1),
  ai_mode text not null default 'demo' check (ai_mode in ('live', 'demo')),
  human_reviewed_by uuid references public.profiles(id) on delete set null,
  human_reviewed_at timestamptz,
  human_override_note text,
  driver_response text,
  driver_appeal_status text check (driver_appeal_status in ('none', 'appealed', 'upheld', 'accepted')),
  resolution_notes text,
  incident_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 11. complaint_evidence
-- ----------------------------------------------------------------------------
create table if not exists public.complaint_evidence (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  uploaded_by uuid references public.profiles(id) on delete set null,
  file_name text not null,
  storage_path text not null,
  mime_type text,
  note text,
  created_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 12. complaint_assignments
-- ----------------------------------------------------------------------------
create table if not exists public.complaint_assignments (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  assigned_to uuid not null references public.profiles(id) on delete cascade,
  assigned_by uuid references public.profiles(id) on delete set null,
  department text not null,
  notes text,
  assigned_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 13. fare_mitra_assistance
-- ----------------------------------------------------------------------------
create table if not exists public.fare_mitra_assistance (
  id uuid primary key default gen_random_uuid(),
  reference_number text not null unique,
  helper_id uuid not null references public.profiles(id) on delete restrict,
  location_id uuid not null references public.fare_mitra_locations(id) on delete restrict,
  passenger_label text not null default 'Walk-in Passenger',
  language_used text not null default 'kn' check (language_used in ('en', 'kn')),
  pickup_name text not null,
  destination_name text not null,
  distance_km numeric(7, 2) not null check (distance_km >= 0),
  estimated_fare numeric(10, 2) not null check (estimated_fare >= 0),
  vehicle_registration text,
  driver_quoted_fare numeric(10, 2),
  final_fare_paid numeric(10, 2),
  incident_type text not null default 'fare_check' check (incident_type in ('fare_check', 'overcharge_dispute', 'service_refusal', 'elderly_guidance')),
  discrepancy_flagged boolean not null default false,
  escalated_complaint_id uuid references public.complaints(id) on delete set null,
  notes text,
  status text not null default 'assisted' check (status in ('assisted', 'flagged_for_review', 'escalated_to_authority', 'resolved')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 14. queue_tokens
-- ----------------------------------------------------------------------------
create table if not exists public.queue_tokens (
  id uuid primary key default gen_random_uuid(),
  token_number text not null,
  stand_id uuid not null references public.auto_stands(id) on delete cascade,
  driver_id uuid references public.drivers(id) on delete set null,
  passenger_id uuid references public.profiles(id) on delete set null,
  destination_name text,
  queue_type text not null check (queue_type in ('driver_stand', 'passenger_wait')),
  status text not null default 'waiting' check (status in ('waiting', 'called', 'completed', 'cancelled')),
  issued_at timestamptz not null default timezone('utc', now()),
  completed_at timestamptz
);

-- ----------------------------------------------------------------------------
-- 15. lost_found_reports
-- ----------------------------------------------------------------------------
create table if not exists public.lost_found_reports (
  id uuid primary key default gen_random_uuid(),
  reference_number text not null unique,
  reporter_id uuid references public.profiles(id) on delete set null,
  trip_id uuid references public.trips(id) on delete set null,
  vehicle_registration text,
  report_type text not null check (report_type in ('lost', 'found')),
  item_category text not null,
  item_description text not null,
  route_details text,
  contact_phone text not null,
  status text not null default 'open' check (status in ('open', 'matched', 'returned', 'closed')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 16. notifications
-- ----------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  message text not null,
  category text not null default 'info' check (category in ('info', 'success', 'warning', 'alert')),
  link_path text,
  is_read boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 17. admin_audit_logs
-- ----------------------------------------------------------------------------
create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_name text not null,
  actor_role text not null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

-- ============================================================================
-- INDEXES
-- ============================================================================
create index if not exists idx_drivers_status on public.drivers(verification_status);
create index if not exists idx_vehicles_reg on public.vehicles(registration_number);
create index if not exists idx_vehicles_status on public.vehicles(verification_status);
create index if not exists idx_vehicle_docs_driver on public.vehicle_documents(driver_id);
create index if not exists idx_tariffs_status on public.fare_tariffs(status, city);
create index if not exists idx_trips_passenger on public.trips(passenger_id);
create index if not exists idx_trips_driver on public.trips(driver_id);
create index if not exists idx_complaints_status on public.complaints(status);
create index if not exists idx_complaints_category on public.complaints(category);
create index if not exists idx_complaints_reg on public.complaints(vehicle_registration);
create index if not exists idx_fare_mitra_helper on public.fare_mitra_assistance(helper_id);
create index if not exists idx_queue_tokens_stand on public.queue_tokens(stand_id, status);
create index if not exists idx_notifications_user on public.notifications(user_id, is_read);
create index if not exists idx_audit_logs_created on public.admin_audit_logs(created_at desc);

-- ============================================================================
-- UPDATED_AT TRIGGERS
-- ============================================================================
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'profiles', 'auto_stands', 'fare_mitra_locations', 'drivers', 'vehicles',
    'vehicle_documents', 'fare_tariffs', 'trips', 'complaints',
    'fare_mitra_assistance', 'lost_found_reports'
  ] loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I;', tbl, tbl);
    execute format('create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at();', tbl, tbl);
  end loop;
end $$;

-- ============================================================================
-- ROLE HELPER FUNCTION FOR RLS
-- ============================================================================
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- ============================================================================
-- ENABLE ROW LEVEL SECURITY (RLS) ON ALL TABLES
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.auto_stands enable row level security;
alter table public.fare_mitra_locations enable row level security;
alter table public.drivers enable row level security;
alter table public.vehicles enable row level security;
alter table public.vehicle_documents enable row level security;
alter table public.fare_tariffs enable row level security;
alter table public.trips enable row level security;
alter table public.trip_shares enable row level security;
alter table public.complaints enable row level security;
alter table public.complaint_evidence enable row level security;
alter table public.complaint_assignments enable row level security;
alter table public.fare_mitra_assistance enable row level security;
alter table public.queue_tokens enable row level security;
alter table public.lost_found_reports enable row level security;
alter table public.notifications enable row level security;
alter table public.admin_audit_logs enable row level security;

-- profiles policies
drop policy if exists "Users view own profile or admin views all" on public.profiles;
create policy "Users view own profile or admin views all" on public.profiles
  for select using (id = auth.uid() or public.current_user_role() = 'admin');
drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles
  for update using (id = auth.uid());
drop policy if exists "Users insert own profile" on public.profiles;
create policy "Users insert own profile" on public.profiles
  for insert with check (id = auth.uid());

-- Public directory read tables (stands, Fare Mitra locations, active tariffs)
drop policy if exists "Anyone can view auto stands" on public.auto_stands;
create policy "Anyone can view auto stands" on public.auto_stands for select using (true);
drop policy if exists "Admin manages auto stands" on public.auto_stands;
create policy "Admin manages auto stands" on public.auto_stands for all using (public.current_user_role() = 'admin');

drop policy if exists "Anyone can view Fare Mitra locations" on public.fare_mitra_locations;
create policy "Anyone can view Fare Mitra locations" on public.fare_mitra_locations for select using (true);
drop policy if exists "Admin manages Fare Mitra locations" on public.fare_mitra_locations;
create policy "Admin manages Fare Mitra locations" on public.fare_mitra_locations for all using (public.current_user_role() = 'admin');

drop policy if exists "Anyone can view active tariffs" on public.fare_tariffs;
create policy "Anyone can view active tariffs" on public.fare_tariffs
  for select using (status = 'active' or public.current_user_role() = 'admin');
drop policy if exists "Admin manages tariffs" on public.fare_tariffs;
create policy "Admin manages tariffs" on public.fare_tariffs
  for all using (public.current_user_role() = 'admin');

-- drivers & vehicles policies
drop policy if exists "Verified drivers visible publicly; self & admin see all" on public.drivers;
create policy "Verified drivers visible publicly; self & admin see all" on public.drivers
  for select using (
    verification_status = 'verified'
    or profile_id = auth.uid()
    or public.current_user_role() = 'admin'
  );
drop policy if exists "Driver registers own record" on public.drivers;
create policy "Driver registers own record" on public.drivers
  for insert with check (profile_id = auth.uid() and verification_status = 'pending');
drop policy if exists "Driver updates limited fields or admin updates all" on public.drivers;
create policy "Driver updates limited fields or admin updates all" on public.drivers
  for update using (profile_id = auth.uid() or public.current_user_role() = 'admin');

drop policy if exists "Verified vehicles visible publicly; owner & admin see all" on public.vehicles;
create policy "Verified vehicles visible publicly; owner & admin see all" on public.vehicles
  for select using (
    verification_status = 'verified'
    or exists (select 1 from public.drivers d where d.id = vehicles.driver_id and d.profile_id = auth.uid())
    or public.current_user_role() = 'admin'
  );
drop policy if exists "Driver inserts own vehicle" on public.vehicles;
create policy "Driver inserts own vehicle" on public.vehicles
  for insert with check (
    exists (select 1 from public.drivers d where d.id = driver_id and d.profile_id = auth.uid())
    and verification_status = 'pending'
  );
drop policy if exists "Admin updates vehicles" on public.vehicles;
create policy "Admin updates vehicles" on public.vehicles
  for update using (public.current_user_role() = 'admin');

-- Confidential driver documents (ONLY owner & admin)
drop policy if exists "Only owner driver or admin views documents" on public.vehicle_documents;
create policy "Only owner driver or admin views documents" on public.vehicle_documents
  for select using (
    exists (select 1 from public.drivers d where d.id = vehicle_documents.driver_id and d.profile_id = auth.uid())
    or public.current_user_role() = 'admin'
  );
drop policy if exists "Only owner driver inserts documents" on public.vehicle_documents;
create policy "Only owner driver inserts documents" on public.vehicle_documents
  for insert with check (
    exists (select 1 from public.drivers d where d.id = driver_id and d.profile_id = auth.uid())
  );
drop policy if exists "Only admin reviews documents" on public.vehicle_documents;
create policy "Only admin reviews documents" on public.vehicle_documents
  for update using (public.current_user_role() = 'admin');

-- trips & trip_shares (passenger owns own, driver sees assigned, admin sees all)
drop policy if exists "Passenger, assigned driver, or admin views trips" on public.trips;
create policy "Passenger, assigned driver, or admin views trips" on public.trips
  for select using (
    passenger_id = auth.uid()
    or exists (select 1 from public.drivers d where d.id = trips.driver_id and d.profile_id = auth.uid())
    or public.current_user_role() = 'admin'
  );
drop policy if exists "Authenticated users create own trips" on public.trips;
create policy "Authenticated users create own trips" on public.trips
  for insert with check (passenger_id = auth.uid() or public.current_user_role() in ('fare_mitra', 'admin'));
drop policy if exists "Participant or admin updates trip" on public.trips;
create policy "Participant or admin updates trip" on public.trips
  for update using (
    passenger_id = auth.uid()
    or exists (select 1 from public.drivers d where d.id = trips.driver_id and d.profile_id = auth.uid())
    or public.current_user_role() = 'admin'
  );

drop policy if exists "Owner or admin manages trip shares" on public.trip_shares;
create policy "Owner or admin manages trip shares" on public.trip_shares
  for all using (shared_by = auth.uid() or public.current_user_role() = 'admin');

-- complaints & evidence & assignments
drop policy if exists "Reporter, subject driver, or admin views complaints" on public.complaints;
create policy "Reporter, subject driver, or admin views complaints" on public.complaints
  for select using (
    reporter_id = auth.uid()
    or exists (select 1 from public.drivers d where d.id = complaints.driver_id and d.profile_id = auth.uid())
    or public.current_user_role() = 'admin'
  );
drop policy if exists "Authenticated users submit complaints" on public.complaints;
create policy "Authenticated users submit complaints" on public.complaints
  for insert with check (
    reporter_id = auth.uid()
    or public.current_user_role() in ('passenger', 'fare_mitra', 'admin')
  );
drop policy if exists "Admin updates complaints or subject driver responds" on public.complaints;
create policy "Admin updates complaints or subject driver responds" on public.complaints
  for update using (
    public.current_user_role() = 'admin'
    or exists (select 1 from public.drivers d where d.id = complaints.driver_id and d.profile_id = auth.uid())
  );

drop policy if exists "Complaint participants or admin manage evidence" on public.complaint_evidence;
create policy "Complaint participants or admin manage evidence" on public.complaint_evidence
  for select using (
    uploaded_by = auth.uid()
    or public.current_user_role() = 'admin'
    or exists (select 1 from public.complaints c where c.id = complaint_evidence.complaint_id and c.reporter_id = auth.uid())
  );
drop policy if exists "Reporter or admin inserts evidence" on public.complaint_evidence;
create policy "Reporter or admin inserts evidence" on public.complaint_evidence
  for insert with check (uploaded_by = auth.uid() or public.current_user_role() = 'admin');

drop policy if exists "Admin manages complaint assignments" on public.complaint_assignments;
create policy "Admin manages complaint assignments" on public.complaint_assignments
  for all using (public.current_user_role() = 'admin');

-- Fare Mitra assistance records (helper sees own, admin sees all)
drop policy if exists "Helper sees own assistance logs; admin sees all" on public.fare_mitra_assistance;
create policy "Helper sees own assistance logs; admin sees all" on public.fare_mitra_assistance
  for select using (helper_id = auth.uid() or public.current_user_role() = 'admin');
drop policy if exists "Fare Mitra helper creates assistance log" on public.fare_mitra_assistance;
create policy "Fare Mitra helper creates assistance log" on public.fare_mitra_assistance
  for insert with check (
    helper_id = auth.uid() and public.current_user_role() in ('fare_mitra', 'admin')
  );
drop policy if exists "Helper updates own record or admin updates all" on public.fare_mitra_assistance;
create policy "Helper updates own record or admin updates all" on public.fare_mitra_assistance
  for update using (helper_id = auth.uid() or public.current_user_role() = 'admin');

-- Queue tokens
drop policy if exists "Authenticated view stand queue tokens" on public.queue_tokens;
create policy "Authenticated view stand queue tokens" on public.queue_tokens
  for select using (auth.uid() is not null);
drop policy if exists "Users create own queue tokens" on public.queue_tokens;
create policy "Users create own queue tokens" on public.queue_tokens
  for insert with check (passenger_id = auth.uid() or public.current_user_role() in ('driver', 'fare_mitra', 'admin'));
drop policy if exists "Admin or owner updates queue token" on public.queue_tokens;
create policy "Admin or owner updates queue token" on public.queue_tokens
  for update using (
    passenger_id = auth.uid()
    or exists (select 1 from public.drivers d where d.id = queue_tokens.driver_id and d.profile_id = auth.uid())
    or public.current_user_role() = 'admin'
  );

-- Lost & found
drop policy if exists "Authenticated users view lost and found reports" on public.lost_found_reports;
create policy "Authenticated users view lost and found reports" on public.lost_found_reports
  for select using (auth.uid() is not null);
drop policy if exists "Authenticated users create lost and found report" on public.lost_found_reports;
create policy "Authenticated users create lost and found report" on public.lost_found_reports
  for insert with check (reporter_id = auth.uid() or public.current_user_role() in ('fare_mitra', 'admin'));
drop policy if exists "Reporter or admin updates lost and found report" on public.lost_found_reports;
create policy "Reporter or admin updates lost and found report" on public.lost_found_reports
  for update using (reporter_id = auth.uid() or public.current_user_role() = 'admin');

-- Notifications (private to user)
drop policy if exists "Users view own notifications" on public.notifications;
create policy "Users view own notifications" on public.notifications
  for select using (user_id = auth.uid());
drop policy if exists "Users update own notifications" on public.notifications;
create policy "Users update own notifications" on public.notifications
  for update using (user_id = auth.uid());
drop policy if exists "Admin creates notifications" on public.notifications;
create policy "Admin creates notifications" on public.notifications
  for insert with check (public.current_user_role() = 'admin' or user_id = auth.uid());

-- Audit logs (admin read/insert only; immutable)
drop policy if exists "Only admin reads audit logs" on public.admin_audit_logs;
create policy "Only admin reads audit logs" on public.admin_audit_logs
  for select using (public.current_user_role() = 'admin');
drop policy if exists "Only admin inserts audit logs" on public.admin_audit_logs;
create policy "Only admin inserts audit logs" on public.admin_audit_logs
  for insert with check (public.current_user_role() = 'admin');

-- ============================================================================
-- STORAGE BUCKETS (create in Supabase Dashboard or via CLI):
--   1. driver-documents (PRIVATE) - RLS: owner driver + admin only
--   2. complaint-evidence (PRIVATE) - RLS: reporter + admin only
-- ============================================================================
-- <<<<<<<<<<<<<<<< END 001_initial_schema.sql <<<<<<<<<<<<<<<<

-- >>>>>>>>>>>>>>>> BEGIN 002_live_tracking_logs.sql >>>>>>>>>>>>>>>>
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
drop policy if exists "Authorized trip participants read live locations" on public.driver_live_locations;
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

drop policy if exists "Assigned driver writes live locations during active trip" on public.driver_live_locations;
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

drop policy if exists "Authorized trip participants read route events" on public.trip_route_events;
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

drop policy if exists "Driver or admin inserts route events" on public.trip_route_events;
create policy "Driver or admin inserts route events" on public.trip_route_events
  for insert with check (
    public.current_user_role() = 'admin'
    or exists (
      select 1 from public.trips t
      join public.drivers d on d.id = t.driver_id
      where t.id = trip_route_events.trip_id and d.profile_id = auth.uid()
    )
  );
-- <<<<<<<<<<<<<<<< END 002_live_tracking_logs.sql <<<<<<<<<<<<<<<<

-- >>>>>>>>>>>>>>>> BEGIN 003_complete_booking_lifecycle.sql >>>>>>>>>>>>>>>>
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

drop policy if exists "Authorized trip participants view booking history" on public.booking_status_history;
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

drop policy if exists "Authenticated participants append booking history" on public.booking_status_history;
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
-- <<<<<<<<<<<<<<<< END 003_complete_booking_lifecycle.sql <<<<<<<<<<<<<<<<

-- >>>>>>>>>>>>>>>> BEGIN 004_trip_messages.sql >>>>>>>>>>>>>>>>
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
drop policy if exists "Only assigned passenger or driver reads trip messages" on public.trip_messages;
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

drop policy if exists "Only assigned passenger or driver sends trip messages" on public.trip_messages;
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
-- <<<<<<<<<<<<<<<< END 004_trip_messages.sql <<<<<<<<<<<<<<<<

-- >>>>>>>>>>>>>>>> BEGIN 005_complaint_locations.sql >>>>>>>>>>>>>>>>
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
-- <<<<<<<<<<<<<<<< END 005_complaint_locations.sql <<<<<<<<<<<<<<<<

-- >>>>>>>>>>>>>>>> BEGIN 006_violations_inspections_prepaid_qr.sql >>>>>>>>>>>>>>>>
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
create policy "Admins manage violations" on public.violations for all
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
create policy "Drivers read own violations" on public.violations for select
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
create policy "Admins manage inspections" on public.inspections for all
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
create policy "Drivers read own inspections" on public.inspections for select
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
-- <<<<<<<<<<<<<<<< END 006_violations_inspections_prepaid_qr.sql <<<<<<<<<<<<<<<<

-- >>>>>>>>>>>>>>>> BEGIN 007_profile_auth_trigger.sql >>>>>>>>>>>>>>>>
-- =============================================================================
-- VahanaSetu Migration 007 — Auto-Create Profile on Supabase Auth Signup
-- Solves RLS insert blocking when Email Confirmation is ON (session/auth.uid()
-- is null immediately after supabase.auth.signUp()).
-- Never allows self-escalation to 'admin'.
-- =============================================================================

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  v_role := coalesce(new.raw_user_meta_data ->> 'role', 'passenger');
  if v_role not in ('passenger', 'driver', 'fare_mitra') then
    v_role := 'passenger';
  end if;

  insert into public.profiles (
    id,
    email,
    full_name,
    phone,
    role,
    preferred_language,
    city,
    is_active
  )
  values (
    new.id,
    lower(new.email),
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1)),
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    v_role,
    case when (new.raw_user_meta_data ->> 'preferred_language') = 'kn' then 'kn' else 'en' end,
    coalesce(nullif(new.raw_user_meta_data ->> 'city', ''), 'Shivamogga'),
    true
  )
  on conflict (id) do update
    set full_name = excluded.full_name,
        phone = coalesce(excluded.phone, public.profiles.phone),
        preferred_language = excluded.preferred_language,
        city = excluded.city;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();
-- <<<<<<<<<<<<<<<< END 007_profile_auth_trigger.sql <<<<<<<<<<<<<<<<

-- >>>>>>>>>>>>>>>> SAFE NON-DESTRUCTIVE PROFILE BACKFILL >>>>>>>>>>>>>>>>
insert into public.profiles (id, email, full_name, phone, role, preferred_language, city, is_active)
select
  u.id,
  lower(u.email),
  coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), split_part(u.email, '@', 1)),
  nullif(u.raw_user_meta_data ->> 'phone', ''),
  case
    when (u.raw_user_meta_data ->> 'role') in ('passenger', 'driver', 'fare_mitra')
      then (u.raw_user_meta_data ->> 'role')
    else 'passenger'
  end,
  case when (u.raw_user_meta_data ->> 'preferred_language') = 'kn' then 'kn' else 'en' end,
  coalesce(nullif(u.raw_user_meta_data ->> 'city', ''), 'Shivamogga'),
  true
from auth.users u
where u.email is not null
on conflict (id) do nothing;
-- <<<<<<<<<<<<<<<< END PROFILE BACKFILL <<<<<<<<<<<<<<<<

-- Reload PostgREST schema cache so all 23 tables & RPC appear immediately
notify pgrst, 'reload schema';
