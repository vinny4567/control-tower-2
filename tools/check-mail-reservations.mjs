// RUN, not read:  node tools/check-mail-reservations.mjs
// Vinny 12/15: "can we do one for the reservations here and in the watch tower. i dont know why im
// getting them there". (1) The Catering smart folder caught every reservation email (its footer says
// "Restaurant & Catering"); Reservations is now its own folder. (2) The website sends reservation
// emails FROM angeliscatering1478, and the Email tab replied to the sender — 5 guests' confirmations
// on 12/14 went to the catering inbox. A reply to our own form now goes to the guest.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  BAD ') + ' ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x))); };
const line = (start) => { const i = src.indexOf(start); if (i < 0) throw new Error('missing ' + start); return src.slice(i, src.indexOf('\n', i)); };
const grab = (name) => { const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('missing ' + name); let d = 0, j = src.indexOf('{', i); for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) break; } return src.slice(i, j + 1); };
const block = (start, end) => { const i = src.indexOf(start); const j = src.indexOf(end, i); if (i < 0 || j < 0) throw new Error('missing ' + start); return src.slice(i, j + end.length); };

// ── reply address ──
let replyTo;
try {
  replyTo = new Function('mailx', `${line('const MAIL_OWN_ADDR=')}\n${grab('resvRunOnSplit')}\n${grab('resvTrimRunOn')}\n${grab('extractCustomerEmail')}\n${grab('mailIsOwnAddr')}\n${grab('mailReplyDefaultTo')}\nreturn mailReplyDefaultTo;`)(
    { accts: [{ email: 'angeliscatering1478@gmail.com' }, { email: 'angelisreservations1478@gmail.com' }, { email: 'inbox@example.net' }] });
} catch (e) { replyTo = () => 'threw: ' + e.message; }
const R = (m) => { try { return replyTo(m); } catch (e) { return 'threw: ' + e.message; } };
ok('⛔ website reservation (From our catering address) → reply goes to the GUEST from the subject',
  R({ fromAddr: 'angeliscatering1478@gmail.com', subject: 'Reservation Confirmation - Pat Guest - pat.guest@example.com', html: '<p>x</p>' }) === 'pat.guest@example.com');
ok('…no email in the subject → the customer email in the body',
  R({ fromAddr: 'angeliscatering1478@gmail.com', subject: 'Reservation Confirmation - Guest', html: '<td>Email:</td><td>g@example.com</td>' }) === 'g@example.com');
ok('a guest writing in themselves is answered to THEM (unchanged)',
  R({ fromAddr: 'walkin@example.com', subject: 'Re: Reservation Confirmation - Walkin - walkin@example.com' }) === 'walkin@example.com');
ok('any other sender is answered to them (unchanged)', R({ fromAddr: 'vendor@example.com', subject: 'Invoice 123' }) === 'vendor@example.com');
ok('one of our own accounts from the account list counts as ours too',
  R({ fromAddr: 'inbox@example.net', subject: 'Catering Submission - Kim - kim@example.com' }) === 'kim@example.com');
ok('never hands back one of our own addresses as the "guest"',
  R({ fromAddr: 'angeliscatering1478@gmail.com', subject: 'Reservation Confirmation - X - angelisreservations1478@gmail.com', html: '' }) === 'angeliscatering1478@gmail.com');
ok('the reply box uses it', /function mailComposeHTML\(\)\{\s*const m=mailx\.selMsg;const to=mailReplyDefaultTo\(m\);/.test(src));

// ── smart folders (RUNS the real mailSmartLoad) ──
const rows = [
  { uid: 1, subject: 'Reservation Confirmation - Lee - lee@example.com', date: '2026-12-15T10:00:00Z' },
  { uid: 2, subject: "Re: Angeli's Catering 2026 Event Notes", date: '2026-12-15T09:00:00Z' },
  { uid: 3, subject: 'Re: Reservation Confirmation - Walkin - d@x.com', date: '2026-12-15T08:00:00Z' },
  { uid: 4, subject: 'Catering for Christmas', date: '2026-12-15T07:00:00Z' },
];
async function smart(k) {
  const mailx = { accts: [{ id: 'a', label: 'A' }], smartRes: null };
  try {
    const f = new Function('mailx', 'mailFetch', 'mailGroupList', 'renderMailListRegion', 'mailSnapGet', 'mailLooksLikeBill',
      `${line('const MAIL_RES_SUBJECT=')}\n${block('const MAIL_SMART={', "keep:'bills'}};")}\nasync ${grab('mailSmartLoad')}\nreturn mailSmartLoad;`)(
      mailx, async () => ({ json: async () => ({ messages: rows }) }), (a) => a, () => {}, () => [], () => true);
    await f(k);
  } catch (e) { return ['threw: ' + e.message]; }
  return (mailx.smartRes && mailx.smartRes.rows || []).map(r => r.uid);
}
const cat = await smart('catering'), res = await smart('reservations');
ok('⛔ the Catering folder no longer shows reservation emails', JSON.stringify(cat) === '[2,4]', cat);
ok('⛔ a Reservations folder exists and shows only reservation emails', JSON.stringify(res) === '[1,3]', res);
ok('…labelled 📅 Reservations, next to Weddings / Catering / Invoices', /reservations:\{label:'📅 Reservations',q:'reservation',keep:'res'\}/.test(src));
console.log(bad ? `\n${bad} BAD` : '\nall ok');
process.exit(bad ? 1 : 0);
