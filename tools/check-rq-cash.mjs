// Dashboard → Upcoming Orders: an order paid in CASH on the staff form (Vinny 12/22, via Jarvis: "Cash" next to the card
// payment on catering-internal.html; the server stamps cash {cents,by,at} and records every give-back / collect after
// it in cashChanges — angelis-app cash-pay.js). Here it must read as paid, say it was cash, and never be "ticked paid"
// a second time by hand. All of it given back = not paid in cash any more. Anything that won't read = no cash.
// RUNS the real rqItems / readyCardHTML / rqTogglePaid / rqCashHeld out of index.html against made-up orders and a fake
// server (made-up names and amounts only).
//     node tools/check-rq-cash.mjs
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 600))); };
// 12/23 backend sweep F1: the PAID chip carries the order id in data-id, read back by the click — never inside the onclick
const TOG = (id) => 'data-id="' + id + '" onclick="rqTogglePaid(this.getAttribute(\'data-id\'))"';
const brace = (from) => { const i = src.indexOf(from); if (i < 0) return ''; let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); } } return ''; };
const fa = src.indexOf("let rqFilter='all';"), b = src.indexOf('function agendaCardHTML(){');
ok('(the Upcoming Orders block and esc() are where this check expects them)', fa > 0 && b > fa && !!brace('function esc(s){'));

const T = '2026-12-21', D = '2026-12-23';
const CASH = (cents, extra = {}) => ({ cash: { at: '2026-12-21T18:00:00.000Z', by: 'Test Staff', via: 'sync', cents, ...extra } });
const ORDERS = () => [
  { id: 'c1', name: 'Cash Carl', eventDateRaw: D, serviceType: 'Pickup', total: '$556.30', printed: true, ...CASH(60630) },
  { id: 'c2', name: 'Back Bea', eventDateRaw: D, serviceType: 'Pickup', printed: true, ...CASH(60630), cashChanges: [{ id: 'cash_a', kind: 'refund', cents: -60630 }] },
  { id: 'c3', name: 'Part Pia', eventDateRaw: D, serviceType: 'Pickup', printed: true, ...CASH(60630), cashChanges: [{ id: 'cash_b', kind: 'refund', cents: -7630 }] },
  { id: 'c4', name: 'Again Al', eventDateRaw: D, serviceType: 'Delivery', isDelivery: true, printed: true, ...CASH(60630),
    cashChanges: [{ id: 'cash_c', kind: 'refund', cents: -60630 }, { id: 'cash_d', kind: 'adjustment', cents: 53000 }] },
  { id: 'c5', name: 'Text Tess', eventDateRaw: D, serviceType: 'Pickup', printed: true, ...CASH('606.30') },
  { id: 'c6', name: 'Odd Otto', eventDateRaw: D, serviceType: 'Pickup', printed: true, ...CASH(60630), cashChanges: [{ id: 'cash_e', kind: 'refund', cents: null }] },
  { id: 'c7', name: 'Map Mo', eventDateRaw: D, serviceType: 'Pickup', printed: true, ...CASH(60630), cashChanges: { cents: -60630 } },
  { id: 'c8', name: 'Both Bo', eventDateRaw: D, serviceType: 'Pickup', printed: true, paidManual: true, paidManualAt: '2026-12-20T12:00:00.000Z', ...CASH(60630) },
  { id: 'c9', name: 'Card Cy', eventDateRaw: D, serviceType: 'Pickup', printed: true, transactionId: 'pi_TEST9' },
  { id: 'c10', name: 'Hand Hal', eventDateRaw: D, serviceType: 'Pickup', printed: true, paidManual: true },
  { id: 'c11', name: 'None Nia', eventDateRaw: D, serviceType: 'Pickup', printed: true },
  { id: 'c12', name: 'Unprinted Uma', eventDateRaw: D, serviceType: 'Pickup', ...CASH(60630) },
  { id: 'c13', name: 'Zero Zed', eventDateRaw: D, serviceType: 'Pickup', printed: true, ...CASH(0) },
  { id: 'c14', name: 'Odd By', eventDateRaw: D, serviceType: 'Pickup', printed: true, ...CASH(60630, { by: '<b>x' }) },
  { id: 'party-2', type: 'party-booking', eventDate: D, customer: { firstName: 'Party', lastName: 'Pat' }, printed: true, ...CASH(60630) },
];
const ag = { orders: ORDERS() };
const calls = [], alerts = [], asked = [];
let reply = null;
const card = { outerHTML: '' };
const doc = { activeElement: null, getElementById: (id) => (id === 'rq-card' ? card : null), querySelectorAll: () => [] };
const W = new Function('ag', 'document', 'fetch', 'setTimeout', 'agToday', 'agPretty', 'renderViewport', 'alert', 'confirm',
  "const CATERING_ORDERS_API='https://order.example.test/api/orders';const DASH='dash';let activeTab='dash';" +
  "function ordersReadHeaders(){return {'x-sync-token':'made-up-key'}}\n" + brace('function esc(s){') + '\n' + src.slice(fa, b) +
  '\nreturn {rqItems,readyCardHTML,rqTogglePaid,rqSetFilter,rqCashHeld};')(
  ag, doc, (url, init) => { calls.push({ url, init }); return reply ? reply(url, init) : Promise.reject(new Error('no server')); },
  () => 0, () => T, (d) => d, () => {}, (m) => alerts.push(m), (m) => { asked.push(m); return true; });
const flush = () => new Promise((r) => setImmediate(r));
// One row's money chip, read the way a person reads it.
const chip = (h, id) => { const row = h.split('<div class="rq-row').find((r) => r.includes(TOG(id))) || '';
  const m = row.match(/<span class="rq-chip rq-tap (ok|no)" data-id="[^"]*" onclick="rqTogglePaid\(this\.getAttribute\('data-id'\)\)"\s*title="([^"]*)">💵 ([^<]*)<\/span>/);
  return m ? { cls: m[1], title: m[2], label: m[3] } : null; };
// A card that throws takes the whole Dashboard card down: caught here so it FAILS (by assertion), never crashes the check.
const safe = (f, dflt) => { try { return f(); } catch (e) { return dflt(e); } };
const h = safe(() => W.readyCardHTML(), (e) => 'THREW: ' + e.message);
const L = (id) => chip(h, id)?.label;
ok('⛔ the card draws with every odd cash record in the list (it never throws)', !/^THREW/.test(h), h.slice(0, 200));

// 1. what the chip says
ok('paid in cash on the form → a green “PAID CASH” chip, its tooltip saying where', JSON.stringify(chip(h, 'c1')) === JSON.stringify({ cls: 'ok', title: 'Paid in cash on the staff form', label: 'PAID CASH' }), chip(h, 'c1'));
ok('⛔ all of it given back → not paid any more: the red “NO PAYMENT” chip, offering to mark it as before', JSON.stringify(chip(h, 'c2')) === JSON.stringify({ cls: 'no', title: 'Click to mark the payment as taken', label: 'NO PAYMENT' }), chip(h, 'c2'));
ok('part of it given back → still paid in cash', L('c3') === 'PAID CASH' && chip(h, 'c3')?.cls === 'ok');
ok('all given back, then collected again → paid in cash', L('c4') === 'PAID CASH');
ok('⛔ cash that won’t read is no cash — never a guess: cents as text, a change with no cents, changes that aren’t a list, nothing held',
  ['c5', 'c6', 'c7', 'c13'].every((id) => L(id) === 'NO PAYMENT' && chip(h, id)?.cls === 'no'), ['c5', 'c6', 'c7', 'c13'].map(L));
ok('ticked paid by hand AND paid in cash → it says cash (what actually happened), not “PAID ✓”', L('c8') === 'PAID CASH');
ok('everything else exactly as before: Stripe “PAID”, by hand “PAID ✓”, nothing “NO PAYMENT”', L('c9') === 'PAID' && L('c10') === 'PAID ✓' && L('c11') === 'NO PAYMENT'
  && chip(h, 'c9')?.title === 'Click to undo' && chip(h, 'c10')?.title === 'Click to undo', [L('c9'), L('c10'), L('c11')]);
ok('⛔ never on a party (the server refuses cash on one): a party carrying a cash record still says “NO DEPOSIT”', L('party-2') === 'NO DEPOSIT', chip(h, 'party-2'));
ok('who took the cash never reaches the card’s HTML (it can hold anything)', !/Test Staff|<b>x/.test(h));
// what the rows carry
const rows = safe(() => W.rqItems(), () => []), R = (id) => rows.find((r) => r.id === id) || {};
ok('rqItems: paid + cashPaid on a cash order, never paidByHand; cashPaid false everywhere it shouldn’t be',
  R('c1').paid === true && R('c1').cashPaid === true && R('c1').paidByHand === false && R('c8').paidByHand === false
    && ['c2', 'c5', 'c6', 'c7', 'c9', 'c10', 'c11', 'c13', 'party-2'].every((id) => R(id).cashPaid === false), rows.map((r) => [r.id, r.paid, r.cashPaid, r.paidByHand]));
ok('what it holds: cents + every change after it, 0 when anything won’t read', safe(() => JSON.stringify(['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c13', 'c11'].map((id) => W.rqCashHeld(ag.orders.find((o) => o.id === id))))
  === JSON.stringify([60630, 0, 53000, 53000, 0, 0, 0, 0, 0]) && W.rqCashHeld(null) === 0 && W.rqCashHeld({ cash: true }) === 0, () => false));

// 2. "Needs attention"
safe(() => W.rqSetFilter('todo'), () => 0);
const todo = safe(() => W.readyCardHTML(), (e) => 'THREW: ' + e.message);
ok('“Needs attention”: a printed cash order is done (not listed); an unprinted one still is; all given back still is',
  !todo.includes(TOG('c1')) && todo.includes(TOG('c12')) && todo.includes(TOG('c2')) && !todo.includes(TOG('c3')));
safe(() => W.rqSetFilter('all'), () => 0);

// 3. clicking the chip
const click = async (id) => { try { await W.rqTogglePaid(id); } catch (e) { alerts.push('THREW: ' + e.message); } await flush(); };
await click('c1');
ok('⛔ clicking PAID CASH: says it was cash on the staff form and who took it, how to undo it there — asks nothing, sends nothing',
  calls.length === 0 && asked.length === 0 && alerts.length === 1 && /^This one was paid in cash on the staff form \(Test Staff took it\)\./.test(alerts[0]) && /untick Cash/.test(alerts[0]), { calls: calls.length, asked, alerts });
await click('c8');
ok('⛔ …the same on one also ticked by hand: no write, the hand tick left as it is', calls.length === 0 && asked.length === 0 && alerts.length === 2 && ag.orders.find((o) => o.id === 'c8').paidManual === true, { calls: calls.length, alerts });
reply = () => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ success: true }) });
await click('c2');
ok('all of it given back: the ordinary flow — “Mark this order as paid?”, then the one write {_id, paidManual, paidManualAt}',
  asked.length === 1 && /^Mark this order as paid\?/.test(asked[0]) && calls.length === 1 && JSON.stringify(Object.keys(JSON.parse(calls[0].init.body))) === '["_id","paidManual","paidManualAt"]'
    && JSON.parse(calls[0].init.body).paidManual === true, { asked, n: calls.length });
await click('c9');
ok('a Stripe order: the Stripe message, as before', alerts[2] === 'This one was paid through Stripe — that can\'t be un-ticked here.' && calls.length === 1, alerts[2]);

console.log(bad ? `\n${bad} FAILED` : '\nall rq-cash checks passed');
process.exit(bad ? 1 : 0);
