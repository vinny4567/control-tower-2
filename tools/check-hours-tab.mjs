// POS back office → 📅 Hours (12/23/26, board wt-new-special-hours-one-spot): special hours and closed days, set
// once. Replaces 📅 Reservation dates (kv ct_resv_closed). RUNS the page's own Hours block (with the page's esc) in a
// sandbox, against:
//   · the REAL catering-server schedule (angelis-app angelis-backend/hours.js — its routes, its cleaning, its store
//     rules) when that repo sits beside this one, or HOURS_JS=<path to hours.js>; otherwise says so with a `--` line;
//   · a hand-made server for the failures the real one won't produce on demand (a refusal, a read-back that
//     disagrees, a read-back that fails, junk in a row).
//     node tools/check-hours-tab.mjs
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 500))); };
const safe = (f) => { try { return f(); } catch (e) { return 'THREW: ' + (e && e.message); } };
const safeA = async (f) => { try { return await f(); } catch (e) { return 'THREW: ' + (e && e.message); } };
const J = (x) => JSON.stringify(x);
const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));

const a = src.indexOf('// ── 📅 HOURS (12/23)'), s1 = a < 0 ? -1 : src.indexOf('function hrHTML(){', a), b = s1 < 0 ? -1 : src.indexOf('\n}\n', s1) + 3;
const BLOCK = a >= 0 && s1 > a && b > s1 ? src.slice(a, b) : '';
ok('ANCHOR: the Hours block (from its header to the end of hrHTML) is in index.html', !!BLOCK, { a, s1 });
const ESC = src.slice(src.indexOf('function esc(s){'), src.indexOf('\n', src.indexOf('function esc(s){')));

// "Today" is pinned: Wed 23 Dec 2026, noon in Chicago.
const NOW = Date.parse('2026-12-23T12:00:00-06:00');
const quiet = { warn() {}, error() {}, info() {}, log() {} };

// ── the page's block in a sandbox. server(url, opts) answers fetch; kv = the kv store this page syncs (health only).
function world(server, { key = true, user = false, confirms = true, health = null } = {}) {
  const ctx = { calls: [], redraws: 0, confirms, asked: [], health };
  const make = () => new Function('ctx', 'RealDate', 'server', `
    class Date extends RealDate { constructor(...a) { if (!a.length) super(${NOW}); else super(...a); } static now() { return ${NOW}; } }
    const POS='pos'; let activeTab='pos'; const posS={sec:'resvdates'};
    function posRedraw(){ctx.redraws++;} ${ESC}
    const posInput=''; function posBtn(){return '';}
    function confirm(m){ctx.asked.push(m); return ctx.confirms;}
    const KV_URL='https://order.example/api/kv/';
    const KV_FAIL=Object.freeze({__kvFail:true}); function kvFailed(r){return r===KV_FAIL;}
    const kvRefused=new Set();
    function kvCanSync(){return ${key};}
    function kvHeaders(){return ${user ? "{'x-wt-user':'tok'}" : "{'x-sync-token':'t'}"};}
    async function kvGet(k){ctx.calls.push({m:'KVGET',k}); return k==='ct_resv_form'&&ctx.health?{v:ctx.health,at:1}:null;}
    async function fetch(url,o){ o=o||{}; ctx.calls.push({m:o.method||'GET',url,body:o.body?JSON.parse(o.body):undefined,h:o.headers}); return server(url,o); }
    ${BLOCK}
    return {hrLoad,hrNew,hrEdit,hrSet,hrCancel,hrSave,hrRemove,hrDone,hrHTML,hrEntryOf,hrCanon,hrChicagoIso,hrCutoffParts,hrCutoffText,rdHealthHTML,hrUrl,
      st:()=>hrS, put:(p)=>{hrS={...hrS,...p};}};
  `)(ctx, Date, server);
  const api = safe(make);
  if (typeof api === 'string') {   // no Hours block (or one that won't load): every call does nothing, so each check FAILS by assertion
    const dead = { broken: api, hrUrl: () => null, st: () => ({}), put() {} };
    ['hrLoad', 'hrNew', 'hrEdit', 'hrSet', 'hrCancel', 'hrSave', 'hrRemove', 'hrDone', 'hrHTML', 'hrEntryOf', 'hrCanon', 'hrChicagoIso', 'hrCutoffParts', 'hrCutoffText', 'rdHealthHTML'].forEach((n) => { dead[n] = () => undefined; });
    dead.hrHTML = () => ''; dead.rdHealthHTML = () => ''; dead.hrCutoffText = () => '';
    return Object.assign(ctx, dead);
  }
  return Object.assign(ctx, api);
}
const posts = (w) => w.calls.filter((c) => c.m === 'POST');
const lastPost = (w) => posts(w).at(-1) || { body: {} };
const rowVer = (S) => { const r = S.db.get('__wt_hours'); return r ? r.ver : null; };
const msgOf = (w) => (w.st && w.st().msg ? w.st().msg.t : '');
const entryOn = (w, date) => ((w.st && w.st().st && w.st().st.entries) || []).find((e) => e.date === date);

// ── the REAL server code (angelis-app/angelis-backend/hours.js) ───────────────────────────────────────────────────
const HOURS_JS = process.env.HOURS_JS || fileURLToPath(new URL('../../angelis-app/angelis-backend/hours.js', import.meta.url));
let HM = null;
try { if (existsSync(HOURS_JS)) { const m = createRequire(import.meta.url)(HOURS_JS); if (m && typeof m.mountHours === 'function') HM = m; } } catch (e) { HM = null; }
const BUILTIN = {   // made-up lists in the shape server.js keeps (Christmas Eve: stop at Sun 11:30 PM, pickups to 1:45, pickup only)
  closed: [{ date: '2026-12-24', from: '2026-12-20T23:30:00-06:00' }, '2026-12-25'], noDelivery: ['2026-12-24'],
  windows: { '2026-12-24': { from: '09:30', to: '13:45' } }, partyClosed: [{ date: '2026-12-25' }, { date: '2026-12-24', say: 'No private parties, reservations only' }] };
function realServer({ resv = ['2027-01-09'], who = { uid: 'u1', name: 'Test Manager' } } = {}) {
  const db = new Map(); if (resv) db.set('ct_resv_closed', { dates: resv });
  const routes = {};
  const app = { get: (p, ...h) => { routes['GET ' + p] = h; }, post: (p, ...h) => { routes['POST ' + p] = h; } };
  const kvAuth = (req, res, next) => {
    if (req.headers['x-wt-user']) { req.wtKvUser = who; return next(); }
    if (req.headers['x-sync-token'] === 't') return next();
    return res.status(401).json({ ok: false, error: 'unauthorized' });
  };
  HM.mountHours(app, { kvAuth, kvRead: async (k) => (db.has(k) ? clone(db.get(k)) : null), kvWrite: async (k, v) => { db.set(k, clone(v)); }, builtin: BUILTIN, now: () => NOW, log: quiet });
  const S = { db, down: false, fetch: async (url, o = {}) => {
    const path = new URL(url).pathname, hs = routes[(o.method || 'GET') + ' ' + path];
    if (S.down) throw new Error('offline');
    if (!hs) return { ok: false, status: 404, json: async () => ({}) };
    const out = { status: 200, body: null };
    const res = { status(c) { out.status = c; return res; }, json(j) { out.body = j; return res; }, set() { return res; } };
    const req = { headers: Object.fromEntries(Object.entries(o.headers || {}).map(([k, v]) => [k.toLowerCase(), v])), body: o.body ? JSON.parse(o.body) : undefined };
    let i = 0; const next = async () => { const h = hs[i++]; if (h) await h(req, res, next); };
    await next();
    return { ok: out.status >= 200 && out.status < 300, status: out.status, json: async () => clone(out.body) };
  } };
  return S;
}

if (!HM) console.log('  --   angelis-app with angelis-backend/hours.js not beside this repo (or HOURS_JS) — the round trip through the real server code is not checked');
else {
  // ══ A. SEEDED: nothing saved yet — the days the website carried, the old reservation dates folded in ═════════════
  const S = realServer(), w = world(S.fetch);
  await safeA(() => w.hrLoad());
  const h0 = safe(() => w.hrHTML());
  ok('seeded: says nothing is saved yet, and that the first change saves them all', /Nothing has been saved here yet/.test(h0) && /first change you make saves them all/.test(h0), h0.slice(0, 300));
  ok('…lists Christmas Eve as the website carried it: pickups 9:30 AM – 1:45 PM, online orders stop Sun, Dec 20, 11:30 PM, pickup only; parties closed with their words',
    /Thu, Dec 24, 2026/.test(h0) && /Pickups 9:30 AM – 1:45 PM, online orders stop Sun, Dec 20, 11:30 PM, pickup only/.test(h0) && /Closed — “No private parties, reservations only”/.test(h0), h0.match(/Dec 24[\s\S]{0,900}/) && h0.match(/Dec 24[\s\S]{0,900}/)[0]);
  ok('…Christmas Day closed everywhere (the restaurant too), and the old reservation date (Jan 9) as Reservations closed',
    /Fri, Dec 25, 2026[\s\S]{0,400}Restaurant: <b>Closed<\/b>/.test(h0) && /Sat, Jan 9, 2027[\s\S]{0,900}Reservations:<\/span> Closed/.test(h0));
  ok('…a seeded day says where it came from (not "seed")', /From the lists the website carried before the Hours tab/.test(h0) && !/Last change: seed/.test(h0));
  ok('…and a closed restaurant whose reservations are still open is flagged (the old reservation list never had Christmas)', /Fri, Dec 25, 2026[\s\S]{0,1500}The restaurant is closed, but the reservation form still takes bookings on this day/.test(h0) && !/Sat, Jan 9, 2027[\s\S]{0,1500}The restaurant is closed, but/.test(h0.slice(h0.indexOf('Sat, Jan 9, 2027'))));
  ok('…the reservation form’s inbox health still shows (kv ct_resv_form)', /Reservations reaching the inbox/.test(h0) && /No report from the form yet/.test(h0));
  ok('the tab reads the schedule from the catering server (GET …/api/hours/admin with the store key in a HEADER), not the kv store', w.calls.some((c) => c.m === 'GET' && c.url === 'https://order.example/api/hours/admin' && c.h && c.h['x-sync-token'] === 't') && !w.calls.some((c) => c.m === 'KVGET' && c.k === 'ct_resv_closed'), w.calls);

  // ══ B. ADD A DAY: New Year closed ══════════════════════════════════════════════════════════════════════════════════
  w.hrNew(); w.hrSet('date', '2027-01-01'); w.hrSet('note', 'New Year'); w.hrSet('restaurant.mode', 'closed', true);
  const editor = safe(() => w.hrHTML());
  ok('the editor: date, note, the restaurant, our three places, then the outside sites as to-dos', /Add a day/.test(editor) && /Our places — these update on their own/.test(editor) && /Outside sites — these become to-dos/.test(editor) && ['Catering website', 'Private parties', 'Reservations', 'Otter', 'Apple Maps', 'Google', 'Yelp'].every((l) => editor.includes(l)));
  await safeA(() => w.hrSave());
  const p1 = posts(w)[0];
  ok('Save POSTs {ver, op:"put", entry} to /api/hours, the version it read (0: the seed) and the store key in a header',
    !!p1 && p1.url === 'https://order.example/api/hours' && p1.body.ver === 0 && p1.body.op === 'put' && p1.body.entry.date === '2027-01-01' && p1.body.entry.restaurant.mode === 'closed' && p1.h['x-sync-token'] === 't', p1);
  ok('⛔ "Saved" only after READING IT BACK (a GET after the POST) and finding the day there', (() => { const i = w.calls.indexOf(p1); return i >= 0 && w.calls.slice(i + 1).some((c) => c.m === 'GET' && /\/api\/hours\/admin$/.test(c.url)); })() && /^Saved ✓ — Fri, Jan 1, 2027/.test(msgOf(w)), [msgOf(w), w.calls.map((c) => c.m)]);
  const h1 = safe(() => w.hrHTML()), ny = entryOn(w, '2027-01-01');
  ok('…the day shows: restaurant closed; catering, parties and reservations closed ON THEIR OWN; the editor closed', !!ny && /Fri, Jan 1, 2027 <span[^>]*>· New Year/.test(h1) && ['catering', 'parties', 'reservations'].every((p) => ny.resolved[p].mode === 'closed') && !w.st().edit, ny && ny.resolved);
  ok('…the four outside sites are to-dos, each "set it to Closed" with a Done button', ['Otter', 'Apple Maps', 'Google', 'Yelp'].every((l) => new RegExp('☐ <b>' + l + '</b>: set it to <b>Closed</b>').test(h1)) && (h1.match(/hrDone\('h_[a-z0-9]+','(otter|apple|google|yelp)',true\)/g) || []).length >= 4, h1.match(/To-dos[\s\S]{0,1200}/) && h1.match(/To-dos[\s\S]{0,1200}/)[0]);
  ok('…the first save saved the seed too: no "nothing saved" note, Christmas Eve still there, the store row written once (ver 1)', !/Nothing has been saved here yet/.test(h1) && /Thu, Dec 24, 2026/.test(h1) && rowVer(S) === 1, rowVer(S));
  ok('…says who changed it (the store key = "Watch Tower")', /Last change: Watch Tower/.test(h1));

  // ══ C. SPECIAL HOURS (Mother's Day): Otter set differently, on purpose ════════════════════════════════════════════
  w.hrNew(); w.hrSet('date', '2027-05-09'); w.hrSet('note', 'Mother’s Day'); w.hrSet('restaurant.mode', 'hours', true); w.hrSet('restaurant.open', '13:00'); w.hrSet('restaurant.close', '21:00');
  w.hrSet('ch.otter.mode', 'hours', true); w.hrSet('ch.otter.open', '12:30'); w.hrSet('ch.otter.close', '20:45');
  ok('the editor warns that reservations still take 4:00–8:00 on a special-hours day unless set Closed', /Reservations still take 4:00–8:00 on this day unless you set them to Closed/.test(safe(() => w.hrHTML())));
  w.hrSet('ch.reservations.mode', 'closed', true);
  { const hc = safe(() => w.hrHTML()); ok('…and the warning goes once Reservations is set Closed', /Add a day/.test(hc) && !/Reservations still take 4:00–8:00/.test(hc)); }
  w.hrSet('ch.reservations.mode', 'same', true);
  await safeA(() => w.hrSave());
  const md = entryOn(w, '2027-05-09'), h2 = safe(() => w.hrHTML());
  ok('saved: catering pickups follow the restaurant (1:00 PM – 9:00 PM); Otter 12:30 PM – 8:45 PM; Apple, Google, Yelp 1:00 PM – 9:00 PM',
    /^Saved ✓/.test(msgOf(w)) && !!md && md.resolved.catering.text === 'Pickups 1:00 PM – 9:00 PM' && /☐ <b>Otter<\/b>: set it to <b>12:30 PM – 8:45 PM<\/b>/.test(h2) && ['Apple Maps', 'Google', 'Yelp'].every((l) => new RegExp('<b>' + l + '</b>: set it to <b>1:00 PM – 9:00 PM</b>').test(h2)), [msgOf(w), md && md.resolved]);
  ok('…and the day’s card carries the reservations warning too', /Sun, May 9, 2027[\s\S]*Reservations still take 4:00–8:00 on this day/.test(h2));

  // ══ D. A CUTOFF: Chicago time → the moment, with its own offset ═══════════════════════════════════════════════════
  ok('a cutoff picked in Chicago time is kept with ITS OWN offset: Dec −06:00 (CST), May −05:00 (CDT)', w.hrChicagoIso('2026-12-30', '22:00') === '2026-12-30T22:00:00-06:00' && w.hrChicagoIso('2027-05-08', '22:00') === '2027-05-08T22:00:00-05:00', [w.hrChicagoIso('2026-12-30', '22:00'), w.hrChicagoIso('2027-05-08', '22:00')]);
  ok('…and read back into the same Chicago date and time', J(w.hrCutoffParts('2027-05-08T22:00:00-05:00')) === J({ d: '2027-05-08', t: '22:00' }) && J(w.hrCutoffParts('2026-12-20T23:30:00-06:00')) === J({ d: '2026-12-20', t: '23:30' }));
  w.hrNew(); w.hrSet('date', '2026-12-31'); w.hrSet('note', 'NYE'); w.hrSet('ch.catering.mode', 'hours', true); w.hrSet('ch.catering.open', '09:30'); w.hrSet('ch.catering.close', '14:00');
  w.hrSet('ch.catering.pickupOnly', true); w.hrSet('ch.catering.cd', '2026-12-29'); w.hrSet('ch.catering.ct', '22:00');
  w.hrSet('ch.parties.mode', 'closed', true); w.hrSet('ch.parties.say', 'No private parties, reservations only');
  await safeA(() => w.hrSave());
  const nye = entryOn(w, '2026-12-31');
  ok('NYE saved as set: pickups 9:30 AM – 2:00 PM, pickup only, online orders stop Tue Dec 29 10 PM (−06:00); parties closed with their words; the restaurant open',
    /^Saved ✓/.test(msgOf(w)) && !!nye && nye.ch.catering.cutoff === '2026-12-29T22:00:00-06:00' && nye.ch.catering.pickupOnly === true && nye.resolved.parties.mode === 'closed' && nye.resolved.parties.say === 'No private parties, reservations only' && nye.restaurant.mode === 'open', [msgOf(w), nye && nye.ch]);
  ok('…its card says when online orders stop, in Chicago words', /online orders stop Tue, Dec 29, 10:00 PM, pickup only/.test(safe(() => w.hrHTML())));
  w.hrEdit(nye ? nye.id : 'none');
  const ed = w.st().edit;
  ok('Edit brings the cutoff back as the Chicago day and time it was set for (so saving an edit can’t drop it)', !!ed && ed.ch.catering.cd === '2026-12-29' && ed.ch.catering.ct === '22:00' && ed.ch.catering.pickupOnly === true && ed.ch.parties.say === 'No private parties, reservations only', ed && ed.ch);
  w.hrSet('note', 'New Year’s Eve'); await safeA(() => w.hrSave());
  const nye2 = entryOn(w, '2026-12-31');
  ok('…and saving that edit keeps it (read back): same cutoff, same pickup-only, the new note', /^Saved ✓/.test(msgOf(w)) && !!nye2 && nye2.ch.catering.cutoff === '2026-12-29T22:00:00-06:00' && nye2.ch.catering.pickupOnly === true && nye2.note === 'New Year’s Eve', [msgOf(w), nye2 && nye2.ch.catering]);

  // ══ E. TO-DOS: done (who, when, the value), undo, and "do it again" after a change ════════════════════════════════
  const mdId = md ? md.id : 'none', nyId = ny ? ny.id : 'none';
  await safeA(() => w.hrDone(mdId, 'otter', true));
  const dn = lastPost(w), h3 = safe(() => w.hrHTML());
  ok('Done POSTs {op:"done", id, place, done:true}; read back, the to-do shows ✅ with who did it', !!md && dn.body.op === 'done' && dn.body.id === md.id && dn.body.place === 'otter' && dn.body.done === true && /✅ <b>Otter<\/b>: 12:30 PM – 8:45 PM <span[^>]*>— done by Watch Tower/.test(h3) && /Otter marked done ✓/.test(msgOf(w)), [dn && dn.body, msgOf(w)]);
  w.hrEdit(mdId);
  ok('Edit loads the day into the editor as saved (times, the Otter hours)', !!md && !!w.st().edit && w.st().edit.id === md.id && w.st().edit.restaurant.open === '13:00' && w.st().edit.ch.otter.open === '12:30' && w.st().edit.ch.otter.close === '20:45', w.st().edit);
  w.hrSet('ch.otter.close', '21:00');
  await safeA(() => w.hrSave());
  ok('⛔ a day changed after an outside site was done: that to-do says DO IT AGAIN, with the new value and what it was done for', /↻ <b>Otter<\/b>: do it again — now <b>12:30 PM – 9:00 PM<\/b> <span[^>]*>\(was done for 12:30 PM – 8:45 PM by Watch Tower/.test(safe(() => w.hrHTML())), msgOf(w));
  await safeA(() => w.hrDone(mdId, 'otter', true)); await safeA(() => w.hrDone(mdId, 'otter', false));
  ok('Undo: the tick comes off (read back), and the to-do is open again', /Otter marked not done/.test(msgOf(w)) && /☐ <b>Otter<\/b>: set it to <b>12:30 PM – 9:00 PM<\/b>/.test(safe(() => w.hrHTML())), msgOf(w));

  // ══ F. REMOVE: a confirm that says what was already set outside ═══════════════════════════════════════════════════
  await safeA(() => w.hrDone(nyId, 'google', true));
  w.confirms = false; const before = posts(w).length;
  await safeA(() => w.hrRemove(nyId));
  ok('Remove asks first — and warns that Google was already set for that day, to set it back by hand', /Remove the special hours for Fri, Jan 1, 2027\?/.test(w.asked.at(-1) || '') && /Google was already set for this day — set it back by hand/.test(w.asked.at(-1) || ''), w.asked.at(-1));
  ok('…cancelled at the confirm → nothing sent', w.asked.length > 0 && posts(w).length === before);
  w.confirms = true;
  await safeA(() => w.hrRemove(nyId));
  ok('…confirmed: POST {op:"remove"}, read back, the day is gone', lastPost(w).body.op === 'remove' && !!ny && !entryOn(w, '2027-01-01') && /Removed ✓ — Fri, Jan 1, 2027 is back to normal/.test(msgOf(w)), msgOf(w));

  // ══ G. TWO SCREENS: the second save is refused (409) and shown what the first one did ════════════════════════════
  const A = world(S.fetch), B = world(S.fetch);
  await safeA(() => A.hrLoad()); await safeA(() => B.hrLoad());
  A.hrNew(); A.hrSet('date', '2027-02-14'); A.hrSet('restaurant.mode', 'closed', true); await safeA(() => A.hrSave());
  const verBefore = rowVer(S);
  B.hrNew(); B.hrSet('date', '2027-03-17'); B.hrSet('restaurant.mode', 'closed', true); await safeA(() => B.hrSave());
  ok('⛔ two screens: the second save is refused (409), says so, writes nothing — and now shows the first screen’s day', /Someone changed the hours since this screen loaded them/.test(msgOf(B)) && verBefore != null && rowVer(S) === verBefore && !!entryOn(B, '2027-02-14') && !entryOn(B, '2027-03-17'), [msgOf(B), rowVer(S), verBefore]);
  await safeA(() => B.hrSave());
  ok('…Save again: it goes through on the version it was just shown', /^Saved ✓ — Wed, Mar 17, 2027/.test(msgOf(B)), msgOf(B));

  // ══ H. A TOWER USER: the change is theirs ═════════════════════════════════════════════════════════════════════════
  const U = world(S.fetch, { user: true }); await safeA(() => U.hrLoad());
  U.hrNew(); U.hrSet('date', '2027-04-04'); U.hrSet('restaurant.mode', 'closed', true); await safeA(() => U.hrSave());
  ok('a Tower user (x-wt-user) saves as themselves: the day says who', /^Saved ✓/.test(msgOf(U)) && entryOn(U, '2027-04-04') && entryOn(U, '2027-04-04').name === 'Test Manager' && /Last change: Test Manager/.test(safe(() => U.hrHTML())), [msgOf(U), entryOn(U, '2027-04-04')]);
  const hl = (() => { U.put({ showLog: true }); return safe(() => U.hrHTML()); })();
  ok('the history lists each change, newest first, with who', /Test Manager<\/span> — Added Sun, Apr 4, 2027/.test(hl) && hl.indexOf('Added Sun, Apr 4, 2027') < hl.indexOf('Added Wed, Mar 17, 2027'), hl.match(/history[\s\S]{0,600}/i) && hl.match(/history[\s\S]{0,600}/i)[0]);
}

// ══ I. WHAT THE EDITOR WON'T SEND (no server needed) ═════════════════════════════════════════════════════════════
{
  const st = { ok: true, ver: 3, at: 1, seeded: false, today: '2026-12-23', entries: [], log: [] };
  const sent = [];
  const w = world(async (url, o) => { sent.push(o && o.method); return { ok: true, status: 200, json: async () => st }; });
  await safeA(() => w.hrLoad());
  const tries = [
    ['no date', (x) => {}, /Pick a date/],
    ['a past day', (x) => { x.hrSet('date', '2026-12-22'); x.hrSet('restaurant.mode', 'closed', true); }, /already passed/],
    ['special hours with no times', (x) => { x.hrSet('date', '2027-01-02'); x.hrSet('restaurant.mode', 'hours', true); }, /pick the opening and closing times/],
    ['closing before opening', (x) => { x.hrSet('date', '2027-01-02'); x.hrSet('restaurant.mode', 'hours', true); x.hrSet('restaurant.open', '15:00'); x.hrSet('restaurant.close', '11:00'); }, /closing time has to be after/],
    ['catering pickups outside 9:30 AM–10 PM', (x) => { x.hrSet('date', '2027-01-02'); x.hrSet('ch.catering.mode', 'hours', true); x.hrSet('ch.catering.open', '08:00'); x.hrSet('ch.catering.close', '12:00'); }, /pickups from 9:30 AM to 10:00 PM/],
    ['a cutoff day with no time', (x) => { x.hrSet('date', '2027-01-02'); x.hrSet('ch.catering.mode', 'closed', true); x.hrSet('ch.parties.cd', '2027-01-01'); }, /pick both the day and the time/],
    ['a day that changes nothing', (x) => { x.hrSet('date', '2027-01-02'); }, /Nothing is different on this day yet/],
  ];
  for (const [label, set, want] of tries) {
    w.hrNew(); set(w); const n = sent.filter((m) => m === 'POST').length;
    await safeA(() => w.hrSave());
    ok(`refused before sending: ${label} → a message, nothing sent`, sent.filter((m) => m === 'POST').length === n && want.test(msgOf(w)), msgOf(w));
  }
  ok('a closed place drops its cutoff, pickup-only and (catering) extras — the same rule the server keeps', safe(() => {
    w.hrNew(); w.hrSet('date', '2027-01-02'); w.hrSet('restaurant.mode', 'closed', true); w.hrSet('ch.catering.pickupOnly', true); w.hrSet('ch.catering.cd', '2027-01-01'); w.hrSet('ch.catering.ct', '10:00'); w.hrSet('ch.parties.say', 'Closed for the holiday');
    const e = (w.hrEntryOf(w.st().edit, '2026-12-23') || {}).entry; return !!e && J(e.ch.catering) === J({ mode: 'same' }) && e.ch.parties.say === 'Closed for the holiday'; }) === true);
  ok('the note and the party words are cleaned the way the server cleans them (<, >, quotes out; 80 characters)', safe(() => {
    w.hrNew(); w.hrSet('date', '2027-01-02'); w.hrSet('restaurant.mode', 'closed', true); w.hrSet('note', '  <b>"Snow"</b>  day ' + 'x'.repeat(100));
    const e = (w.hrEntryOf(w.st().edit, '2026-12-23') || {}).entry; return !!e && !/[<>"]/.test(e.note) && e.note.length === 80 && e.note.startsWith('b Snow /b day'); }) === true, safe(() => w.hrEntryOf(w.st().edit, '2026-12-23')));
  w.hrNew(); w.hrSet('date', '2027-01-02'); w.hrSet('restaurant.mode', 'closed', true);
  const twice = [Promise.resolve(w.hrSave()), Promise.resolve(w.hrSave())]; await Promise.all(twice.map((p) => p.catch(() => {})));
  ok('a double tap on Save sends ONE change', sent.filter((m) => m === 'POST').length === 1, sent);
}

// ══ J. FAILURES: refused, disagreeing read-back, failed read-back, junk, the server not updated yet ══════════════
function fakeServer({ state, post = null, back = null }) {
  let gets = 0;
  return async (url, o = {}) => {
    if ((o.method || 'GET') === 'POST') { const r = post || { status: 200, body: state }; return { ok: r.status < 300, status: r.status, json: async () => clone(r.body) }; }
    gets++;
    const r = gets > 1 && back ? back : { status: 200, body: state };
    if (r.net) throw new Error('offline');
    return { ok: r.status < 300, status: r.status, json: async () => clone(r.body) };
  };
}
const ST = { ok: true, ver: 2, at: 1, seeded: false, today: '2026-12-23', entries: [], log: [] };
{
  const w = world(fakeServer({ state: ST, post: { status: 401, body: { ok: false, error: 'unauthorized' } } }));
  await safeA(() => w.hrLoad()); w.hrNew(); w.hrSet('date', '2027-01-02'); w.hrSet('restaurant.mode', 'closed', true); await safeA(() => w.hrSave());
  ok('a refused save (401) says this sign-in can’t change the hours, and that nothing changed', /can’t change the hours/.test(msgOf(w)) && /Nothing was saved/.test(msgOf(w)) && !!w.st().edit, msgOf(w));
}
{
  const w = world(fakeServer({ state: ST, post: { status: 400, body: { ok: false, error: 'pick a day within the next two years' } } }));
  await safeA(() => w.hrLoad()); w.hrNew(); w.hrSet('date', '2030-01-02'); w.hrSet('restaurant.mode', 'closed', true); await safeA(() => w.hrSave());
  ok('the server’s own refusal is shown in its words (capitalised), the editor kept', msgOf(w) === 'Pick a day within the next two years.' && !!w.st().edit, msgOf(w));
}
{
  const w = world(fakeServer({ state: ST, back: { status: 200, body: ST } }));          // POST 200, but the store has no such day
  await safeA(() => w.hrLoad()); w.hrNew(); w.hrSet('date', '2027-01-02'); w.hrSet('restaurant.mode', 'closed', true); await safeA(() => w.hrSave());
  ok('⛔ the store kept something else → NOT "Saved"; says so; the editor stays open', !/Saved/.test(msgOf(w)) && /kept something different/.test(msgOf(w)) && !!w.st().edit, msgOf(w));
}
{
  const w = world(fakeServer({ state: ST, back: { status: 503, body: { ok: false } } }));
  await safeA(() => w.hrLoad()); w.hrNew(); w.hrSet('date', '2027-01-02'); w.hrSet('restaurant.mode', 'closed', true); await safeA(() => w.hrSave());
  ok('⛔ the read-back fails → NOT "Saved": "can’t say it was saved — reload to check"', !/Saved ✓/.test(msgOf(w)) && /can’t say it was saved/.test(msgOf(w)), msgOf(w));
}
{
  const w = world(fakeServer({ state: ST, post: { status: 200, body: ST } }), {}); w.calls.length = 0;
  const off = world(async () => { throw new Error('offline'); });
  await safeA(() => off.hrLoad());
  ok('the catering server can’t be reached → says so, with Try again', /Could not reach the catering server/.test(safe(() => off.hrHTML())) && /onclick="hrLoad\(\)"/.test(safe(() => off.hrHTML())));
  const nk = world(fakeServer({ state: ST }), { key: false }); await safeA(() => nk.hrLoad());
  ok('no store key on this device → says so, asks nothing of the server', /no store key/.test(safe(() => nk.hrHTML())) && !nk.calls.length, nk.calls);
  const rf = world(fakeServer({ state: { ok: false }, post: null, back: null }));
  rf.calls.length = 0;
  const rfs = world(async () => ({ ok: false, status: 403, json: async () => ({ ok: false }) })); await safeA(() => rfs.hrLoad());
  ok('a signed-in person the server refuses (403) → "ask Vinny"', /ask Vinny/.test(safe(() => rfs.hrHTML())));
  const ny = world(async () => ({ ok: false, status: 404, json: async () => ({}) })); await safeA(() => ny.hrLoad());
  ok('the catering server not updated yet (404) → says the schedule isn’t there yet, nothing else', /doesn’t have the Hours schedule yet/.test(safe(() => ny.hrHTML())));
  const dn = world(async () => ({ ok: false, status: 503, json: async () => ({ ok: false }) })); await safeA(() => dn.hrLoad());
  ok('the schedule can’t be read (503) → says so, with Try again', /can’t be read right now \(HTTP 503\)/.test(safe(() => dn.hrHTML())) && /hrLoad\(\)/.test(safe(() => dn.hrHTML())));
}
{
  // a double tap on Done, or on Remove: one change; Remove asks once
  const st2 = { ok: true, ver: 2, at: 1, seeded: false, today: '2026-12-23', log: [], entries: [{ id: 'h_abcd1234', date: '2027-01-05', note: '', restaurant: { mode: 'closed' }, ch: {}, restaurantText: 'Closed',
    resolved: { catering: { mode: 'closed', text: 'Closed' }, parties: { mode: 'closed', text: 'Closed' }, reservations: { mode: 'closed', text: 'Closed' } }, todos: [{ place: 'otter', label: 'Otter', value: 'Closed', state: 'todo', done: null }] }] };
  const w = world(fakeServer({ state: st2 }));
  await safeA(() => w.hrLoad());
  await Promise.all([Promise.resolve(w.hrDone('h_abcd1234', 'otter', true)), Promise.resolve(w.hrDone('h_abcd1234', 'otter', true))].map((p) => p.catch(() => {})));
  ok('a double tap on Done sends ONE change', posts(w).length === 1, posts(w).length);
  const w2 = world(fakeServer({ state: st2 }));
  await safeA(() => w2.hrLoad());
  await Promise.all([Promise.resolve(w2.hrRemove('h_abcd1234')), Promise.resolve(w2.hrRemove('h_abcd1234'))].map((p) => p.catch(() => {})));
  ok('a double tap on Remove asks ONCE and sends ONE change', w2.asked.length === 1 && posts(w2).length === 1, [w2.asked.length, posts(w2).length]);
}
{
  // POST says 200, but the store didn't keep the tick (or the un-tick)
  const day = (todo) => ({ ok: true, ver: 2, at: 1, seeded: false, today: '2026-12-23', log: [], entries: [{ id: 'h_abcd1234', date: '2027-01-05', note: '', restaurant: { mode: 'closed' }, ch: {}, restaurantText: 'Closed',
    resolved: { catering: { mode: 'closed', text: 'Closed' }, parties: { mode: 'closed', text: 'Closed' }, reservations: { mode: 'closed', text: 'Closed' } }, todos: [todo] }] });
  const w = world(fakeServer({ state: day({ place: 'otter', label: 'Otter', value: 'Closed', state: 'todo', done: null }) }));
  await safeA(() => w.hrLoad()); await safeA(() => w.hrDone('h_abcd1234', 'otter', true));
  ok('⛔ a tick the store didn’t keep is NOT shown as done', /kept something different/.test(msgOf(w)) && !/marked done ✓/.test(msgOf(w)), msgOf(w));
  const w2 = world(fakeServer({ state: day({ place: 'otter', label: 'Otter', value: 'Closed', state: 'done', done: { by: 'wt-key', name: 'Watch Tower', at: 1, value: 'Closed' } }) }));
  await safeA(() => w2.hrLoad()); await safeA(() => w2.hrDone('h_abcd1234', 'otter', false));
  ok('⛔ an un-tick the store didn’t keep is NOT shown as undone', /kept something different/.test(msgOf(w2)) && !/marked not done/.test(msgOf(w2)), msgOf(w2));
}
{
  // junk in a row: strings escaped, non-strings don't take the tab down, ids and places that won't read get no buttons
  const junk = { ok: true, ver: 1, at: 1, seeded: false, today: '2026-12-23', log: [{ at: 'x', by: 5, op: '<i>', what: '<img src=x onerror=1>' }],
    entries: [{ id: "h_x');alert(1);//", date: '2027-01-05', note: '<img src=x onerror=1>', restaurant: { mode: 'closed' }, restaurantText: 7,
      resolved: { catering: { mode: 'closed', text: '<b>x</b>' }, parties: { mode: 'closed', text: 'Closed', say: '"><script>' }, reservations: { mode: 'closed', text: 'Closed' } },
      todos: [{ place: "otter');x(", label: '<u>Otter</u>', value: 'Closed', state: 'todo', done: null }], name: { a: 1 } }] };
  const w = world(async () => ({ ok: true, status: 200, json: async () => clone(junk) }));
  await safeA(() => w.hrLoad()); w.put({ showLog: true });
  const h = safe(() => w.hrHTML());
  ok('⛔ junk from the server is escaped, never run: no raw <img>, <script>, <b> or <u>; an id or place that won’t read gets no button handler',
    typeof h === 'string' && /Tue, Jan 5, 2027/.test(h) && /&lt;img src=x onerror=1&gt;/.test(h) && !/<img|<script|<b>x|<u>/.test(h) && !/alert\(1\)/.test(h) && !/x\(/.test(h), typeof h === 'string' ? h.slice(0, 400) : h);
}
// ══ K. THE INBOX HEALTH LINE (kept from 📅 Reservation dates): a failure is never silent ══════════════════════════
{
  const w = world(fakeServer({ state: ST }));
  const fresh = NOW - 3 * 60000;
  ok('health: all in the inbox → a green tick with the age', /Every website reservation is in the inbox \(checked 3 min ago\)/.test(w.rdHealthHTML({ checked_at: fresh, unsent: 0 })));
  const red = w.rdHealthHTML({ checked_at: fresh, unsent: 2, oldest_unsent_at: NOW - 3600e3, last_error: 'gmail 500' });
  ok('⛔ health: bookings NOT in the inbox → red, how many, since when, the error', /⚠ 2 website reservations saved but NOT in the Reservations inbox yet/.test(red) && /oldest from/.test(red) && /gmail 500/.test(red) && /#ef4444/.test(red), red);
  ok('health: no report for 20 min → amber "hasn’t reported"', /hasn’t reported for 20 min|hasn\\u2019t reported for 20 min/.test(w.rdHealthHTML({ checked_at: NOW - 20 * 60000, unsent: 0 })));
  const down = w.rdHealthHTML({ checked_at: fresh, unsent: null, oldest_unsent_at: null, last_error: 'store unreadable' });
  ok('⛔ health: the bookings store can’t be read → RED "bookings can’t be saved", with the reason and age — never the green tick', /#ef4444/.test(down) && /bookings can’t be saved/i.test(down) && /call the restaurant line/.test(down) && /store unreadable/.test(down) && /checked 3 min ago/.test(down) && !/Every website reservation/.test(down), down);
  const downOld = w.rdHealthHTML({ checked_at: NOW - 60 * 60000, unsent: null, last_error: 'store unreadable' });
  ok('…still RED when that report is old (not downgraded to amber)', /#ef4444/.test(downOld) && /bookings can’t be saved/i.test(downOld) && !/#f59e0b/.test(downOld), downOld);
  { const x = w.rdHealthHTML({ checked_at: fresh, unsent: null, last_error: '<img src=x onerror=1>' }) || ''; ok('…and its reason is escaped', /&lt;img/.test(x) && !/<img/.test(x), x); }
  ok('health: no report at all → says the form isn’t reporting yet', /No report from the form yet/.test(w.rdHealthHTML(null)));
  { const x = w.rdHealthHTML({ checked_at: fresh, unsent: 1, last_error: '<img src=x onerror=1>' }) || ''; ok('an error string is escaped', /&lt;img/.test(x) && !/<img/.test(x), x); }
  const wh = world(fakeServer({ state: ST }), { health: { checked_at: fresh, unsent: 1, last_error: 'gmail 500' } }); await safeA(() => wh.hrLoad());
  ok('the Hours tab shows that health line under the days (read from kv ct_resv_form)', /Reservations reaching the inbox/.test(safe(() => wh.hrHTML())) && /1 website reservation saved but NOT in the Reservations inbox/.test(safe(() => wh.hrHTML())));
}
// ══ L. WIRING ════════════════════════════════════════════════════════════════════════════════════════════════════
ok('the section is listed as "Hours", with its icon, render and both loaders', src.includes("['resvdates','Hours']") && src.includes("resvdates:'📅'") && src.includes("posS.sec==='resvdates'?hrHTML():") && src.includes("if(s==='resvdates')hrLoad();") && src.includes("if(posS.sec==='resvdates')hrLoad();"));
ok('the schedule is the catering server’s /api/hours, beside the kv store this page already uses', (() => { const w = world(fakeServer({ state: ST })); return w.hrUrl() === 'https://order.example/api/hours'; })() && /const KV_URL='https:\/\/order\.angeliscatering\.com\/api\/kv\/';/.test(src));
ok('⛔ nothing here writes the old list (kv ct_resv_closed) any more: the reservation form reads the schedule', !!BLOCK && !/ct_resv_closed/.test(BLOCK.replace(/\/\/[^\n]*/g, '')) && !/rdSave|rdAdd|RD_KEY/.test(src));
ok('the block’s top level reads nothing else on the page (other checks run the code around it in a sandbox): no KV_URL outside a function', !!BLOCK && !/^const [^\n]*KV_URL/m.test(BLOCK) && /function hrUrl\(\)\{ return KV_URL\.replace/.test(BLOCK));
ok('the health key is the reservation form’s (ct_resv_form)', BLOCK.includes("RD_HEALTH='ct_resv_form'"));
console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
