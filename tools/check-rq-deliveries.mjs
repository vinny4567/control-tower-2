// Dashboard → Upcoming Orders: a 🚚 Deliveries filter (Vinny 12/19: "give me a delivery filter on here that shows me all
// the catering deliveries"). RUNS rqItems + readyCardHTML out of index.html against made-up orders.
//     node tools/check-rq-deliveries.mjs
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x))); };
const a = src.indexOf('function rqItems(){'), b = src.indexOf('function agendaCardHTML(){');
const fa = src.indexOf("let rqFilter='all';"), fb = src.indexOf('\n', src.indexOf('function rqSetFilter(f){'));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const doc = { el: null, getElementById: (id) => (id === 'rq-card' ? doc.el : null) };
const T = '2026-12-19';
const ag = { orders: [
  { id: 'c1', name: 'Pick Up Pat', eventDateRaw: '2026-12-19', serviceType: 'Pickup', total: '$10' },
  { id: 'c2', name: 'Del Dana', eventDateRaw: '2026-12-19', serviceType: 'Delivery', isDelivery: true, total: '$20' },
  { id: 'c3', name: 'Round Ray', eventDateRaw: '2026-12-21', serviceType: 'Round Trip', isRoundTrip: true, transactionId: 'x', printed: true },
  { id: 'c4', name: 'Legacy Lou', eventDateRaw: '2026-12-22', serviceType: 'delivery' },
  { id: 'c5', name: 'Past Paula', eventDateRaw: '2026-12-01', serviceType: 'Delivery', isDelivery: true },
  { id: 'c6', name: 'Cancel Cal', eventDateRaw: '2026-12-23', serviceType: 'Delivery', isDelivery: true, status: 'cancelled' },
  { id: 'party-1', type: 'party-booking', eventDate: '2026-12-20', customer: { firstName: 'Party', lastName: 'Pam' }, serviceType: 'Delivery' },
] };
const api = new Function('ag', 'esc', 'document', 'agToday', 'agPretty',
  src.slice(fa, fb) + '\n' + src.slice(a, b) + '\nreturn {rqItems,readyCardHTML,rqSetFilter,get f(){return rqFilter}};')(ag, esc, doc, () => T, (d) => d);
const items = api.rqItems();
const names = (l) => l.map((r) => r.who).join(',');
ok('Delivery, Round Trip and an old lower-case "delivery" count as deliveries', names(items.filter((r) => r.delivery)) === 'Del Dana,Round Ray,Legacy Lou', items.map((r) => [r.who, r.delivery]));
ok('a pickup is not a delivery, and a party never is', !items.find((r) => r.who === 'Pick Up Pat').delivery && !items.find((r) => r.isParty).delivery);
let h = api.readyCardHTML();
ok('the Deliveries button shows the count (3)', /onclick="rqSetFilter\('deliv'\)">🚚 Deliveries 3<\/button>/.test(h));
ok('All and Outstanding are still there', /rqSetFilter\('all'\)">All 5</.test(h) && /rqSetFilter\('todo'\)">Outstanding \d+</.test(h));
doc.el = { set outerHTML(v) { doc.html = v; } };
api.rqSetFilter('deliv');
h = doc.html;
const shown = [...h.matchAll(/class="rq-who">[^ ]+ ([^<]+)</g)].map((m) => m[1]);
ok('pressing it lists only the catering deliveries, soonest first — past and cancelled ones left out', shown.join(',') === 'Del Dana,Round Ray,Legacy Lou', shown);
ok('its button is the one lit', /class="rq-tab on" onclick="rqSetFilter\('deliv'\)"/.test(h));
ag.orders = ag.orders.filter((o) => !/Del|Round|Legacy/.test(o.name || ''));
api.rqSetFilter('deliv');
ok('none coming up → says so in words', /No catering deliveries coming up\./.test(doc.html) && /🚚 Deliveries 0</.test(doc.html));
api.rqSetFilter('all');
ok('All still shows everything upcoming', /Pick Up Pat/.test(doc.html) && /Party Pam/.test(doc.html));
console.log(bad ? `\n${bad} FAILED` : '\nall rq-deliveries checks passed');
process.exit(bad ? 1 : 0);
