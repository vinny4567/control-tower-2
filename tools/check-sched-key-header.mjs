// ⛔ H7 step 1 (Jarvis 12/23): the Watch Tower never puts the Schedule key in an address it sends to the staff scheduler.
// It goes as the x-api-key header (schedFetch), because an address is kept in browser history and in the server's
// request logs. The scheduler takes both forms until the drain step. Until the contract step, a read whose header form
// is refused (401) or can't be sent (a TypeError, such as a failed pre-request) is asked ONCE more the old way, and a
// red line says so. Nobody can test the real key except Vinny in normal use, so a broken header must stay loud.
//   A. schedFetch itself, RUN out of index.html with a recording fetch;
//   B. each of the 12 calls that used to put ?key= in the address, RUN in its new form and in its old form (the old
//      text is kept below exactly as it was at 13bacda), with a made-up key. The new one must ask for the same address
//      minus key=, and send as x-api-key exactly the value the old one put in ?key=;
//   C. a scan of the whole page backs it up.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 500))); };
const brace = (from) => { const i = src.indexOf(from); if (i < 0) return ''; let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); } } return ''; };
const line = (from) => { const i = src.indexOf(from); return i < 0 ? '' : src.slice(i, src.indexOf('\n', i)); };
const hdr = (o, n) => (o && o.headers ? new Headers(o.headers).get(n) : null);
const run = async (fn) => { try { return { v: await fn() }; } catch (e) { return { err: String((e && e.message) || e), name: e && e.name }; } };
const SCHED = 'https://restaurant-scheduler-hh5e.onrender.com';
const KEY = 'ctsched-Made_Up.Key-42';   // made up; never a real key
// answers: a list of what each request in turn gets: {status} or 'throw' (a TypeError, as a failed pre-request gives)
const recorder = (...answers) => { const rec = []; const f = async (u, o) => { if (o && o.headers) new Headers(o.headers); rec.push({ u: String(u), o: o || {} }); const a = answers.length ? answers.shift() : { status: 200 }; if (a === 'throw') throw new TypeError('Failed to fetch'); const status = a.status ?? 200; return { ok: status >= 200 && status < 300, status, json: async () => a.body || {}, tag: a.tag }; }; return { rec, f }; };
// a stand-in page: localStorage, console and just enough document for the red line
const page = (stored) => {
  const store = { ...stored }, logged = [], body = [];
  const els = {};
  const document = {
    getElementById: (id) => els[id] || null,
    createElement: () => ({ style: {}, set id(v) { this._id = v; els[v] = this; }, get id() { return this._id; }, remove() { delete els[this._id]; } }),
    body: { appendChild: (el) => { body.push(el); els[el.id] = el; } },
  };
  return { localStorage: { getItem: (k) => (k in store ? store[k] : null) }, console: { warn: (...a) => logged.push(a.map(String).join(' ')) }, document, logged, body, els };
};
const AK = line('function ctAsciiKey(k){'), SF = brace('async function schedFetch(url,opts){'), SW = brace('function schedKeyWarn(');
const make = (pg, f) => new Function('localStorage', 'fetch', 'console', 'document', 'Headers', 'URL', AK + '\n' + SF + '\n' + SW + '\nreturn schedFetch;')(pg.localStorage, f, pg.console, pg.document, Headers, URL);

console.log('A. schedFetch: the Schedule key in x-api-key, never in the address');
ok('(ctAsciiKey, schedFetch and schedKeyWarn are where this check expects them)', !!AK && !!SF && !!SW);
if (AK && SF && SW) {
  const U = SCHED + '/api/timesheet-feed?date=2026-12-31';
  { const pg = page({ ct_sched_key: KEY }), R = recorder(); const r = await run(() => make(pg, R.f)(U));
    ok('a read goes to exactly the address it was given, once, with the key as x-api-key', !r.err && R.rec.length === 1 && R.rec[0].u === U && hdr(R.rec[0].o, 'x-api-key') === KEY, { err: r.err, sent: R.rec.map((x) => x.u) });
    ok('…and nothing on the page changes (no red line)', !pg.els['sched-key-warn'] && !pg.logged.length, pg.logged);
    ok('⭐ …asked no-store, as nothing set otherwise: no answer the browser kept for one key can answer for another', !!R.rec[0] && R.rec[0].o.cache === 'no-store', R.rec[0] && R.rec[0].o.cache); }
  { const pg = page({ ct_sched_key: KEY }), R = recorder(); await run(() => make(pg, R.f)(U, { headers: { Accept: 'application/json' }, cache: 'reload' }));
    const g = R.rec[0] || { o: {} };
    ok('a caller\'s own headers and options are kept beside x-api-key (its own cache choice wins over the no-store default)', hdr(g.o, 'accept') === 'application/json' && g.o.cache === 'reload' && hdr(g.o, 'x-api-key') === KEY, { cache: g.o.cache }); }
  { const pg = page({}), R = recorder({ status: 401 }); const r = await run(() => make(pg, R.f)(U));
    ok('no key saved: nothing goes as a key and nothing is asked twice; the 401 comes back (the tab asks for the key, as before), with no red line', !r.err && r.v.status === 401 && R.rec.length === 1 && hdr(R.rec[0].o, 'x-api-key') === null && !pg.els['sched-key-warn'], { n: R.rec.length, line: !!pg.els['sched-key-warn'] }); }
  for (const [label, v] of [['iOS "…"', 'ctsched-Ab3…'], ['a curly quote', 'ctsched-\u201cAb3\u201d'], ['a space inside', 'ctsched-Ab 3'], ['a newline', 'ctsched-Ab3\n'], ['a Latin-1 letter', 'ctsched-Ab3\u00e9']]) {
    const pg = page({ ct_sched_key: v }), R = recorder({ status: 401 }); const r = await run(() => make(pg, R.f)(U));
    ok('a saved key with ' + label + ' goes as NO key: no TypeError, one ask, the 401 back', !r.err && r.v.status === 401 && R.rec.length === 1 && hdr(R.rec[0].o, 'x-api-key') === null, { err: r.err, n: R.rec.length });
    const el = pg.els['sched-key-warn'];
    ok('⭐ …and, not silently, a red line says the key saved on this device has a character the new way can\'t send (never the key itself)', !!el && /has a character the new way can't send/.test(el.textContent) && el.textContent.includes('/api/timesheet-feed') &&
      /Please tell Jarvis\.$/.test(el.textContent) && !el.textContent.includes(v) && pg.logged.length === 1 && !pg.logged.join(' ').includes(v), { line: el && el.textContent, logged: pg.logged });
  }
  for (const [label, u] of [['another host', 'https://evil.test/api/banquet-feed'], ['a look-alike host', SCHED + '.evil.test/api/banquet-feed'], ['plain http', 'http://restaurant-scheduler-hh5e.onrender.com/api/banquet-feed'],
    ['a path only', '/api/banquet-feed'], ['"//evil"', '//evil.test/x'], ['an empty address', ''], ['not text', { toString: () => 'https://evil.test/x' }],
    ['an address that still carries key=', SCHED + '/api/tipout-log?key=abc'], ['…key= after another field', SCHED + '/api/timesheet-feed?date=2026-12-31&key=abc']]) {
    const pg = page({ ct_sched_key: KEY }), R = recorder(); const r = await run(() => make(pg, R.f)(u));
    ok('⭐ ' + label + ' is refused before anything is sent', r.err === 'bad url' && R.rec.length === 0, { err: r.err, sent: R.rec.map((x) => x.u) });
  }
  console.log('\nA2. the safety net, reads only: a refused or unsendable header is asked once more the old way, and says so');
  { const pg = page({ ct_sched_key: KEY }), R = recorder({ status: 401 }, { status: 200, tag: 'second' }); const r = await run(() => make(pg, R.f)(U));
    const [a, b] = R.rec; const bu = b ? new URL(b.u) : null;
    ok('⭐ header refused (401), the old way works: exactly two asks, and the answer is the second one', !r.err && R.rec.length === 2 && r.v.tag === 'second' && r.v.status === 200, { err: r.err, n: R.rec.length });
    ok('…the second is the same address plus key= with the same value, and without the header', !!bu && bu.origin + bu.pathname === SCHED + '/api/timesheet-feed' && bu.searchParams.get('date') === '2026-12-31' &&
      bu.searchParams.get('key') === KEY && hdr(b.o, 'x-api-key') === null && hdr(a.o, 'x-api-key') === KEY && b.o.cache === 'no-store', { u: b && b.u, cache: b && b.o.cache });
    const el = pg.els['sched-key-warn'];
    ok('⭐ …and a red line says the new way failed and to tell Jarvis, with the feed\'s path', !!el && pg.body.length === 1 && /did not work/.test(el.textContent) && /tell Jarvis/.test(el.textContent) && el.textContent.includes('/api/timesheet-feed'), el && el.textContent);
    ok('…which never shows the key, in the line or in the console', !!el && !el.textContent.includes(KEY) && pg.logged.length === 1 && !pg.logged.join(' ').includes(KEY), { line: el && el.textContent, logged: pg.logged });
    const R2 = recorder({ status: 401 }, { status: 200 }); await run(() => make(pg, R2.f)(SCHED + '/api/tipout-log'));
    ok('a second fallback reuses the same red line (one on the page, now naming the latest feed)', pg.body.length === 1 && !!pg.els['sched-key-warn'] && pg.els['sched-key-warn'].textContent.includes('/api/tipout-log'), pg.body.length);
    const shown = pg.els['sched-key-warn'];
    if (shown && shown.onclick) shown.onclick();
    ok('…and a click hides it', !!shown && !pg.els['sched-key-warn'], { shown: !!shown, still: !!pg.els['sched-key-warn'] }); }
  { const pg = page({ ct_sched_key: KEY }), R = recorder('throw', { status: 200, tag: 'second' }); const r = await run(() => make(pg, R.f)(U));
    ok('⭐ the header can\'t be sent at all (TypeError, such as a failed pre-request), the old way works: two asks, the second answer, the red line', !r.err && R.rec.length === 2 && r.v.tag === 'second' && !!pg.els['sched-key-warn'], { err: r.err, n: R.rec.length }); }
  { const pg = page({ ct_sched_key: KEY }), R = recorder({ status: 401, tag: 'first' }, { status: 401, tag: 'second' }); const r = await run(() => make(pg, R.f)(U));
    ok('a wrong key (401 both ways): two asks, the 401 comes back, no red line (the tab asks for the key, as before)', !r.err && R.rec.length === 2 && r.v.status === 401 && !pg.els['sched-key-warn'], { err: r.err, n: R.rec.length }); }
  { const pg = page({ ct_sched_key: KEY }), R = recorder('throw', 'throw'); const r = await run(() => make(pg, R.f)(U));
    ok('the scheduler can\'t be reached either way: the first error is thrown (the tab shows "could not reach", as before), no red line', r.err === 'Failed to fetch' && r.name === 'TypeError' && R.rec.length === 2 && !pg.els['sched-key-warn'], r); }
  { const pg = page({ ct_sched_key: KEY }), R = recorder({ status: 401, tag: 'first' }, 'throw'); const r = await run(() => make(pg, R.f)(U));
    ok('header refused and the old way can\'t be reached: the first 401 comes back, no red line', !r.err && r.v.tag === 'first' && r.v.status === 401 && !pg.els['sched-key-warn'], r); }
  for (const st of [403, 404, 500, 503]) {
    const pg = page({ ct_sched_key: KEY }), R = recorder({ status: st }); const r = await run(() => make(pg, R.f)(U));
    ok('a ' + st + ' is the answer as it is: one ask, no second try', !r.err && r.v.status === st && R.rec.length === 1, { n: R.rec.length });
  }
  for (const m of ['POST', 'DELETE', 'put']) {
    const pg = page({ ct_sched_key: KEY }), R = recorder({ status: 401 }); const r = await run(() => make(pg, R.f)(SCHED + '/api/tipout-log', { method: m, body: '{}' }));
    const pg2 = page({ ct_sched_key: KEY }), R2 = recorder('throw'); const r2 = await run(() => make(pg2, R2.f)(SCHED + '/api/tipout-log', { method: m, body: '{}' }));
    ok('⭐ a write (' + m + ') is never asked twice and never puts the key in the address: a 401 comes back, a TypeError is thrown', !r.err && r.v.status === 401 && R.rec.length === 1 && r2.name === 'TypeError' && R2.rec.length === 1 &&
      !/key=/.test(R.rec[0].u) && hdr(R.rec[0].o, 'x-api-key') === KEY, { n: R.rec.length, n2: R2.rec.length, err2: r2.err });
  }
  { const odd = 'ctsched-A+b/c=d&e?f#g%h~!*\'()';
    const pg = page({ ct_sched_key: odd }), R = recorder({ status: 401 }, { status: 200 }); await run(() => make(pg, R.f)(U));
    const bu = R.rec[1] ? new URL(R.rec[1].u) : null;
    ok('a key with + / = & ? # % in it reads back exactly from the old-way address (as encodeURIComponent did), and exactly from the header', !!bu && bu.searchParams.get('key') === odd && bu.searchParams.get('date') === '2026-12-31' && hdr(R.rec[0].o, 'x-api-key') === odd, R.rec[1] && R.rec[1].u); }
}

console.log('\nB. each call that used to put ?key= in the address, new form vs old form, with a made-up key');
// The old forms, exactly as they were at 13bacda (the commit before this change), in page order.
const OLD = [
  "fetch(GMAIL_TOKEN_ENDPOINT+'?key='+encodeURIComponent(GMAIL_BACKEND_KEY()))",
  null,   // gmailAccessToken: run whole, below (its account part is built on the line before)
  "fetch(WED_FEED+'?key='+encodeURIComponent(GMAIL_BACKEND_KEY()))",
  "fetch(WED_TS_FEED+'?date='+encodeURIComponent(fe.date)+'&key='+encodeURIComponent(GMAIL_BACKEND_KEY()))",
  "fetch(WED_FEED+'?event='+encodeURIComponent(fe.id)+'&key='+encodeURIComponent(GMAIL_BACKEND_KEY()))",
  "fetch(TIPS_LOG_URL+'?key='+encodeURIComponent(TIPS_LOG_KEY()))",
  "fetch(TIPS_LOG_URL+'?key='+encodeURIComponent(TIPS_LOG_KEY()))",
  "fetch(EVENTS_HOURS_URL+'?from='+encodeURIComponent(from)+'&to='+encodeURIComponent(to)+'&key='+encodeURIComponent(TIPS_LOG_KEY()))",
  "fetch(TIPS_LOG_URL+'?key='+encodeURIComponent(TIPS_LOG_KEY()))",
  "fetch(EVENTS_TIPS_URL+'?from='+encodeURIComponent(from)+'&to='+encodeURIComponent(to)+'&key='+encodeURIComponent(TIPS_LOG_KEY()))",
  "fetch(WED_TS_FEED+'?date='+encodeURIComponent(ds)+'&key='+encodeURIComponent(key))",
  "fetch(WED_FEED+'?key='+encodeURIComponent(GMAIL_BACKEND_KEY()))",
];
const OLD_ACCESS = "async function gmailAccessToken(email){\n  const acctQ=email==='__RES__'?'':('account='+encodeURIComponent(email)+'&');\n  const r=await fetch(GMAIL_TOKEN_ENDPOINT+'?'+acctQ+'key='+encodeURIComponent(GMAIL_BACKEND_KEY()));\n  if(r.status===404){const e=new Error('not_connected');e.notConnected=true;throw e;}\n  if(!r.ok)throw new Error('token '+r.status);\n  const d=await r.json();if(!d.access_token)throw new Error('no access token');return d.access_token;\n}";
const code = src.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
// every call of schedFetch on the page (not its own definition), with its whole argument
const calls = [];
for (const m of code.matchAll(/(?<!function )\bschedFetch\(/g)) { let d = 0, k = m.index + 'schedFetch'.length; for (; k < code.length; k++) { if (code[k] === '(') d++; else if (code[k] === ')') { d--; if (!d) break; } } calls.push(code.slice(m.index, k + 1)); }
ok('⭐ exactly 12 calls go through schedFetch (the 12 that used ?key=; a new one must be added here)', calls.length === 12, calls.map((c) => c.slice(0, 70)));
const consts = {};
for (const n of ['GMAIL_TOKEN_ENDPOINT', 'WED_FEED', 'WED_TS_FEED', 'TIPS_LOG_URL', 'EVENTS_TIPS_URL', 'EVENTS_HOURS_URL']) { const l = line('const ' + n + '='); const m = l.match(/='([^']+)'/); consts[n] = m ? m[1] : null; }
ok('(the six scheduler addresses are where this check expects them, all on the scheduler)', Object.values(consts).every((v) => typeof v === 'string' && v.startsWith(SCHED + '/api/')), consts);
const GK = line('const GMAIL_BACKEND_KEY='), TK = line('const TIPS_LOG_KEY=');
ok('(the old key getters are still where this check expects them)', !!GK && !!TK);
const sameMinusKey = (oldU, newU) => { const a = new URL(oldU), b = new URL(newU); const ka = [...a.searchParams].filter(([k]) => k !== 'key'), kb = [...b.searchParams]; return a.origin === b.origin && a.pathname === b.pathname && JSON.stringify(ka) === JSON.stringify(kb); };
if (calls.length === 12 && AK && SF && SW && GK && TK) {
  const scope = { fe: { date: '2026-12-31', id: 42 }, from: '2026-12-01', to: '2026-12-15', ds: '2026-12-20', key: KEY };
  for (let i = 0; i < 12; i++) {
    if (!OLD[i]) continue;
    const pg = page({ ct_sched_key: KEY });
    const Rn = recorder(), Ro = recorder();
    const getters = new Function('localStorage', GK + '\n' + TK + '\nreturn { GMAIL_BACKEND_KEY, TIPS_LOG_KEY };')(pg.localStorage);
    const evalIn = (S, expr) => new Function('S', 'with(S){return (' + expr + ')}')(S);
    const rn = await run(() => evalIn({ ...consts, ...scope, schedFetch: make(pg, Rn.f) }, calls[i]));
    const ro = await run(() => evalIn({ ...consts, ...scope, ...getters, fetch: Ro.f }, OLD[i]));
    const n = Rn.rec[0], o = Ro.rec[0];
    const oldKey = o ? new URL(o.u).searchParams.get('key') : null;
    ok('call ' + (i + 1) + ' (' + calls[i].slice(11, 60) + '…): the same address as before minus key=, as x-api-key exactly what ?key= carried, and no-store',
      !rn.err && !ro.err && !!n && !!o && Rn.rec.length === 1 && !/[?&]key=/.test(n.u) && sameMinusKey(o.u, n.u) && oldKey === KEY && hdr(n.o, 'x-api-key') === oldKey && n.o.cache === 'no-store',
      { err: rn.err || ro.err, now: n && n.u, was: o && o.u, header: n && hdr(n.o, 'x-api-key') });
  }
  // gmailAccessToken, whole: the reservations inbox asks with no account, any other inbox with ?account=
  const GA = brace('async function gmailAccessToken(email){');
  const res = (GA.match(/email==='([^']+)'/) || [])[1];
  ok('(gmailAccessToken is where this check expects it, with its one inbox that needs no account)', !!GA && !!res);
  if (GA && res) {
    for (const email of [res, 'events@example.test', 'a+b@example.test']) {
      const pg = page({ ct_sched_key: KEY });
      const getters = new Function('localStorage', GK + '\n' + TK + '\nreturn { GMAIL_BACKEND_KEY, TIPS_LOG_KEY };')(pg.localStorage);
      const Rn = recorder({ status: 200, body: { access_token: 'tok-new' } }), Ro = recorder({ status: 200, body: { access_token: 'tok-old' } });
      const rn = await run(() => new Function('GMAIL_TOKEN_ENDPOINT', 'schedFetch', GA + '\nreturn gmailAccessToken;')(consts.GMAIL_TOKEN_ENDPOINT, make(pg, Rn.f))(email));
      const ro = await run(() => new Function('GMAIL_TOKEN_ENDPOINT', 'fetch', 'GMAIL_BACKEND_KEY', OLD_ACCESS.replace('__RES__', res) + '\nreturn gmailAccessToken;')(consts.GMAIL_TOKEN_ENDPOINT, Ro.f, getters.GMAIL_BACKEND_KEY)(email));
      const n = Rn.rec[0], o = Ro.rec[0];
      ok('gmailAccessToken(' + (email === res ? 'the reservations inbox' : email) + '): the same address minus key=, the key as x-api-key, the token read the same way',
        !rn.err && !ro.err && !!n && !!o && !/[?&]key=/.test(n.u) && sameMinusKey(o.u, n.u) && new URL(o.u).searchParams.get('key') === KEY && hdr(n.o, 'x-api-key') === KEY && rn.v === 'tok-new' && ro.v === 'tok-old' &&
        (email === res ? n.u === consts.GMAIL_TOKEN_ENDPOINT : new URL(n.u).searchParams.get('account') === email),
        { err: rn.err || ro.err, now: n && n.u, was: o && o.u });
    }
  }
}

console.log('\nC. nowhere on the page does an address to the scheduler carry a key');
{
  const uses = [...code.matchAll(/\b(GMAIL_TOKEN_ENDPOINT|WED_FEED|WED_TS_FEED|TIPS_LOG_URL|EVENTS_TIPS_URL|EVENTS_HOURS_URL)\b[^;\n]*/g)].map((m) => m[0]);
  ok('(the scan finds the scheduler\'s addresses: ' + uses.length + ')', uses.length >= 12, uses.length);
  const keyed = uses.filter((u) => /key=/.test(u));
  ok('⛔ none of them puts key= in the address', keyed.length === 0, keyed.map((u) => u.slice(0, 120)));
  const raw = [...code.matchAll(/(?<![A-Za-z_$])fetch\(\s*(GMAIL_TOKEN_ENDPOINT|WED_FEED|WED_TS_FEED|TIPS_LOG_URL|EVENTS_TIPS_URL|EVENTS_HOURS_URL)\b[^;\n]*/g)].map((m) => m[0]);
  ok('⛔ no plain fetch() goes to the scheduler: every call is schedFetch', raw.length === 0, raw.map((u) => u.slice(0, 120)));
  const literal = [...code.matchAll(/restaurant-scheduler-hh5e\.onrender\.com[^'"`\s]*/g)].map((m) => m[0]).filter((u) => /key=/.test(u));
  ok('⛔ no written-out scheduler address carries key= either', literal.length === 0, literal);
  const getterInAddr = [...code.matchAll(/encodeURIComponent\((GMAIL_BACKEND_KEY|TIPS_LOG_KEY)\(\)\)/g)].map((m) => m[0]);
  ok('⛔ the Schedule key is never URL-encoded into anything any more', getterInAddr.length === 0, getterInAddr);
  const fnOf = (i) => { const m = [...code.slice(0, i).matchAll(/(?:^|\n)(?:async\s+)?function\s+([A-Za-z0-9_$]+)\s*\(/g)].pop(); return m ? m[1] : '?'; };
  const apiAt = [...code.matchAll(/'x-api-key'/gi)].map((m) => fnOf(m.index));
  // the Staff tab's two roster reads already sent their own roster key (ct_roster_key) as x-api-key before this change
  ok('x-api-key is attached by schedFetch (and taken off there for the old way), plus the Staff tab\'s two roster reads that already used it; nowhere else',
    apiAt.length === 4 && apiAt.filter((f) => f === 'schedFetch').length === 2 && apiAt.includes('staffPull') && apiAt.includes('staffScanSource'), apiAt);
}

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
