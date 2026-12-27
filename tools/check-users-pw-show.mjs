// Watch Tower USERS: the password Vinny just set shows on that person's card — Vinny 12/26, via Jarvis: "when im signed
// in as myself i want to be able to see the passwords set for everyone". He chose "show when I set it": the server keeps
// only scrypt hashes, so the screen shows a password only right after he sets it, once the server says it saved.
//
//     node tools/check-users-pw-show.mjs
//
// RUNS the real Users screen block (usersS … usersToggleOff), the real esc and USER_POWERS, and the real first lines of
// renderViewport (everything before its first tab branch) out of index.html, against a fake page, storage, fetch and
// console. Buttons are pressed by running their real onclick text. Every name and password here is made up.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x))); };
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i + 1); if (i < 0 || j < 0) throw new Error('not in index.html: ' + a); return src.slice(i, j); };

const USERS = cut('let usersS={', 'const POS_SECTIONS=');
const ESC = cut('function esc(s){', '\n');
const POWERS = cut('const USER_POWERS=[', 'let usersS={');
const RV_PREFIX = cut('function renderViewport(){', '  // Cmd+P prints the Xmas Eve sheet');   // up to its first tab branch
const strip = (s) => s.split('\n').map((l) => l.replace(/^\s*\/\/.*$/, '').replace(/\s\/\/ .*$/, '')).join('\n');
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

function world({ canMask = true } = {}) {
  const W = { html: '', els: [], shownEls: [], outerWrites: [], writes: [], logs: [], calls: [], listeners: {},
    users: [{ id: 'u_1', name: 'Maria', perms: ['orders'], tabs: ['dashboard'], disabled: false },
            { id: 'u_2', name: 'Sam', perms: [], tabs: ['dashboard'], disabled: false }],
    post: () => ({ status: 500, body: { error: 'no reply set' } }) };
  const store = (name, obj) => ({ getItem: (k) => (k in obj ? obj[k] : null), setItem: (k, v) => { W.writes.push([name, k, String(v)]); obj[k] = String(v); },
    removeItem: (k) => { W.writes.push([name, k, '(removed)']); delete obj[k]; }, clear: () => { W.writes.push([name, '(clear)']); } });
  const localStorage = store('localStorage', { wt_owner_token: 'owner-token-test' }), sessionStorage = store('sessionStorage', {});
  const rec = (lvl) => (...a) => W.logs.push([lvl, ...a]);
  const console = { log: rec('log'), info: rec('info'), warn: rec('warn'), error: rec('error'), debug: rec('debug') };
  const fetch = async (url, opt = {}) => {
    W.calls.push({ url, opt });
    const r = await (opt.method === 'POST' ? W.post(url, JSON.parse(opt.body)) : { status: 200, body: { users: W.users.map((u) => ({ ...u })), powers: [] } });
    return { ok: r.status < 300, status: r.status, json: async () => r.body };
  };
  // a page made from what the screen last drew: its inputs and buttons, and the shown-password lines
  const parse = () => {
    W.els = [];
    for (const m of W.html.matchAll(/<(input|button)\b([^>]*)>/g)) {
      const attrs = {};
      m[2].replace(/([\w:-]+)(?:="([^"]*)")?/g, (_, k, v) => { attrs[k] = v === undefined ? '' : unesc(v); return ''; });
      const el = { tag: m[1], attrs, cls: (attrs.class || '').split(/\s+/), value: attrs.value || '', checked: 'checked' in attrs, disabled: 'disabled' in attrs,
        dataset: Object.fromEntries(Object.entries(attrs).filter(([k]) => k.startsWith('data-')).map(([k, v]) => [k.slice(5), v])),
        styleProps: {}, setAttribute(k, v) { this.attrs[k] = String(v); } };
      el.style = { setProperty: (k, v) => { el.styleProps[k] = v; } };
      if (m[1] === 'button') el.textContent = W.html.slice(m.index + m[0].length, W.html.indexOf('</button>', m.index));
      W.els.push(el);
    }
    W.shownEls = [...W.html.matchAll(/<div class="users-pw-shown"[^>]*>[\s\S]*?<\/div>/g)].map((mm) => {
      const orig = mm[0];
      return { set outerHTML(v) { W.html = W.html.replace(orig, v); W.outerWrites.push(v); } };
    });
  };
  const match = (el, sel) => { let m; if (sel[0] === '.') return el.cls.includes(sel.slice(1)); if ((m = /^input\[data-(\w+)\]$/.exec(sel))) return el.tag === 'input' && m[1] in el.dataset; throw new Error('selector not faked: ' + sel); };
  const scope = { querySelector: (s) => W.els.find((e) => match(e, s)) || null, querySelectorAll: (s) => W.els.filter((e) => match(e, s)) };
  const document = { getElementById: (id) => (W.html.includes(`id="${id}"`) ? scope : null),
    querySelectorAll: (s) => (s === '.users-pw-shown' ? W.shownEls : scope.querySelectorAll(s)) };
  const CSS = { supports: (p, v) => canMask && p === '-webkit-text-security' && v === 'disc' };
  const window = { CSS, addEventListener: (t, f) => { (W.listeners[t] ||= []).push(f); } };
  W.F = new Function('env', `
    const {localStorage, sessionStorage, fetch, document, window, console, CSS} = env;
    const confirm = () => true;
    const WT_USER_API = 'https://order.example.com/api/wt', WT_ROLE = 'owner', WT_USER = null;
    const POS = 'pos';
    let activeTab = POS; const posS = { sec: 'users' };
    const posCardCss = 'padding:10px', posInput = 'padding:6px', posBtn = (c) => 'background:' + c;
    const cfg = { panels: [{ id: 4, emoji: '🍱', name: 'Catering' }] };
    const HOST_RES_PANEL = { id: 3, emoji: '📧', name: 'Reservations' };
    function wtUserTabSpecial() { return { dashboard: ['📊', 'Dashboard'] }; }
    function wtIsOwner() { return true; }
    function rqNameFlush() {}
    ${ESC}
    ${POWERS}
    ${RV_PREFIX}
      env.paint(activeTab === POS && posS.sec === 'users' ? usersHTML() : '<div>(another screen)</div>');
    }
    ${USERS}
    return { go(tab, sec) { activeTab = tab; if (sec) posS.sec = sec; renderViewport(); }, usersLoad, usersS,
      get usersPw() { return usersPw; }, run(code) { return eval(code); } };
  `)({ localStorage, sessionStorage, fetch, document, window, console, CSS, paint: (h) => { W.html = h; parse(); } });
  // press a button the screen drew, by running its real onclick
  W.press = (pred, why) => { const b = W.els.find((e) => e.tag === 'button' && pred(e)); if (!b) throw new Error('no button: ' + why); return W.F.run(b.attrs.onclick); };
  W.edit = (id) => W.press((b) => b.textContent === 'Edit' && b.attrs.onclick.includes(`'${id}'`), 'Edit ' + id);
  W.save = () => W.press((b) => b.textContent === 'Save' || b.textContent === 'Add person', 'Save');
  W.cancel = () => W.press((b) => b.textContent === 'Cancel', 'Cancel');
  W.eye = () => W.els.find((e) => e.cls.includes('uf-pw-eye'));
  W.box = () => W.els.find((e) => e.cls.includes('uf-pw'));
  W.card = (name) => { const i = W.html.indexOf('font-size:15px">' + name + ' '); if (i < 0) return ''; const j = W.html.indexOf('>Edit</button>', i); return W.html.slice(i, j); };
  W.forms = () => (W.html.match(/id="uf-/g) || []).length;
  return W;
}
const NONE = 'Password set — it can’t be shown. To see it, set a new one (Edit).';
const shownIn = (card, pw) => card.includes('Password set: <b') && card.includes('>' + pw + '</b>');
const reply = (W, body, status = 200) => { W.post = (url, b) => { W.lastPost = { url, b }; return { status, body: typeof body === 'function' ? body(url, b) : body }; }; };
const okSet = (u) => ({ user: { ...u }, signedOut: true, pw_set: true });
const PW = 'Fresh-Pass-7781', PW2 = 'Second-Pass-9902';

// ── the box and the 👁 ──────────────────────────────────────────────────────────────────────────────────────────────
let W = world();
await W.F.usersLoad();
ok('(setup) the screen lists two people, no form open', W.card('Maria') && W.card('Sam') && W.forms() === 0, W.html.slice(0, 200));
ok('⭐ every card says its password is set but can’t be shown, and how to see one — and shows no password',
  W.card('Maria').includes(NONE) && W.card('Sam').includes(NONE) && !W.html.includes('Password set:'));
W.edit('u_1');
let b = W.box();
ok('(setup) Edit opens Maria’s form, one form on the page', W.forms() === 1 && W.html.includes('id="uf-u_1"') && !!b);
ok('⭐ the password box: type text, autocomplete off, autocorrect off, autocapitalize off, spellcheck false',
  b.attrs.type === 'text' && b.attrs.autocomplete === 'off' && b.attrs.autocorrect === 'off' && b.attrs.autocapitalize === 'off' && b.attrs.spellcheck === 'false', b.attrs);
ok('…hidden as he types (dots), with 👁 Show beside it (Edit)', /-webkit-text-security:disc/.test(b.attrs.style) && W.eye() && W.eye().textContent === '👁 Show' && W.eye().attrs['aria-pressed'] === 'false', b.attrs.style);
b.value = PW;
const before = W.html;
W.F.run(W.eye().attrs.onclick);
ok('⭐ 👁 shows what was typed, in place: same box, still holding it, no redraw', W.html === before && W.box() === b && b.value === PW && b.styleProps['-webkit-text-security'] === 'none', b.styleProps);
ok('…and the button says 🙈 Hide (pressed)', W.eye().textContent === '🙈 Hide' && W.eye().attrs['aria-pressed'] === 'true');
W.F.run(W.eye().attrs.onclick);
ok('…pressed again, dots again', b.styleProps['-webkit-text-security'] === 'disc' && W.eye().textContent === '👁 Show' && W.eye().attrs['aria-pressed'] === 'false');

// ── a confirmed save shows it, on that card only ──────────────────────────────────────────────────────────────────
reply(W, okSet(W.users[0]));
await W.save();
ok('(setup) the save went to Maria’s address with the typed password', /\/api\/wt\/users\/u_1$/.test(W.lastPost.url) && W.lastPost.b.password === PW, W.lastPost);
ok('⭐ saved and confirmed (pw_set: true) → Maria’s card shows “Password set: …”', W.forms() === 0 && shownIn(W.card('Maria'), PW) && !W.card('Maria').includes(NONE), W.card('Maria'));
ok('…and only hers: Sam’s card still says it can’t be shown', W.card('Sam').includes(NONE) && !W.card('Sam').includes(PW));
ok('…it says it shows only until he leaves this screen', /shown until you leave this screen/.test(W.card('Maria')));
ok('⭐ nothing was written to localStorage or sessionStorage at all', W.writes.length === 0, W.writes);
ok('⭐ nothing was logged', W.logs.length === 0, W.logs);
const withPw = W.calls.filter((c) => JSON.stringify([c.url, c.opt]).includes(PW));
ok('⭐ the only request that carried it is the save itself (the list reloads carry no password)',
  withPw.length === 1 && withPw[0].opt.method === 'POST' && /\/users\/u_1$/.test(withPw[0].url) && W.calls.length === 3, W.calls.map((c) => [c.opt.method || 'GET', c.url]));
ok('…sent with the owner token, as every Users request is', !!withPw[0] && withPw[0].opt.headers['x-wt-owner-token'] === 'owner-token-test');

// a change that sets no password keeps it (the password didn't change)
W.edit('u_1');
ok('(setup) Edit again: the box starts empty, never pre-filled with the shown password', W.box().value === '' && !W.html.includes('value="' + PW + '"'));
const tab = W.els.find((e) => e.dataset.tab === 'dashboard'); tab.checked = false;
reply(W, { user: { ...W.users[0], tabs: [] }, signedOut: false, pw_set: false });
await W.save();
ok('a save that sets no password (only tabs) sends none and keeps the shown one — the password didn’t change',
  !('password' in W.lastPost.b) && shownIn(W.card('Maria'), PW), W.lastPost.b);

// a new password that doesn't save takes the old one off the card
W.edit('u_1');
W.box().value = PW2;
reply(W, { error: 'could not save — store down' }, 500);
await W.save();
ok('a failed save keeps what he typed in the box under the error, as before', W.forms() === 1 && W.box().value === PW2 && /could not save/.test(W.html), W.box().value);
W.cancel();
ok('⭐ a NEW password that failed to save takes the OLD one off the card (it can no longer be sure which is right)',
  W.card('Maria').includes(NONE) && !W.html.includes(PW) && !W.html.includes(PW2) && W.F.usersPw.shown.size === 0, W.card('Maria'));

// ── nothing shown unless the server confirms ──────────────────────────────────────────────────────────────────────
for (const [why, status, body] of [
  ['400 (refused)', 400, { error: 'a password needs at least 10 characters' }],
  ['401 (not the owner)', 401, { error: 'only the owner can manage users' }],
  ['409', 409, { error: 'someone is already called Sam' }],
  ['500 (store down)', 500, { error: 'could not save — store down' }],
  ['200 with no pw_set (a server from before this change)', 200, { user: { id: 'u_1', name: 'Maria', perms: ['orders'], tabs: ['dashboard'] }, signedOut: true }],
  ['200 with pw_set: false', 200, { user: { id: 'u_1', name: 'Maria', perms: ['orders'], tabs: ['dashboard'] }, signedOut: true, pw_set: false }],
  ['200 with pw_set: "true" (a string, not true)', 200, { user: { id: 'u_1', name: 'Maria', perms: ['orders'], tabs: ['dashboard'] }, signedOut: true, pw_set: 'true' }],
  ['200, pw_set: true, but for someone else', 200, { user: { id: 'u_2', name: 'Sam', perms: [], tabs: ['dashboard'] }, signedOut: true, pw_set: true }],
]) {
  W = world();
  await W.F.usersLoad();
  W.edit('u_1'); W.box().value = PW;
  reply(W, body, status);
  await W.save();
  if (W.forms()) W.cancel();
  ok(`⛔ ${why} → no password shown anywhere`, W.F.usersPw.shown.size === 0 && !W.html.includes('Password set:') && !W.html.includes(PW) && W.card('Maria').includes(NONE), W.card('Maria'));
}

// ── adding a person ──────────────────────────────────────────────────────────────────────────────────────────────
W = world();
await W.F.usersLoad();
W.press((e) => /Add a person/.test(e.textContent), 'Add a person');
ok('the Add a person form has the same box: four attributes, dots, 👁', W.html.includes('id="uf-new"') && W.box().attrs.autocorrect === 'off' && W.box().attrs.autocomplete === 'off'
  && W.box().attrs.autocapitalize === 'off' && W.box().attrs.spellcheck === 'false' && /-webkit-text-security:disc/.test(W.box().attrs.style) && W.eye() && W.eye().textContent === '👁 Show');
W.els.find((e) => e.cls.includes('uf-name')).value = 'Lena';
W.box().value = PW;
reply(W, (url, bdy) => { const u = { id: 'u_3', name: bdy.name, perms: [], tabs: ['dashboard'], disabled: false }; W.users.push(u); return { user: u, pw_set: true }; });
await W.save();
ok('⭐ a new person, added and confirmed → their card shows the password set', /\/api\/wt\/users$/.test(W.lastPost.url) && shownIn(W.card('Lena'), PW) && W.card('Maria').includes(NONE), W.card('Lena'));
ok('⭐ …still nothing in storage, nothing logged', W.writes.length === 0 && W.logs.length === 0);

// ── leaving the screen forgets it ────────────────────────────────────────────────────────────────────────────────
const shownWorld = async () => { const X = world(); await X.F.usersLoad(); X.edit('u_1'); X.box().value = PW; reply(X, okSet(X.users[0])); await X.save(); return X; };
for (const [why, tab, sec] of [['another back-office section (Menu items)', 'pos', 'items'], ['another tab (Dashboard)', 'dashboard'], ['the CRM tab', 'crm']]) {
  W = await shownWorld();
  const was = shownIn(W.card('Maria'), PW);
  W.F.go(tab, sec);
  const gone = W.F.usersPw.shown.size === 0;
  W.F.go('pos', 'users');
  ok(`⭐ leaving for ${why} and coming back → it’s gone: the card says it can’t be shown`, was && gone && W.card('Maria').includes(NONE) && !W.html.includes(PW), W.card('Maria'));
}
W = await shownWorld();
W.F.go('pos', 'users');
ok('a redraw while he stays on the screen keeps it', shownIn(W.card('Maria'), PW));

// a reply that lands after he left is not kept
W = world();
await W.F.usersLoad();
W.edit('u_1'); W.box().value = PW;
let release; W.post = () => new Promise((r) => { release = () => r({ status: 200, body: okSet(W.users[0]) }); });
const pending = W.save();
W.F.go('dashboard');
release(); await pending;
W.F.go('pos', 'users');
ok('⭐ a save confirmed AFTER he left the screen is not shown when he comes back', W.F.usersPw.shown.size === 0 && W.card('Maria').includes(NONE) && !W.html.includes(PW), W.card('Maria'));

// a failed save's typed password doesn't outlive the visit either
W = world();
await W.F.usersLoad();
W.edit('u_1'); W.box().value = PW;
reply(W, { error: 'could not save — store down' }, 500);
await W.save();
const kept = W.box().value === PW;
W.F.go('dashboard'); W.F.go('pos', 'users');
ok('a password typed into a save that failed is cleared from the box once he leaves the screen', kept && W.forms() === 1 && W.box().value === '' && !W.html.includes(PW), W.box() && W.box().value);

// 👁 left pressed doesn't outlive the visit either (Jarvis's pin J8, 12/26): back to dots and "👁 Show"
W = world();
await W.F.usersLoad();
W.edit('u_1'); W.box().value = PW;
W.F.run(W.eye().attrs.onclick);
const pressed = W.eye().textContent === '🙈 Hide' && W.box().styleProps['-webkit-text-security'] === 'none';
W.F.go('pos', 'users');
ok('(setup) 👁 pressed: a redraw while he stays on the screen keeps it as he left it (plain box, 🙈 Hide)',
  pressed && W.forms() === 1 && !/-webkit-text-security/.test(W.box().attrs.style) && W.eye().textContent === '🙈 Hide' && W.eye().attrs['aria-pressed'] === 'true', W.box() && W.box().attrs.style);
W.F.go('dashboard'); W.F.go('pos', 'users');
ok('⭐ 👁 left pressed when he leaves: coming back, the box is dots again and the button says 👁 Show (not pressed)',
  W.forms() === 1 && /-webkit-text-security:disc/.test(W.box().attrs.style) && W.eye().textContent === '👁 Show' && W.eye().attrs['aria-pressed'] === 'false',
  { style: W.box() && W.box().attrs.style, eye: W.eye() && W.eye().textContent });

// ── the page going away (reload, sign-out, closing the tab) ──────────────────────────────────────────────────────
W = await shownWorld();
W.edit('u_2'); W.box().value = PW2;
ok('(setup) Maria’s password showing, Sam’s form open with one typed', shownIn(W.card('Maria'), PW) && W.box().value === PW2);
(W.listeners.pagehide || []).forEach((f) => f());
ok('⭐ pagehide forgets it AND takes it off the page, so Back can’t show it', W.F.usersPw.shown.size === 0 && !W.html.includes(PW) && W.card('Maria').includes(NONE) && W.outerWrites.length === 1, W.card('Maria'));
ok('…and empties a password still typed in the box', W.box().value === '');
ok('…without a redraw or a request (it runs as the page is going)', W.calls.filter((c) => c.opt.method === 'POST').length === 1 && W.calls.length === 3);

// ── a password is shown as typed, never as markup ────────────────────────────────────────────────────────────────
W = world();
await W.F.usersLoad();
W.edit('u_1');
const odd = '<b>&"x1234567';
W.box().value = odd;
reply(W, okSet(W.users[0]));
await W.save();
ok('a password with < > & " shows as typed (escaped), never as markup', W.card('Maria').includes('>&lt;b&gt;&amp;&quot;x1234567</b>') && !W.html.includes(odd), W.card('Maria'));

// ── a browser that can't hide text in a plain box ────────────────────────────────────────────────────────────────
W = world({ canMask: false });
await W.F.usersLoad();
W.edit('u_1');
ok('a browser without -webkit-text-security: no 👁, a plain box as before (still the four attributes)',
  !W.eye() && !/-webkit-text-security/.test(W.box().attrs.style) && W.box().attrs.type === 'text' && W.box().attrs.autocorrect === 'off' && W.box().attrs.spellcheck === 'false');

// ── wiring, on the code with the comments stripped ───────────────────────────────────────────────────────────────
const usersCode = strip(USERS), rvCode = strip(RV_PREFIX);
ok('⭐ the Users screen code never writes storage, never logs, never pushes to the cloud KV',
  !/setItem|sessionStorage|console\.|kvPush|kvSet|\/api\/kv/.test(usersCode));
ok('every render checks the screen before any tab is drawn: renderViewport starts rqNameFlush(); usersPwWatch(); with no return before them',
  /^function renderViewport\(\)\{\s*rqNameFlush\(\);\s*usersPwWatch\(\);\s*$/.test(rvCode), rvCode);
ok('the page-hide forget is registered once', (src.match(/window\.addEventListener\('pagehide',usersPwPageHide\)/g) || []).length === 1);

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
