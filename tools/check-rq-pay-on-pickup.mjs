// Dashboard → Upcoming Orders: an order marked "Pay on pickup" on the staff form (Vinny 12/22: "give me a pay on pickup
// button that marks it when people type up an order"; angelis-app pay-on-pickup.js). Nothing is charged; the whole total
// with tax is collected at the host stand. Here it must read as owing — with the SERVER's figure for what it owes
// (payOnPickup.dueCents, worked out when the order list is read; never added up here) — and not as a missing payment.
// Paid any other way wins. A mark that won't read is no mark.
// RUNS the real rqItems / readyCardHTML / rqTogglePaid / rqPayOnPickup out of index.html against made-up orders and a fake
// server (made-up names and amounts only).
//     node tools/check-rq-pay-on-pickup.mjs
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 600))); };
// 12/23 backend sweep F1: the PAID chip carries the order id in data-id, read back by the click — never inside the onclick
const TOG = (id) => 'data-id="' + id + '" onclick="rqTogglePaid(this.getAttribute(\'data-id\'))"';
const brace = (from) => { const i = src.indexOf(from); if (i < 0) return ''; let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); } } return ''; };
const fa = src.indexOf("let rqFilter='all';"), b = src.indexOf('function agendaCardHTML(){');
ok('(the Upcoming Orders block and esc() are where this check expects them)', fa > 0 && b > fa && !!brace('function esc(s){'));

const T = '2026-12-21', D = '2026-12-23', SOON = '2026-12-22', FAR = '2027-02-20';
const MARK = (dueCents, x = {}) => ({ payOnPickup: { at: '2026-12-21T18:00:00.000Z', via: 'tower:made-up-user', dueCents, ...x } });
const ORDERS = () => [
  { id: 'p1', name: 'Owes Olive', eventDateRaw: D, serviceType: 'Pickup', total: '$556.30', printed: true, ...MARK(60630) },
  { id: 'p2', name: 'Unprinted Ursa', eventDateRaw: SOON, serviceType: 'Pickup', ...MARK(60630) },
  { id: 'p3', name: 'Paid Pete', eventDateRaw: D, serviceType: 'Pickup', printed: true, paidManual: true, ...MARK(0, { dueWhy: 'paid' }) },
  { id: 'p4', name: 'Cash Cora', eventDateRaw: D, serviceType: 'Pickup', printed: true, cash: { at: '2026-12-21T19:00:00.000Z', by: 'Test Staff', cents: 60630 }, ...MARK(0, { dueWhy: 'paid' }) },
  { id: 'p5', name: 'Unknown Una', eventDateRaw: D, serviceType: 'Pickup', printed: true, ...MARK(null, { dueWhy: 'the saved total isn’t its subtotal + tip' }) },
  { id: 'p6', name: 'Zero Zoe', eventDateRaw: D, serviceType: 'Pickup', printed: true, ...MARK(0, { dueWhy: 'paid' }) },
  { id: 'p7', name: 'Text Ted', eventDateRaw: D, serviceType: 'Pickup', printed: true, payOnPickup: 'yes' },
  { id: 'p8', name: 'List Lu', eventDateRaw: D, serviceType: 'Pickup', printed: true, payOnPickup: [{ dueCents: 60630 }] },
  { id: 'p9', name: 'True Tia', eventDateRaw: D, serviceType: 'Pickup', printed: true, payOnPickup: true },
  { id: 'p10', name: 'Odd Amount', eventDateRaw: D, serviceType: 'Pickup', printed: true, ...MARK('606.30') },
  { id: 'p11', name: 'Card Cal', eventDateRaw: D, serviceType: 'Pickup', printed: true, transactionId: 'pi_TEST11', ...MARK(0, { dueWhy: 'paid' }) },
  { id: 'p12', name: 'Far Fay', eventDateRaw: FAR, serviceType: 'Pickup', printed: true, ...MARK(12345) },
  // ticked PAID on the Watch Tower a moment ago: the list read before it still says it owes (the next read says 0)
  { id: 'p13', name: 'Ticked Tom', eventDateRaw: D, serviceType: 'Pickup', printed: true, paidManual: true, ...MARK(60630) },
  { id: 'p14', name: 'Minus Mia', eventDateRaw: D, serviceType: 'Pickup', printed: true, ...MARK(-500) },
  { id: 'n1', name: 'None Nia', eventDateRaw: D, serviceType: 'Pickup', printed: true },
  { id: 'party-3', type: 'party-booking', eventDate: D, customer: { firstName: 'Party', lastName: 'Pat' }, printed: true, ...MARK(60630) },
];
const ag = { orders: ORDERS() };
const calls = [], alerts = [], asked = [];
let reply = null;
const card = { outerHTML: '' };
const doc = { activeElement: null, getElementById: (id) => (id === 'rq-card' ? card : null), querySelectorAll: () => [] };
const W = new Function('ag', 'document', 'fetch', 'setTimeout', 'agToday', 'agPretty', 'renderViewport', 'alert', 'confirm',
  "const CATERING_ORDERS_API='https://order.example.test/api/orders';const DASH='dash';let activeTab='dash';" +
  "function ordersReadHeaders(){return {'x-sync-token':'made-up-key'}}\n" + brace('function esc(s){') + '\n' + src.slice(fa, b) +
  '\nreturn {rqItems,readyCardHTML,rqTogglePaid,rqSetFilter,rqPayOnPickup:typeof rqPayOnPickup===\'function\'?rqPayOnPickup:null};')(
  ag, doc, (url, init) => { calls.push({ url, init }); return reply ? reply(url, init) : Promise.reject(new Error('no server')); },
  () => 0, () => T, (d) => d, () => {}, (m) => alerts.push(m), (m) => { asked.push(m); return true; });
const flush = () => new Promise((r) => setImmediate(r));
// One row, read the way a person reads it: its money chip and whether the row is flagged.
const rowOf = (h, id) => h.split('<div class="rq-row').find((r) => r.includes(TOG(id))) || '';
const chip = (h, id) => { const m = rowOf(h, id).match(/<span class="rq-chip rq-tap (ok|no|later)" data-id="[^"]*" onclick="rqTogglePaid\(this\.getAttribute\('data-id'\)\)"\s*title="([^"]*)">💵 ([^<]*)<\/span>/);
  return m ? { cls: m[1], title: m[2], label: m[3] } : null; };
const flagged = (h, id) => { const r = rowOf(h, id); return /^ rq-urgent"/.test(r) ? 'urgent' : /^ rq-warn"/.test(r) ? 'warn' : /^ "/.test(r) ? 'none' : '?'; };
const safe = (f, dflt) => { try { return f(); } catch (e) { return dflt(e); } };
const h = safe(() => W.readyCardHTML(), (e) => 'THREW: ' + e.message);
const L = (id) => chip(h, id)?.label;
const LATER = { cls: 'later', title: 'Pay on pickup — collected at the host stand. Click once the payment is taken' };
ok('⛔ the card draws with every odd mark in the list (it never throws)', !/^THREW/.test(h), h.slice(0, 200));

// 1. what the chip says
ok('marked, owing: an amber “PAY ON PICKUP $606.30” chip — the server’s figure — saying where it is collected', JSON.stringify(chip(h, 'p1')) === JSON.stringify({ ...LATER, label: 'PAY ON PICKUP $606.30' }), chip(h, 'p1'));
ok('…the server can’t price it: the chip without an amount — never a made-up figure, never $0', JSON.stringify(chip(h, 'p5')) === JSON.stringify({ ...LATER, label: 'PAY ON PICKUP' }), chip(h, 'p5'));
ok('⛔ paid since (ticked PAID / in cash / by card): the paid chip, as before — never PAY ON PICKUP on a paid order', L('p3') === 'PAID ✓' && L('p4') === 'PAID CASH' && L('p11') === 'PAID'
  && ['p3', 'p4', 'p11'].every((id) => chip(h, id)?.cls === 'ok'), ['p3', 'p4', 'p11'].map(L));
ok('the server says it owes nothing and nothing here says how it was paid: not a pickup chip (no “$0 owed”) — the plain NO PAYMENT', JSON.stringify(chip(h, 'p6')) === JSON.stringify({ cls: 'no', title: 'Click to mark the payment as taken', label: 'NO PAYMENT' }), chip(h, 'p6'));
ok('⛔ a mark that won’t read is no mark: text, a list, true → NO PAYMENT', ['p7', 'p8', 'p9'].every((id) => L(id) === 'NO PAYMENT' && chip(h, id)?.cls === 'no'), ['p7', 'p8', 'p9'].map(L));
ok('…an amount that isn’t whole cents (text) is never shown: the chip without one', L('p10') === 'PAY ON PICKUP' && chip(h, 'p10')?.cls === 'later', chip(h, 'p10'));
ok('⛔ paid by hand while the list still says it owes (the Watch Tower’s own tick, before the next read): PAID ✓ — and the row carries no amount owed',
  L('p13') === 'PAID ✓' && chip(h, 'p13')?.cls === 'ok' && safe(() => { const r = W.rqItems().find((x) => x.id === 'p13') || {}; return r.payLater === false && r.owesCents === null; }, () => false), chip(h, 'p13'));
ok('…an amount below zero is never shown (the chip without one)', L('p14') === 'PAY ON PICKUP' && chip(h, 'p14')?.cls === 'later', chip(h, 'p14'));
ok('⛔ never on a party (the server refuses the mark on one): a party carrying a mark still says “NO DEPOSIT”', L('party-3') === 'NO DEPOSIT', chip(h, 'party-3'));
ok('everything else exactly as before', L('n1') === 'NO PAYMENT' && chip(h, 'n1')?.cls === 'no');
ok('who marked it (the credential) never reaches the card’s HTML', !/made-up-user|tower:/.test(h));
const rows = safe(() => W.rqItems(), () => []), R = (id) => rows.find((r) => r.id === id) || {};
ok('rqItems: payLater + owesCents on an owing mark only — false / null on paid, parties, odd marks and plain orders',
  R('p1').payLater === true && R('p1').owesCents === 60630 && R('p1').paid === false && R('p5').payLater === true && R('p5').owesCents === null && R('p10').owesCents === null
    && ['p3', 'p4', 'p6', 'p7', 'p8', 'p9', 'p11', 'n1', 'party-3'].every((id) => R(id).payLater === false && R(id).owesCents === null), rows.map((r) => [r.id, r.payLater, r.owesCents]));
ok('rqPayOnPickup: the mark when it reads and still owes; null for none, a non-object, a list, or owing nothing',
  safe(() => W.rqPayOnPickup(ag.orders[0]) === ag.orders[0].payOnPickup && [null, {}, { payOnPickup: 'yes' }, { payOnPickup: [] }, { payOnPickup: true }, { payOnPickup: { dueCents: 0 } }].every((o) => W.rqPayOnPickup(o) === null)
    && W.rqPayOnPickup({ payOnPickup: { dueCents: null } }) !== null, () => false));

// the amber chip is readable on both themes (WCAG AA for small bold text: 4.5 against the card)
const css = (sel) => { const m = src.match(new RegExp('\\n\\s*' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{([^}]*)\\}')); return m ? m[1] : ''; };
const hex = (rule) => { const m = /(?:^|;)color:#([0-9a-f]{6})/i.exec(rule); return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : null; };
const lum = (c) => 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2]), ch = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const contrast = (a, b) => { if (!a || !b) return 0; const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const darkCard = [0x12, 0x16, 0x1f], lightCard = [255, 255, 255];
ok('the PAY ON PICKUP chip reads on the dark card (≥ 4.5:1) and on the light one (body.light, ≥ 4.5:1)',
  contrast(hex(css('.rq-chip.later')), darkCard) >= 4.5 && contrast(hex(css('body.light .rq-chip.later')), lightCard) >= 4.5,
  [contrast(hex(css('.rq-chip.later')), darkCard).toFixed(2), contrast(hex(css('body.light .rq-chip.later')), lightCard).toFixed(2)]);

// 2. "Needs attention"
ok('⛔ a printed pay-on-pickup order is not flagged: its payment is arranged (no red / amber row for the money)', flagged(h, 'p1') === 'none' && flagged(h, 'p12') === 'none', [flagged(h, 'p1'), flagged(h, 'p12')]);
ok('…one not printed yet IS flagged (the ticket still has to print), like any order', flagged(h, 'p2') === 'urgent', flagged(h, 'p2'));
ok('a plain unpaid order is flagged exactly as before', flagged(h, 'n1') === 'urgent', flagged(h, 'n1'));
const head = (x) => (x.match(/<span class="rq-count[^"]*">([^<]*)<\/span>/) || [])[1];
ok('the count “need attention within a week” leaves the printed pay-on-pickup orders out: 7 = p2 (unprinted) + p6 p7 p8 p9 n1 party-3 (no payment)',
  head(h) === '7 need attention within a week', head(h));
safe(() => W.rqSetFilter('todo'), () => 0);
const todo = safe(() => W.readyCardHTML(), (e) => 'THREW: ' + e.message);
ok('“Outstanding”: printed pay-on-pickup orders are not in it; the unprinted one is; plain unpaid ones are', !todo.includes(TOG('p1')) && !todo.includes(TOG('p5'))
  && todo.includes(TOG('p2')) && todo.includes(TOG('n1')), (todo.match(/data-id="[^"]*" onclick="rqTogglePaid/g) || []));
ag.orders = [ORDERS()[0]];
const only = safe(() => W.readyCardHTML(), (e) => 'THREW: ' + e.message);
ok('…with nothing else outstanding, it says so — counting pay on pickup as arranged', only.includes('Nothing outstanding — every upcoming order is printed and paid (or set to pay on pickup).'), only.slice(-400));
ag.orders = ORDERS();
safe(() => W.rqSetFilter('all'), () => 0);

// 3. clicking the chip
const click = async (id) => { try { await W.rqTogglePaid(id); } catch (e) { alerts.push('THREW: ' + e.message); } await flush(); };
reply = () => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ success: true }) });
await click('p1');
const sent = calls[0] && JSON.parse(calls[0].init.body);
ok('clicking PAY ON PICKUP: the ordinary “Mark this order as paid?” and the one write {_id, paidManual, paidManualAt} — the mark itself is never sent',
  asked.length === 1 && /^Mark this order as paid\?/.test(asked[0]) && calls.length === 1 && JSON.stringify(Object.keys(sent || {})) === '["_id","paidManual","paidManualAt"]' && sent.paidManual === true, { asked, n: calls.length, sent });
const after = safe(() => W.readyCardHTML(), (e) => 'THREW: ' + e.message);
ok('…and the chip says PAID ✓ straight away (paid by hand wins over the mark)', chip(after, 'p1')?.label === 'PAID ✓' && chip(after, 'p1')?.cls === 'ok', chip(after, 'p1'));

console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
