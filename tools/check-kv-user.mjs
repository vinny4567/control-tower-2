// Users phase 2a, the Watch Tower half: a signed-in person with no sync key reads and saves the data behind
// their ticked tabs with their own token, and a key the server refuses (403) is NEVER written (Jarvis 12/17).
//
//     node tools/check-kv-user.mjs
//
// RUNS the real kv helpers out of index.html (wtUserTok … kvPush) against a fake store. Values are made up.
import { readFileSync } from 'node:fs';
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x))); };
const SRC = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const a = SRC.indexOf('function wtUserTok(){'), b = SRC.indexOf('// Save ct_pos_new_items / ct_pos_routing only AFTER');
ok('the helpers are where this test cuts them', a > 0 && b > a);
const BLOCK = SRC.slice(a, b);

function rig({ role = '', userTok = '', syncKey = '', answer }) {
  const ls = { wt_role: role, wt_user_token: userTok, ct_kv_key: syncKey };
  const localStorage = { getItem: (k) => (k in ls && ls[k] !== '' ? ls[k] : null) };
  const calls = [], timers = [];
  const fetch = async (url, opts = {}) => {
    const key = decodeURIComponent(String(url).replace(/^.*\/api\/kv\//, ''));
    calls.push({ url: String(url), key, method: opts.method || 'GET', headers: opts.headers || {} });
    const [status, body] = answer(key, opts.method || 'GET', opts.headers || {});
    return { status, ok: status >= 200 && status < 300, json: async () => body };
  };
  const setTimeoutF = (f) => { timers.push(f); return timers.length; };
  const env = {
    localStorage, fetch, setTimeout: setTimeoutF, clearTimeout() {}, AbortController: undefined,
    KV_URL: 'https://order.example.com/api/kv/', KV_FAIL: Object.freeze({ __kvFail: true }),
    KV_TOKEN: () => localStorage.getItem('ct_kv_key') || '', POS_SYNC_KEYS: [], posWriteLostSoon() {}, posLiveSoon() { env.published = (env.published || 0) + 1; },
    posSpSave() {}, posSettingsSay() {},
  };
  const names = Object.keys(env);
  // posSettings.ok: his menu settings have been read (12/30/26, before that no ct_pos_* save goes out; check-pos-settings-loaded)
  const api = new Function(...names, BLOCK + '\nposSettings.ok = true;\nreturn { wtUserTok, kvHeaders, kvCanSync, kvRefused, kvGet, kvSend, kvPush };')(...names.map((n) => env[n]));
  const flush = async () => { while (timers.length) timers.shift()(); for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)); };
  return { api, calls, flush, env };
}
// The fake store answers like the real kvAuth: a person gets their keys, 403 for the rest.
const store = (mine) => (key, method, h) => {
  if (h['x-sync-token'] === 'sync-key-test') return [200, method === 'GET' ? { v: { from: 'store' }, at: 5 } : { ok: true }];
  if (h['x-wt-user'] === 'user-token-test') return mine.includes(key) ? [200, method === 'GET' ? { v: { from: 'store' }, at: 5 } : { ok: true }] : [403, { notYours: true }];
  return [401, { error: 'bad token' }];
};

// ── a Weddings person (no sync key) ──
{
  const R = rig({ role: 'user', userTok: 'user-token-test', answer: store(['ct_weddings']) });
  const { api, calls, flush } = R;
  ok('their token goes out as x-wt-user, never as a sync key', JSON.stringify(api.kvHeaders()) === '{"x-wt-user":"user-token-test"}');
  ok('…and the device counts as syncing (no "Not syncing" badge, weddings saves)', api.kvCanSync() === true);
  const got = await api.kvGet('ct_weddings');
  ok('their tab’s key reads normally', got && got.v && got.v.from === 'store', got);
  const liq = await api.kvGet('ct_liq');
  ok('⛔ a refused key reads EMPTY (null), not a failure banner', liq === null, liq);
  ok('…and is marked read-only', api.kvRefused.has('ct_liq'));
  const before = calls.length;
  api.kvPush('ct_liq', { all: 'local' }, 9); await flush();
  api.kvSend('ct_liq', { v: {}, at: 10 }, false); await flush();
  ok('⛔ NO POST is ever attempted for the refused key (push or send)', calls.slice(before).every((c) => c.key !== 'ct_liq'), calls.slice(before));
  ok('⛔ a second read does not even ask', (await api.kvGet('ct_liq')) === null && calls.slice(before).length === 0);
  api.kvPush('ct_weddings', { x: 1 }, 11); await flush();
  const w = calls.filter((c) => c.method === 'POST' && c.key === 'ct_weddings');
  ok('their own tab saves, with their token', w.length === 1 && w[0].headers['x-wt-user'] === 'user-token-test' && !w[0].headers['x-sync-token'], w);
  ok('⛔ nothing is mirrored to the mini for a person', !calls.some((c) => c.url.includes(':8443/api/kv/')));
  // a key never read, refused on its first SAVE → read-only from then on
  api.kvSend('ct_specials', { v: {}, at: 12 }, false); await flush();
  const n = calls.length;
  api.kvPush('ct_specials', { v: 2 }, 13); await flush();
  ok('⛔ a key refused on a save is not tried again', api.kvRefused.has('ct_specials') && calls.length === n);
  api.kvPush('ct_pos_prices', { p: 1 }, 14); await flush();
  const pub = R.env.published || 0;
  api.kvPush('ct_pos_prices', { p: 2 }, 15); await flush();
  ok('⛔ a refused POS key starts no register publish', api.kvRefused.has('ct_pos_prices') && (R.env.published || 0) === pub);
  const r500 = rig({ role: 'user', userTok: 'user-token-test', answer: () => [500, {}] });
  ok('a 500 is still a FAILURE (KV_FAIL), never "empty"', (await r500.api.kvGet('ct_weddings')).__kvFail === true && !r500.api.kvRefused.has('ct_weddings'));
}
// ── the sync key (owner / data / host stand) is unchanged ──
{
  const { api, calls, flush } = rig({ role: 'user', userTok: 'user-token-test', syncKey: 'sync-key-test', answer: (k, m, h) => (k === 'ct_odd' ? [403, {}] : store([])(k, m, h)) });
  ok('a device with the sync key sends ONLY the sync key', JSON.stringify(api.kvHeaders()) === '{"x-sync-token":"sync-key-test"}');
  ok('a 403 with the sync key is a failure, not a read-only mark', (await api.kvGet('ct_odd')).__kvFail === true && !api.kvRefused.has('ct_odd'));
  api.kvPush('ct_liq', { a: 1 }, 3); await flush();
  ok('…and it still saves and mirrors to the mini', calls.some((c) => c.method === 'POST' && c.key === 'ct_liq' && c.url.includes('order.example.com')) && calls.some((c) => c.url.includes(':8443/api/kv/')));
}
{
  const { api } = rig({ role: 'host', userTok: 'user-token-test', answer: store([]) });
  ok('⛔ a stale user token on a non-user device is not used', JSON.stringify(api.kvHeaders()) === '{"x-sync-token":""}' && api.kvCanSync() === false);
}
// ── the callers ──
const strip = (s) => s.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
const S = strip(SRC);
ok('weddings saves with a person’s token (not only the sync key)', /async function wedPushMerged\(\)\{\n  if\(!wed\.data\)return;\n  if\(!kvCanSync\(\)\)\{/.test(S));
ok('the "Not syncing" badge counts a person’s token', /b\.style\.display=kvCanSync\(\)\?'none':'';/.test(S));
ok('every Xmas call uses the same headers (3)', (S.match(/fetch\(XM_API[^\n]*kvHeaders\(\)/g) || []).length === 3 && !/'x-sync-token':xmKey\(\)/.test(S));
ok('the Xmas tab does not say "needs the sync key" to a person', /if\(!xmKey\(\)&&!wtUserTok\(\)\)\{xmMarksErr='nokey'/.test(S));
// the order pages' hand-off, run
{
  const i = SRC.indexOf("window.addEventListener('message',function(e){\n  if(e.origin!=='https://order.angeliscatering.com'||!e.data||!e.data.ctKvKeyAsk");
  const j = SRC.indexOf('\n});', i) + 4;
  ok('the order-page hand-off is where this test cuts it', i > 0 && j > i);
  const run = (ls, user) => {
    let handler, sent = null;
    const window = { addEventListener: (t, f) => { handler = f; } };
    const localStorage = { getItem: (k) => ls[k] || null };
    new Function('window', 'localStorage', 'WT_USER', 'wtUserTok', SRC.slice(i, j))(window, localStorage, user, () => (ls.wt_role === 'user' ? ls.wt_user_token || '' : ''));
    handler({ origin: 'https://order.angeliscatering.com', data: { ctKvKeyAsk: 1 }, source: { postMessage: (m) => { sent = m; } } });
    return sent;
  };
  ok('a person with the orders power hands their token to the order pages', JSON.stringify(run({ wt_role: 'user', wt_user_token: 'user-token-test' }, { perms: ['orders'] })) === '{"ctKvKey":"","ctUserToken":"user-token-test"}');
  ok('⛔ …without the orders power, nothing', run({ wt_role: 'user', wt_user_token: 'user-token-test' }, { perms: ['schedule'] }).ctUserToken === '');
  ok('the sync key still goes as before (and no token beside it)', JSON.stringify(run({ ct_kv_key: 'sync-key-test' }, null)) === '{"ctKvKey":"sync-key-test","ctUserToken":""}');
}
// the notepads' hand-off (A3, host-key design 12/23), run: ctNotesKey posts the sync key, or a signed-in person's own token
{
  const line = (SRC.match(/^function ctNotesKey\(f\)\{.*$/m) || [''])[0];
  ok('ctNotesKey is where this test cuts it', line.length > 40);
  const run = (ls) => {
    const sent = [];
    const f = { contentWindow: { postMessage: (m, o) => sent.push([m, o]) } };
    const localStorage = { getItem: (k) => (k in ls ? ls[k] : null) };
    try { new Function('localStorage', 'wtUserTok', line + '\nreturn ctNotesKey;')(localStorage, () => (ls.wt_role === 'user' ? ls.wt_user_token || '' : ''))(f); } catch (e) { return [[{ threw: e.message }]]; }
    return sent;
  };
  let s = run({ wt_role: 'user', wt_user_token: 'user-token-test' });
  ok('A3: a signed-in person with no sync key hands the notepad THEIR OWN token, only to the order site', s.length === 1 && JSON.stringify(s[0][0]) === '{"ctKvKey":"","ctUserToken":"user-token-test"}' && s[0][1] === 'https://order.angeliscatering.com', s);
  s = run({ ct_kv_key: 'sync-key-test', wt_role: 'user', wt_user_token: 'user-token-test' });
  ok('…a device that holds the sync key hands that, and no token beside it', s.length === 1 && JSON.stringify(s[0][0]) === '{"ctKvKey":"sync-key-test","ctUserToken":""}', s);
  s = run({ wt_role: 'owner', wt_user_token: 'user-token-test' });
  ok('⛔ not signed in as a person (an owner or host device) → no token', s.length === 1 && s[0][0].ctUserToken === '', s);
}
console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
