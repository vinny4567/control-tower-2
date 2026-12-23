// Watch Tower USERS (POS → Back office → Users): each person signs in with their own name + password.
//
//     node tools/check-wt-users.mjs
//
// RUNS the real role/tab block, the sign-in + sign-out + refresh code and the token handoff out of index.html
// against a fake localStorage, fetch and window. Every value here is made up — no real token, key or name.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x))); };
const TOK = 'eyJ0IjoidSJ9eHh4eHh4eHh4.' + 'U'.repeat(43);
const CAT = 'https://order.angeliscatering.com';
const lsOf = (store) => ({ getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } });

// ── which tabs a person gets ─────────────────────────────────────────────────────────────────────
const roleBlock = src.slice(src.indexOf("const TIPS='tips';"), src.indexOf('\n', src.indexOf('function hostAllows(')));
const panels = [{ id: 1, emoji: '📅', name: 'Schedule' }, { id: 3, emoji: '📧', name: 'Reservations' }, { id: 4, emoji: '🍱', name: 'Catering' }];
function boot(store) {
  return new Function('localStorage', 'location', 'URLSearchParams', 'cfg',
    "const DASH='dashboard',ONLINE='online',XMAS='xmas',SPEC='specials',MAIL='mailbox',DOCS='docs',WED='weddings',LIQ='liquor',BANK='banking';\n" +
    roleBlock.replace("const TIPS='tips';", '') + '\nreturn {HOST,hostAllows,hostTabs,wtIsOwner,WT_USER};')(lsOf(store), { search: '' }, URLSearchParams, { panels });
}
const user = (perms, tabs) => ({ wt_role: 'user', wt_user: JSON.stringify({ id: 'u_1', name: 'Maria', perms, tabs }) });
let B = boot(user(['data'], ['dashboard', '4', 'xmas']));
ok('a user sees exactly their ticked tabs, in order', B.HOST === true && B.hostTabs().map((t) => t.id).join() === 'dashboard,4,xmas', B.hostTabs());
ok('⛔ …and nothing else (POS, Email, Banking, unticked panels)', !B.hostAllows('pos') && !B.hostAllows('mailbox') && !B.hostAllows('banking') && !B.hostAllows(1));
ok('⛔ a user is not the owner (no Users screen)', B.wtIsOwner() === false);
B = boot(user(['data'], []));
ok('a user with no ticks gets the Dashboard only (never a blank Tower)', B.hostTabs().map((t) => t.id).join() === 'dashboard');
B = boot(user(['owner'], []));
ok('a user with the OWNER power gets the full Tower and the Users screen', B.HOST === false && B.wtIsOwner() === true);
ok('the owner password sign-in is the owner too', boot({ wt_role: 'owner' }).wtIsOwner() === true && boot({ wt_role: 'host' }).wtIsOwner() === false);
B = boot({ wt_role: 'user', wt_user: 'not json' });
ok('⛔ a broken wt_user is no one: restricted, Dashboard only, not owner', B.HOST === true && B.wtIsOwner() === false && B.hostTabs().map((t) => t.id).join() === 'dashboard');
ok('the host sign-in still gets its eight tabs (unchanged)', boot({ wt_role: 'host' }).hostTabs().length >= 3 && boot({ wt_role: 'host' }).HOST === true);

// ── signing in, out and being signed out ─────────────────────────────────────────────────────────
const a = src.indexOf('async function wtLogin(ev){'), b = src.indexOf("if(WT_ROLE){try{document.getElementById('wt-signout')");
const block = src.slice(a, b);
function rig(store, reply, { role = '', wtUser = null, name = 'Maria' } = {}) {
  const ls = lsOf(store), listeners = [], calls = [];
  const window = { addEventListener: (t, f) => { if (t === 'message') listeners.push(f); } };
  const els = { 'wt-login-pw': { value: 'typed-password' }, 'wt-login-name': { value: name }, 'wt-login-msg': { style: {} }, 'wt-login-go': {} };
  const document = { getElementById: (id) => els[id] || { style: {} } };
  const location = { pathname: '/control-tower-2/', replaced: 0, replace() { this.replaced++; } };
  const fetch = async (url, opt) => { calls.push([url, opt]); const r = typeof reply === 'function' ? reply(url, opt) : reply; return { ok: r.status ? r.status < 300 : true, status: r.status || 200, json: async () => r.body || r }; };
  const api = new Function('localStorage', 'window', 'document', 'location', 'fetch', 'confirm', 'alert', 'WT_LOGIN_API', 'WT_ROLE', 'WT_USER', 'HOST_DROP_KEYS',
    block + '\nreturn { wtLogin, wtSignOut, wtUserRefresh };')(ls, window, document, location, fetch, () => true, () => {}, 'https://login.example.com/api/wt/login',
    role, wtUser, ['ct_mail_key', 'ct_office_key', 'ct_mail_snap', 'ct_mail_labels']);
  const send = (origin, data) => { const got = []; const source = { postMessage: (m, o) => got.push([m, o]) }; listeners.forEach((f) => f({ origin, data, source })); return got; };
  return { store, api, send, calls, els, location };
}
let R = rig({ ct_mail_key: 'old-mail', ct_sched_key: 'old-sched', wt_owner_token: 'old-owner' }, { role: 'user', userToken: TOK, user: { id: 'u_1', name: 'Maria', perms: ['data'], tabs: ['dashboard'] }, keys: { ct_kv_key: 'sync-key-test' } });
await R.api.wtLogin();
ok('a NAME sends the name + password to the user sign-in (not the shared one)', /\/api\/wt\/user-login$/.test(R.calls[0][0]) && JSON.parse(R.calls[0][1].body).name === 'Maria');
ok('signed in: role user, her token and profile kept', R.store.wt_role === 'user' && R.store.wt_user_token === TOK && JSON.parse(R.store.wt_user).name === 'Maria');
ok('⛔ only the keys the server handed her: sync yes; the old schedule, mail and owner keys taken back', R.store.ct_kv_key === 'sync-key-test' && !('ct_sched_key' in R.store) && !('ct_mail_key' in R.store) && !('wt_owner_token' in R.store), R.store);
const byUrl = (userR, sharedR) => (url) => (/\/user-login$/.test(url) ? userR : sharedR);
R = rig({}, byUrl({ status: 401, body: { error: 'wrong name or password' } }, { status: 401, body: { error: 'wrong password' } }));
await R.api.wtLogin();
ok('wrong name or password → said so, nothing stored', R.els['wt-login-msg'].textContent === 'Wrong name or password.' && !('wt_role' in R.store));
ok('…after trying that password once as the shared one', R.calls.length === 2 && /login\.example\.com\/api\/wt\/login$/.test(R.calls[1][0]) && JSON.parse(R.calls[1][1].body).password === 'typed-password' && !('name' in JSON.parse(R.calls[1][1].body)));
R = rig({}, byUrl({ status: 401, body: { error: 'wrong name or password' } }, { role: 'owner', ownerToken: 'owner-token-test', keys: { ct_kv_key: 'k' } }), { name: 'vinny' });
await R.api.wtLogin();
ok('⛔ Vinny 12/17: a name + the OWNER password (no such user) → signed in as the owner', R.store.wt_role === 'owner' && R.store.wt_owner_token === 'owner-token-test' && R.location.replaced === 1, R.store);
R = rig({}, byUrl({ status: 429, body: { error: 'too many tries — wait 15 minutes' } }, { role: 'owner' }));
await R.api.wtLogin();
ok('⛔ locked out (429) → says so and does NOT try the shared password', R.calls.length === 1 && /too many tries/.test(R.els['wt-login-msg'].textContent) && !('wt_role' in R.store));
R = rig({}, byUrl({ status: 403, body: { error: 'this sign-in is turned off — ask Vinny' } }, { role: 'owner' }));
await R.api.wtLogin();
ok('⛔ a turned-off person → told so, no fallback', R.calls.length === 1 && /turned off/.test(R.els['wt-login-msg'].textContent) && !('wt_role' in R.store));
R = rig({}, { role: 'host', keys: {} }, { name: '' });
await R.api.wtLogin();
ok('no name → the shared password sign-in, as before', /login\.example\.com\/api\/wt\/login$/.test(R.calls[0][0]) && R.store.wt_role === 'host');
R = rig({}, { status: 401, body: { error: 'wrong password' } }, { name: '' });
await R.api.wtLogin();
ok('no name + a wrong password → "Wrong password." (no name to blame), one call', R.els['wt-login-msg'].textContent === 'Wrong password.' && R.calls.length === 1);

R = rig({ wt_role: 'user', wt_user: '{}', wt_user_token: TOK, ct_kv_key: 'k', ct_sched_key: 's' }, {});
R.api.wtSignOut();
ok('⛔ sign-out takes back her token, profile AND the keys the sign-in gave', !['wt_role', 'wt_user', 'wt_user_token', 'ct_kv_key', 'ct_sched_key'].some((k) => k in R.store), R.store);

R = rig({ wt_role: 'user', wt_user_token: TOK, ct_kv_key: 'k' }, { status: 401, body: { signedOut: true } }, { role: 'user', wtUser: { perms: ['data'], tabs: ['dashboard'] } });
await R.api.wtUserRefresh();
ok('⛔ turned off / password changed → this iPad signs her out on the next load', !('wt_role' in R.store) && !('ct_kv_key' in R.store) && R.location.replaced === 1);
ok('…and it asked with her token', R.calls[0][1].headers['x-wt-user'] === TOK && /\/api\/wt\/me$/.test(R.calls[0][0]));
R = rig({ wt_role: 'user', wt_user_token: TOK }, { user: { id: 'u_1', name: 'Maria', perms: ['data'], tabs: ['dashboard', '4'] } }, { role: 'user', wtUser: { id: 'u_1', name: 'Maria', perms: ['data'], tabs: ['dashboard'] } });
await R.api.wtUserRefresh();
ok('new tabs ticked on the Users screen show on her next load (no new sign-in)', JSON.parse(R.store.wt_user).tabs.join() === 'dashboard,4' && R.location.replaced === 1);
R = rig({ wt_role: 'user', wt_user_token: TOK }, { user: { id: 'u_1', name: 'Maria', perms: ['data'], tabs: ['dashboard'] } }, { role: 'user', wtUser: { id: 'u_1', name: 'Maria', perms: ['data'], tabs: ['dashboard'] } });
await R.api.wtUserRefresh();
ok('nothing changed → no reload', R.location.replaced === 0);
R = rig({ wt_role: 'user', wt_user_token: TOK }, () => { throw new Error('offline'); }, { role: 'user', wtUser: { perms: ['data'], tabs: [] } });
await R.api.wtUserRefresh();
ok('offline → she keeps working (not signed out)', R.store.wt_role === 'user');

// ── PAID ± handoff ───────────────────────────────────────────────────────────────────────────────
R = rig({ wt_role: 'user', wt_user_token: TOK }, {}, { role: 'user', wtUser: { perms: ['orderChange'] } });
let got = R.send(CAT, { ctOwnerTokenAsk: 1 });
ok('a user who may change paid orders hands the catering form HER token (never an owner token)', got[0][0].ctUserToken === TOK && got[0][0].ctOwnerToken === '' && got[0][1] === CAT, got);
R = rig({ wt_role: 'user', wt_user_token: TOK }, {}, { role: 'user', wtUser: { perms: ['data', 'orders'] } });
ok('⛔ a user without that power hands over nothing', R.send(CAT, { ctOwnerTokenAsk: 1 })[0][0].ctUserToken === '');
ok('⛔ another origin asking gets nothing', R.send('https://evil.example.com', { ctOwnerTokenAsk: 1 }).length === 0);

// ── order reads carry her token, the Users screen is owner-only ─────────────────────────────────
const oa = src.indexOf('function ordersReadHeaders(){'), ob = src.indexOf('\n', oa);
const ORH = (store) => new Function('localStorage', src.slice(oa, ob) + '\nreturn ordersReadHeaders();')(lsOf(store));
ok('a user’s order reads carry her token (the orders power works without the sync key)', JSON.stringify(ORH({ wt_role: 'user', wt_user_token: TOK })) === JSON.stringify({ 'x-wt-user': TOK }));
ok('⛔ the host / owner iPads send only the sync key, as before', JSON.stringify(ORH({ wt_role: 'host', ct_kv_key: 'k', wt_user_token: TOK })) === '{"x-sync-token":"k"}');
ok('Users is in the back office list, at the end', /const POS_SECTIONS=\[[^\n]*\['stations','Registers'\],\['register','Office register'\],\['users','Users'\]\];/.test(src));
ok('⛔ …and the rail shows it only to the owner', /const nav=POS_SECTIONS\.filter\(\(\[k\]\)=>k!=='users'\|\|wtIsOwner\(\)\)\.map/.test(src));
ok('⛔ the screen itself refuses a non-owner', /function usersHTML\(\)\{\n  if\(!wtIsOwner\(\)\)return/.test(src));
ok('the screen says which ticks the server checks and which only hide a tab', /✓ checked by the server/.test(src) && /only shows or hides the tab — not a lock/.test(src) && /It opens every tab’s saved data, not just the ticked tabs/.test(src));
ok('the sign-in screen has the name box', /id="wt-login-name"/.test(src) && /if\(nm\)return wtUserLogin\(nm,pw,msg,go\);/.test(src));
ok('a user’s profile is re-read on every load', /window\.addEventListener\('load',\(\)=>\{wtLoginGate\(\);wtUserRefresh\(\);/.test(src));
// Users phase 2a (Jarvis 12/17): a NEW person starts with no powers and only the Dashboard — the owner opts in.
// (The old default ticked "data", which opens every tab's saved data.)
ok('⛔ a new person starts with NO powers ticked, only the Dashboard tab', /const perms=dr\?dr\.perms:u\?u\.perms:\[\],tabs=dr\?dr\.tabs:u\?u\.tabs:\['dashboard'\];/.test(src.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n')));
// ── 📧 Reservations on the Users screen (Vinny 12/23: "the user isnt showing the reservations tab") ─────────────────────
// The screen offered only the owner's own panels, and panel 3 (the Reservations inbox the host iPads read through the
// Schedule key) is never one of them: DEFAULT_PANELS leaves it out and loadCfg's migration removes it. So nobody could be
// given it. RUNS the real usersTabChoices and the real role block over the REAL default panels — not the fixture above,
// which holds a panel 3 no real config has.
{
  const d0 = src.indexOf('const DEFAULT_PANELS=['), d1 = src.indexOf('];', d0) + 2;
  const DEFAULTS = new Function(src.slice(d0, d1) + '\nreturn DEFAULT_PANELS;')();
  const uc0 = src.indexOf('function usersTabChoices(){'), uc1 = src.indexOf('function usersFormHTML(');
  const PRE = "const DASH='dashboard',ONLINE='online',XMAS='xmas',SPEC='specials',MAIL='mailbox',DOCS='docs',WED='weddings',LIQ='liquor',BANK='banking';\n";
  const choices = (cfgPanels) => new Function('localStorage', 'location', 'URLSearchParams', 'cfg',
    PRE + roleBlock.replace("const TIPS='tips';", '') + '\n' + src.slice(uc0, uc1) + '\nreturn usersTabChoices();')(lsOf({}), { search: '' }, URLSearchParams, { panels: cfgPanels });
  const bootReal = (store) => new Function('localStorage', 'location', 'URLSearchParams', 'cfg',
    PRE + roleBlock.replace("const TIPS='tips';", '') + '\nreturn {HOST,hostAllows,hostTabs};')(lsOf(store), { search: '' }, URLSearchParams, { panels: DEFAULTS.map((p) => ({ ...p })) });
  ok('(setup) the real default panels: Schedule, Tipout, Map, Catering, Private Party, Calculator — no panel 3', DEFAULTS.map((p) => p.id).join() === '1,2,5,4,7,8', DEFAULTS.map((p) => p.id));
  let C = choices(DEFAULTS.map((p) => ({ ...p })));
  ok('⭐ the Users screen offers 📧 Reservations (3), right after Tipout as on the host iPads — the whole list, in order',
    C.map((c) => c.id).join() === 'dashboard,1,2,3,5,4,7,8,xmas,weddings,liquor,specials,docs,online,crm' && (C.find((c) => c.id === '3') || {}).label === '📧 Reservations',
    C.map((c) => c.id + ' ' + c.label));
  C = choices([{ id: 3, emoji: '📧', name: 'Reservations' }, ...DEFAULTS.map((p) => ({ ...p }))]);
  ok('…once, even from an old config that still holds a panel 3', C.filter((c) => c.id === '3').length === 1, C.map((c) => c.id));
  C = choices(DEFAULTS.filter((p) => p.id !== 2).map((p) => ({ ...p })));
  ok('…and first among the panels when there is no Tipout', C.map((c) => c.id).slice(0, 3).join() === 'dashboard,3,1', C.map((c) => c.id));
  // what the screen saves ("3", a string) → what that person's Tower shows, with the real panels (3 is not one of them)
  let U = bootReal(user(['orders', 'schedule'], ['dashboard', '1', '2', '3', '4', '7', '8', 'xmas']));
  ok('⭐ a person given it sees 📧 Reservations in their Tower, in order (the host stands\' own panel 3, read with the Schedule key)',
    U.HOST === true && U.hostTabs().map((t) => t.name).join() === 'Dashboard,Schedule,Tipout,Reservations,Catering,Private Party,Calculator,Xmas Eve' && U.hostAllows(3),
    U.hostTabs().map((t) => t.name));
  U = bootReal(user(['orders', 'schedule'], ['dashboard', '4']));
  ok('⛔ …and only when given it', !U.hostAllows(3) && !U.hostTabs().some((t) => t.id === 3), U.hostTabs().map((t) => t.id));
  // the tab's card when its key is missing or refused: a signed-in person is told what THEY can do — never "the host password"
  const g0 = src.indexOf('function gmailNoInboxHTML(){'), g1 = src.indexOf('async function gmailRetry(){');
  const noInbox = (why, HOST, WT_ROLE) => new Function('gmailWhy', 'HOST', 'WT_ROLE', src.slice(g0, g1) + '\nreturn gmailNoInboxHTML();')(why, HOST, WT_ROLE);
  for (const why of ['nokey', 'badkey']) {
    const u = noInbox(why, true, 'user'), h = noInbox(why, true, 'host'), o = noInbox(why, false, 'owner');
    ok(`a signed-in person with no working key (${why}): sign in again, then ask Vinny to tick “Schedule key” in Users — never “the host password”`,
      /Tap 🔒 \(top right\) and sign in again\. If it still shows this, ask Vinny to tick “Schedule key” for you in Users \(POS → Back office\)/.test(u) && !/host password/.test(u), u);
    ok(`…the host stand's words (${why}) and the owner's (⚙ Settings) are unchanged`,
      /sign in again with the host password\. If it still shows this, tell Vinny: “Reservations key not accepted”\./.test(h) && !/Users \(POS/.test(h)
      && /Check the Schedule key in ⚙ Settings/.test(o) && !/Users \(POS/.test(o), { h, o });
  }
}

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
