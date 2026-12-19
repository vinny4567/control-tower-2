// The CRM with the Watch Tower sign-in (Vinny 12/19), the 🎁 CRM tab, the 'crm' power, and the back-office key no
// longer being wiped when the owner signs in by name.
//
//     node tools/check-crm-sso.mjs
//
// RUNS the real code out of index.html against a fake localStorage / fetch. Every value here is made up.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x))); };
const lsOf = (store) => ({ getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } });
const cut = (from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a + 1); if (a < 0 || b < 0) throw new Error('cannot find ' + from); return src.slice(a, b); };
const UT = 'eyJ0IjoidSJ9eHh4eHh4eHh4.' + 'U'.repeat(43), OT = 'eyJyb2xlIjoib3duZXIifQxx.' + 'O'.repeat(43);

// ── 1. signing in / out: which keys stay ────────────────────────────────────────────────────────
console.log('keys at sign-in / sign-out:');
const block = cut('async function wtLogin(ev){', "if(WT_ROLE){try{document.getElementById('wt-signout')");
function rig(store, reply, name) {
  const calls = [];
  const els = { 'wt-login-pw': { value: 'typed-password' }, 'wt-login-name': { value: name }, 'wt-login-msg': { style: {} }, 'wt-login-go': {} };
  const fetch = async (url, opt) => { calls.push([url, opt]); const r = typeof reply === 'function' ? reply(url) : reply; return { ok: (r.status || 200) < 300, status: r.status || 200, json: async () => r.body || r }; };
  const api = new Function('localStorage', 'window', 'document', 'location', 'fetch', 'confirm', 'alert', 'WT_LOGIN_API', 'WT_ROLE', 'WT_USER', 'HOST_DROP_KEYS',
    block + '\nreturn { wtLogin, wtSignOutNow };')(lsOf(store), { addEventListener() {} }, { getElementById: (id) => els[id] || { style: {} } }, { pathname: '/', replace() {} }, fetch,
    () => true, () => {}, 'https://login.example.com/api/wt/login', store.wt_role || '', null, ['ct_mail_key', 'ct_office_key', 'ct_mail_snap', 'ct_mail_labels']);
  return { store, api, calls };
}
const had = () => ({ ct_mail_key: 'mail-k', ct_office_key: 'office-old', ct_sched_key: 'sched-old', ct_kv_key: 'kv-old', ct_pos_token: 'crm-sess' });
let R = rig(had(), { role: 'user', userToken: UT, user: { id: 'u_v', name: 'Vinny', perms: ['owner'], tabs: [] }, keys: { ct_kv_key: 'kv-new', ct_sched_key: 'sched-new', ct_office_key: 'office-new' } }, 'Vinny');
await R.api.wtLogin();
ok('an OWNER-power person signing in by name gets the back-office key from the server', R.store.ct_office_key === 'office-new' && R.store.ct_kv_key === 'kv-new', R.store);
ok('…and keeps the mail key the device already had (not wiped any more)', R.store.ct_mail_key === 'mail-k');
R = rig(had(), { role: 'user', userToken: UT, user: { id: 'u_v', name: 'Vinny', perms: ['owner'], tabs: [] }, keys: { ct_kv_key: 'kv-new' } }, 'Vinny');
await R.api.wtLogin();
ok('an owner whose server has no OFFICE_TOKEN keeps the office key already on the device', R.store.ct_office_key === 'office-old' && R.store.ct_sched_key === 'sched-old', R.store);
R = rig(had(), { role: 'user', userToken: UT, user: { id: 'u_m', name: 'Maria', perms: ['crm', 'data'], tabs: ['crm'] }, keys: { ct_kv_key: 'kv-new' } }, 'Maria');
await R.api.wtLogin();
ok('⛔ anyone else: the office, mail and schedule keys are taken back; only what the server gave stays', !('ct_office_key' in R.store) && !('ct_mail_key' in R.store) && !('ct_sched_key' in R.store) && R.store.ct_kv_key === 'kv-new', R.store);
R = rig({}, (url) => ({ role: 'owner', ownerToken: OT, keys: { ct_office_key: 'office-new' } }), '');
await R.api.wtLogin();
ok('the shared OWNER password stores the back-office key it is handed', R.store.ct_office_key === 'office-new' && R.store.wt_role === 'owner');
R = rig({ ...had(), wt_role: 'user', wt_user_token: UT }, {}, '');
R.api.wtSignOutNow();
ok('a person signing out: the office key and the CRM session go with them', !('ct_office_key' in R.store) && !('ct_pos_token' in R.store) && !('wt_user_token' in R.store));
R = rig({ ...had(), wt_role: 'owner', wt_owner_token: OT }, {}, '');
R.api.wtSignOutNow();
ok('the shared owner signing out: the CRM session goes, the office key stays (it always has)', !('ct_pos_token' in R.store) && R.store.ct_office_key === 'office-old');

// ── 2. the CRM sign-in itself ───────────────────────────────────────────────────────────────────
console.log('\nsigning in to the CRM with the Watch Tower sign-in:');
const sso = cut('let posWtTried=0,posWtStop=false;', 'async function posLogin(){');
const trusted = cut('const posTrustedHost=(u)=>{', '\n};') + '\n};';
const clean = cut('const posCleanUrl=(u)=>(u||', 'const posMixedFor');
function crm(store, url, reply, { t0 = 1e12 } = {}) {
  const calls = []; let now = t0;
  const posS = { url, demo: false, me: null };
  const fetch = async (u, o) => { calls.push([u, o]); if (reply === 'down') throw new Error('Load failed'); const r = typeof reply === 'function' ? reply() : reply;
    return { ok: r.status < 300, status: r.status, json: async () => r.body }; };
  const ls = lsOf(store);
  const D = { now: () => now };
  const api = new Function('localStorage', 'fetch', 'posS', 'Date', clean + trusted +
    "\nconst posSetToken=(t)=>{t?localStorage.setItem('ct_pos_token',t):localStorage.removeItem('ct_pos_token')};\n" + sso +
    '\nreturn { posWtSignin, posWtHeaders, stop: () => posWtStop };')(ls, fetch, posS, D);
  return { api, calls, posS, store, tick: (ms) => { now += ms; } };
}
const MINI = 'https://mini.example-tailnet.ts.net:8444';
let C = crm({ wt_role: 'user', wt_user_token: UT }, MINI, { status: 200, body: { ok: true, token: 'crm-15min', username: 'wt:Vinny', role: 'owner' } });
let got = await C.api.posWtSignin();
const [u, o] = C.calls[0] || [];
ok('a signed-in person: asks the mini’s /api/wt-signin', got === true && u === MINI + '/api/wt-signin' && o.method === 'POST');
ok('  with their token as x-wt-user, x-crm set, and no cookies', o.headers['x-wt-user'] === UT && o.headers['x-crm'] === '1' && !('x-wt-owner-token' in o.headers) && o.credentials === 'omit');
ok('  and keeps the CRM session it gets back — no password typed', C.store.ct_pos_token === 'crm-15min' && C.posS.me && C.posS.me.username === 'wt:Vinny' && C.posS.me.role === 'owner');
C = crm({ wt_role: 'owner', wt_owner_token: OT }, MINI, { status: 200, body: { ok: true, token: 't2', username: 'wt:Owner', role: 'owner' } });
await C.api.posWtSignin();
ok('the shared owner sign-in sends its owner token instead', C.calls[0][1].headers['x-wt-owner-token'] === OT && !('x-wt-user' in C.calls[0][1].headers));
C = crm({ wt_role: 'host', ct_kv_key: 'kv-k', ct_sched_key: 'sched-k', wt_owner_token: OT }, MINI, { status: 200, body: {} });
ok('⛔ a host-password iPad has nothing to send (not its keys, not a stale owner token) → never asks', (await C.api.posWtSignin()) === false && C.calls.length === 0);
C = crm({}, MINI, { status: 200, body: {} });
ok('⛔ not signed in to the Watch Tower → never asks', (await C.api.posWtSignin()) === false && C.calls.length === 0);
for (const evil of ['https://evil.example.com', 'https://mini.ts.net.evil.com', 'http://192.168.1.9:4310', '']) {
  C = crm({ wt_role: 'user', wt_user_token: UT }, evil, { status: 200, body: { token: 'x' } });
  if ((await C.api.posWtSignin()) !== false || C.calls.length) ok('⛔ token sent to ' + evil, false);
}
ok('⛔ the token is never sent to an address that isn’t the mini or this machine (evil.com, *.ts.net.evil.com, a LAN IP, blank)', true && bad === 0);
C = crm({ wt_role: 'user', wt_user_token: UT }, 'http://localhost:4310', { status: 200, body: { ok: true, token: 'loc', username: 'wt:V', role: 'owner' } });
ok('this machine (localhost) is fine', (await C.api.posWtSignin()) === true);
C = crm({ wt_role: 'user', wt_user_token: UT, ct_pos_token: 'stale' }, MINI, { status: 403, body: { error: 'your Watch Tower sign-in does not include the CRM' } });
got = await C.api.posWtSignin();
ok('no CRM box → false, the reason kept for the password form', got === false && C.posS.wtSsoErr === 'your Watch Tower sign-in does not include the CRM');
C.tick(60000);
await C.api.posWtSignin();
ok('⛔ after a refusal it stops asking until the page reloads', C.calls.length === 1 && C.api.stop() === true);
C = crm({ wt_role: 'user', wt_user_token: UT }, MINI, 'down');
await C.api.posWtSignin(); await C.api.posWtSignin();
ok('the mini unreachable: one try, not a loop', C.calls.length === 1 && C.api.stop() === false);
C.tick(21000); await C.api.posWtSignin();
ok('  …and it may try again after 20 s', C.calls.length === 2);
C = crm({ wt_role: 'user', wt_user_token: UT }, MINI, { status: 200, body: { ok: true, token: 'a', username: 'wt:V', role: 'manager' } });
await C.api.posWtSignin(); await C.api.posWtSignin();
ok('after a success it can ask again straight away (the 15 minutes ran out)', C.calls.length === 2);

// ── 3. the 15 minutes running out mid-shift ──────────────────────────────────────────────────────
console.log('\nwhen the 15-minute session runs out:');
const lapsed = cut('function posCrmAuthLapsed(r){', '\n}\n') + '\n}';
{
  const log = []; let signinOk = true;
  const posS = { me: { username: 'x' }, dash: {}, err: '' };
  const env = { posSetToken: (t) => log.push('token:' + t), posCrmForget: () => log.push('forget'), posRedraw: () => log.push('redraw'),
    posWtHeaders: () => ({ 'x-wt-user': UT }), posWtSignin: async () => { log.push('signin'); return signinOk; }, posLoadDash: async () => log.push('dash') };
  const f = new Function(...Object.keys(env), 'posS', lapsed + '\nreturn posCrmAuthLapsed;')(...Object.values(env), posS);
  ok('a non-401 is left alone', f({ status: 500 }) === false && log.length === 0);
  ok('a 401 is handled', f({ status: 401, body: { error: 'Not signed in — sign in again.' } }) === true);
  await new Promise((r) => setTimeout(r, 0)); await new Promise((r) => setTimeout(r, 0));
  ok('…the old session dropped, then a new one fetched without asking, and the screen reloaded', log.join() === 'token:,forget,redraw,signin,dash,redraw', log);
  ok('…and it says to press again (nothing is resent by itself)', /press that again/.test(posS.crmNote || '') && posS.err === '');
}

// ── 4. wiring ────────────────────────────────────────────────────────────────────────────────────
console.log('\nwiring:');
ok("the Users screen offers the 'crm' power", /\['crm','CRM','everything you can do in the CRM/.test(src));
ok('the 🎁 CRM tab is offered to a person', /\[CRMT\]:\['🎁','CRM'\]/.test(src) && /const CRMT='crm';/.test(src));
ok('the CRM tab draws the CRM and starts it when opened', /if\(activeTab===CRMT\)\{posS\.sec='grazie';document\.getElementById\('viewport'\)\.innerHTML=crmTabHTML\(\);return\}/.test(src)
  && /if\(id===CRMT\)\{posS\.sec='grazie';posBoot\(\);\}/.test(src));
ok('opening the CRM tries the Watch Tower sign-in before showing the password form', /let me=await posApi\('\/api\/me'\);if\(!me\.ok&&me\.status===401&&await posWtSignin\(\)\)me=await posApi\('\/api\/me'\);/.test(src));
ok('signing out of the CRM stops it signing straight back in', /async function posLogout\(\)\{[^\n]*posWtStop=true;/.test(src));
ok('the password form says why the Watch Tower sign-in did not open it', /Your Watch Tower sign-in didn’t open it: \$\{esc\(posS\.wtSsoErr\)\}/.test(src));
console.log(bad ? `\n${bad} FAILED` : '\nall crm-sso checks passed');
process.exit(bad ? 1 : 0);
