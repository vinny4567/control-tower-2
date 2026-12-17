// The Watch Tower's OWNER TOKEN: kept at the owner login, removed at sign-out, and handed ONLY to the catering
// form's origin and ONLY on an owner-logged-in iPad.
//
//     node tools/check-wt-owner-token.mjs
//
// RUNS the real wtLogin / wtSignOut / handoff listener out of index.html against a fake localStorage, fetch
// and window. Every value here is made up — no real token, key or password.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x))); };
const a = src.indexOf('async function wtLogin(ev){'), b = src.indexOf("if(WT_ROLE){try{document.getElementById('wt-signout')");
if (a < 0 || b < a) { console.log('  FAIL  could not find the login block'); process.exit(1); }
const block = src.slice(a, b);
const TOK = 'eyJyb2xlIjoib3duZXIifQ.' + 'S'.repeat(43);
const CAT = 'https://order.angeliscatering.com';

function rig(store = {}, loginReply = null) {
  const ls = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  const listeners = [];
  const window = { addEventListener: (t, f) => { if (t === 'message') listeners.push(f); } };
  const els = { 'wt-login-pw': { value: 'typed' }, 'wt-login-msg': { style: {} }, 'wt-login-go': {} };
  const document = { getElementById: (id) => els[id] || { style: {} } };
  const location = { pathname: '/control-tower-2/', replace: () => {} };
  const fetch = async () => ({ ok: true, json: async () => loginReply });
  const api = new Function('localStorage', 'window', 'document', 'location', 'fetch', 'confirm', 'WT_LOGIN_API',
    block + '\nreturn { wtLogin, wtSignOut };')(ls, window, document, location, fetch, () => true, 'https://login.example.com/api/wt/login');
  const send = (origin, data) => { const got = []; const source = { postMessage: (m, o) => got.push([m, o]) }; listeners.forEach((f) => f({ origin, data, source })); return got; };
  return { store, api, send };
}

let R = rig({}, { role: 'owner', ownerToken: TOK });
await R.api.wtLogin();
ok('owner login keeps the token next to wt_role', R.store.wt_role === 'owner' && R.store.wt_owner_token === TOK, R.store);
let got = R.send(CAT, { ctOwnerTokenAsk: 1 });
ok('the catering form asks → gets the token, sent only to the form’s origin', got.length === 1 && got[0][0].ctOwnerToken === TOK && got[0][1] === CAT, got);
ok('⛔ another origin asking gets NOTHING', R.send('https://evil.example.com', { ctOwnerTokenAsk: 1 }).length === 0 && R.send('https://vinny4567.github.io', { ctOwnerTokenAsk: 1 }).length === 0);
const FRESH = 'eyJmcmVzaCI6MX0xxxxxxxx.' + 'F'.repeat(43);
R.send(CAT, { ctOwnerTokenNew: FRESH });
ok('a fresh token from the form (password typed once) replaces it on an owner iPad', R.store.wt_owner_token === FRESH);
R.send(CAT, { ctOwnerTokenNew: 'not a token' });
ok('⛔ junk in place of a token is ignored', R.store.wt_owner_token === FRESH);
R.send('https://evil.example.com', { ctOwnerTokenNew: TOK });
ok('⛔ another origin can’t plant a token', R.store.wt_owner_token === FRESH);
R.api.wtSignOut();
ok('🔒 sign-out removes the token (and the role)', !('wt_owner_token' in R.store) && !('wt_role' in R.store), R.store);
got = R.send(CAT, { ctOwnerTokenAsk: 1 });
ok('…after which the form gets an empty answer', got.length === 1 && got[0][0].ctOwnerToken === '');

R = rig({}, { role: 'host', keys: { ct_kv_key: 'k', ct_sched_key: 's' }, ownerToken: TOK });
await R.api.wtLogin();
ok('⛔ a host login never keeps a token, even if one were sent', R.store.wt_role === 'host' && !('wt_owner_token' in R.store), R.store);
R.send(CAT, { ctOwnerTokenNew: FRESH });
ok('⛔ the owner typing the password once on a HOST iPad leaves no token behind', !('wt_owner_token' in R.store));
got = R.send(CAT, { ctOwnerTokenAsk: 1 });
ok('⛔ a host iPad answers the form with an empty token', got[0][0].ctOwnerToken === '');

R = rig({ wt_owner_token: TOK });            // a leftover token with no login at all
got = R.send(CAT, { ctOwnerTokenAsk: 1 });
ok('⛔ no login on this iPad → empty answer even if a token is lying around', got[0][0].ctOwnerToken === '');
R.send(CAT, { ctOwnerTokenNew: FRESH });
ok('⛔ …and a fresh one isn’t kept either', R.store.wt_owner_token === TOK);

R = rig({}, { role: 'owner' });               // an older server that doesn't send one
await R.api.wtLogin();
ok('an owner login with no token still signs in (and keeps none)', R.store.wt_role === 'owner' && !('wt_owner_token' in R.store));

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
