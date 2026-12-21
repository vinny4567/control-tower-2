// 🖥 OFFICE REGISTER: POS → Office register. Vinny 12/20 ("Yes, build it"): a register on his own computer.
// The mini serves it at <POS server>/register/ (same origin as posS.srv, e.g. the :8443 tailnet base).
// Probe <base>/api/health; 404 on /register/ = "Office register is being set up"; nothing answers =
// "Works on the restaurant network only". It opens in its OWN window (no iframe), straight out of the tap.
//
//     node tools/check-office-register.mjs
//
// RUN, not read: the real functions against a fake network.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t); };
const a = src.indexOf('// ---- Office register'), b = src.indexOf('function posSec(s){', a);
if (a < 0 || b < 0) throw new Error('missing the Office register block');
const block = src.slice(a, b);
const BASE = 'https://mini.example.ts.net:8443', LOCAL = 'http://localhost:4320';

async function run(net, srv = BASE, popup = true) {
  const asked = [], opened = [], alerts = [];
  const fetch = async (u, o) => { asked.push(u); const r = net(u); if (r === 'throw') throw new Error('Load failed'); return r; };
  const w = new Function('fetch', 'SRV', 'opened', 'alerts', 'POPUP', `
    const posS={srv:SRV};let draws=0;
    const posRedraw=()=>{draws++}, posCardCss='', posBtn=()=>'';
    const POS_LOCAL_SERVER='${LOCAL}';
    const posBaseUrl=(u)=>String(u).replace(/\\/+$/,'');
    const posProbe=async(u)=>{try{const r=await fetch(u.replace(/\\/+$/,'')+'/api/health');return !!(r&&r.ok)}catch(_){return false}};
    const posFindLocal=async()=>{if(await posProbe(POS_LOCAL_SERVER)){posS.srv=POS_LOCAL_SERVER;return true}return false};
    const window={open:(...x)=>{opened.push(x);return POPUP?{focus(){}}:null}};const alert=(m)=>alerts.push(m);
    function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
    ${block}
    return {posS,check:posRegCheck,open:posRegOpen,html:posRegisterHTML};`)(fetch, srv, opened, alerts, popup);
  await w.check();
  const html = w.html();
  return { w, asked, opened, alerts, html, text: html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') };
}
const R = (status) => ({ ok: status < 300, status });

{ const r = await run((u) => R(200));
  ok('it asks the POS server\'s health, then <base>/register/', r.asked[0] === BASE + '/api/health' && r.asked[1] === BASE + '/register/');
  ok('ready: "The register is ready" and an Open button', /The register is ready/.test(r.text) && /posRegOpen\(\)/.test(r.html));
  r.w.open();
  ok('Open opens <base>/register/ in its OWN named window (never an iframe)', r.opened.length === 1 && r.opened[0][0] === BASE + '/register/' && r.opened[0][1] === 'angelis-office-register');
  ok('the same window is reused on a second tap (named target)', (r.w.open(), r.opened.length === 2 && r.opened[1][1] === r.opened[0][1])); }
{ const r = await run((u) => u.endsWith('/register/') ? R(404) : R(200));
  ok('⛔ /register/ 404: "Office register is being set up", and NO Open button (no blank window)', /Office register is being set up/.test(r.text) && !/posRegOpen\(\)/.test(r.html));
  r.w.open(); ok('…and Open does nothing in that state', r.opened.length === 0); }
{ const r = await run(() => 'throw');
  ok('⛔ nothing answers: "Works on the restaurant network only", no Open button', /Works on the restaurant network only/.test(r.text) && !/posRegOpen\(\)/.test(r.html));
  r.w.open(); ok('…and Open does nothing', r.opened.length === 0); }
{ const r = await run((u) => u.endsWith('/api/health') ? R(503) : R(200));
  ok('the mini answers health with an error: treated as away, not ready', /restaurant network only/.test(r.text)); }
{ const r = await run((u) => u.startsWith(BASE) ? 'throw' : R(200));
  ok('on the mini itself (tailnet address unreachable): falls back to localhost and opens localhost/register/', r.w.posS.srv === LOCAL && /ready/.test(r.text) && (r.w.open(), r.opened[0][0] === LOCAL + '/register/')); }
{ const r = await run((u) => u.startsWith(LOCAL) ? R(200) : 'throw', '');
  ok('no POS server set: finds the local one first', r.w.posS.srv === LOCAL && r.asked.includes(LOCAL + '/register/')); }
{ const r = await run(() => 'throw', '');
  ok('no POS server set and none found: restaurant network only', /restaurant network only/.test(r.text)); }
{ const r = await run((u) => u.endsWith('/register/') ? R(500) : R(200));
  ok('a 500 on /register/ says so with the status, no Open button', /did not answer \(500\)/.test(r.text) && !/posRegOpen\(\)/.test(r.html)); }
{ const r = await run(() => R(200), BASE, false); r.w.open();
  ok('a blocked pop-up says how to allow it', r.alerts.length === 1 && /allow pop-ups/.test(r.alerts[0])); }
{ const fn = src.slice(src.indexOf('function posRegOpen()'), src.indexOf('\n}', src.indexOf('function posRegOpen()')));
  ok('nothing is awaited before window.open in posRegOpen (iPad Safari: a window only straight out of a tap)', !/\bawait\b|async/.test(fn) && /window\.open\(/.test(fn)); }
// ---- wiring ----
ok('it is in the POS rail as "Office register", before Users', /\['register','Office register'\],\['users','Users'\]\];/.test(src));
ok('opening the section runs the check', /if\(s==='register'\)posRegCheck\(\);/.test(src));
ok('entering the POS tab on this section runs it too', /if\(posS\.sec==='register'\)posRegCheck\(\);/.test(src));
ok('the section renders posRegisterHTML', /posS\.sec==='register'\?posRegisterHTML\(\)/.test(src));
ok('no iframe of the register anywhere', !/<iframe[^>]*\/register\//.test(src) && !/register\/[^'"]*['"][^\n]*iframe/i.test(block));
console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
