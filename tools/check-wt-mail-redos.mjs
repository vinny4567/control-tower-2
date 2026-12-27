// ⛔ A CRAFTED EMAIL MUST NOT FREEZE THE EMAIL TAB (12/26). Opening a thread runs mailPlain (is it a website order? the
// Start order button), Start order runs the form readers, and the Jarvis button reads the sign-off. They used open-ended
// patterns that a crafted email made quadratic: on 50 KB, 37 crafted shapes took from 0.9 s to over 3 s each, and 300 KB
// far longer, with the page frozen. They now stop looking where nothing more can match, and read every email exactly as
// before: a one-off run compared the readers before and after on made-up emails and 6,000 random ones (90,135 reads,
// all the same, and four small deliberate changes to the new code each showed up as differences).
//
//     node tools/check-wt-mail-redos.mjs
//
// RUN, not read: the readers themselves, out of index.html. Every name, address and number is MADE UP: this repo is public.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 300))); };
const grab = (name) => { const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('missing ' + name); let d = 0, j = src.indexOf('{', i); for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) break; } return src.slice(i, j + 1); };
const code = (name) => grab(name).split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');   // code lines only: a comment can't pass
const line = (start) => { const i = src.indexOf(start); if (i < 0) throw new Error('missing ' + start); return src.slice(i, src.indexOf('\n', i)); };
const block = (start, end) => { const i = src.indexOf(start); if (i < 0) throw new Error('missing ' + start); return src.slice(i, src.indexOf(end, i) + end.length); };
const NAMES = ['mailNoTags', 'mailTagRuns', 'mailDropScriptStyle', 'mailPlain', 'mailIsSubmission', 'mailSubRowsFromHtml', 'mailSubRowsFromText', 'mailCleanSub',
  'mailParseSubmission', 'mailBodyOnly', 'mailFindDate', 'mailParseFreeform', 'jarvisFirstName', 'jarvisRead', 'mailOrderMsg'];
const F = new Function([line('const MAIL_MONTHS='), block('const MAIL_SUB_LABELS=[', ']];'), ...NAMES.map(grab), 'return {' + NAMES.join(',') + '};'].join('\n'))();

// 1. The three helpers ARE the open patterns they stand for: the same answer on any text. Seeded, so a failure repeats.
let seed = 1226;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const TOK = ['<', '>', '<>', '<<', '>>', '<b', 'b>', '<tr>', '</tr>', '<TR>', '</Tr>', '<tr', '</tr', '<td>', '</td>', '<th>', '</TH>', '<td', '</td',
  '<script>', '</script>', '<SCRIPT>', '</Script>', '<style>', '</style>', '</STYLE>', '<scripts>', '<img alt="<3">', 'x', ' ', '\n'];
const texts = Array.from({ length: 3000 }, () => { let s = ''; for (let k = 1 + Math.floor(rnd() * 30); k > 0; k--) s += TOK[Math.floor(rnd() * TOK.length)]; return s; });
const differ = (f, g) => texts.find((t) => JSON.stringify(f(t)) !== JSON.stringify(g(t)));
let d = differ(F.mailNoTags, (t) => t.replace(/<[^>]+>/g, ''));
ok("mailNoTags gives what .replace(/<[^>]+>/g,'') gave, on 3,000 random texts", d === undefined, d);
d = differ((t) => F.mailTagRuns(t, '<tr', '<\\/tr>'), (t) => t.match(/<tr[\s\S]*?<\/tr>/gi) || []);
ok('mailTagRuns(rows) gives what .match(/<tr[\\s\\S]*?<\\/tr>/gi) gave', d === undefined, d);
d = differ((t) => F.mailTagRuns(t, '<t[dh]', '<\\/t[dh]>'), (t) => t.match(/<t[dh][\s\S]*?<\/t[dh]>/gi) || []);
ok('mailTagRuns(cells) gives what .match(/<t[dh][\\s\\S]*?<\\/t[dh]>/gi) gave', d === undefined, d);
d = differ(F.mailDropScriptStyle, (t) => t.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ''));
ok('mailDropScriptStyle gives what .replace(/<(script|style)[\\s\\S]*?<\\/\\1>/gi,\'\') gave', d === undefined, d);

// 2. Reads at each spot that changed.
const TABLE = '<table><tr><td>Name:</td><td>Robin Madeup</td></tr><tr><td>Email:</td><td>robin.madeup@example.com</td></tr>' +
  '<tr><td>Phone:</td><td>(630) 555-0142</td></tr><tr><td>Date of Event:</td><td>12/31/2026</td></tr><tr><td>Checkbox List:</td><td>Delivery</td></tr>' +
  '<tr><td>Additional food (Ala carte menu) / Requests:</td><td>40 guests, 3 kids<br>no onions</td></tr><tr><td>Best Time to Call   :</td><td>after 5</td></tr><tr><td>stray';
const t1 = F.mailParseSubmission({ html: TABLE });
ok('the website table reads field by field (a label with spaces before its colon too; an unclosed last row is not a row)',
  t1.name === 'Robin Madeup' && t1.email === 'robin.madeup@example.com' && t1.phone === '(630) 555-0142' && t1.date === '2026-12-31' && t1.service === 'Delivery' &&
  t1.guests === '40' && t1.kids === '3' && t1.notes === '40 guests, 3 kids\nno onions\n\nBest time to call: after 5', t1);
const TEXT = 'Name: Robin Madeup ,; Email: robin.madeup@example.com Phone: (630) 555-0142 Date of\nEvent: 12/31/2026 Checkbox List: Pickup ' +
  'Additional food (Ala carte menu) /\nRequests: 25 people   \nBest Time to Call: mornings';
const t2 = F.mailParseSubmission({ text: TEXT });
ok('the word-wrapped text copy reads field by field, each value trimmed, the trailing junk off the name',
  t2.name === 'Robin Madeup' && t2.email === 'robin.madeup@example.com' && t2.phone === '(630) 555-0142' && t2.date === '2026-12-31' && t2.service === 'Pickup' &&
  t2.notes === '25 people\n\nBest time to call: mornings', t2);
const TEXT1 = TEXT.replace('Date of\nEvent', 'Date of Event');   // the order test reads the label whole, as it always has
ok('a text copy is still a website order (the Start order button)', F.mailIsSubmission({ text: TEXT1, subject: 'New message' }) && F.mailOrderMsg([{ text: 'hi', subject: '' }, { text: TEXT1, subject: '' }]).text === TEXT1);
const c = F.mailCleanSub({ name: 'Sam Madeup sam@example.com 630.555.0199 ,;: -', email: 'reach me: sam@example.com or pat@example.org', phone: '', date: '' });
ok('a name loses the address, the phone number and the trailing junk in it; the email is the first address', c.name === 'Sam Madeup' && c.email === 'sam@example.com', c);
const own = F.mailBodyOnly('Two trays, please.   \nDelivery at noon.\t\n\n\n\n  \nOn Mon, Dec 1, 2026 at 3:00 PM Angelis <a@example.com> wrote:\n> earlier');
ok("the customer's own words: spaces off each line end, blank lines squeezed, the quoted thread cut", own === 'Two trays, please.\nDelivery at noon.', own);
ok("Outlook's From/Sent header cuts the thread too", F.mailBodyOnly('Call me\r\n\r\nFrom: Pat Madeup\r\nSent: Monday\r\n> old') === 'Call me');
const free = F.mailParseFreeform({ text: 'Hi,\nWe would like a delivery for 1:45 pm to 123 Main St on December 2nd, 40 guests.\n\nThanks!\n\n  Robin\n\nOn Mon wrote:\n> old', date: '2026-11-24', from: 'Robin Madeup <robin@example.com>', fromAddr: 'robin@example.com' });
ok('a plain order email: name, service, date, guests, time and address, and the quoted thread left out of the notes',
  free.name === 'Robin Madeup' && free.service === 'Delivery' && free.date === '2026-12-02' && free.guests === '40' && free.time === '1:45 pm' && free.address === '123 Main St' && !/old/.test(free.notes), free);
ok('the Jarvis draft finds the name under the sign-off, past spaces and blank lines',
  F.jarvisFirstName({ from: 'chris.madeup@example.com', text: 'See you then.\n\nBest regards,  \n\n   Chris Madeup' }) === 'Chris' &&
  F.jarvisFirstName({ from: '"x@example.com" <x@example.com>', html: '<p>Thanks!</p><p>Lee</p>' }) === 'Lee');
const plain = F.mailPlain({ html: '<style>p{color:red}</style><script>var a="<b>";</script><p>Hello <b>there</b></p><img alt="<3"><div>a &amp; b</div> 1 < 2' });
ok('mailPlain: style and script blocks gone, every tag gone (one with a "<" inside it too), a "<" after the last tag kept', plain === 'Hello there\na & b\n 1 < 2', plain);

// 3. ⛔ Speed: every reader on each crafted shape, under 1 s. 100 KB is enough to show the quadratic ones (each took over 3 s on
// 50 KB before); the tag openings took 1.5 to 4 s only at 300 KB, so they get that.
let K = 100000; const rep = (s) => s.repeat(Math.ceil(K / s.length)).slice(0, K), big = (s) => { K = 300000; const r = rep(s); K = 100000; return r; };
const SHAPES = {
  'unclosed <a x': rep('<a x'), '<script> openings': big('<script>'), '<style> openings': big('<style>'), 'open rows': big('<tr><td>x'),
  'open cells': '<table><tr>' + big('<td>x') + '</tr></table>', 'a first cell of spaces': '<table><tr><td>a' + rep(' ') + 'b</td><td>x</td></tr></table>',
  'letters, no @': rep('a'), 'dashes': '\n' + rep('-') + 'x', 'commas': rep(', ') + 'x', 'digits': rep('1'), 'many @': rep('a@'), 'dotted': 'x@' + rep('a.'),
  'spaces after a label': 'Name: Sam' + rep(' ') + 'x', 'blank lines': 'hi' + rep('\n') + 'x', 'spaces and tabs': rep(' \t') + 'x', 'line break, space': rep('\n '),
  'a sign-off, then 2,000 blank lines': 'Best,' + '\n'.repeat(2000) + '1',   // first: the old sign-off pattern was CUBIC, 4.6 s here and 36 s on 4,000
  'a sign-off, then blank lines': 'Best,' + rep('\n') + '1', '"at", then spaces': 'at' + rep(' ') + 'x', 'a month, then spaces': 'December' + rep(' ') + 'x',
};
const READERS = {
  'mailPlain': (s) => F.mailPlain({ html: s }), 'mailIsSubmission': (s) => F.mailIsSubmission({ html: s, subject: '' }), 'mailOrderMsg': (s) => F.mailOrderMsg([{ html: s, subject: '' }]),
  'mailParseSubmission (table)': (s) => F.mailParseSubmission({ html: s }), 'mailParseSubmission (text)': (s) => F.mailParseSubmission({ text: s }),
  'mailCleanSub': (s) => F.mailCleanSub({ name: s, email: s, phone: s, date: s, service: s, notes: s, when: s }), 'mailBodyOnly': (s) => F.mailBodyOnly(s),
  'mailParseFreeform (text)': (s) => F.mailParseFreeform({ text: s, date: '2026-12-26' }), 'mailParseFreeform (html)': (s) => F.mailParseFreeform({ html: s, date: '2026-12-26' }),
  'jarvisFirstName': (s) => F.jarvisFirstName({ from: 'x', text: s }), 'jarvisRead': (s) => F.jarvisRead({ text: s, subject: '' }),
};
let slowSeen = '';
for (const [name, read] of Object.entries(READERS)) {
  if (slowSeen) { console.log(`  --  not timed, ${slowSeen} was already slow: ${name}`); continue; }   // red already; spare the minutes
  let worst = 0, worstShape = '';
  for (const [shape, s] of Object.entries(SHAPES)) {
    const t = Date.now(); read(s); const ms = Date.now() - t;
    if (ms > worst) { worst = ms; worstShape = shape; }
    if (ms >= 1000) break;   // one slow shape is enough to know; the rest would only add minutes
  }
  ok(`⛔ ${name} on every crafted shape (100 to 300 KB): under 1 s each`, worst < 1000, { worst, worstShape });
  if (worst >= 1000) slowSeen = name;
}

// 4. What can't run here (it needs the page): the reply/forward quote and the sent-mail fallback take tags out with
// mailNoTags, so they show what they showed before 12/26, and nothing in them runs an open-ended tag pattern.
const quotes = code('sendCompose'), sent = code('renderSentBody');
ok('a reply and a forward quote the original through mailNoTags (both)', (quotes.match(/\$\{mailNoTags\(e\.body\)/g) || []).length === 2 && !/\.replace\(\/<\[\^/.test(quotes));
ok('the sent-mail fallback takes tags out through mailNoTags', /catch\(e\)\{ body=mailNoTags\(body\); \}/.test(sent) && !/\.replace\(\/<\[\^/.test(sent));

console.log(bad ? `\n${bad} FAILED` : '\nall good'); process.exit(bad ? 1 : 0);
