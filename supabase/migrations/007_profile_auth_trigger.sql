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
