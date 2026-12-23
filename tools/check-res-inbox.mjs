// The Reservations inbox card says WHY there is no inbox, and a host iPad never gets a Google sign-in button
// (Vinny 12/17: connected Google in Safari, reopened the home-screen icon, "its the same screen").
//
//     node tools/check-res-inbox.mjs
//
// RUNS the real gmailRefreshFromBackend + gmailNoInboxHTML out of index.html against a fake fetch. Values are made up.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x))); };
const a = src.indexOf("const GMAIL_TOKEN_ENDPOINT="), b = src.indexOf('function gmailSignOut(){');
const c = src.indexOf('function gmailNoInboxHTML(){'), d = src.indexOf('function gmailSignIn(){');
// the token is asked for through the REAL schedFetch (the key as x-api-key; a refused read asked once more the old way)
const fnText = (from) => { const i = src.indexOf(from); if (i < 0) return ''; let n = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') n++; else if (src[k] === '}') { n--; if (!n) return src.slice(i, k + 1); } } return ''; };
const SCHED_FETCH = [fnText('function ctAsciiKey(k){'), fnText('async function schedFetch(url,opts){'), fnText('function schedKeyWarn(')].join('\n');
// role = the device's wt_role (WT_ROLE): a person signed in with their own name ('user') runs restricted (HOST) too
function rig({ key = 'sched-key-test', status = 200, body = { access_token: 'at', expires_in: 3600 }, host = false, throws = false, role = host ? 'host' : '' } = {}) {
  const store = key ? { ct_sched_key: key } : {};
  const ls = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  const calls = [];
  const fetch = async (u) => { calls.push(u); if (throws) throw new Error('offline'); return { ok: status < 300, status, json: async () => body }; };
  const document = { getElementById: () => null, createElement: () => ({ style: {} }), body: { appendChild() {} } };
  const api = new Function('localStorage', 'fetch', 'document', 'HOST', 'WT_ROLE', 'activeTab', 'DASH', 'renderViewport', 'tipsSetStatus', 'posAuthNote', 'console', 'fetchGmailProfile', 'fetchGmail', 'loadGmailTab', 'startGmailPolling', 'window',
    SCHED_FETCH + '\n' + src.slice(a, b).replace(src.slice(c, d), '') + src.slice(c, d) + '\nreturn { gmailRefreshFromBackend, gmailNoInboxHTML, why: () => gmailWhy };')(
    ls, fetch, document, host, role, 'x', 'dashboard', () => {}, () => {}, () => '⚠ key', { error() {} }, () => {}, () => {}, () => {}, () => {}, { open() {} });
  return { api, calls };
}
let R = rig();
ok('a good key → a token, no card', (await R.api.gmailRefreshFromBackend()) === true && R.api.why() === 'ok');
R = rig({ status: 401, body: { error: 'Unauthorized' } });
await R.api.gmailRefreshFromBackend();
let h = R.api.gmailNoInboxHTML();
ok('⛔ the scheduler refuses the key → "key not accepted", NOT "Connect Gmail"', R.api.why() === 'badkey' && /key not accepted/.test(h) && !/Sign in with Google/.test(h), h);
R = rig({ status: 401, host: true });
await R.api.gmailRefreshFromBackend(); h = R.api.gmailNoInboxHTML();
ok('…on a host iPad it says to sign in again with the host password, and what to tell Vinny', /host password/.test(h) && /Reservations key not accepted/.test(h) && !/gmailSignIn/.test(h));
R = rig({ status: 401, host: true, role: 'user' });
await R.api.gmailRefreshFromBackend(); h = R.api.gmailNoInboxHTML();
ok('…for a person signed in with their own name (12/23: they can be given the Reservations tab now): sign in again, then ask Vinny for “Schedule key” — no host password',
  R.api.why() === 'badkey' && /sign in again\. If it still shows this, ask Vinny to tick “Schedule key” for you in Users/.test(h) && !/host password/.test(h) && !/gmailSignIn/.test(h), h);
R = rig({ key: '' });
await R.api.gmailRefreshFromBackend(); h = R.api.gmailNoInboxHTML();
ok('no schedule key at all → says so, and never asks the scheduler', R.api.why() === 'nokey' && R.calls.length === 0 && /no schedule key/.test(h));
R = rig({ status: 404, body: { error: 'not_connected' }, host: true });
await R.api.gmailRefreshFromBackend(); h = R.api.gmailNoInboxHTML();
ok('⛔ host iPad + no grant on the server → NO Google button (it can’t complete in a home-screen app)', R.api.why() === 'notconnected' && !/gmailSignIn/.test(h) && /not connected/.test(h));
R = rig({ status: 404, body: { error: 'not_connected' } });
await R.api.gmailRefreshFromBackend(); h = R.api.gmailNoInboxHTML();
ok('the owner’s Tower with no grant still offers "Sign in with Google" (that is where it is connected)', /onclick="gmailSignIn\(\)"/.test(h));
R = rig({ throws: true });
await R.api.gmailRefreshFromBackend(); h = R.api.gmailNoInboxHTML();
ok('offline → "couldn’t reach", with Try again', R.api.why() === 'error' && /gmailRetry/.test(h) && !/gmailSignIn/.test(h));
R = rig({ status: 502, body: { error: 'refresh_failed' }, host: true });
await R.api.gmailRefreshFromBackend(); h = R.api.gmailNoInboxHTML();
ok('the scheduler errors (502) → "couldn’t reach", not a host-password hint', R.api.why() === 'error' && /Couldn’t reach/.test(h) && !/host password/.test(h));
ok('the inbox view uses the card (no bare Connect Gmail left)', /if\(!gmailValid\(\)\)return gmailNoInboxHTML\(\);/.test(src) && (src.match(/<h2>Connect Gmail<\/h2>/g) || []).length === 0);
console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
