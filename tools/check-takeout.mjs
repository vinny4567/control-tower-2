// 🥡 TAKEOUT TIPS REPORT: POS → Reports. Vinny 12/03: hosts ring to-gos under their own number and
// the takeout tips are put to the side (nobody's tips). A REPORT, not a payroll input.
// Mini (angelis-pos 001446e): GET /api/reports/takeout?from&to → {from,to,nights:[{day,sales_cents,tips_cents,checks}], totals}.
// Over 92 nights it silently stops early (`to` comes back earlier than asked): the screen must say so.
//
//     node tools/check-takeout.mjs
//
// RUN, not read: the real report loader + renderers against a fake mini. Made-up numbers only.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t); };
const a = src.indexOf('function posRepQuery()'), b = src.indexOf('function posReportsHTML()', a);
if (a < 0 || b < 0) throw new Error('missing the POS reports block');
const block = src.slice(a, b);

async function run(reply, range = { from: '2026-11-01', to: '2026-11-30', days: null }) {
  const asked = [];
  const posSrv = async (u) => { asked.push(u); return reply(u); };
  const w = new Function('posSrv', 'R', `
    const posS={srv:'http://mini',repShow:'takeout'};let draws=0;
    const posRange=()=>R, posRedraw=()=>{draws++}, posFindLocal=async()=>{}, posAuthNote=()=>'⚠ key';
    const posCardCss='', posMoney=(c)=>c==null?'—':'$'+(c/100).toFixed(2);
    const posStat=(l,v,s)=>'<stat>'+l+'|'+v+'|'+s+'</stat>';
    function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
    ${block}
    return {posS,POS_REPORTS,POS_REPORT_RENDER,load:posLoadReports,draws:()=>draws};`)(posSrv, range);
  await w.load();
  const html = w.posS.rep ? w.POS_REPORT_RENDER.takeout(w.posS.rep) : '';
  return { w, asked, html, text: html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') };
}
const J = (body, status = 200) => ({ ok: status < 300, status, body });
const DATA = { from: '2026-11-01', to: '2026-11-30', nights: [{ day: '2026-11-28', sales_cents: 41250, tips_cents: 3875, checks: 9 }, { day: '2026-11-29', sales_cents: 12000, tips_cents: 0, checks: 2 }],
  totals: { sales_cents: 53250, tips_cents: 3875, checks: 11 } };

{ const r = await run(() => J(DATA));
  ok('it is on the report list as "Takeout tips"', r.w.POS_REPORTS.some((x) => x.k === 'takeout' && x.name === 'Takeout tips'));
  ok('running it asks the mini for /api/reports/takeout with the picked dates, and nothing else', r.asked.length === 1 && r.asked[0] === '/api/reports/takeout?from=2026-11-01&to=2026-11-30');
  ok('the totals: tips, sales and checks', /Takeout tips\|\$38\.75\|/.test(r.html) && /Takeout sales\|\$532\.50/.test(r.html) && /Checks\|11\|2 nights/.test(r.html));
  ok('says the tips are put to the side', /nobody’s tips/.test(r.html));
  ok('one row per night with its date, checks, sales and tips', /Sat, Nov 28 9 \$412\.50 \$38\.75/.test(r.text) && /Sun, Nov 29 2 \$120\.00 \$0\.00/.test(r.text));
  ok('a Total row from the mini’s totals', /Total 11 \$532\.50 \$38\.75/.test(r.text));
  ok('the nights stay in the order the mini sent', r.text.indexOf('Nov 28') < r.text.indexOf('Nov 29')); }
{ const r = await run(() => J(DATA), { from: '2026-12-02', to: '2026-12-02', days: 1 });
  ok('one night (Tonight) asks for that day', r.asked[0].startsWith('/api/reports/takeout?from=2026-12-02&to=2026-12-02')); }
{ const r = await run(() => J({ nights: [], totals: { sales_cents: 0, tips_cents: 0, checks: 0 } }));
  ok('no takeout checks says so, not a table of zeros', /No takeout checks in this range/.test(r.text) && !/Total/.test(r.text)); }
{ const r = await run(() => J({ error: 'not found' }, 404));
  ok('an older mini (404) says it does not serve takeout tips yet, never "none"', /does not serve takeout tips yet/.test(r.text) && !/No takeout checks/.test(r.text)); }
{ const r = await run(() => J(DATA));
  ok('a full answer for the range asked carries no warning', !/⚠/.test(r.html)); }
{ const r = await run(() => J({ ...DATA, to: '2026-11-29' }));
  ok('30 nights asked, last nights had no takeout: NOT called cut short', !/⚠|92/.test(r.html)); }
{ const R = { from: '2026-09-01', to: '2026-12-31', days: null };   // 122 nights
  const r = await run(() => J({ ...DATA, from: '2026-09-01', to: '2026-12-01' }), R);
  ok('more than 92 asked and `to` came back early: "only the first 92 nights" with the dates it covers', /Only the first 92 nights: Tue, Sep 1 – Tue, Dec 1/.test(r.text));
  const e = await run(() => J({ from: '2026-09-01', to: '2026-12-01', nights: [], totals: {} }), R);
  ok('…and it still says so when those 92 nights had no takeout', /Only the first 92 nights/.test(e.text) && /No takeout checks/.test(e.text));
  const f = await run(() => J({ ...DATA, from: '2026-09-01', to: '2026-12-31' }), R);
  ok('more than 92 asked but the mini went all the way: no warning', !/⚠/.test(f.html)); }
{ const r = await run(() => J({ ...DATA, from: '2026-11-03' }));
  ok('a `from` echoed as the first night with takeout raises no warning', !/⚠/.test(r.html)); }
{ const r = await run(() => J({ error: 'range too long' }, 400));
  ok('a refusal shows the mini’s reason', r.w.posS.rep === null && /range too long/.test(r.w.posS.repErr)); }
{ const r = await run(() => J({ error: 'x' }, 401));
  ok('no key: the key message, not an empty report', r.w.posS.rep === null && /key/.test(r.w.posS.repErr)); }
{ const r = await run(() => J({ nights: [{ day: '<b>x', sales_cents: 1, tips_cents: 1, checks: '<i>' }], totals: { checks: '<i>' } }));
  ok('odd values from the mini are escaped', !/<b>x|<i>/.test(r.html)); }
console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
