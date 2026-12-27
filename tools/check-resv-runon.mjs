// 12/26: a reservation email whose fields run together (labels in <strong>, no line between fields) read as ONE field: the
// host stand's reply said "All set for 12/31/2026Time:8:00Guest Count:2Preferred Seating:Bar" and went to "…comPhone" (bounced).
// The Watch Tower's card, pre-typed reply and reply address keep the fields apart, by the same rules as the order server
// (angelis-app reservations-feed.js parseFields / resv-mail.js customerEmail). RUNS the real functions with a DOMParser
// stand-in that decodes entities as a browser does. Made-up guest.
//
//     node tools/check-resv-runon.mjs
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x))); };
const grab = (s, name) => { const i = s.indexOf('function ' + name + '('); if (i < 0) throw new Error('missing ' + name); let d = 0, j = s.indexOf('{', i); for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}' && --d === 0) break; } return s.slice(i, j + 1); };
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", rsquo: '\u2019', nbsp: ' ' };
class DOMParser {
  parseFromString(html) {
    const text = (h) => h.replace(/<[^<>]*>/g, '').replace(/&(#39|[a-z]+);/g, (m, e) => (ENT[e] !== undefined ? ENT[e] : m));
    const tds = [...html.matchAll(/<td\b[^<>]*>((?:(?!<td\b)[\s\S])*?)<\/td>/gi)].map((m) => ({ textContent: text(m[1]) }));
    return { querySelectorAll: () => tds, body: { textContent: text(html.replace(/<br\s*\/?>/gi, '\n')) } };
  }
}
const NAMES = ['resvRunOnSplit', 'resvDecode', 'resvFallbackFields', 'resvTrimRunOn', 'parseReservationFields', 'resReplyPrefill', 'transformReservationEmail', 'extractCustomerEmail'];
const W = new Function('DOMParser', NAMES.map((n) => grab(src, n)).join('\n') + '\nreturn {' + NAMES.join(',') + '};')(DOMParser);
const FROM = 'Website <site@example.com>', SUBJ = 'Reservation Confirmation - robin.madeup@example.com';
const S = (l, v) => `<strong>${l}</strong>${v}`;
const A = [['First Name:', 'Robin'], ['Last Name:', 'Madeup'], ['Email:', 'robin.madeup@example.com'], ['Phone:', '(630) 555-0142']];
const B = [['Reservation Date:', '12/31/2026'], ['Time:', '8:00'], ['Guest Count:', '2'], ['Preferred Seating:', 'Bar']];
const shapes = {
  'labels in <strong>, two fields per paragraph': `<p>${A.map(([l, v]) => S(l, v)).join('')}</p><p>${B.map(([l, v]) => S(l, v)).join('')}</p>`,
  'the text itself run together (no tags between)': '<div>' + A.map(([l, v]) => l + v).join('') + '</div><div>' + B.map(([l, v]) => l + v).join('') + '</div>',
  'label and value spans': '<div>' + A.map(([l, v]) => `<span>${l}</span><span>${v}</span>`).join('') + '</div><div>' + B.map(([l, v]) => `<span>${l}</span><span>${v}</span>`).join('') + '</div>',
  '<th> labels, four fields to a row': '<table><tr>' + A.map(([l, v]) => `<th>${l}</th><td>${v}</td>`).join('') + '</tr><tr>' + B.map(([l, v]) => `<th>${l}</th><td>${v}</td>`).join('') + '</tr></table>',
};
for (const [name, html] of Object.entries(shapes)) {
  const f = W.parseReservationFields(html);
  ok(`⭐ ${name}: each field on its own`, f.fullName === 'Robin Madeup' && f.email === 'robin.madeup@example.com' && f.phone === '(630) 555-0142' && f.date === '12/31/2026' && f.time === '8:00' && f.guests === '2' && f.seating === 'Bar', f);
  ok(`…the pre-typed reply: "All set for 12/31/2026 at 8:00, Thank You!" (${name})`, W.resReplyPrefill(html) === 'All set for 12/31/2026 at 8:00, Thank You!', W.resReplyPrefill(html));
  const card = W.transformReservationEmail(html, SUBJ);
  ok(`…the card is drawn, no field run into another (${name})`, card !== html && /Robin Madeup/.test(card) && /12\/31\/2026/.test(card) && !/Time:8:00|comPhone|RobinLast|Last Name:Madeup/.test(card), card.slice(0, 160));
  ok(`…and the reply goes to the clean address (${name})`, W.extractCustomerEmail(html, FROM) === 'robin.madeup@example.com', W.extractCustomerEmail(html, FROM));
}
for (const [name, body] of [
  ['a capitalized word run on, no colon', '<div>Write to robin.madeup@example.comCell 630-555-0142</div>'],
  ['…the same after its "Email:" label', '<div>Email: robin.madeup@example.comCell 630-555-0142</div>'],
  ['the labelled address wins over an earlier one, its label run on too', '<div>Sent by host@example.org</div><div>First Name:RobinEmail:robin.madeup@example.comPhone:(630) 555-0142</div>'],
]) ok(`⭐ reply address: ${name}`, W.extractCustomerEmail(body, FROM) === 'robin.madeup@example.com', W.extractCustomerEmail(body, FROM));
const tr = W.resvTrimRunOn;
ok('a run-on word is cut where the case changes: comPhone → com, COMPhone → COM, co.ukTime → co.uk', tr('a@example.comPhone') === 'a@example.com' && tr('a@EXAMPLE.COMPhone') === 'a@EXAMPLE.COM' && tr('a@example.co.ukTime') === 'a@example.co.uk');
ok('…and an address is otherwise left exactly as typed: com, Com, COM, coM, comphone', ['a@example.com', 'a@Example.Com', 'A@EXAMPLE.COM', 'a@example.coM', 'a@example.comphone', 'a@example.museum'].every((x) => tr(x) === x));
const g = W.parseReservationFields('Name: Sam Madeup<br>Party Size: 2<br>Date: 12/31/2026<br>Message: Quick update: we may be late. Dinner Time: flexible');
ok('a label is only cut where it runs on: "Party Size", and "update:"/" Time:" inside a message, are left alone', g.guests === '2' && g.notes === 'Quick update: we may be late. Dinner Time: flexible' && g.date === '12/31/2026', g);
const e = W.parseReservationFields('<p>Reservation Date:</p><p>Date: 12/31/2026</p><p>Name: Sam Madeup</p>');
ok('a label with no value is not there, so it hides no other', e.date === '12/31/2026' && e.fullName === 'Sam Madeup', e);
const ln = W.parseReservationFields('<p>Thanks for booking!</p><p>Reservation Date: 12/31/2026</p><p>See you soon!</p><p>Name: Sam Madeup</p><p>Time: <b>8:00</b> PM</p>');
ok('text before a line\'s first label, or on a line with none, is no field; a value split by a tag is joined', ln.date === '12/31/2026' && ln.fullName === 'Sam Madeup' && ln.time === '8:00 PM', ln);
const nt = W.parseReservationFields('<p>Thanks for booking!</p><p>A note: <b>First Name:</b>Robin<b>Last Name:</b>Madeup</p><p>Reservation Date: 12/31/2026</p>');
ok('a label after a tag starts its own field even behind other text with a colon ("A note: <b>First Name:</b>…")', nt.fullName === 'Robin Madeup' && nt.date === '12/31/2026', nt);
const u = W.parseReservationFields('<p><b>Name:</b>Sam Madeup<b>Reservation Date:</b>12/31/2026<b>Occasion:</b>Birthday</p>');
ok('a tag before a label the list does not know ("Occasion:") ends the field before it too', u.date === '12/31/2026' && u.fullName === 'Sam Madeup', u);
// Jarvis's review 12/26: three ways the run-on reading misread what the old reader read right (the server reads alike)
const wb = W.parseReservationFields('<p><b>Name:</b>Sam Madeup<b>Email:</b>pat@exam<wbr>ple.com<b>Reservation Date:</b>12/31/2026<b>Ti<wbr>me:</b>8:00<b>Guest Co<wbr/>unt:</b>2</p>');
ok('<wbr> is no break: a label or an address with one inside reads whole', wb.time === '8:00' && wb.guests === '2' && wb.email === 'pat@example.com' && wb.date === '12/31/2026', wb);
const ew = [W.extractCustomerEmail('<p><b>Email:</b>pat@exam<wbr>ple.com<b>Phone:</b>630-555-0100</p>', FROM), W.extractCustomerEmail('<p>Email: robin@made<wbr/>up.example.com</p>', FROM), W.extractCustomerEmail('<p>Email: robin@made<wbr />up.example.com</p>', FROM)];
ok('…and so does the reply address (<wbr>, <wbr/>, <wbr />)', ew[0] === 'pat@example.com' && ew[1] === 'robin@madeup.example.com' && ew[2] === 'robin@madeup.example.com', ew);
const SD = '<p><b>Name:</b>Sam<b>Reservation Date:</b>12/31<span>/2026</span><b>Time:</b>8:00</p>', sd = W.parseReservationFields(SD);
ok('a date split by an inline tag reads whole (12/31<span>/2026</span>), and the reply says it', sd.date === '12/31/2026' && sd.time === '8:00' && W.resReplyPrefill(SD) === 'All set for 12/31/2026 at 8:00, Thank You!', [sd, W.resReplyPrefill(SD)]);
const sp = W.parseReservationFields('<p>Name: Sam</p><p>Time: <b>8:00</b> PM</p><p>Notes: <i>Window</i> seat &amp; <b>cake</b>!</p>');
ok('text between tags is spaced as it was sent', sp.time === '8:00 PM' && sp.notes === 'Window seat & cake!', sp);
const r1 = W.parseReservationFields('<p><b>Name:</b>Sam<b>Reservation Date:</b>12/31/2026<b>Time:</b>8:00<b>Notes:</b>Anniversary!Time: flexible</p>');
ok('a label inside a later note does not replace its field (one line)', r1.time === '8:00' && r1.notes === 'Anniversary!Time: flexible', r1);
const r2 = W.parseReservationFields('Name: Sam<br>Reservation Date: 12/31/2026<br>Time: 8:00<br>Notes: Anniversary!Time: flexible');
ok('…nor in a line-per-field email, where the old reader kept 8:00', r2.time === '8:00' && r2.notes === 'Anniversary!Time: flexible', r2);
const r3 = W.parseReservationFields('<div>First Name:RobinReservation Date:12/31/2026Time:8:00Notes:Anniversary!Time: flexible</div>');
ok('…nor in text that runs together', r3.time === '8:00' && r3.date === '12/31/2026' && r3.notes === 'Anniversary!Time: flexible', r3);
const r4 = W.parseReservationFields('<p><b>Time:</b>8:00<b>Notes:</b>Call first!Notes: thanks</p>');
ok('…nor a note repeating its own label', r4.time === '8:00' && r4.notes === 'Call first!Notes: thanks', r4);
const r5 = W.parseReservationFields('Date: Sat, Dec 26, 2026 at 5:21 PM<br>Name: Sam<br>Date: 12/31/2026<br>Time: 8:00');
ok('a label starting a later line still wins, as before (a forwarded header\'s "Date:" above the form\'s)', r5.date === '12/31/2026' && r5.time === '8:00', r5);
const r6 = W.parseReservationFields('<p><b>Name:</b>Sam<b>Time:</b><b>Reservation Date:</b>12/31/2026<b>Time:</b>8:00</p>');
ok('a label with no value does not hold its field against a later one', r6.time === '8:00' && r6.date === '12/31/2026', r6);
const r7 = W.parseReservationFields('Name: Sam<br>Notes: Window seat<br>Notes:<br>Time: 8:00');
ok('an empty repeat of a label does not wipe its value, as before', r7.notes === 'Window seat' && r7.time === '8:00', r7);
const r8 = W.parseReservationFields('Time: 8:00<br>Notes: Call first!Notes: thanks');
ok('…nor when the note\'s own label repeats in text run on from it', r8.time === '8:00' && r8.notes === 'Call first!Notes: thanks', r8);
const r9 = W.parseReservationFields('<p>Name: Sam</p><p>Notes: Window <b>seat</b> please</p>');
ok('…the space after a label\'s first words is kept too', r9.notes === 'Window seat please', r9);
const r10 = W.parseReservationFields('Name: Sam<br>\n   Time: 8:00');
ok('a label after spaces at the start of a line is still a label, as before', r10.time === '8:00' && r10.fullName === 'Sam', r10);
const ent = W.parseReservationFields('Name: Sam Madeup<br>Date: 12/31/2026<br>Message: We&rsquo;re 2 &amp; a baby, 2 < 3');
ok('entities decode as before (&rsquo; &amp;), and a lone "<" stays text', ent.notes === 'We\u2019re 2 & a baby, 2 < 3', ent.notes);
const ours = '<table><tr><td>Last Name:</td><td>Madeup</td></tr><tr><td>Email:</td><td>robin.madeup@example.com</td></tr><tr><td>Reservation Date:</td><td>12/31/2026</td></tr><tr><td>Time:</td><td>8:00</td></tr></table>';
ok('our own form\'s table and plain lines read as before', W.resReplyPrefill(ours) === 'All set for 12/31/2026 at 8:00, Thank You!' && W.resReplyPrefill('Name: Bob<br>Date: 12/20/2026<br>Time: 7:00 PM') === 'All set for 12/20/2026 at 7:00 PM, Thank You!' && W.extractCustomerEmail(ours, FROM) === 'robin.madeup@example.com');
// ⛔ A crafted email must not stall the host iPad: the server's guard (check-reservations-feed), on this reader. (The stand-in
// parser above uses linear patterns too, so the time measured is the page's own.)
{
  let worst = 0, worstName = '';
  for (const [name, s] of Object.entries({ 'unclosed <a x': '<a x'.repeat(75000), 'open tds': '<td>x'.repeat(60000),
    'repeated run-on label': 'Time:x'.repeat(50000), 'repeated tag label': '<b>Time:</b>x'.repeat(23000),
    'a note, then its label again and again': 'Notes:hi' + '!Notes: x'.repeat(33000), 'wbr storm': 'a<wbr>'.repeat(50000) })) {
    const t = Date.now(); W.parseReservationFields(s); const d = Date.now() - t;
    if (d > worst) { worst = d; worstName = name; }
  }
  ok('⛔ the reader on 300 KB of crafted HTML: under 1 s', worst < 1000, { worst, worstName });
}
console.log(bad ? `\n${bad} FAILED` : '\nall ok'); process.exit(bad ? 1 : 0);
