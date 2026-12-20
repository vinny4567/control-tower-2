// POS back office → 📅 Reservation dates (12/19/26): the days the website reservation form won't take
// (kv ct_resv_closed, enforced by angelis-backend reservations-form.js), plus the form's health
// (kv ct_resv_form: bookings not in the Reservations inbox yet). RUN against a fake store, with the
// page's own esc and the page's own block.   node tools/check-resv-dates.mjs
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x))); };
const a = src.indexOf('// ── 📅 RESERVATION DATES (12/19)'), s1 = src.indexOf('function rdHTML(){', a), b = src.indexOf('\n}\n', s1) + 3;
const BLOCK = src.slice(a, b);
const ESC = src.slice(src.indexOf('function esc(s){'), src.indexOf('\n', src.indexOf('function esc(s){')));

// "Today" is pinned: Sat 19 Dec 2026, 3 pm in Chicago.
const NOW = Date.UTC(2026, 11, 19, 21, 0);
function world(store, { pick = '', confirms = true, key = true, refused = false } = {}) {
  const ctx = { calls: [], redraws: 0, store, pick, confirms };
  new Function('ctx', 'RealDate', `
    class Date extends RealDate { constructor(...a) { if (!a.length) super(${NOW}); else super(...a); } static now() { return ${NOW}; } }
    const POS='pos'; let activeTab='pos'; const posS={sec:'resvdates'};
    function posRedraw(){ctx.redraws++;} ${ESC}
    const posInput=''; function posBtn(){return '';}
    function confirm(){return ctx.confirms;}
    const document={getElementById:(id)=>id==='rd-pick'?{value:ctx.pick}:null};
    const KV_URL='https://order.example/api/kv/';
    const KV_FAIL=Object.freeze({__kvFail:true}); function kvFailed(r){return r===KV_FAIL;}
    const kvRefused=new Set(${refused ? "['ct_resv_closed']" : '[]'});
    function kvCanSync(){return ${key};} function kvHeaders(){return {'x-sync-token':'t'};}
    async function kvGet(k){ctx.calls.push({m:'GET',k}); if(kvRefused.has(k))return null; return ctx.store.get(k);}   // the real kvGet: a refused key reads as null
    async function fetch(url,o){ctx.calls.push({m:o.method,url,body:JSON.parse(o.body),h:o.headers}); return ctx.store.post(url,o);}
    ${BLOCK}
    Object.assign(ctx,{rdLoad,rdAdd,rdDel,rdHTML,rdHealthHTML,rdClean,st:()=>rdS,set:(p)=>{ctx.pick=p;}});
  `)(ctx, Date);
  return ctx;
}
function store(dates, health, { failPost = 0, mangle = null } = {}) {
  const kv = { ct_resv_closed: dates === undefined ? null : { v: { dates }, at: 1 }, ct_resv_form: health ? { v: health, at: 1 } : null };
  return { kv, get: async (k) => kv[k] || { v: null, at: 0 },
    post: async (url, o) => { if (failPost) return { ok: false, status: failPost }; const k = decodeURIComponent(url.split('/kv/')[1]); const b = JSON.parse(o.body); kv[k] = { v: mangle ? mangle(b.v) : b.v, at: b.at }; return { ok: true, status: 200 }; } };
}

{
  const st = store(['2026-12-24', '2026-12-10', '2026-12-31', 'junk', '2026-12-24']);
  const w = world(st);
  await w.rdLoad();
  ok('load: past days and junk dropped, repeats merged, sorted', JSON.stringify(w.st().dates) === '["2026-12-24","2026-12-31"]', w.st().dates);
  const h = w.rdHTML();
  ok('renders each closed day with a × and a "Close this day" control', /Thu, Dec 24, 2026/.test(h) && /Thu, Dec 31, 2026/.test(h) && /rdDel\('2026-12-24'\)/.test(h) && /id="rd-pick" type="date"/.test(h) && /Close this day/.test(h));
  ok('says Mondays and same-day are always closed, and links the form', /Mondays and same-day are always closed/.test(h) && /order\.angeliscatering\.com\/reservations\.html/.test(h));
  w.set('2026-12-26');
  await w.rdAdd();
  const post = w.calls.find((c) => c.m === 'POST');
  ok('add: POSTs the whole list to kv ct_resv_closed, sync key in a HEADER', post && /\/kv\/ct_resv_closed$/.test(post.url) && JSON.stringify(post.body.v) === '{"dates":["2026-12-24","2026-12-26","2026-12-31"]}' && post.h['x-sync-token'] === 't' && !/token=/.test(post.url), post);
  ok('⛔ "Saved" only after READING IT BACK (a GET after the POST)', w.calls.findIndex((c) => c.m === 'POST') < w.calls.map((c) => c.m).lastIndexOf('GET') && /Saved ✓/.test(w.st().msg.t), w.calls.map((c) => c.m));
  await w.rdDel('2026-12-24');
  ok('remove (after a confirm): the day is gone from what was saved', JSON.stringify(st.kv.ct_resv_closed.v.dates) === '["2026-12-26","2026-12-31"]' && /open again/.test(w.st().msg.t));
}
{
  const st = store(['2026-12-24']); const w = world(st, { confirms: false });
  await w.rdLoad(); await w.rdDel('2026-12-24');
  ok('remove cancelled at the confirm → nothing sent', !w.calls.some((c) => c.m === 'POST'));
}
for (const [label, pick, want] of [['a Monday', '2026-12-28', /Mondays are already closed/], ['today', '2026-12-19', /already closed online/], ['a past day', '2026-12-01', /already closed online/], ['no date', '', /Pick a date/], ['a day already closed', '2026-12-24', /already closed\./]]) {
  const st = store(['2026-12-24']); const w = world(st, { pick });
  await w.rdLoad(); await w.rdAdd();
  ok(`add refused: ${label} → a message, nothing sent`, !w.calls.some((c) => c.m === 'POST') && want.test(w.st().msg.t), w.st().msg);
}
{
  const st = store([], null, { failPost: 401 }); const w = world(st, { pick: '2026-12-26' });
  await w.rdLoad(); await w.rdAdd();
  ok('a refused save (401) says so and that nothing changed', /isn’t allowed|isn\\u2019t allowed|allowed/.test(w.st().msg.t) && /Nothing changed/.test(w.st().msg.t), w.st().msg);
}
{
  const st = store([], null, { mangle: (v) => ({ dates: [] }) }); const w = world(st, { pick: '2026-12-26' });
  await w.rdLoad(); await w.rdAdd();
  ok('⛔ the store kept something else → NOT "Saved"; shows what it has', !/Saved/.test(w.st().msg.t) && /kept something different/.test(w.st().msg.t) && w.st().dates.length === 0);
}
{
  const w = world(store([]), { key: false });
  await w.rdLoad();
  ok('no store key on this device → says so, loads nothing', w.st().err === 'nokey' && /no store key/.test(w.rdHTML()) && !w.calls.length);
  const w2 = world(store(undefined), { refused: true });
  await w2.rdLoad();
  ok('a signed-in person the server refuses → "ask Vinny"', /ask Vinny/.test(w2.rdHTML()), w2.st());
}
// ── the health line: a failure is never silent ───────────────────────────────────────
{
  const w = world(store([]));
  const fresh = NOW - 3 * 60000;
  ok('health: all in the inbox → a green tick with the age', /Every website reservation is in the inbox \(checked 3 min ago\)/.test(w.rdHealthHTML({ checked_at: fresh, unsent: 0 })));
  const red = w.rdHealthHTML({ checked_at: fresh, unsent: 2, oldest_unsent_at: NOW - 3600e3, last_error: 'gmail 500' });
  ok('⛔ health: bookings NOT in the inbox → red, how many, since when, the error', /⚠ 2 website reservations saved but NOT in the Reservations inbox yet/.test(red) && /oldest from/.test(red) && /gmail 500/.test(red) && /#ef4444/.test(red), red);
  ok('health: no report for 20 min → amber "hasn’t reported"', /hasn’t reported for 20 min|hasn\\u2019t reported for 20 min/.test(w.rdHealthHTML({ checked_at: NOW - 20 * 60000, unsent: 0 })));
  const down = w.rdHealthHTML({ checked_at: fresh, unsent: null, oldest_unsent_at: null, last_error: 'store unreadable' });
  ok('⛔ health: the bookings store can’t be read → RED "bookings can’t be saved", with the reason and age — never the green tick', /#ef4444/.test(down) && /bookings can’t be saved/i.test(down) && /call the restaurant line/.test(down) && /store unreadable/.test(down) && /checked 3 min ago/.test(down) && !/Every website reservation is in the inbox/.test(down) && !/#22c55e/.test(down), down);
  const downOld = w.rdHealthHTML({ checked_at: NOW - 60 * 60000, unsent: null, last_error: 'store unreadable' });
  ok('…still RED when that report is old (not downgraded to amber)', /#ef4444/.test(downOld) && /bookings can’t be saved/i.test(downOld) && !/#f59e0b/.test(downOld), downOld);
  ok('…and its reason is escaped', !/<img/.test(w.rdHealthHTML({ checked_at: fresh, unsent: null, last_error: '<img src=x onerror=1>' })));
  ok('health: no report at all → says the form isn’t reporting yet', /No report from the form yet/.test(w.rdHealthHTML(null)));
  ok('an error string is escaped', !/<img/.test(w.rdHealthHTML({ checked_at: fresh, unsent: 1, last_error: '<img src=x onerror=1>' })));
}
// ── wiring ───────────────────────────────────────────────────────────────────────────
ok('the section is listed, with its icon, render and loader', src.includes("['resvdates','Reservation dates']") && src.includes("resvdates:'📅'") && src.includes("posS.sec==='resvdates'?rdHTML():") && src.includes("if(s==='resvdates')rdLoad();") && src.includes("if(posS.sec==='resvdates')rdLoad();}"));
ok('the key matches the backend\'s (ct_resv_closed) and the health key (ct_resv_form)', BLOCK.includes("RD_KEY='ct_resv_closed'") && BLOCK.includes("RD_HEALTH='ct_resv_form'"));
console.log(bad ? `\n${bad} FAILED` : '\nall reservation-dates checks passed');
process.exit(bad ? 1 : 0);
