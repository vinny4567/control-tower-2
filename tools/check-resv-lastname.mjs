// Our own website reservation form sends NO "First Name:" row (Vinny 12/19 removed the field) — only
// "Last Name:". The Watch Tower must still draw the reservation card with a name from Last Name alone.
//
//     node tools/check-resv-lastname.mjs
//
// RUNS the real transformReservationEmail with a tiny DOMParser stand-in (as check-res-reply does), on the
// exact table shape angelis-backend reservations-form.js builds. Made-up guest.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x))); };
const grab = (s, name) => { const i = s.indexOf('function ' + name + '('); if (i < 0) throw new Error('missing ' + name); let d = 0, j = s.indexOf('{', i); for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}' && --d === 0) break; } return s.slice(i, j + 1); };
class DOMParser {
  parseFromString(html) {
    const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ');
    const tds = [...html.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => ({ textContent: text(m[1]) }));
    return { querySelectorAll: () => tds, body: { textContent: text(html.replace(/<br\s*\/?>/gi, '\n')) } };
  }
}
const T = new Function('DOMParser', grab(src, 'resvRunOnSplit') + grab(src, 'resvDecode') + grab(src, 'resvFallbackFields') + grab(src, 'transformReservationEmail') + '\nreturn transformReservationEmail;')(DOMParser);
const row = (l, v) => `<tr><td style="padding:4px 12px 4px 0;font-weight:bold">${l}</td><td style="padding:4px 0">${v}</td></tr>`;
const OURS = '<table>' + row('Last Name:', 'Quillfeather') + row('Email:', 'guest@example.com') + row('Phone:', '(630) 555-0100')
  + row('Reservation Date:', '12/31/2026') + row('Time:', '7:30') + row('Guest Count:', '4') + row('Preferred Seating:', 'Dining Room , Patio') + '</table>';
const out = T(OURS, 'Reservation Confirmation - guest@example.com');
ok('⛔ Last Name alone → the card is drawn (not the raw email)', out !== OURS && /font-size:36px[^>]*>Quillfeather</.test(out), out.slice(0, 300));
ok('…with the date, the bare time and the guests', out.includes('12/31/2026 · 7:30 · 4 guests'));
ok('…and the seating as written', out.includes('Dining Room , Patio'));
ok('no stray space where the first name would be', !/> Quillfeather</.test(out));
ok('a first + last email (today\'s Ninja) still reads "First Last"', /font-size:36px[^>]*>Ada Quillfeather</.test(T(OURS.replace('<table>', '<table>' + row('First Name:', 'Ada')), 'Reservation Confirmation')));
ok('no name at all → the raw email (unchanged rule)', T(OURS.replace(row('Last Name:', 'Quillfeather'), ''), 'Reservation Confirmation') === OURS.replace(row('Last Name:', 'Quillfeather'), ''));
console.log(bad ? `\n${bad} FAILED` : '\nall ok'); process.exit(bad ? 1 : 0);
