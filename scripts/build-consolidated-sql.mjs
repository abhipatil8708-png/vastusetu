import fs from 'node:fs';

const files = [
  '001_initial_schema.sql',
  '002_live_tracking_logs.sql',
  '003_complete_booking_lifecycle.sql',
  '004_trip_messages.sql',
  '005_complaint_locations.sql',
  '006_violations_inspections_prepaid_qr.sql',
  '007_profile_auth_trigger.sql',
];

const chunks = [
  '-- ============================================================================',
  '-- VahanaSetu — CONSOLIDATED IDEMPOTENT SUPABASE MIGRATION SCRIPT (001–007)',
  '-- Safe to run once or re-run in Supabase Dashboard -> SQL Editor.',
  '-- Preserves all existing auth.users and table rows (NO DROP TABLE / DELETE).',
  '-- Creates all 23 tables, RLS policies, triggers, get_shared_trip RPC,',
  '-- Realtime publication entries, and non-destructively backfills profiles.',
  '-- ============================================================================',
  '',
];

const tableSet = new Set();
const dupTables = [];
let policyCount = 0;

for (const f of files) {
  let sql = fs.readFileSync(`supabase/migrations/${f}`, 'utf8');

  for (const m of sql.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?public\.(\w+)/gi)) {
    const tbl = m[1].toLowerCase();
    if (tableSet.has(tbl)) dupTables.push(`${tbl} in ${f}`);
    tableSet.add(tbl);
  }

  // Ensure every CREATE POLICY is preceded by DROP POLICY IF EXISTS for idempotency
  sql = sql.replace(
    /(?:drop\s+policy\s+if\s+exists\s+"[^"]+"\s+on\s+public\.\w+;\s*)?create\s+policy\s+"([^"]+)"\s+on\s+public\.(\w+)/gi,
    (_full, polName, tbl) => {
      policyCount += 1;
      return `drop policy if exists "${polName}" on public.${tbl};\ncreate policy "${polName}" on public.${tbl}`;
    }
  );

  // Also cover policies where "on public.<table>" is on the next line (like migration 006)
  sql = sql.replace(
    /(?:drop\s+policy\s+if\s+exists\s+"[^"]+"\s+on\s+public\.\w+;\s*)?create\s+policy\s+"([^"]+)"\s*\r?\n\s*on\s+public\.(\w+)/gi,
    (_full, polName, tbl) => {
      policyCount += 1;
      return `drop policy if exists "${polName}" on public.${tbl};\ncreate policy "${polName}"\n  on public.${tbl}`;
    }
  );

  // Deduplicate accidental double drop lines if any
  sql = sql.replace(
    /(drop policy if exists "[^"]+" on public\.\w+;\s*)\1+/gi,
    '$1'
  );

  chunks.push(`-- >>>>>>>>>>>>>>>> BEGIN ${f} >>>>>>>>>>>>>>>>`);
  chunks.push(sql.trim());
  chunks.push(`-- <<<<<<<<<<<<<<<< END ${f} <<<<<<<<<<<<<<<<\n`);
}

// Safe non-destructive backfill for all existing auth.users (including abhishekpatilpolicepatil678@gmail.com)
chunks.push('-- >>>>>>>>>>>>>>>> SAFE NON-DESTRUCTIVE PROFILE BACKFILL >>>>>>>>>>>>>>>>');
chunks.push(`insert into public.profiles (id, email, full_name, phone, role, preferred_language, city, is_active)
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
on conflict (id) do nothing;`);
chunks.push('-- <<<<<<<<<<<<<<<< END PROFILE BACKFILL <<<<<<<<<<<<<<<<\n');
chunks.push('-- Reload PostgREST schema cache so all 23 tables & RPC appear immediately');
chunks.push("notify pgrst, 'reload schema';");
chunks.push('');

const outPath = 'supabase/VAHANASETU_RUN_ALL_MIGRATIONS.sql';
const out = chunks.join('\n');
fs.writeFileSync(outPath, out, 'utf8');

// Audit checks on output
const dropTableHits = (out.match(/\bdrop\s+table\b/gi) || []).length;
const deleteFromHits = (out.match(/\bdelete\s+from\b/gi) || []).length;
const badCols = ['t.vehicle_registration', 'd.full_name', 't.tariff_version_code'].filter((c) => out.includes(c));
const rlsCount = (out.match(/enable\s+row\s+level\s+security/gi) || []).length;
const fnCount = (out.match(/create\s+or\s+replace\s+function/gi) || []).length;

console.log(`WROTE=${outPath}`);
console.log(`BYTES=${out.length}`);
console.log(`LINES=${out.split('\n').length}`);
console.log(`UNIQUE_TABLES=${tableSet.size}`);
console.log(`DUPLICATE_TABLES=${dupTables.length ? dupTables.join(', ') : 'NONE'}`);
console.log(`IDEMPOTENT_POLICIES=${policyCount}`);
console.log(`RLS_ENABLE_STATEMENTS=${rlsCount}`);
console.log(`FUNCTIONS_DEFINED=${fnCount}`);
console.log(`DESTRUCTIVE_DROP_TABLE=${dropTableHits}`);
console.log(`DESTRUCTIVE_DELETE_FROM=${deleteFromHits}`);
console.log(`BAD_RPC_COLUMN_REFS=${badCols.length ? badCols.join(', ') : 'NONE'}`);
