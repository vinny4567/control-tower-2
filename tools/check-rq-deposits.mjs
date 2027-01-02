// Dashboard: a party's deposit, on the Upcoming Orders chip and in the Coming Up details (12/30, angelis-app's wt-party-stale-save).
//   1. ⛔ two different payments on one booking: the chip says "2 DEPOSITS" in red, and a tap says both, and to look in Stripe first;
//   2. ⛔ one payment, however it is told, is one deposit: "2 DEPOSITS" on it could get a guest's only deposit refunded;
//   3. the details go by the payment itself, never by the day it was paid: an old SAVE of the staff form cleared that day on a
//      booking the guest had paid, and a hold nobody has paid for used to carry one;
//   4. nothing here writes, and everything else about the chip is as it was;
//   5. what Stripe gave back (1/2/2027, angelis-app's wt-party-refund-events: the server writes depositRefunds on the booking): a
//      deposit given back whole is no deposit any more, one given back in part still is, and both say so, in the party log's words.
// RUNS the real rqItems / readyCardHTML / rqTogglePaid / agDetailHTML out of index.html. The bookings have the shape angelis-app's own
// server stores (its keepPartyDeposit, run on made-up guests); made-up names, references and amounts only.
//     node tools/check-rq-deposits.mjs
import { readFileSync } from 'node:fs';
process.env.TZ = 'America/Chicago';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 600))); };
const safe = (f, dflt) => { try { return f(); } catch (e) { return dflt(e); } };
const brace = (from) => { const i = src.indexOf(from); if (i < 0) return ''; let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); } } return ''; };
const fa = src.indexOf("let rqFilter='all';"), b = src.indexOf('function agendaCardHTML(){');
ok('(the Upcoming Orders block, the details and esc() are where this check expects them)', fa > 0 && b > fa && !!brace('function esc(s){') && !!brace('function agDetailHTML(it){'));

const T = '2027-01-08', D = '2027-01-20', AT1 = '2027-01-06T19:00:02.514Z', AT2 = '2027-01-06T19:01:02.721Z';
const party = (id, last, x) => ({ id: 'party-' + id, type: 'party-booking', source: 'web', status: 'confirmed', eventDate: D, startTime: '5:00 PM', room: 'private', guestCount: 30,
  customer: { firstName: 'Made-up', lastName: last }, printed: true, stripePaymentIntentId: null, stripeChargeId: null, paymentMethod: 'card', depositAmount: 0, depositPaidAt: null, ...x });
const CARD = { ref: 'pi_TestOne', amount: 200, method: 'card', paidAt: AT1 }, APPLE = { ref: 'ch_TestTwo', amount: 200, method: 'apple-pay', paidAt: AT2 };
const ONE = { stripePaymentIntentId: 'pi_TestOne', depositAmount: 200, depositPaidAt: AT1 }, TWO = { stripeChargeId: 'ch_TestTwo', paymentMethod: 'apple-pay', depositAmount: 200, depositPaidAt: AT2 };
const MID = { ref: 'pi_TestMid', amount: 200, method: 'card', paidAt: AT1 }, back = (ref, cents = 20000, at = '2027-01-07T15:00:00.000Z') => ({ ref, cents, all: cents >= 20000, at });
const ag = { orders: [
  party(1, 'One', ONE),
  party(2, 'Two', { ...TWO, deposits: [CARD, APPLE] }),
  party(3, 'Three', { ...TWO, deposits: [CARD, { ref: 'pi_TestMid', amount: 200, method: 'card', paidAt: AT1 }, APPLE] }),
  party(4, 'Same', { ...ONE, deposits: [CARD, { ...CARD, paidAt: AT2 }] }),
  party(5, 'Bare', { ...TWO, deposits: [{ ref: 'pi_TestOne', amount: null, method: null, paidAt: null }, APPLE] }),
  party(6, 'Odd', { ...ONE, deposits: 'two' }),
  party(7, 'Odd Too', { ...ONE, deposits: [null, 'x', {}, { ref: '' }, CARD] }),
  party(8, 'Odd Three', { ...ONE, deposits: { 0: CARD, 1: APPLE, length: 2 } }),
  party(9, 'Markup', { ...TWO, deposits: [{ ref: 'pi_A', amount: '1"><b>', method: 'card', paidAt: AT1 }, APPLE] }),
  party(10, 'Typed', { source: 'staff', stripePaymentIntentId: 'STAFF-1799262062728' }),
  party(11, 'Hold', { status: 'pending-deposit' }),
  party(12, 'Emptied', { stripePaymentIntentId: 'pi_TestKept' }),
  party(13, 'Old Hold', { status: 'pending-deposit', depositAmount: 200, depositPaidAt: AT1 }),
  party(14, 'Ticked', { paidManual: true, paidManualAt: AT1 }),
  party(15, 'Old Typed', { source: 'staff', stripePaymentIntentId: 'STAFF-1779900000000', depositAmount: 200, depositPaidAt: AT1 }),
  party(16, 'Waiting', { ...TWO, deposits: [CARD, APPLE], printed: false }),
  party(17, 'Apple', TWO),
  party(19, 'Untold', { ...TWO, type: undefined, deposits: [CARD, APPLE] }),
  { ...party(20, 'Other Id', { ...TWO, deposits: [CARD, APPLE] }), id: 'b20' },
  party(18, 'By Transaction', { transactionId: 'pi_TestThree' }),
  party(31, 'Back', { ...ONE, depositRefunds: [back('pi_TestOne')] }),
  party(32, 'Part', { ...ONE, depositRefunds: [back('pi_TestOne', 5050)] }),
  party(33, 'First Back', { ...TWO, deposits: [CARD, APPLE], depositRefunds: [back('pi_TestOne')] }),
  party(34, 'Newest Back', { ...TWO, deposits: [CARD, APPLE], depositRefunds: [back('ch_TestTwo')] }),
  party(35, 'Both Back', { ...TWO, deposits: [CARD, APPLE], depositRefunds: [back('pi_TestOne'), back('ch_TestTwo', 20000, '2027-01-08T15:00:00.000Z')] }),
  party(36, 'Part Of Two', { ...TWO, deposits: [CARD, APPLE], depositRefunds: [back('pi_TestOne', 2500)] }),
  party(37, 'Of Three', { ...TWO, deposits: [CARD, MID, APPLE], depositRefunds: [back('pi_TestMid')] }),
  party(38, 'Odd Back', { ...ONE, depositRefunds: 'x' }),
  party(39, 'Odd Back Too', { ...ONE, depositRefunds: [null, {}, { ref: 'pi_TestOne', cents: '<b>', all: true }, { ref: 'pi_TestOne', cents: 0, all: true }] }),
  party(40, 'No Day', { ...ONE, depositRefunds: [{ ref: 'pi_TestOne', cents: 20000, all: true }] }),
  party(41, 'Old Name', { transactionId: 'pi_TestFour', depositRefunds: [back('pi_TestFour')] }),
  party(42, 'All Sorts', { ...TWO, deposits: [CARD, MID, APPLE], depositRefunds: [back('pi_TestMid'), back('pi_TestOne', 19999), back('ch_TestTwo')] }),
  { id: 'c2', name: 'Card Dee', eventDateRaw: D, serviceType: 'Pickup', printed: true, transactionId: 'pi_TEST8', depositRefunds: [back('pi_TEST8')] },
  { id: 'c1', name: 'Card Cy', eventDateRaw: D, serviceType: 'Pickup', printed: true, transactionId: 'pi_TEST9', deposits: [CARD, APPLE] },
] };
const P = (n) => 'party-' + n, order = (id) => ag.orders.find((o) => o.id === id);
const calls = [], alerts = [], asked = [], card = { outerHTML: '' };
const W = new Function('ag', 'document', 'fetch', 'setTimeout', 'agToday', 'agPretty', 'renderViewport', 'alert', 'confirm',
  "const CATERING_ORDERS_API='https://order.example.test/api/orders';const DASH='dash';let activeTab='dash';" +
  "function ordersReadHeaders(){return {'x-sync-token':'made-up-key'}}\n" + brace('function esc(s){') + '\n' + src.slice(fa, b) + '\n' + brace('function agDetailHTML(it){') +
  '\nreturn {rqItems,readyCardHTML,rqTogglePaid,rqSetFilter,agDetailHTML};')(
  ag, { activeElement: null, getElementById: (id) => (id === 'rq-card' ? card : null), querySelectorAll: () => [] },
  async (url, init) => { calls.push({ url, init }); return { ok: true, status: 200, json: async () => ({ success: true }) }; },
  () => 0, () => T, (d) => d, () => {}, (m) => alerts.push(m), (m) => { asked.push(m); return true; });
const TOG = (id) => 'data-id="' + id + '" onclick="rqTogglePaid(this.getAttribute(\'data-id\'))"';
const h = safe(() => W.readyCardHTML(), (e) => 'THREW: ' + e.message);
const rowOf = (html, id) => html.split('<div class="rq-row').find((r) => r.includes(TOG(id))) || '';
const chip = (id) => { const m = rowOf(h, id).match(/<span class="rq-chip rq-tap (ok|no|later)" data-id="[^"]*" onclick="rqTogglePaid\(this\.getAttribute\('data-id'\)\)"\s*title="([^"]*)">💵 ([^<]*)<\/span>/); return m ? { cls: m[1], title: m[2], label: m[3] } : null; };
const details = (id) => safe(() => W.agDetailHTML({ kind: id.startsWith('party-') ? 'party' : 'cat', o: order(id) }), (e) => 'THREW: ' + e.message);
const deposit = (id) => { const m = details(id).match(/<div class="ag-dr"><span>Deposit<\/span><b>([^<]*)<\/b><\/div>/); return m ? m[1] : null; };

console.log('\n1. two payments');
const BOTH = '2 deposits paid: $200 card (Jan 6, 1:00 PM) and $200 Apple Pay (Jan 6, 1:01 PM). Check both in Stripe: if neither has been refunded yet, refund one.';
ok('⛔ the chip says "2 DEPOSITS", in red, with both payments and what to do', JSON.stringify(chip(P(2))) === JSON.stringify({ cls: 'no', title: BOTH, label: '2 DEPOSITS' }), chip(P(2)));
ok('⛔ …and so do the details', deposit(P(2)) === BOTH, deposit(P(2)));
ok('three are three, and its words fit', chip(P(3))?.label === '3 DEPOSITS' && / and \$200 card \(Jan 6, 1:00 PM\) and /.test(deposit(P(3))) && /Check them all in Stripe: if more than one has not been refunded yet, refund one\.$/.test(deposit(P(3))), deposit(P(3)));
ok('a booking known as a party only by its id, or only by its type, says it too', chip(P(19))?.label === '2 DEPOSITS' && deposit(P(19)) === BOTH && chip('b20')?.label === '2 DEPOSITS', [chip(P(19)), chip('b20')]);
ok('what isn’t on the booking is said, never made up', chip(P(5))?.label === '2 DEPOSITS' && /^2 deposits paid: amount not recorded online \(time not recorded\) and \$200 Apple Pay /.test(deposit(P(5))), deposit(P(5)));
ok('markup in one is shown, never run', chip(P(9))?.label === '2 DEPOSITS' && !h.includes('"><b>') && !details(P(9)).includes('"><b>'), chip(P(9)));

console.log('\n2. one payment is one deposit');
ok('⛔ the same reference listed twice: "DEPOSIT", and one in the details', chip(P(4))?.label === 'DEPOSIT' && chip(P(4)).cls === 'ok' && deposit(P(4)) === 'paid ✓', [chip(P(4)), deposit(P(4))]);
ok('one deposit: the chip and the details as they were', JSON.stringify(chip(P(1))) === JSON.stringify({ cls: 'ok', title: 'Click to undo', label: 'DEPOSIT' }) && deposit(P(1)) === 'paid ✓', [chip(P(1)), deposit(P(1))]);
ok('…by Apple Pay too, or under either other name a payment’s reference has', [17, 18].every((n) => chip(P(n))?.label === 'DEPOSIT' && deposit(P(n)) === 'paid ✓'), [17, 18].map((n) => [chip(P(n)), deposit(P(n))]));
ok('⛔ a list that won’t read never takes the card down, and is no second deposit', !/^THREW/.test(h) && [6, 7, 8].every((n) => chip(P(n))?.label === 'DEPOSIT' && deposit(P(n)) === 'paid ✓'), [6, 7, 8].map((n) => [chip(P(n)), deposit(P(n))]));
ok('a catering order has no such thing: "PAID", and no Deposit line', chip('c1')?.label === 'PAID' && chip('c1').cls === 'ok' && deposit('c1') === null, [chip('c1'), deposit('c1')]);

console.log('\n3. the details go by the payment');
ok('⛔ paid online, then emptied by an old SAVE (the payment is there, the amount and day are gone): paid', deposit(P(12)) === 'paid ✓' && chip(P(12))?.label === 'DEPOSIT', deposit(P(12)));
ok('⛔ a hold nobody has paid for that carries a paid day from before: not paid', deposit(P(13)) === 'not paid' && chip(P(13))?.label === 'NO DEPOSIT', deposit(P(13)));
ok('ticked PAID here: paid, as the chip says', deposit(P(14)) === 'paid ✓' && chip(P(14))?.label === 'PAID ✓', [deposit(P(14)), chip(P(14))]);
ok('typed in by staff (a stand-in for a payment): not paid, with or without a day on it; and a plain hold too', [10, 15, 11].every((n) => deposit(P(n)) === 'not paid'), [10, 15, 11].map((n) => deposit(P(n))));
ok('…while the chip of one typed in by staff still says what it said (whether it should is Vinny’s to decide)', chip(P(10))?.label === 'DEPOSIT' && chip(P(10)).cls === 'ok' && chip(P(11))?.label === 'NO DEPOSIT', [chip(P(10)), chip(P(11))]);

console.log('\n4. nothing here writes');
const click = async (id) => { alerts.length = asked.length = calls.length = 0; try { await W.rqTogglePaid(id); } catch (e) { alerts.push('THREW: ' + e.message); } return { alerts: [...alerts], asked: asked.length, sent: calls.map((c) => JSON.parse(c.init.body)) }; };
let r = await click(P(2)); ok('⛔ a tap on "2 DEPOSITS" says the same words; it asks nothing and sends nothing', r.alerts.length === 1 && r.alerts[0] === BOTH && r.asked === 0 && r.sent.length === 0, r);
r = await click(P(1)); ok('a tap on "DEPOSIT": the Stripe message, as before', r.alerts.length === 1 && /^This one was paid through Stripe/.test(r.alerts[0]) && r.sent.length === 0, r);
r = await click('c1'); ok('…and on a catering order, whatever it carries', r.alerts.length === 1 && /^This one was paid through Stripe/.test(r.alerts[0]) && r.sent.length === 0, r);
r = await click(P(11)); ok('a tap on "NO DEPOSIT": asks, then sends the PAID tick and nothing else, as before', r.asked === 1 && r.alerts.length === 0 && r.sent.length === 1 && JSON.stringify(Object.keys(r.sent[0])) === '["_id","paidManual","paidManualAt"]' && r.sent[0]._id === P(11) && r.sent[0].paidManual === true, r);
safe(() => W.rqSetFilter('todo'), () => 0); const todo = safe(() => W.readyCardHTML(), (e) => 'THREW: ' + e.message);
ok('"Outstanding" is as it was: a printed party with two deposits is not in it (nothing here could take it out again), one not printed is', !todo.includes(TOG(P(2))) && todo.includes(TOG(P(16))) && todo.includes(TOG(P(13))), todo.length);


console.log('\n5. what Stripe gave back');
const says = (n, cls, label, title, detail) => [JSON.stringify(chip(P(n))) === JSON.stringify({ cls, title, label }) && deposit(P(n)) === detail, [chip(P(n)), deposit(P(n))]];
ok('⛔ all of it: “REFUNDED” in red, what and when, and the details say it', ...says(31, 'no', 'REFUNDED', 'Deposit refunded: $200 (seen Jan 7)', 'refunded: $200 (seen Jan 7)'));
ok('⛔ a part of it: still a deposit, and both say how much was given back', ...says(32, 'ok', 'DEPOSIT', 'Deposit paid, $50.50 of it refunded (seen Jan 7)', 'paid, $50.50 of it refunded (seen Jan 7)'));
ok('⛔ one of two: one deposit, no “2 DEPOSITS” any more, and the other one said', ...says(33, 'ok', 'DEPOSIT', 'Deposit paid. Another $200 was refunded (seen Jan 7)', 'paid. Another $200 was refunded (seen Jan 7)'));
ok('⛔ …the same when it was the newest, whose reference is the booking’s own', ...says(34, 'ok', 'DEPOSIT', 'Deposit paid. Another $200 was refunded (seen Jan 7)', 'paid. Another $200 was refunded (seen Jan 7)'));
ok('⛔ both of two: “REFUNDED”', ...says(35, 'no', 'REFUNDED', 'Deposit refunded: $200 (seen Jan 7) and $200 (seen Jan 8)', 'refunded: $200 (seen Jan 7) and $200 (seen Jan 8)'));
const PART2 = BOTH.replace('. Check', ', $25 of one refunded (seen Jan 7). Check'), OF3 = BOTH.replace('. Check', '. Another $200 was refunded (seen Jan 7). Check');
ok('a part of one of two: still two, and it says so', ...says(36, 'no', '2 DEPOSITS', PART2, PART2));
ok('one of three: two', ...says(37, 'no', '2 DEPOSITS', OF3, OF3));
ok('two of three, and the third but for a cent: one deposit, and every one of them said', ...says(42, 'ok', 'DEPOSIT', 'Deposit paid, $199.99 of it refunded (seen Jan 7). Another $200 was refunded (seen Jan 7). Another $200 was refunded (seen Jan 7)', 'paid, $199.99 of it refunded (seen Jan 7). Another $200 was refunded (seen Jan 7). Another $200 was refunded (seen Jan 7)'));
ok('no day on it: none is said', ...says(40, 'no', 'REFUNDED', 'Deposit refunded: $200', 'refunded: $200'));
ok('…and under the other name a payment’s reference has', ...says(41, 'no', 'REFUNDED', 'Deposit refunded: $200 (seen Jan 7)', 'refunded: $200 (seen Jan 7)'));
for (const n of [38, 39]) ok('⛔ a list that won’t read, or says nothing: paid, as it was (' + n + ')', ...says(n, 'ok', 'DEPOSIT', 'Click to undo', 'paid ✓'));
ok('a catering order has no such thing', chip('c2')?.label === 'PAID' && chip('c2').title === 'Click to undo' && deposit('c2') === null, [chip('c2'), deposit('c2')]);
ok('⛔ “Outstanding” has the ones that were given back, and not the ones still paid', [31, 35, 40, 41].every((n) => todo.includes(TOG(P(n)))) && [32, 33, 34, 36, 37, 38, 42].every((n) => !todo.includes(TOG(P(n)))) && !todo.includes(TOG('c2')), todo.length);
r = await click(P(32)); ok('a tap on one given back in part: how much, then the Stripe message; nothing asked or sent', r.alerts.length === 1 && r.alerts[0] === 'Deposit paid, $50.50 of it refunded (seen Jan 7).\n\nThis one was paid through Stripe — that can\'t be un-ticked here.' && r.asked === 0 && r.sent.length === 0, r);
r = await click(P(36)); ok('…and on two with a part given back: the two', r.alerts.length === 1 && r.alerts[0] === PART2 && r.asked === 0 && r.sent.length === 0, r);
const now = (id) => { const x = safe(() => W.readyCardHTML(), (e) => 'THREW: ' + e.message), m = /class="rq-chip rq-tap (\w+)"[^]*?💵 ([^<]*)</.exec(rowOf(x, id)); return m ? m[1] + ' ' + m[2] : null; };
safe(() => W.rqSetFilter('all'), () => 0); asked.length = 0; await W.rqTogglePaid(P(31)).catch(() => {}); const q = asked[0] || '';
ok('⛔ a tap on “REFUNDED” can tick it PAID, and says first what was given back', q.startsWith('Mark this order as paid?') && q.includes('\n\nDeposit refunded: $200 (seen Jan 7).\n\nUse this when you took the payment yourself') && now(P(31)) === 'ok PAID ✓' && deposit(P(31)) === 'paid. Another $200 was refunded (seen Jan 7)', { q, now: now(P(31)), details: deposit(P(31)) });
r = await click(P(31)); ok('…it sent the tick and nothing else, and a second tap takes it off again', r.asked === 1 && r.alerts.length === 0 && r.sent.length === 1 && JSON.stringify(Object.keys(r.sent[0])) === '["_id","paidManual","paidManualAt"]' && r.sent[0].paidManual === false && now(P(31)) === 'no REFUNDED', { r, now: now(P(31)) });
asked.length = 0; await W.rqTogglePaid(P(11)).catch(() => {}); ok('the question about any other booking is as it was', asked.length === 1 && !/refunded/i.test(asked[0]), asked);

console.log(bad ? `\n${bad} FAILED` : '\nall rq-deposits checks passed');
process.exit(bad ? 1 : 0);
