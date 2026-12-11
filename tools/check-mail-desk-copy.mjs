// A catering order's row in the Email tab opens the DESK copy, not the LINE copy.
//
//     node tools/check-mail-desk-copy.mjs
//
// Each order is emailed once per copy, seconds apart: DESK, CHEF, LINE (+ FERN with chafers), each its
// own conversation. Lists arrive newest-first, so the row used to open LINE. Vinny 12/10: "i want the 1
// copy that shows up in the email to be the desk copy not the line". RUNS the real mailGroupList.
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x))); };
const line = (start) => { const i = src.indexOf(start); if (i < 0) throw new Error('missing ' + start); return src.slice(i, src.indexOf('\n', i)); };
const grab = (name) => {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('missing ' + name);
  let d = 0, j = src.indexOf('{', i);
  for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) break; }
  return src.slice(i, j + 1);
};
const group = new Function(`${line('const MAIL_BLOCKED_SENDERS=')}\n${line('const MAIL_ORDER_COPIES=')}\n${grab('mailNormSubj')}\n${grab('mailGroupList')}\nreturn mailGroupList;`)();

const S = 'New Catering Order — Test Person — Saturday December 19';
const at = (s) => new Date(Date.UTC(2026, 11, 11, 4, 42, s)).toISOString();
// newest first, as the bridge sends them
const order = [
  { uid: 2489, subject: S, date: at(56), unread: true, from: 'catering' },   // LINE
  { uid: 2488, subject: S, date: at(54), unread: true, from: 'catering' },   // CHEF
  { uid: 2487, subject: S, date: at(53), unread: false, from: 'catering' },  // DESK
];
let rows = group(order);
ok('⛔ the order is ONE row and it opens the DESK copy (the first email sent)', rows.length === 1 && rows[0].uid === 2487, rows);
ok('…still counted as 3 emails, dated by the newest', rows[0]._count === 3 && rows[0].date === at(56));
ok('…and it shows the DESK email\'s read state (so opening it un-bolds the row)', rows[0].unread === false);

// with chafers: FERN is last, DESK still first
rows = group([{ uid: 5, subject: S, date: at(58) }, ...order]);
ok('with a FERN copy the row still opens DESK', rows[0].uid === 2487, rows);

// a reprint a minute later: the NEWEST burst's desk, never the old one
const old = order.map((m) => ({ ...m, uid: m.uid - 100, date: new Date(Date.parse(m.date) - 60000).toISOString() }));
rows = group([...order, ...old]);
ok('⛔ printed twice: the row opens the NEWEST order\'s desk copy, not the old one', rows[0].uid === 2487 && rows[0]._count === 6, rows);

// never more than four copies in one order (DESK, CHEF, LINE, FERN): a fifth is a different send
rows = group([50, 51, 52, 53, 54].reverse().map((u, i) => ({ uid: u, subject: S, date: at(30 - i) })));
ok('a burst stops at four emails (the fifth is not pulled in)', rows[0].uid === 51, rows);

// a lone email (a single copy re-sent, or a reply) opens itself
rows = group([{ uid: 9, subject: S, date: at(1) }]);
ok('a single email opens itself', rows[0].uid === 9);

// other subjects are untouched — newest opens, as before
rows = group([{ uid: 30, subject: 'Re: Catering Order', date: at(50) }, { uid: 29, subject: 'Re: Catering Order', date: at(49) }]);
ok('a normal conversation still opens its newest email', rows[0].uid === 30 && rows[0]._count === 2);

// junk dates never pull in a stranger
rows = group([{ uid: 1, subject: S, date: 'x' }, { uid: 0, subject: S, date: 'y' }]);
ok('unreadable dates → the newest opens (no guessing)', rows[0].uid === 1);

ok('nothing left behind on the row (no _burst)', !('_burst' in group(order)[0]));

console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
