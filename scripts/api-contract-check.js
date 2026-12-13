#!/usr/bin/env node
// Read-only contract check against a live backend (default: production).
// Run before building a release:  npm run test:api  [-- https://other-host]
//
// Every request here is deliberately invalid or unauthenticated, so nothing
// is ever created: it only proves each endpoint the app calls exists and
// accepts the request shape the app sends.

const BASE = (process.argv[2] || process.env.EXPO_PUBLIC_API_URL || 'https://www.chillmama.ca').replace(/\/$/, '');

const results = [];
const record = (ok, name, detail, level = ok ? 'PASS' : 'FAIL') => results.push({ level, name, detail });

async function call(method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    // non-JSON (e.g. HTML 404 page)
  }
  return { status: res.status, error: json && json.error };
}

async function main() {
  console.log(`API contract check against ${BASE}\n`);

  // Registration: the exact body shape the app sends (see buildRegisterBody),
  // with an invalid email so validation stops before anything is created.
  const appBody = { name: 'Contract Check', firstName: 'Contract', lastName: 'Check', email: 'not-an-email', password: 'x' };
  const reg = await call('POST', '/api/mobile/auth/register', appBody);
  record(
    reg.status === 400 && reg.error !== 'Required',
    'register accepts the app\'s body shape',
    `${reg.status} ${reg.error}`
  );

  // Which contract is production on? Informational, drives when `name` can go.
  const newOnly = await call('POST', '/api/mobile/auth/register', { firstName: 'C', lastName: 'C', email: 'not-an-email', password: 'x' });
  record(
    newOnly.error !== 'Required',
    'backend on firstName/lastName contract',
    newOnly.error === 'Required' ? 'no — still expects `name` (old deploy)' : 'yes',
    newOnly.error === 'Required' ? 'WARN' : 'PASS'
  );

  const login = await call('POST', '/api/mobile/auth/login', { email: 'contract-check@invalid.example', password: 'x' });
  record(login.status === 401, 'login rejects unknown account', `${login.status} ${login.error}`);

  for (const path of [
    '/api/mobile/auth/verify-otp',
    '/api/mobile/auth/resend-otp',
    '/api/mobile/auth/logout',
    '/api/mobile/auth/forgot-password',
    '/api/mobile/auth/reset-password',
  ]) {
    const r = await call('POST', path, {});
    record(r.status !== 404 && r.status !== 405 && r.status < 500, `POST ${path} exists`, `${r.status} ${r.error ?? ''}`);
  }

  // Social sign-in: a forged token must be refused (401), or the provider
  // reported as not configured yet (503). 404 means not deployed.
  const oauth = await call('POST', '/api/mobile/auth/oauth', { provider: 'google', idToken: 'contract-check-not-a-token' });
  record(oauth.status === 401 || oauth.status === 503, 'POST /api/mobile/auth/oauth refuses a forged token', `${oauth.status} ${oauth.error ?? ''}`);
  record(oauth.status !== 503, 'Google sign-in configured on server', oauth.status === 503 ? 'no — GOOGLE_CLIENT_IDS not set' : 'yes', oauth.status === 503 ? 'WARN' : 'PASS');

  // Authenticated GETs: 401 = deployed (just needs a token); 404 = missing.
  const authed = [
    '/api/mobile/categories',
    '/api/mobile/bookings/upcoming',
    '/api/mobile/bookings/slots?serviceId=x&offset=0',
    '/api/mobile/helpers/recommended',
    '/api/mobile/helpers/previous?categoryId=x',
    '/api/mobile/helpers/x',
    '/api/mobile/services/most-booked',
    '/api/mobile/promotions',
    '/api/mobile/favourites',
  ];
  for (const path of authed) {
    const r = await call('GET', path);
    record(r.status === 401, `GET ${path.split('?')[0]} deployed`, r.status === 404 ? '404 — not deployed' : String(r.status));
  }

  for (const r of results) console.log(`${r.level.padEnd(4)}  ${r.name}  (${r.detail})`);
  const failed = results.filter((r) => r.level === 'FAIL').length;
  const warned = results.filter((r) => r.level === 'WARN').length;
  console.log(`\n${results.length - failed - warned} passed, ${warned} warnings, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error('Could not reach backend:', err.message);
  process.exit(1);
});
