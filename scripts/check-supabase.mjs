import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const EXPECTED_TABLES = [
  'profiles',
  'auto_stands',
  'fare_mitra_locations',
  'drivers',
  'vehicles',
  'vehicle_documents',
  'fare_tariffs',
  'trips',
  'trip_shares',
  'complaints',
  'complaint_evidence',
  'complaint_assignments',
  'fare_mitra_assistance',
  'queue_tokens',
  'lost_found_reports',
  'notifications',
  'admin_audit_logs',
  'driver_live_locations',
  'trip_route_events',
  'booking_status_history',
  'trip_messages',
  'violations',
  'inspections',
];

function loadEnvFile() {
  const candidates = ['.env.local', '.env'];
  const env = {};
  let loadedFrom = null;
  for (const name of candidates) {
    const full = path.resolve(process.cwd(), name);
    if (fs.existsSync(full)) {
      loadedFrom = name;
      const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eq = trimmed.indexOf('=');
        if (eq === -1) continue;
        const key = trimmed.slice(0, eq).trim();
        const val = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
        if (!(key in env)) env[key] = val;
      }
    }
  }
  return { env, loadedFrom };
}

function classifyError(err) {
  const code = String(err?.code || '').toUpperCase();
  const msg = String(err?.message || '').toLowerCase();
  if (code === '42P01' || code === 'PGRST205' || msg.includes('does not exist') || msg.includes('could not find the table')) {
    return 'missing';
  }
  if (code === '42501' || code === 'PGRST301' || msg.includes('row-level security') || msg.includes('permission denied') || msg.includes('jwt')) {
    return 'rls_blocked';
  }
  return 'error';
}

async function main() {
  const { env, loadedFrom } = loadEnvFile();
  const url = env.VITE_SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const anonKey = env.VITE_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';

  console.log('=== VahanaSetu Supabase Diagnostic ===');
  console.log(`Env file found: ${loadedFrom ?? 'NONE (only .env.example exists)'}`);

  if (!url || !anonKey) {
    console.log('CONNECTION: FAILED — Missing VITE_SUPABASE_URL and/or VITE_SUPABASE_ANON_KEY.');
    console.log('DATABASE TABLES FOUND: NOT CHECKED (no Supabase credentials configured)');
    console.log('AUTHENTICATION: NOT CHECKED (no Supabase credentials configured)');
    console.log('RLS ERRORS: NONE DETECTED (cannot query database without credentials)');
    console.log('\nNext step: Copy .env.example to .env, fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then re-run:');
    console.log('  node scripts/check-supabase.mjs');
    process.exitCode = 1;
    return;
  }

  const supabase = createClient(url, anonKey, { auth: { persistSession: false } });

  // Auth check
  let authStatus = 'FAILED';
  let authDetail = '';
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      authDetail = `[${error.status ?? 'ERR'}] ${error.message}`;
    } else {
      authStatus = 'WORKING';
      authDetail = data.session?.user?.email
        ? `Session active: ${data.session.user.email}`
        : 'Auth endpoint reachable (no user signed in)';
    }
  } catch (err) {
    authDetail = err instanceof Error ? err.message : String(err);
  }

  // Table & RLS check
  const found = [];
  const missing = [];
  const rlsErrors = [];
  const otherErrors = [];

  for (const table of EXPECTED_TABLES) {
    const { count, error } = await supabase.from(table).select('*', { count: 'exact' }).limit(0);
    if (!error) {
      found.push(`${table} (${count ?? 0} rows)`);
    } else {
      const kind = classifyError(error);
      if (kind === 'missing') {
        missing.push(`${table} [${error.code || 'MISSING'}]`);
      } else if (kind === 'rls_blocked') {
        found.push(`${table} (RLS protected)`);
        rlsErrors.push(`${table} [${error.code || 'RLS'}]: ${error.message}`);
      } else {
        otherErrors.push(`${table} [${error.code || 'ERR'}]: ${error.message}`);
      }
    }
  }

  const connectionOk = authStatus === 'WORKING' || otherErrors.length < EXPECTED_TABLES.length;
  console.log(`CONNECTION: ${connectionOk ? 'SUCCESS' : 'FAILED'}`);
  console.log(`DATABASE TABLES FOUND: ${found.length} / ${EXPECTED_TABLES.length}`);
  if (found.length) console.log('  Found:', found.join(', '));
  if (missing.length) console.log('  Missing:', missing.join(', '));
  console.log(`AUTHENTICATION: ${authStatus} — ${authDetail}`);
  console.log(`RLS ERRORS: ${rlsErrors.length}`);
  for (const e of rlsErrors) console.log(`  - ${e}`);
  if (otherErrors.length) {
    console.log(`OTHER ERRORS: ${otherErrors.length}`);
    for (const e of otherErrors) console.log(`  - ${e}`);
  }
}

main();
