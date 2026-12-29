import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

function loadEnv() {
  const env = {};
  for (const name of ['.env.local', '.env']) {
    const p = path.resolve(process.cwd(), name);
    if (!fs.existsSync(p)) continue;
    for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith('#')) continue;
      const eq = t.indexOf('=');
      if (eq === -1) continue;
      const k = t.slice(0, eq).trim();
      const v = t.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
      if (!(k in env)) env[k] = v;
    }
  }
  return env;
}

const email = (process.argv[2] || '').trim().toLowerCase();
if (!email || !email.includes('@')) {
  console.error('Usage: node scripts/register-passenger.mjs <email>');
  process.exit(1);
}

const env = loadEnv();
const url = env.VITE_SUPABASE_URL;
const anonKey = env.VITE_SUPABASE_ANON_KEY;
if (!url || !anonKey) {
  console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in .env');
  process.exit(1);
}

// Ephemeral strong password kept strictly in memory (never logged or saved)
const ephemeralPassword = `Vs!${crypto.randomBytes(14).toString('base64url')}9a`;

const supabase = createClient(url, anonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

console.log(`=== Registering Passenger in Live Supabase Auth ===`);
console.log(`TARGET_EMAIL=${email}`);

const signUpRes = await supabase.auth.signUp({
  email,
  password: ephemeralPassword,
  options: {
    data: {
      full_name: 'Abhishek Patil',
      role: 'passenger',
      city: 'Shivamogga',
      preferred_language: 'en',
    },
  },
});

if (signUpRes.error) {
  console.log('SIGNUP_STATUS=ERROR');
  console.log(`SIGNUP_CODE=${signUpRes.error.code || signUpRes.error.status || 'UNKNOWN'}`);
  console.log(`SIGNUP_ERROR=${signUpRes.error.message}`);
  process.exit(0);
}

const u = signUpRes.data.user;
const s = signUpRes.data.session;
const alreadyExists = Array.isArray(u?.identities) && u.identities.length === 0;

console.log(`SIGNUP_STATUS=${alreadyExists ? 'ALREADY_EXISTS' : 'CREATED'}`);
console.log(`EMAIL=${u?.email || email}`);
console.log(`USER_UUID=${u?.id || 'NONE'}`);
console.log(`META_ROLE=${u?.user_metadata?.role || 'NONE'}`);
console.log(`SESSION_RETURNED=${Boolean(s)}`);
console.log(`EMAIL_CONFIRMED_AT=${u?.email_confirmed_at || 'NULL (email confirmation pending)'}`);
console.log(`IDENTITIES_COUNT=${Array.isArray(u?.identities) ? u.identities.length : 'UNKNOWN'}`);

if (!alreadyExists && u?.id) {
  const profUp = await supabase.from('profiles').upsert({
    id: u.id,
    email,
    full_name: 'Abhishek Patil',
    role: 'passenger',
    preferred_language: 'en',
    city: 'Shivamogga',
    is_active: true,
  });

  if (profUp.error) {
    console.log('PROFILE_INSERT=FAILED');
    console.log(`PROFILE_INSERT_CODE=${profUp.error.code || 'UNKNOWN'}`);
    console.log(`PROFILE_INSERT_ERROR=${profUp.error.message}`);
  } else {
    console.log('PROFILE_INSERT=SUCCESS');
  }

  const profSel = await supabase
    .from('profiles')
    .select('id,email,full_name,role,city')
    .eq('id', u.id)
    .maybeSingle();

  if (profSel.error) {
    console.log(`PROFILE_SELECT=ERROR [${profSel.error.code || ''}] ${profSel.error.message}`);
  } else if (profSel.data) {
    console.log(`PROFILE_SELECT=FOUND role=${profSel.data.role} id=${profSel.data.id} city=${profSel.data.city}`);
  } else {
    console.log('PROFILE_SELECT=NOT_VISIBLE_OR_EMPTY');
  }

  const signInRes = await supabase.auth.signInWithPassword({
    email,
    password: ephemeralPassword,
  });

  if (signInRes.error) {
    console.log('SIGNIN_TEST=BLOCKED_OR_FAILED');
    console.log(`SIGNIN_CODE=${signInRes.error.code || signInRes.error.status || 'UNKNOWN'}`);
    console.log(`SIGNIN_ERROR=${signInRes.error.message}`);
  } else {
    console.log(`SIGNIN_TEST=SUCCESS user_id=${signInRes.data.user?.id}`);
    const profAfter = await supabase
      .from('profiles')
      .select('id,email,full_name,role,city')
      .eq('id', u.id)
      .maybeSingle();
    console.log(`PROFILE_AFTER_SIGNIN=${JSON.stringify(profAfter.data || profAfter.error)}`);
    await supabase.auth.signOut();
  }
}
