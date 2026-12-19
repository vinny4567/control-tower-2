// The host version of the Watch Tower shows exactly Vinny's eight tabs.
//
//     node tools/check-host-version.mjs
//
// Vinny 12/10: "i want the host version to have, dashboard, schedule, tipout, reservations, catering,
// private party, calculator, xmas eve. And thats it". RUNS the real HOST block + switchTab guard.
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x))); };
const a = src.indexOf("const TIPS='tips';"), b = src.indexOf('function hostAllows(');
const block = src.slice(a, src.indexOf('\n', b));
const defaults = src.slice(src.indexOf('  {id:1,emoji:'), src.indexOf("  {id:8,emoji:'🧮',name:'Calculator',url:'',launcher:false},") + 80);
const panels = eval('[' + defaults.slice(0, defaults.lastIndexOf('}') + 1) + ']');

function boot(host, cfgPanels = panels) {
  const store = {};
  const localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  const location = { search: host === undefined ? '' : '?host=' + host };
  return new Function('localStorage', 'location', 'URLSearchParams', 'cfg',
    "const DASH='dashboard',ONLINE='online',XMAS='xmas',SPEC='specials',MAIL='mailbox',DOCS='docs',WED='weddings',LIQ='liquor',BANK='banking';\n" +
    block.replace("const TIPS='tips';", '') + '\nreturn {HOST,hostTabs,hostAllows,panelById,store:localStorage};')(localStorage, location, URLSearchParams, { panels: cfgPanels });
}

let H = boot('1');
const names = H.hostTabs().map((t) => t.name);
ok('⛔ ?host=1 turns it on, and the host gets EXACTLY the eight tabs, in the Control Tower\'s order',
  H.HOST && JSON.stringify(names) === JSON.stringify(['Dashboard', 'Schedule', 'Tipout', 'Reservations', 'Catering', 'Private Party', 'Calculator', 'Xmas Eve']), names);
ok('…and it is remembered on the device', H.store.getItem('wt_host') === '1');
for (const id of ['mailbox', 'docs', 'weddings', 'liquor', 'banking', 'pos', 'specials', 'online', 5])
  ok(`⛔ host cannot open ${id}`, !H.hostAllows(id));
ok('Reservations is the Control Tower\'s mailbox panel (3), with no URL', H.panelById(3) && H.panelById(3).id === 3 && !H.panelById(3).url);

H = boot(undefined);
ok('⛔ no ?host → normal Tower: every tab allowed, no Reservations panel added', !H.HOST && H.hostAllows('pos') && H.hostAllows('liquor') && !H.panelById(3));

const guard = /function switchTab\(id\)\{\n  if\(!hostAllows\(id\)\)id=DASH;/.test(src);
ok('⛔ switchTab sends a hidden tab to the Dashboard (every tab change goes through it)', guard);
ok('⛔ the starting tab is checked too (covers ?pane= and a saved tab)', /activeTab=EMBED!=null\?EMBED:\(cfg\.activeTab\|\|DASH\);\nif\(!hostAllows\(activeTab\)\)activeTab=DASH;/.test(src));
ok('no split screen in host mode', /return \{on:!HOST&&!!sp\.on,/.test(src));
ok('no panel editor in host mode', /function openSettings\(\)\{if\(HOST\)return;/.test(src));
ok('the phone bar uses the host list', /function phoneTabs\(\)\{\n  if\(HOST\)return hostTabs\(\);/.test(src) && /\(HOST\?HOST_PHONE_PINS:PHONE_PINS\)/.test(src));

const hm = JSON.parse(readFileSync(new URL('../manifest-host.json', import.meta.url), 'utf8'));
ok('⛔ the host icon opens the HOST version: its manifest starts at ?host=1 (the icon ignores the address it was added from)', hm.start_url === './?host=1');
ok('⛔ …and host mode (by login, or the old switch) offers that manifest before anything else runs', /<link rel="manifest" href="manifest\.json">\n[\s\S]{0,800}?<script>try\{var hq=new URLSearchParams\(location\.search\)\.get\('host'\),hr=localStorage\.getItem\('wt_role'\);if\(hr\?hr==='host':\(hq==='1'\|\|localStorage\.getItem\('wt_host'\)==='1'\)\)\{document\.querySelector\('link\[rel=manifest\]'\)\.href='manifest-host\.json'/.test(src));

// ── the login decides (Vinny 12/11: "that dictates which tabs show") ──
function bootWith(store, search = '') {
  const localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  return new Function('localStorage', 'location', 'URLSearchParams', 'cfg',
    "const DASH='dashboard',ONLINE='online',XMAS='xmas',SPEC='specials',MAIL='mailbox',DOCS='docs',WED='weddings',LIQ='liquor',BANK='banking';\n" +
    block.replace("const TIPS='tips';", '') + '\nreturn {HOST,hostAllows};')(localStorage, { search }, URLSearchParams, { panels });
}
ok('⛔ logged in as host → the host version', bootWith({ wt_role: 'host' }).HOST === true);
ok('⛔ logged in as host, ?host=0 does NOT turn it off any more (that was the way out)', bootWith({ wt_role: 'host' }, '?host=0').HOST === true && !bootWith({ wt_role: 'host' }, '?host=0').hostAllows('pos'));
ok('⛔ logged in as owner → every tab, even on a device the old switch marked host', bootWith({ wt_role: 'owner', wt_host: '1' }).HOST === false && bootWith({ wt_role: 'owner' }, '?host=1').HOST === false);
ok('no login yet → the old switch still works', bootWith({}, '?host=1').HOST === true && bootWith({}).HOST === false);
ok('⛔ a host (or user) sign-out takes back the two keys the login gave', /function wtSignOutNow\(\)\{[\s\S]{0,200}if\(r==='host'\|\|r==='user'\)\{localStorage\.removeItem\('ct_kv_key'\);localStorage\.removeItem\('ct_sched_key'\)\}/.test(src) && /function wtSignOut\(\)\{[\s\S]{0,120}wtSignOutNow\(\)/.test(src));
ok('⛔ the login only stores the keys it knows — sync, schedule and (owner only, 12/19) back office — never anything else the server might send', /for\(const k of \['ct_kv_key','ct_sched_key','ct_office_key'\]\)if\(typeof keys\[k\]==='string'&&keys\[k\]\)localStorage\.setItem\(k,keys\[k\]\);/.test(src));
ok('⛔ the login screen only appears when the server says logins are set up (nobody locked out on day one)', /conf=r\.ok&&\(await r\.json\(\)\)\.configured===true\}catch\(e\)\{conf=false\}\n  if\(!conf\)return;/.test(src));
ok('the password box is a real input (iPad Safari drops pastes into prompt())', /<input id="wt-login-pw" type="password"/.test(src) && !/prompt\([^)]*[Pp]assword/.test(src));

{ const store = { ct_mail_key: 'm', ct_office_key: 'o', ct_mail_snap: '{}', ct_mail_labels: '{}', ct_kv_key: 'k', ct_sched_key: 's', wt_role: 'host' };
  const localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  const blk = src.slice(src.indexOf("const TIPS='tips';"), src.indexOf('\n', src.indexOf('if(HOST){try{HOST_DROP_KEYS')));
  new Function('localStorage', 'location', 'URLSearchParams', 'cfg', "const DASH='dashboard',XMAS='xmas';" + blk.replace("const TIPS='tips';", ''))(localStorage, { search: '' }, URLSearchParams, { panels });
  ok('⛔ a host iPad throws away the Email key, the back-office key and the cached inboxes (it never shows the other mail)', !('ct_mail_key' in store) && !('ct_office_key' in store) && !('ct_mail_snap' in store) && !('ct_mail_labels' in store), store);
  ok('…and keeps the two keys its tabs use', store.ct_kv_key === 'k' && store.ct_sched_key === 's'); }
{ const store = { ct_mail_key: 'm', wt_role: 'owner' };
  const localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  const blk = src.slice(src.indexOf("const TIPS='tips';"), src.indexOf('\n', src.indexOf('if(HOST){try{HOST_DROP_KEYS')));
  new Function('localStorage', 'location', 'URLSearchParams', 'cfg', "const DASH='dashboard',XMAS='xmas';" + blk.replace("const TIPS='tips';", ''))(localStorage, { search: '' }, URLSearchParams, { panels });
  ok('⛔ an owner device keeps its Email key', store.ct_mail_key === 'm'); }

console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
