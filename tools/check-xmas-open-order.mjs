// Vinny 12/18: "i want to be able to open a persons order right from here" — the Xmas Eve sheet. Tapping a name opens
// its card; a row that IS a catering order now has an "Open <name>'s order" button that hands the id to the Catering
// tab the same way the dashboard agenda arrow does. RUNS the real xmOpen / xmOpenOrder on a stub page.
import { readFileSync } from 'node:fs';
let bad = 0;
const ok = (t, c, d) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || d === undefined ? '' : '  → ' + JSON.stringify(d))); };
const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const grab = (name) => { const i = page.indexOf('function ' + name + '('); if (i < 0) throw new Error('missing ' + name); let d = 0; for (let k = page.indexOf('{', page.indexOf(')', i)); k < page.length; k++) { if (page[k] === '{') d++; else if (page[k] === '}' && --d === 0) return page.slice(i, k + 1); } };
const line = (re) => { const m = page.match(re); if (!m) throw new Error('missing ' + re); return m[0]; };
const SRC = [line(/const xm12=.*\n/), grab('esc'), grab('xmTime'), grab('xmRows'), grab('xmOpen'), grab('xmClose'), grab('xmOpenOrder')].join('\n');
function run(orders, marks) {
  const form = { innerHTML: '', classList: { s: new Set(), add(c) { this.s.add(c); }, remove(c) { this.s.delete(c); } } };
  const opened = [];
  const document = { getElementById: (id) => (id === 'xm-form' ? form : null) };
  const api = new Function('document', 'agOpenCat', 'xmOrders', 'xmMarks', 'let xmEditing=null;\n' + SRC + '\nreturn { xmOpen, xmOpenOrder, editing: () => xmEditing };')(document, (id) => opened.push(id), orders, marks);
  return { api, form, opened };
}
const ORD = [{ id: 'web-pi_3Abc', name: 'Pat Example', phone: '630-555-0100', eventTimeValue: '10:00' }];
let R = run(ORD, { xAdd1: { name: 'Phone Order', time: '10:15', kind: 'Pickup', temp: 'hot', note: '' } });
R.api.xmOpen('web-pi_3Abc');
ok('a catering row\'s card has "Open Pat’s order"', /📄 Open Pat’s order<\/button>/.test(R.form.innerHTML), R.form.innerHTML.slice(0, 300));
// (12/23 backend sweep F1: the id rides in data-id and the click reads it back — never inside the onclick)
const btn = R.form.innerHTML.match(/data-id="([^"]*)" onclick="xmOpenOrder\(this\.getAttribute\('data-id'\)\)"/);
ok('…which opens THAT order', btn && btn[1] === 'web-pi_3Abc', btn);
ok('…and the card markup still balances (every <div> closed)', (R.form.innerHTML.match(/<div\b/g) || []).length === (R.form.innerHTML.match(/<\/div>/g) || []).length);
R.api.xmOpenOrder('web-pi_3Abc');
ok('tapping it closes the card and hands the id to the Catering tab (agOpenCat)', R.opened.length === 1 && R.opened[0] === 'web-pi_3Abc' && !R.form.classList.s.has('open') && R.form.innerHTML === '' && R.api.editing() === null, R.opened);
R = run(ORD, { xAdd1: { name: 'Phone Order', time: '10:15', kind: 'Pickup', temp: 'hot', note: '' } });
R.api.xmOpen('xAdd1');
ok('a hand-added row (phone / ezCater) has no order → no button', !/xmOpenOrder/.test(R.form.innerHTML) && /xf-name/.test(R.form.innerHTML));
ok('agOpenCat is the dashboard\'s open-an-order hand-off (Catering tab + ctOpenOrder, retried until acked)', /function agOpenCat\(id\)\{[\s\S]{0,400}switchTab\(4\);[\s\S]{0,300}postMessage\(\{ctOpenOrder:sid\}/.test(page));
console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
