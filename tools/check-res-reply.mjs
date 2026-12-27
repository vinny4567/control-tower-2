// The host stand's reply to a "Reservation Confirmation" email comes pre-typed with the date + time.
//
//     node tools/check-res-reply.mjs
//
// Vinny 12/15: "i need the pre typed message to send to reservation emails that the control tower
// had on the host watch tower". The Control Tower filled "All set for <date> at <time>, Thank You!";
// the Watch Tower only ever filled "Confirmed.". RUNS the real functions with a tiny DOMParser stand-in.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const ct = readFileSync(new URL('../../control-tower/index.html', import.meta.url), 'utf8');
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
const api = new Function('DOMParser', grab(src, 'resvRunOnSplit') + grab(src, 'resvDecode') + grab(src, 'resvFallbackFields') + grab(src, 'parseReservationFields') + grab(src, 'resReplyPrefill') + '\nreturn { resReplyPrefill };')(DOMParser);

const TABLE = '<table><tr><td>First Name:</td><td>Jen</td></tr><tr><td>Last Name:</td><td>Dosch</td></tr><tr><td>Reservation Date:</td><td>Saturday, December 19</td></tr><tr><td>Time:</td><td>6:30 PM</td></tr><tr><td>Guests:</td><td>4</td></tr></table>';
ok('⛔ the website form\'s table → "All set for Saturday, December 19 at 6:30 PM, Thank You!"', api.resReplyPrefill(TABLE) === 'All set for Saturday, December 19 at 6:30 PM, Thank You!', api.resReplyPrefill(TABLE));
ok('plain "Label: value" lines work too', api.resReplyPrefill('Name: Bob<br>Date: 12/20/2026<br>Time: 7:00 PM') === 'All set for 12/20/2026 at 7:00 PM, Thank You!');
ok('date only → "All set for <date>, Thank You!"', api.resReplyPrefill('Name: Bob<br>Date: 12/20/2026') === 'All set for 12/20/2026, Thank You!');
ok('nothing readable → "All set, Thank You!"', api.resReplyPrefill('hello there') === 'All set, Thank You!' && api.resReplyPrefill('') === 'All set, Thank You!');

const comp = grab(src, 'renderCompose');
ok('⛔ the reply box uses it for "Reservation Confirmation" replies (not "Confirmed." any more)', /const prefill=\(isReply&&isReservation\)\?resReplyPrefill\(e\.body\|\|''\):'';/.test(comp) && !/'Confirmed\.'/.test(comp));
ok('…only on a reply to a reservation email (forwards and other mail stay blank)', /const isReservation=\(e\.subject\|\|''\)\.toLowerCase\(\)\.includes\('reservation confirmation'\);/.test(comp));
// 12/26: its "Label: value" fallback now keeps fields that run together apart (resvFallbackFields, check-resv-runon.mjs);
// everything else in the reader is still the Control Tower's, word for word.
{
  const wt = grab(src, 'parseReservationFields'), old = grab(ct, 'parseReservationFields');
  const WT_FALLBACK = "  if(Object.keys(fields).length<2)resvFallbackFields(htmlBody,fields);   // fields that run together kept apart\n";
  const ctFallback = (old.match(/  if\(Object\.keys\(fields\)\.length<2\)\{[\s\S]*?\n  \}\n/) || [''])[0];
  ok('the field reader is the Control Tower\'s, word for word — but for its fallback, which keeps run-together fields apart (12/26)', !!ctFallback && wt.includes(WT_FALLBACK) && wt.replace(WT_FALLBACK, ctFallback) === old);
}
console.log(bad ? `\n${bad} FAILED` : '\nall ok'); process.exit(bad ? 1 : 0);
