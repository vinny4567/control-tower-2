// Dashboard → Upcoming Orders: a catering order paid by card whose total was changed afterwards (angelis-app card-owes.js, 1/2/2027).
// A save or a print of it at a new total moves no money, and this card went on saying PAID. The order list now says what it still owes,
// or what is due back: cardOwes {cents, paidCents}. Here:
//   1. the chip says it, in red, in the order log's words, with the server's figure; a tap says what was paid and what settles it;
//   2. such an order needs attention like one nobody has paid: its row, the count, Outstanding;
//   3. ⛔ a figure the server doesn't know (null), nothing there, or one that won't read: PAID as before, never a made-up amount;
//   4. ⛔ never on a party, and nothing here writes: a tap sends nothing and asks nothing.
// RUNS the real rqItems / readyCardHTML / rqTogglePaid out of index.html on made-up orders (made-up names, references and amounts).
//     node tools/check-rq-owes.mjs
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 600))); };
const same = (t, got, want) => ok(t, JSON.stringify(got) === JSON.stringify(want), { got, want });
const safe = (f, dflt) => { try { return f(); } catch (e) { return dflt(e); } };
const brace = (from) => { const i = src.indexOf(from); if (i < 0) return ''; let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); } } return ''; };
const fa = src.indexOf("let rqFilter='all';"), b = src.indexOf('function agendaCardHTML(){');
ok('(the Upcoming Orders block and esc() are where this check expects them)', fa > 0 && b > fa && !!brace('function esc(s){'));

const T = '2027-06-08', D = '2027-06-12', FAR = '2027-08-20';
const order = (id, x) => ({ id, name: 'Made-up ' + id, eventDateRaw: D, serviceType: 'Pickup', total: '$225.63', printed: true, transactionId: 'pi_Test' + id, ...x });
const owes = (cents, paidCents) => ({ cardOwes: { cents, paidCents } });
const ORDERS = () => [
  order('more', owes(7521, 15042)),
  order('less', { total: '$80.66', ...owes(-6976, 15042) }),
  order('big', owes(123450, 400005)),
  order('bare', owes(7521, null)),
  order('far', { eventDateRaw: FAR, ...owes(7521, 15042) }),
  order('unprinted', { printed: false, ...owes(7521, 15042) }),
  order('ticked', { paidManual: true, ...owes(7521, 15042) }),
  order('unknown', owes(null, null)),
  order('even', owes(0, 15042)),
  order('plain'),
  order('odd1', { cardOwes: 'x' }), order('odd2', { cardOwes: [7521] }), order('odd3', { cardOwes: true }), order('odd4', owes('75.21', 15042)), order('odd5', owes(75.21, 15042)), order('odd6', { cardOwes: null }),
  { ...order('party-7', owes(7521, 15042)), type: 'party-booking', eventDate: D, customer: { firstName: 'Made-up', lastName: 'Party' } },
  order('nopay', { transactionId: null }),
];
const ag = { orders: ORDERS() }, calls = [], alerts = [], asked = [];
const card = { outerHTML: '' }, doc = { activeElement: null, getElementById: (id) => (id === 'rq-card' ? card : null), querySelectorAll: () => [] };
const W = new Function('ag', 'document', 'fetch', 'setTimeout', 'agToday', 'agPretty', 'renderViewport', 'alert', 'confirm',
  "const CATERING_ORDERS_API='https://order.example.test/api/orders';const DASH='dash';let activeTab='dash';function ordersReadHeaders(){return {}}\n" + brace('function esc(s){') + '\n' + src.slice(fa, b)
  + '\nreturn {rqItems,readyCardHTML,rqTogglePaid,rqSetFilter};')(
  ag, doc, (url, init) => { calls.push({ url, init }); return Promise.reject(new Error('no server')); }, () => 0, () => T, (d) => d, () => {}, (m) => alerts.push(m), (m) => { asked.push(m); return true; });
// one row as a person reads it: its money chip, the words behind it, and whether the row is flagged
const TOG = (id) => 'data-id="' + id + '" onclick="rqTogglePaid(this.getAttribute(\'data-id\'))"';
const rowOf = (h, id) => h.split('<div class="rq-row').find((r) => r.includes(TOG(id))) || '';
const chip = (h, id) => { const m = rowOf(h, id).match(/<span class="rq-chip rq-tap (ok|no|later)" data-id="[^"]*" onclick="[^"]*"\s*title="([^"]*)">💵 ([^<]*)<\/span>/); return m ? [m[1], m[3], m[2]] : ['(no chip)']; };
const flag = (h, id) => (rowOf(h, id).match(/^ (rq-urgent|rq-warn)?"/) || [0, '?'])[1] || 'none';
const head = (h) => (h.match(/<span class="rq-count[^"]*">([^<]*)<\/span>/) || [])[1], tab = (h, f) => (h.match(new RegExp("rqSetFilter\\('" + f + "'\\)\">([^<]*)<")) || [])[1];
const draw = () => safe(() => W.readyCardHTML(), (e) => 'THREW: ' + e.message);
const h = draw(), PAID = ['ok', 'PAID', 'Click to undo'];
ok('⛔ the card draws with every odd figure in the list', !/^THREW/.test(h), h.slice(0, 200));

// 1
const MORE = 'This order is paid by card: $150.42 so far. $75.21 is still owed. Open it and press ADJUST ORDER to collect it.';
const LESS = 'This order is paid by card: $150.42 so far. $69.76 is due back to the guest. Open it and press ADJUST ORDER to refund it.';
same('⛔ its total went up: STILL OWES, in red, with the server’s figure', chip(h, 'more'), ['no', 'STILL OWES $75.21', MORE]);
same('⛔ …down: REFUND DUE', chip(h, 'less'), ['no', 'REFUND DUE $69.76', LESS]);
same('cents and thousands read right', chip(h, 'big').slice(1), ['STILL OWES $1234.50', 'This order is paid by card: $4000.05 so far. $1234.50 is still owed. Open it and press ADJUST ORDER to collect it.']);
same('…what was paid isn’t there: the rest still is, and no amount is made up', chip(h, 'bare').slice(1), ['STILL OWES $75.21', 'This order is paid by card. $75.21 is still owed. Open it and press ADJUST ORDER to collect it.']);
same('⛔ a PAID tick on it hides nothing', chip(h, 'ticked').slice(0, 2), ['no', 'STILL OWES $75.21']);

// 2
same('⛔ its row is flagged like an unpaid one: red within a week, amber further out', ['more', 'less', 'far', 'nopay', 'plain'].map((id) => flag(h, id)), ['rq-urgent', 'rq-urgent', 'rq-warn', 'rq-urgent', 'none']);
same('the count, and Outstanding: the seven that owe, and the one nobody has paid', [head(h), tab(h, 'todo')], ['7 need attention within a week', 'Outstanding 8']);
safe(() => W.rqSetFilter('todo')); const todo = draw();
same('…Outstanding lists them, and none that balances', ['more', 'less', 'big', 'bare', 'far', 'unprinted', 'ticked', 'nopay', 'party-7', 'unknown', 'even', 'plain', 'odd1'].filter((id) => rowOf(todo, id)), ['more', 'less', 'big', 'bare', 'far', 'unprinted', 'ticked', 'nopay']);
safe(() => W.rqSetFilter('all'));

// 3
same('⛔ a figure the server doesn’t know: PAID, as before', chip(h, 'unknown'), PAID);
same('it balances, or nothing is said: PAID', [chip(h, 'even'), chip(h, 'plain')], [PAID, PAID]);
same('⛔ one that won’t read is no figure', ['odd1', 'odd2', 'odd3', 'odd4', 'odd5', 'odd6'].map((id) => chip(h, id)[1]), Array(6).fill('PAID'));

// 4
same('⛔ never on a party', chip(h, 'party-7').slice(0, 2), ['ok', 'DEPOSIT']);
const tap = async (id) => { alerts.length = asked.length = 0; try { await W.rqTogglePaid(id); } catch (e) { alerts.push('THREW: ' + e.message); } await new Promise((r) => setImmediate(r)); return [alerts.slice(), asked.length, calls.length]; };
same('⛔ a tap says it (a touch screen has no tooltip), asks nothing and sends nothing', [await tap('more'), await tap('less'), await tap('ticked')], [[[MORE], 0, 0], [[LESS], 0, 0], [[MORE], 0, 0]]);
same('…on one that balances: as before', [await tap('plain'), await tap('unknown')], Array(2).fill([['This one was paid through Stripe — that can\'t be un-ticked here.'], 0, 0]));
same('…on one nobody has paid: the question, as before', (await tap('nopay')).slice(1), [1, 1]);

console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
