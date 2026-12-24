// Dashboard: an order that isn't the shape the page expects must not take the Dashboard down (12/23 Watch Tower sweep,
// board wt-watchtower-xss part A). A website order is a stranger's JSON: a number, a list or an object can sit where a
// name, a time or a total goes. esc() did (s||'').replace — a number there threw, and dashboardHTML threw with it:
// the whole Dashboard blank on every device, from one order anyone can send. Tomorrow is Christmas Eve.
// RUNS the real esc, the Upcoming Orders and Coming Up cards (with a row opened) and dashboardHTML out of index.html,
// against made-up orders whose every text field is something other than text. Made-up names and numbers only.
//     node tools/check-dash-nonstring.mjs
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 500))); };
const brace = (from) => { const i = src.indexOf(from); if (i < 0) return ''; let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); } } return ''; };
const safe = (f) => { try { return { v: f() }; } catch (e) { return { err: String(e && e.message || e) }; } };
const a = src.indexOf('let ag={orders:null'), b = src.indexOf('let agOpenTimer=null;');
ok('(the Dashboard order cards, esc() and dashboardHTML are where this check expects them)', a > 0 && b > a && !!brace('function esc(s){') && !!brace('function dashboardHTML(){'));

const T = '2026-12-21', D = '2026-12-23';
const ORDERS = [
  { id: 'n1', name: 12345, eventDateRaw: D, eventTime: 5, serviceType: 7, guests: 40, total: 556.3, phone: 7085550100, address: { street: 'Test St' },
    specialInstructions: ['no nuts'], isDelivery: true, printed: true },
  { id: 'n2', name: ['Test', 'Guest'], eventDateRaw: D, eventTime: { h: 5 }, serviceType: { kind: 'Delivery' }, guests: true, total: { cents: 100 } },
  { id: 'n3', name: { first: 'Test' }, eventDateRaw: D, eventTime: ['11:00 AM'], serviceType: ['Pickup'], total: ['$1'] },
  { id: 'n4', name: true, eventDateRaw: D, eventTime: 1145, serviceType: 0, total: 0 },
  { id: 'party-n5', type: 'party-booking', eventDate: D, timeSlot: 3, customer: { firstName: 5, lastName: { x: 1 }, phone: 7085550100 }, room: 2, packageName: 1,
    occasion: 4, guestCount: '40', estimatedTotal: 100 },
  { id: 'party-n6', type: 'party-booking', eventDate: D, timeSlot: ['evening'], startTime: 0, customer: [], room: { r: 1 }, occasion: ['x'] },
  { id: 'ok1', name: 'Test <b>Guest</b>', eventDateRaw: D, eventTime: '11:30 AM', serviceType: 'Delivery', guests: '20', total: '$100.00', printed: true },
];
const card = { outerHTML: '' };
const doc = { activeElement: null, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] };
let W = null;
const built = safe(() => {
  W = new Function('document', 'fetch', 'setTimeout', 'setInterval', 'localStorage', 'renderViewport', 'alert', 'confirm',
    "const CATERING_ORDERS_API='https://order.example.test/api/orders';const DASH='dash';let activeTab='dash';" +
    "function ordersReadHeaders(){return {'x-sync-token':'made-up-key'}}\n" + brace('function esc(s){') + '\n' + src.slice(a, b) +
    "\nagToday=()=>'" + T + "';agPretty=(d)=>d;" +
    '\nreturn {ag,esc,agItems,rqItems,readyCardHTML,agendaCardHTML,setOpen:(id)=>{agOpen[id]=true}};')(
    doc, () => Promise.reject(new Error('no server')), () => 0, () => 0, { getItem: () => null, setItem() {} }, () => {}, () => {}, () => true);
  return true;
});
ok('(setup) the real Dashboard order code loads', built.v === true, built.err);

console.log('1. esc()');
if (W) {
  const r = safe(() => [W.esc(12345), W.esc(5.5), W.esc(['a', 'b']), W.esc({}), W.esc(true), W.esc(0), W.esc(false), W.esc(null), W.esc(undefined), W.esc(''), W.esc('<a href="x">&</a>')]);
  ok('⭐ a number, a list, an object or true is shown as text — never a throw', !!r.v && r.v[0] === '12345' && r.v[1] === '5.5' && r.v[2] === 'a,b' && r.v[3] === '[object Object]' && r.v[4] === 'true', r.err || r.v);
  ok('…0, false, null and undefined stay blank, exactly as before (|| not ??)', !!r.v && r.v.slice(5, 10).every((x) => x === ''), r.v && r.v.slice(5, 10));
  ok('…and text is escaped as before: & < > "', !!r.v && r.v[10] === '&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;', r.v && r.v[10]);
}

console.log('\n2. the two order cards, with orders that are not the expected shape');
if (W) {
  W.ag.orders = ORDERS; W.ag.at = 1;
  const rq = safe(() => W.readyCardHTML());
  ok('⭐ Upcoming Orders draws (it threw on a number for a name)', typeof rq.v === 'string' && rq.v.includes('id="rq-card"'), rq.err);
  const rows = (rq.v || '').split('<div class="rq-row').slice(1);
  ok('…every order is a row', rows.length === 7, rows.length);
  ok('…the number shows as the name, and the time and total as text', /🍝 12345<\/span>/.test(rq.v || '') && /<span class="rq-sub">5 · 7 · 40 guests · 556\.3<\/span>/.test(rq.v || ''),
    rows.find((r) => r.includes('12345')));
  ok('…a real order still shows exactly as before (escaped)', /🍝 Test &lt;b&gt;Guest&lt;\/b&gt;<\/span>/.test(rq.v || '') && /<span class="rq-sub">11:30 AM · Delivery · 20 guests · \$100\.00<\/span>/.test(rq.v || ''));
  for (const id of ['n1', 'n2', 'party-n5', 'party-n6', 'ok1']) W.setOpen(id);
  const agc = safe(() => W.agendaCardHTML());
  ok('⭐ Coming Up draws, with the odd orders opened (a number for a time threw in the sort; a number for a party time slot threw)', typeof agc.v === 'string' && agc.v.includes('id="ag-card"'), agc.err);
  const items = (agc.v || '').split('<div class="ag-item').slice(1);
  ok('…every order is on it', items.length === 7, items.length);
  ok('…a party\'s numeric time slot shows as text', items.some((x) => x.includes('data-id="party-n5"') && /<span class="ag-time">3<\/span>/.test(x)), items.find((x) => x.includes('party-n5')));
  ok('…the opened details show the odd fields as text (phone, address, notes)', /<span>Phone<\/span><b>7085550100<\/b>/.test(agc.v || '') && /<span>Notes<\/span><b>no nuts<\/b>/.test(agc.v || ''));
  const order = safe(() => W.agItems().filter((x) => x.date === D).map((x) => x.id));
  ok('…and the day still sorts by time: the one readable time (11:30 AM) after the unreadable ones, which sort first as before', !!order.v && order.v.length === 7 && order.v[6] === 'ok1', order.err || order.v);
}

console.log('\n3. one card that cannot be drawn never blanks the Dashboard');
// HOST = false: the owner's Dashboard, as this section covered before 12/24. Host mode's extra row (Online Orders + Busy)
// goes through the same dashCard, and check-host-online pins it, a record that won't read included.
{ const fn = brace('function dashCard(');
  const dh = brace('function dashboardHTML(){');
  const r = safe(() => new Function('cfg', 'setTimeout', 'startDashboardClock', 'agendaEnsure', 'readyCardHTML', 'agendaCardHTML', 'console', 'HOST',
    (fn || '') + '\n' + dh + '\nreturn dashboardHTML();')(
    { panels: [] }, () => 0, () => {}, () => {}, () => { throw new TypeError('s.replace is not a function'); }, () => '<div class="dash-card" id="ag-card">fine</div>', { error() {} }, false));
  ok('⭐ a card that throws: the Dashboard still draws — the clock, the other card, and a note where the broken one was',
    typeof r.v === 'string' && r.v.includes('id="dash-clock-time"') && r.v.includes('<div class="dash-card" id="ag-card">fine</div>') && /id="rq-card"[\s\S]*couldn’t be drawn/.test(r.v), r.err || (r.v || '').slice(0, 200));
  const r2 = safe(() => new Function('cfg', 'setTimeout', 'startDashboardClock', 'agendaEnsure', 'readyCardHTML', 'agendaCardHTML', 'console', 'HOST',
    (fn || '') + '\n' + dh + '\nreturn dashboardHTML();')(
    { panels: [] }, () => 0, () => {}, () => {}, () => '<div class="dash-card" id="rq-card">fine</div>', () => { throw new Error('x'); }, { error() {} }, false));
  ok('…the same for Coming Up (the note keeps the card\'s id, so the next redraw finds it)', typeof r2.v === 'string' && r2.v.includes('id="rq-card">fine') && /id="ag-card"[\s\S]*couldn’t be drawn/.test(r2.v), r2.err);
  const r3 = safe(() => new Function('cfg', 'setTimeout', 'startDashboardClock', 'agendaEnsure', 'readyCardHTML', 'agendaCardHTML', 'console', 'HOST',
    (fn || '') + '\n' + dh + '\nreturn dashboardHTML();')(
    { panels: [] }, () => 0, () => {}, () => {}, () => '<div id="rq-card">R</div>', () => '<div id="ag-card">A</div>', { error() {} }, false));
  ok('…and when nothing throws, the cards are exactly what they build', typeof r3.v === 'string' && r3.v.includes('<div id="rq-card">R</div>') && r3.v.includes('<div id="ag-card">A</div>') && !r3.v.includes('couldn’t be drawn'), r3.err); }
console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
