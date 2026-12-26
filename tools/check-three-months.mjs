// THREE MONTHS (Vinny 12/22, the records plan; board wt-three-months): "the watch tower will be for current reports, last
// three months or so. Then anything older than that goes to a organized folder on the minis desktop".
//
//     node tools/check-three-months.mjs
//
// RUN, not read: the page's own report code, on a fake clock and a fake mini. It fails if:
//   · the window doesn't start on the 1st, three months back, by the business day (4 AM): on Dec 22 that's Sep 1, and at
//     3 AM on Dec 1 it is still Nov 30, so Aug 1
//   · ANY report (every one in POS_REPORTS, the page's own list) asks the mini or the catering server for an older date
//   · the note doesn't say where older records are (Angeli's Records on the mini's Desktop), or comes with a PDF / CSV of
//     itself, or an earlier error screen hides it
//   · the window's first day is refused, or a preset button lands outside the window
//   · the date pickers don't stop at the window's first day
//   · the note's button doesn't keep the dates from the window's first day on (or the whole window, if every date was older)
// The mini keeps everything: this only limits what the Watch Tower shows. Made-up data only.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 600))); };
const braceOf = (s, from) => { const i = s.indexOf(from); if (i < 0) return ''; let d = 0; for (let k = s.indexOf('{', i); k < s.length; k++) { if (s[k] === '{') d++; else if (s[k] === '}') { d--; if (!d) return s.slice(i, k + 1); } } return ''; };
const lineOf = (s, from) => { const i = s.indexOf(from); return i < 0 ? '' : s.slice(i, s.indexOf('\n', i)); };
const a0 = src.indexOf('function posRangeDefault()'), b0 = src.indexOf('function posReportsHTML()', a0);
const PAGE = [lineOf(src, 'function ordersReadHeaders(){'), braceOf(src, 'function esc(s){'), lineOf(src, 'const posMoney='), braceOf(src, 'function posBtn(c){'), lineOf(src, "const posCardCss='"), braceOf(src, 'function posStat(label,value,sub,click,on){'),
  src.slice(a0, b0), braceOf(src, 'function posReportsHTML(){')].join('\n');
ok('the page has the report block this check runs, with the window set in one place (three months)', a0 > 0 && b0 > a0 && PAGE.split('const POS_REP_MONTHS_BACK=3;').length === 2 && PAGE.includes('function posRepEarliest()'));

// a clock stopped at a local time (y, month 1–12, day, hour, minute)
const clockAt = (y, mo, d, h = 15, mi = 0) => { const NOW = new Date(y, mo - 1, d, h, mi, 0).getTime();
  return class extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }; };
const DEC22 = clockAt(2026, 12, 22);
const tick = () => new Promise((r) => setTimeout(r, 5));
const FEED = { v: 1, from: '2026-09-01', to: '2026-09-15', capped: false, basis: 'day_out', generated_at: 1766000000000, orders: [], flags: [], left_out: { test: 0, party: 0 }, days: [],
  totals: { orders: 0, tip_cents: 0, pickup: { orders: 0, tip_cents: 0 }, delivery: { orders: 0, tip_cents: 0 } } };

function make({ range = { from: '2026-11-01', to: '2026-11-30', days: null, label: 'November' }, clock = DEC22, srv = null } = {}) {
  const asked = [], fetched = [], opened = [], files = [];
  const env = {
    posSrv: async (u) => { asked.push(u); return srv ? srv(u) : { ok: true, status: 200, body: {} }; },
    fetch: async (u) => { fetched.push(String(u)); return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(FEED)) }; },
    localStorage: { getItem: () => null, setItem() {} },
    window: { open: (...x) => { opened.push(x); return null; } },
    alert: () => {}, setTimeout: (f) => f(),
    URL: { createObjectURL: (b) => { files.push(b); return 'blob:test'; }, revokeObjectURL() {} },
    Blob: class { constructor(p) { this.text = p.join(''); } },
    document: { createElement: () => ({ style: {}, click() {}, remove() {} }), body: { appendChild() {} } },
    Date: clock,
  };
  const w = new Function(...Object.keys(env), 'R', `
    const posS={srv:'http://mini',repShow:null,repRange:R};
    const posRedraw=()=>{}, posFindLocal=async()=>{}, posAuthNote=()=>'⚠ no key', posToggleConn=()=>{};
    ${PAGE}
    return {posS,POS_REPORTS,open:posRepOpen,load:posLoadReports,head:posReportsHTML,pdf:posRepPDF,csv:posRepCSV,earliest:posRepEarliest,
      fromEarliest:posRepFromEarliest,from:posRepFrom,to:posRepTo,range:posRange};`)(...Object.values(env), range);
  return { w, asked, fetched, opened, files };
}
// the page as drawn — a report that throws is drawn as the throw, so the check says what is missing instead of stopping
const headOf = (P) => { try { return P.w.head(); } catch (e) { return 'THREW: ' + (e && e.message); } };
const textOf = (h) => h.replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const R = (from, to) => ({ from, to, days: null, label: '' });

// ── 1. where the window starts ─────────────────────────────────────────────────────────────────────────────────────
console.log('\n1. the window: the 1st, three months back, by the business day');
for (const [clock, want, why] of [
  [clockAt(2026, 12, 22, 15), '2026-09-01', 'Dec 22, 3 PM → Sep 1 (three whole months and this one so far)'],
  [clockAt(2026, 12, 1, 3, 59), '2026-08-01', 'Dec 1, 3:59 AM is still Nov 30’s night → Aug 1'],
  [clockAt(2026, 12, 1, 4, 0), '2026-09-01', 'Dec 1, 4:00 AM is Dec 1 → Sep 1'],
  [clockAt(2027, 1, 1, 2, 0), '2026-09-01', 'Jan 1 2027, 2 AM is still Dec 31’s night → Sep 1'],
  [clockAt(2027, 1, 15, 12), '2026-10-01', 'Jan 15 2027 → Oct 1 2026 (across the new year)'],
  [clockAt(2027, 3, 31, 23), '2026-12-01', 'Mar 31 2027 → Dec 1 2026'],
  [clockAt(2026, 5, 31, 12), '2026-02-01', 'May 31 → Feb 1 (a short month is still the 1st)'],
]) { const got = make({ clock }).w.earliest(); ok(why, got === want, got); }

// ── 2. an older date: no report asks for it ────────────────────────────────────────────────────────────────────────
console.log('\n2. an older date: every report — nothing asked, the note instead');
const REPORTS = make().w.POS_REPORTS;
ok('the page lists its reports (' + REPORTS.length + ')', REPORTS.length >= 12, REPORTS.map((r) => r.k));
const OLD = R('2026-08-31', '2026-09-15'), FIRST = R('2026-09-01', '2026-09-15');
const refusedAll = [], noteBad = [], dlShown = [], allowedBad = [], noRangeBad = [];
for (const rep of REPORTS) {
  // A report that takes no dates (Owed back to guests: its route answers ?limit=N only) asks for none, whatever dates are
  // picked: nothing older than the window is ever asked for, and there is no note about dates it never asked for.
  if (rep.noRange) {
    for (const range of [OLD, FIRST]) { const P = make({ range }); P.w.open(rep.k); await tick(); const s = P.w.posS;
      if (P.asked.join(' ') !== '/api/reports/closeouts?limit=14' || P.fetched.length || !s.rep || s.rep.tooOld || s.repBusy || s.repErr || /Older than three months/.test(textOf(headOf(P))))
        noRangeBad.push({ k: rep.k, range, asked: P.asked, fetched: P.fetched, rep: s.rep, busy: s.repBusy, err: s.repErr }); }
    continue;
  }
  const P = make({ range: OLD }); P.w.open(rep.k); await tick();
  const s = P.w.posS, head = headOf(P), text = textOf(head);
  if (P.asked.length || P.fetched.length || !(s.rep && s.rep.tooOld === true) || s.repBusy || s.repErr) refusedAll.push({ k: rep.k, asked: P.asked, fetched: P.fetched, rep: s.rep, busy: s.repBusy, err: s.repErr });
  if (!/Older than three months/.test(text) || !/The Watch Tower shows the last three months, from Sep 1, 2026\./.test(text)
    || !/For anything older, open Angeli's Records on the mini's Desktop/.test(text) || !head.includes('<b>Angeli\'s Records</b>')) noteBad.push({ k: rep.k, text: text.slice(0, 400) });
  if (/posRepPDF\(\)|posRepCSV\(\)/.test(head)) dlShown.push(rep.k);
  const Q = make({ range: FIRST }); Q.w.open(rep.k); await tick();
  if (!(Q.asked.length + Q.fetched.length) || (Q.w.posS.rep && Q.w.posS.rep.tooOld) || Q.asked.concat(Q.fetched).some((u) => !/from=2026-09-01&to=2026-09-15/.test(u))) allowedBad.push({ k: rep.k, asked: Q.asked, fetched: Q.fetched, rep: Q.w.posS.rep });
}
ok('⛔ Aug 31 (one day before the window): no report that takes dates asks the mini or the catering server for anything — every one shows the note, not busy, no error', refusedAll.length === 0, refusedAll);
ok('…the note says the Watch Tower shows the last three months from Sep 1, 2026, and to open Angeli’s Records on the mini’s Desktop', noteBad.length === 0, noteBad);
ok('…and offers no ⬇ PDF / ⬇ CSV of itself', dlShown.length === 0, dlShown);
ok('the window’s first day (Sep 1) is asked for, by every report that takes dates, with exactly the dates picked', allowedBad.length === 0, allowedBad);
ok('⛔ a report that takes no dates (' + REPORTS.filter((r) => r.noRange).map((r) => r.name).join(', ') + ') asks only for the mini’s last closes (?limit=14, no from or to) with Aug 31 or Sep 1 picked — never anything older than the window — and shows no three-month note',
  noRangeBad.length === 0, noRangeBad);
{ const P = make({ range: OLD }); P.w.open('sales'); await tick(); P.w.pdf(); P.w.csv();
  ok('⬇ PDF / ⬇ CSV called anyway on the note: no window, no file (never a "nothing closed" report for dates it never looked at)', P.opened.length === 0 && P.files.length === 0, { opened: P.opened.length, files: P.files.length }); }
{ const P = make({ range: OLD }); P.w.open('sales'); await tick(); const html = textOf(headOf(P));
  ok('…the report itself isn’t drawn under the note (no empty Net sales for those dates)', !/Nothing closed|Gross|Net sales \$/.test(html.replace(/^.*Older than three months/, '')), html.slice(0, 300)); }

// the 4 AM rule reaches the loader too
{ const early = make({ range: R('2026-08-01', '2026-08-01'), clock: clockAt(2026, 12, 1, 3, 0) }); early.w.open('sales'); await tick();
  const late = make({ range: R('2026-08-01', '2026-08-01'), clock: clockAt(2026, 12, 1, 5, 0) }); late.w.open('sales'); await tick();
  ok('at 3 AM on Dec 1 (still Nov 30’s night) Aug 1 is asked for; at 5 AM it is the note', early.asked.length > 0 && !early.w.posS.rep.tooOld && late.asked.length === 0 && late.w.posS.rep.tooOld === true,
    { early: early.asked, late: late.asked }); }

// typed into the From box, mid-way through a load, and after an error
{ const P = make({ range: FIRST }); P.w.open('voids'); await tick(); const n = P.asked.length; P.w.from('2026-06-15'); await tick();
  ok('typing an older From date: nothing more asked, the note', P.asked.length === n && P.w.posS.rep.tooOld === true, P.asked); }
{ const P = make({ range: FIRST, srv: () => new Promise(() => {}) }); P.w.open('sales'); await tick();
  const busy = P.w.posS.repBusy; P.w.from('2026-08-15'); await tick();
  ok('an older date picked while a report is still loading: the note shows, not the spinner', busy === true && P.w.posS.repBusy === false && P.w.posS.rep.tooOld === true && /Older than three months/.test(headOf(P)), { busy, after: P.w.posS.repBusy }); }
{ const P = make({ range: FIRST, srv: () => { throw new Error('connection refused'); } }); P.w.open('sales'); await tick();
  const err = P.w.posS.repErr; P.w.from('2026-08-15'); await tick();
  ok('an older date picked after an error: the note shows, not the old error', !!err && P.w.posS.repErr === '' && /Older than three months/.test(headOf(P)) && !/didn't answer/.test(headOf(P)), { err, after: P.w.posS.repErr }); }

// ── 3. the pickers and the presets ─────────────────────────────────────────────────────────────────────────────────
console.log('\n3. the date pickers stop at the window; every preset is inside it');
{ const head = headOf(make());
  ok('both date boxes (From, To) stop at Sep 1, 2026', (head.match(/<input type="date" value="[^"]*" min="2026-09-01" onchange="posRep(From|To)\(this\.value\)"/g) || []).length === 2,
    head.match(/<input type="date"[^>]*>/g)); }
for (const clock of [clockAt(2026, 12, 22, 15), clockAt(2027, 1, 1, 5), clockAt(2027, 3, 1, 3), clockAt(2027, 3, 31, 23)]) {
  const P = make({ clock }), w = P.w, e = w.earliest(), head = headOf(P);
  const presets = [...head.matchAll(/onclick='posRepPick\((\{[^']*\})\)'/g)].map((m) => JSON.parse(m[1]));
  ok('the presets (' + presets.map((p) => p.label).join(', ') + ') all start on or after ' + e + ' — none lands on the note', presets.length >= 5 && presets.every((p) => p.from >= e && p.to >= p.from), presets); }

// ── 4. the note's button ───────────────────────────────────────────────────────────────────────────────────────────
console.log('\n4. "Show from Sep 1, 2026 instead"');
{ const P = make({ range: R('2026-08-10', '2026-10-20') }); P.w.open('sales'); await tick();
  const head = headOf(P);
  ok('the note has the button, named for the window’s first day', /<button onclick="posRepFromEarliest\(\)"[^>]*>Show from Sep 1, 2026 instead<\/button>/.test(head), head.match(/<button[^>]*posRepFromEarliest[^<]*<\/button>/));
  P.w.fromEarliest(); await tick(); const rg = P.w.range();
  ok('…dates that start too early: kept, from Sep 1 (Sep 1 – Oct 20), and asked for', rg.from === '2026-09-01' && rg.to === '2026-10-20' && P.asked.length > 0 && !P.w.posS.rep.tooOld
    && P.asked.every((u) => /from=2026-09-01&to=2026-10-20/.test(u)), { rg, asked: P.asked }); }
{ const P = make({ range: R('2026-06-01', '2026-06-30') }); P.w.open('sales'); await tick(); P.w.fromEarliest(); await tick(); const rg = P.w.range();
  ok('…dates that are ALL older (June): the whole window instead (Sep 1 – tonight, Dec 22), not one night', rg.from === '2026-09-01' && rg.to === '2026-12-22' && P.asked.length > 0 && !P.w.posS.rep.tooOld, { rg, asked: P.asked }); }

console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
