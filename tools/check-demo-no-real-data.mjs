// control-tower-2 is a PUBLIC repo. The Grazie Club demo members (posS.demo) once carried two REAL
// members' names and phone numbers (12/09 Grazie audit). Sample data must be obviously fictional:
// phones 555-0100..0199, emails at example.com/.org. And no other phone number may appear in the
// page except the restaurant's own published business lines.
import { readFileSync } from 'node:fs';
let bad = 0;
const ok = (t, c) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t); };
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const FICTIONAL = (d) => /^\d{3}55501\d\d$/.test(d);
const BUSINESS = new Set(['6304201370', '6306695015']);   // restaurant main line, catering cell — both printed on public pages

// 1. every demo member row
const rows = [...src.matchAll(/\{id:'s\d+',first:'[^']*',last:'[^']*',phone:'([^']*)',phone_pretty:'([^']*)'(?:,email:'([^']*)')?/g)];
ok('found the demo member rows', rows.length >= 3);
for (const m of rows) {
  const id = m[0].match(/id:'(s\d+)'/)[1], pretty = m[2].replace(/\D/g, '');
  ok(`${id}: phone is a fictional 555-01xx number (and phone_pretty matches it)`, FICTIONAL(m[1]) && pretty === m[1]);
  if (m[3]) ok(`${id}: email is at example.com/.org`, /@example\.(com|org)$/.test(m[3]));
}
const phones = rows.map((m) => m[1]);
ok('every demo phone is different', new Set(phones).size === phones.length);

// 2. the whole page: any phone-shaped number must be fictional or a published business line
const stray = [];
for (const m of src.matchAll(/\(?\b(\d{3})\)?[-. ]?(\d{3})[-. ]?(\d{4})\b/g)) {
  const d = m[1] + m[2] + m[3];
  if (!FICTIONAL(d) && !BUSINESS.has(d)) stray.push(src.slice(0, m.index).split('\n').length);
}
ok('no other phone number anywhere in the page' + (stray.length ? ' (lines ' + [...new Set(stray)].join(', ') + ')' : ''), stray.length === 0);

// 3. the only real mailboxes named are the business ones
const gmails = [...new Set(src.match(/[A-Za-z0-9._%+-]+@gmail\.com/g) || [])];
ok('the only Gmail addresses are the business inboxes', gmails.every((e) => /^angelis(catering|reservations)1478@gmail\.com$/.test(e)));

console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
