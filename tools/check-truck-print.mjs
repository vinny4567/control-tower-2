// Truck Packing print: every value is escaped (WT XSS sweep 12/23, LOW-4 — board wt-watchtower-xss part B).
//
// tkPrint writes into window.open('') — a window with the Watch Tower's own origin — and wrote the event's label, date,
// guests, sections, items and checkboxes raw. A party's label is the public booking form's text, so markup in it ran
// there. Now each value goes through esc(), as tipPrint and wedTsPrint already did; a normal event prints as before.
//
// RUNS the real tkPrint and esc out of index.html, with a fake window that keeps what was written. Made-up data only.
//     node tools/check-truck-print.mjs
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 500))); };
const brace = (from) => { const i = src.indexOf(from); if (i < 0) return ''; let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (d === 0) return src.slice(i, k + 1); } } return ''; };
const ESC = brace('function esc(s){'), TK = brace('function tkPrint(){');
ok('(tkPrint and esc are where this check expects them)', !!ESC && !!TK);

function print(ev, d, items) {
  let out = '';
  const win = { document: { write(s) { out += s; }, close() {} }, print() {} };
  try {
    new Function('wedFeedEvent', 'wed', 'tkLoad', 'tkItems', 'window', 'setTimeout', ESC + '\n' + TK + '\nreturn tkPrint();')(
      () => ev, { evId: 'e1' }, () => d, () => items, { open: () => win }, () => 0);
  } catch (e) { return { err: e.message }; }
  return { out };
}
const body = (o) => (o.out || '').replace(/<style>[\s\S]*?<\/style>/, '');

console.log('\n1. hostile text prints as text');
const H = '<img src=x onerror="window.__pwned=1">';
let r = print({ label: 'Test Party ' + H, date: '2026-12-31' + H },
  { ov: { k2: '4<svg onload=alert(1)>' }, checks: { k1: { ordered: '<b>2</b>', truck: H, need: '<i>x</i>' } }, guests: '<script>alert(1)</script>', pkg: 'bw', notes: '' },
  [{ key: 'k1', sec: 'Bar <iframe src=x>', label: 'Ice ' + H, auto: 2 }, { key: 'k2', sec: 'Bar <iframe src=x>', disp: 'Cups', auto: 1 },
    { key: 'k3', sec: 'Other <u>', label: 'Lemons <a href=javascript:alert(1)>', auto: '' }]);
const B = body(r);
ok('it printed', !r.err && B.includes('<table>'), r.err);
const tags = [...B.matchAll(/<([a-z0-9]+)\b/gi)].map((m) => m[1].toLowerCase());
const OWN = new Set(['html', 'head', 'title', 'body', 'h1', 'div', 'table', 'tr', 'th', 'td', 'b', 'br']);
ok('⛔ no tag from the data reaches the page: only the print’s own tags', tags.every((t) => OWN.has(t)), [...new Set(tags.filter((t) => !OWN.has(t)))]);
ok('⛔ the one <b> is the print’s own “Changes or special requests:”', (B.match(/<b>/g) || []).length === 1 && B.includes('<b>Changes or special requests:</b>'), B.match(/<b>.{0,20}/g));
ok('the label prints as text, in the title and the heading', (r.out.match(/Test Party &lt;img src=x onerror=&quot;window.__pwned=1&quot;&gt;/g) || []).length === 2, r.out.slice(0, 300));
ok('the date, guests, sections, items, the override and the checkboxes print as text',
  B.includes('2026-12-31&lt;img') && B.includes('&lt;script&gt;alert(1)&lt;/script&gt; guests') && B.includes('Bar &lt;iframe src=x&gt;') && B.includes('Other &lt;u&gt;')
  && B.includes('Ice &lt;img') && B.includes('4&lt;svg onload=alert(1)&gt;') && B.includes('&lt;b&gt;2&lt;/b&gt;') && B.includes('&lt;i&gt;x&lt;/i&gt;') && B.includes('Lemons &lt;a href=javascript:alert(1)&gt;'), B);

console.log('\n2. a normal event prints exactly as before');
r = print({ label: 'Smith Wedding', date: '2026-12-31' }, { ov: { k2: '3' }, checks: { k1: { ordered: 2, truck: 'yes', need: '' } }, guests: 120, pkg: 'prem', toast: true, notes: 'Extra ice\nsee Pat' },
  [{ key: 'k1', sec: 'Bar', label: 'Ice', auto: 4 }, { key: 'k2', sec: 'Bar', disp: 'Cups', auto: 1 }, { key: 'k3', sec: 'Kitchen', label: 'Lemons', auto: 0 }, { key: 'k4', sec: 'Kitchen', label: 'Limes', auto: '' }]);
const N = body(r);
ok('the heading and the title', r.out.includes('<title>Truck Packing — Smith Wedding</title>') && N.includes('<h1>Truck Packing — Smith Wedding</h1>'), r.out.slice(0, 200));
ok('the meta line', N.includes('<div class="meta">2026-12-31 · 120 guests · Premium bar · champagne toast</div>'), N.match(/<div class="meta">.*<\/div>/));
ok('the rows: a quantity, an override, a zero (blank quantity) and an unset item (blank row), under their sections',
  N.includes('<tr><td colspan="5" class="sec">Bar</td></tr>') && N.includes('<tr><td class="q">4</td><td>Ice</td><td>2</td><td>yes</td><td></td></tr>')
  && N.includes('<tr><td class="q">3</td><td>Cups</td><td></td><td></td><td></td></tr>') && N.includes('<tr><td colspan="5" class="sec">Kitchen</td></tr>')
  && N.includes('<tr><td class="q"></td><td>Lemons</td><td></td><td></td><td></td></tr>') && N.includes('<tr><td></td><td>Limes</td><td></td><td></td><td></td></tr>'), N);
ok('the notes, as before', N.includes('<b>Changes or special requests:</b><br>Extra ice<br>see Pat</div>'));
r = print({ label: 'Jones Party', date: '2027-01-02' }, { ov: {}, checks: {}, guests: 0, pkg: 'bw', notes: '' }, []);
ok('0 guests still says 0 (esc() alone would blank a zero)', body(r).includes('2027-01-02 · 0 guests · Beer &amp; Wine bar') || body(r).includes('2027-01-02 · 0 guests · Beer & Wine bar'), body(r).match(/<div class="meta">.*<\/div>/));
r = print(null, { ov: {}, checks: {}, guests: 50, pkg: 'std', notes: '' }, []);
ok('no event found: blank label and date, as before', r.out.includes('<title>Truck Packing — </title>') && body(r).includes('<div class="meta"> · 50 guests · Standard bar</div>'), body(r).match(/<div class="meta">.*<\/div>/));

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
