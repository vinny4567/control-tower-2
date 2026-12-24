// ⛔ The Watch Tower never puts a key in an address it sends to our backend (jarvis-voice) — board wt-jarvis-voice-lockdown,
// 12/23. An address is kept in browser history and in the server's request logs, and an attachment link was opened in a
// new tab with the mail key in it. Now:
//   • the mail key goes as x-mail-token (mailFetch, the floor-plan reader), the Watch Tower token as x-orders-token
//     (Online tab commands, live orders, the busy level);
//   • an attachment chip opens the link the server signed for that one file (12 hours, no key in it), and only the
//     server's own attachment link: no link from the server, no link on the chip;
//   • a thread kept in this tab's cache whose links ran out (or soon will) is drawn again from the refresh, so opening
//     the email again really does bring fresh links (the refresh used to redraw only when the message count changed).
// Each part RUNS the real function out of index.html with a recording fetch, then a scan of the whole page backs it up.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 500))); };
const brace = (from) => { const i = src.indexOf(from); if (i < 0) return ''; let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); } } return ''; };
const line = (from) => { const i = src.indexOf(from); return i < 0 ? '' : src.slice(i, src.indexOf('\n', i)); };
const decode = (v) => v.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const hdr = (o, n) => (o && o.headers ? new Headers(o.headers).get(n) : null);
const BASE = 'https://jv.test';
// a fetch that records what it was asked and answers like the server would
// a fetch that records what it was asked and answers like the server would; like a browser's fetch, it THROWS a TypeError
// for a header it can't send (a value outside Latin-1), before anything is sent
const recorder = (answer = {}) => { const rec = []; const f = async (u, o) => { if (o && o.headers) new Headers(o.headers); rec.push({ u: String(u), o: o || {} }); return { ok: true, status: 200, json: async () => ({}), ...answer }; }; return { rec, f }; };
const run = async (fn) => { try { return { v: await fn() }; } catch (e) { return { err: String((e && e.message) || e) }; } };
const noKeyIn = (u) => !/[?&]key=/.test(u);

console.log('A. mailFetch: the mail key in its header, never in the address');
{
  const MF = line('async function mailFetch(path,opts){');
  ok('(mailFetch is where this check expects it)', !!MF);
  const make = (key, f) => new Function('MAIL_BASE', 'mailKey', 'fetch', 'Headers', MF + '\nreturn mailFetch;')(BASE, () => key, f, Headers);
  if (MF) {
    let R = recorder(), r = await run(() => make('K-mail', R.f)('/mail/list?acct=a1&folder=inbox'));
    const g = R.rec[0] || {};
    ok('a GET goes to exactly the path it was given (no key added to it)', !r.err && g.u === BASE + '/mail/list?acct=a1&folder=inbox', { err: r.err, url: g.u });
    ok('…and carries the mail key as x-mail-token', hdr(g.o, 'x-mail-token') === 'K-mail', hdr(g.o, 'x-mail-token'));
    R = recorder(); r = await run(() => make('K-mail', R.f)('/mail/flag', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"uid":7}' }));
    const p = R.rec[0] || {};
    ok('a POST keeps its method, its body and its Content-Type, and adds x-mail-token', !r.err && p.u === BASE + '/mail/flag' && p.o.method === 'POST' && p.o.body === '{"uid":7}' &&
      hdr(p.o, 'content-type') === 'application/json' && hdr(p.o, 'x-mail-token') === 'K-mail', { err: r.err, url: p.u, method: p.o.method });
    R = recorder(); r = await run(() => make('', R.f)('/mail/list?acct=a1'));
    const n = R.rec[0] || {};
    ok('no key saved: nothing is sent as a key (the server answers 401 and the tab asks for the key, as before)', !r.err && n.u === BASE + '/mail/list?acct=a1' && hdr(n.o, 'x-mail-token') === null, { url: n.u, h: hdr(n.o, 'x-mail-token') });
    R = recorder({ status: 401, ok: false }); r = await run(() => make('wrong', R.f)('/mail/list?acct=a1'));
    ok('a refused key still reads as "unauth"', r.err === 'unauth', r);
    // the path guard (Jarvis's review of af63ea2): the key must never ride to another host
    const AWAY = [['an absolute address', 'https://evil.test/mail/list'], ['"//evil"', '//evil.test/mail/list'], ['".evil.test/x"', '.evil.test/x'],
      ['"@evil.test/x"', '@evil.test/x'], ['"/\\evil"', '/\\evil.test/x'], ['no leading slash', 'mail/list'], ['an empty path', ''], ['not a string', { toString: () => '/mail/list' }]];
    for (const [label, path] of AWAY) {
      const R2 = recorder(); const r2 = await run(() => make('K-mail', R2.f)(path));
      ok('⭐ a path that is not one on our backend (' + label + ') is refused before anything is sent', r2.err === 'bad path' && R2.rec.length === 0, { err: r2.err, sent: R2.rec.map((x) => x.u) });
    }
    for (const path of ['/mail/thread?acct=a1&uid=7&folder=inbox', '/plan/read', '/mail/search?acct=a1&q=' + encodeURIComponent('Test Guest')]) {
      const R3 = recorder(); await run(() => make('K-mail', R3.f)(path));
      const u = R3.rec[0] ? new URL(R3.rec[0].u) : null;
      ok('a real path (' + path.slice(0, 18) + '…) lands on our backend\'s own host', !!u && u.host === new URL(BASE).host && u.pathname === path.split('?')[0], R3.rec[0] && R3.rec[0].u);
    }
  }
}

console.log('\nA2. a saved key that can\'t go in a header reads as NO key: the tab asks again, nothing throws');
{
  const AK = line('function ctAsciiKey(k){'), MK = line('function mailKey(){'), OK = line('function ordersKey(){'), MF = line('async function mailFetch(path,opts){'), LL = brace('async function loadLiveOrders(){');
  ok('(the key getters are where this check expects them)', !!MK && !!OK && !!MF && !!LL);
  const store = {}; const ls = { getItem: (k) => (k in store ? store[k] : null) };
  const put = (v) => { for (const k of ['ct_mail_key', 'ct_orders_key']) { if (v === null) delete store[k]; else store[k] = v; } };
  const getters = new Function('localStorage', AK + '\n' + MK + '\n' + OK + '\nreturn { mailKey, ordersKey };')(ls);
  const KEYS = [['a real key', 'ctmail-Ab3_x-9.Q', true], ['iOS "…" in it', 'ctmail-Ab3…', false], ['a curly quote', 'ctmail-\u201cAb3\u201d', false], ['an en dash', 'ctmail\u2013Ab3', false],
    ['a Latin-1 letter', 'ctmail-Ab3\u00e9', false], ['a space inside', 'ctmail-Ab 3', false], ['a newline', 'ctmail-Ab3\n', false], ['nothing saved', null, false], ['an empty string', '', false]];
  for (const [label, v, good] of KEYS) {
    put(v);
    const m = getters.mailKey(), o = getters.ordersKey();
    ok('mailKey and ordersKey with ' + label + ': ' + (good ? 'the key' : 'no key'), good ? (m === v && o === v) : (m === '' && o === ''), { m, o });
  }
  put('ctmail-Ab3…');
  const R = recorder({ status: 401, ok: false });
  const r = await run(() => new Function('MAIL_BASE', 'localStorage', 'fetch', 'Headers', AK + '\n' + MK + '\n' + MF + '\nreturn mailFetch;')(BASE, ls, R.f, Headers)('/mail/list?acct=a1'));
  ok('⭐ the Email tab with a "…" key saved: no TypeError; it asks without a key and gets "unauth" (the key prompt), as the old address did',
    r.err === 'unauth' && R.rec.length === 1 && hdr(R.rec[0].o, 'x-mail-token') === null, { err: r.err, sent: R.rec.length });
  // (Jarvis, H7 LOW 2 for ct_mail_key) the connect card says WHY when the saved key can't be sent, instead of asking for
  // the key as if none were saved; it never shows the key
  { const MH = brace('function mailHTML(){'), MR = line('function mailKeyRefused(){');
    ok('(the Email tab\'s connect card and mailKeyRefused are where this check expects them)', !!MH && !!MR);
    const card = (v, accts) => { put(v); try { return new Function('localStorage', 'mailx', 'esc', AK + '\n' + MK + '\n' + MR + '\n' + MH + '\nreturn mailHTML();')(ls, { accts }, (x) => String(x)); } catch (e) { return 'THREW ' + e.message; } };
    for (const [label, v] of [['iOS "…"', 'ctmail-Ab3…'], ['a Latin-1 letter', 'ctmail-Ab3\u00e9'], ['a space inside (saved before ctNormKey)', 'ctmail-Ab 3'], ['a newline', 'ctmail-Ab3\n']]) {
      const h = card(v, 'nokey');
      ok('⭐ a saved key with ' + label + ': the card says the saved key can\'t be sent and offers "Re-enter key", not "Connect your inboxes" — and never shows the key',
        /The saved Email key can’t be sent/.test(h) && /has a character that can’t be sent/.test(h) && /onclick="setMailKey\(\)">Re-enter key</.test(h) && !/Connect your inboxes/.test(h) && !h.includes(v) && !h.includes('Ab3'), h.slice(0, 300));
    }
    for (const [label, v, accts] of [['nothing saved', null, 'nokey'], ['an empty string', '', 'nokey'], ['a real key not loaded yet', 'ctmail-Ab3_x-9.Q', 'nokey']]) {
      const h = card(v, accts);
      ok('…' + label + ': "Connect your inboxes", as before', /Connect your inboxes/.test(h) && !/can’t be sent/.test(h), h.slice(0, 200));
    }
    const h = card('ctmail-Ab3_x-9.Q', null);
    ok('…a real key while the inboxes load: the loading line, as before', /Connecting to your inboxes/.test(h) && !/can’t be sent/.test(h), h.slice(0, 200));
    put('ctmail-Ab3…'); }   // what the checks below were given
  // (Jarvis 12/23) the same for the orders key: Online Orders says WHY when the saved key can't be sent, instead of "Not
  // connected" as if none were saved; it never shows the key. Each key is saved on its own, the other one opposite, so a
  // helper that read the wrong key can't pass (0f1db85's Email-card check saved both as one value, so it couldn't tell).
  { const LH = brace('function liveOrdersHTML(){'), OR = line('function ordersKeyRefused(){'), MR = line('function mailKeyRefused(){'), MH = brace('function mailHTML(){');
    ok('(the Online Orders card and ordersKeyRefused are where this check expects them)', !!LH && !!OR && !!MR && !!MH);
    const keys = (mail, orders) => { for (const [k, v] of [['ct_mail_key', mail], ['ct_orders_key', orders]]) { if (v === null) delete store[k]; else store[k] = v; } };
    const ocard = (state) => { try { return new Function('localStorage', 'liveOrders', AK + '\n' + OK + '\n' + OR + '\n' + LH + '\nreturn liveOrdersHTML();')(ls, state); } catch (e) { return 'THREW ' + e.message; } };
    for (const [label, v] of [['iOS "…"', 'ctord-Ab3…'], ['a Latin-1 letter', 'ctord-Ab3\u00e9'], ['a space inside', 'ctord-Ab 3'], ['a newline', 'ctord-Ab3\n']]) {
      keys('ctmail-Ab3_x-9.Q', v); const h = ocard('nokey');
      ok('⭐ a saved orders key with ' + label + ': Online Orders says the saved key can’t be sent and offers "re-enter key", not "Not connected" — and never shows the key',
        /The orders key saved on this device has a character that can’t be sent/.test(h) && /<a href="#" onclick="setOrdersKey\(\);return false"[^>]*>re-enter key<\/a>/.test(h) && !/Not connected/.test(h) && !h.includes(v) && !h.includes('Ab3'), h.slice(0, 300));
    }
    for (const [label, v] of [['nothing saved', null], ['an empty string', ''], ['a real key saved after the card was drawn', 'ctord-Ab3_x-9.Q']]) {
      keys('ctmail-Ab3…', v); const h = ocard('nokey');
      ok('…' + label + ' (with the Email key refused): "Not connected — connect the orders feed", as before', /Not connected — <a href="#" onclick="setOrdersKey\(\);return false"[^>]*>connect the orders feed<\/a>/.test(h) && !/can’t be sent/.test(h), h.slice(0, 200));
    }
    keys('ctmail-Ab3_x-9.Q', 'ctord-Ab3_x-9.Q');
    const bk = ocard('badkey'), ld = ocard(null);
    ok('…a real key the server refused: "Access key rejected — re-enter key", as before', /Access key rejected — <a[^>]*>re-enter key<\/a>/.test(bk) && !/can’t be sent/.test(bk), bk.slice(0, 200));
    ok('…a real key while orders load: the loading line, as before', /Loading orders…/.test(ld) && !/can’t be sent/.test(ld), ld.slice(0, 200));
    // the Email card reads ITS key, not this one
    const mcard = () => { try { return new Function('localStorage', 'mailx', 'esc', AK + '\n' + MK + '\n' + MR + '\n' + MH + '\nreturn mailHTML();')(ls, { accts: 'nokey' }, (x) => String(x)); } catch (e) { return 'THREW ' + e.message; } };
    keys('ctmail-Ab3…', 'ctord-Ab3_x-9.Q'); const m1 = mcard();
    ok('the Email key refused, the orders key fine: the Email card says ITS key can’t be sent', /The saved Email key can’t be sent/.test(m1), m1.slice(0, 200));
    keys(null, 'ctord-Ab3…'); const m2 = mcard();
    ok('no Email key, the orders key refused: the Email card says "Connect your inboxes", as before', /Connect your inboxes/.test(m2) && !/can’t be sent/.test(m2), m2.slice(0, 200));
    // end to end: the real loader draws the real card
    keys('ctmail-Ab3_x-9.Q', 'ctord-Ab3…');
    const el = { innerHTML: '' }, R4 = recorder(), logged4 = [];
    const E = new Function('ORDERS_API', 'localStorage', 'fetch', 'console', 'document',
      "let liveOrders=null, liveOrdersAt=null, ordersSnapshot=null; const saveOrdersSnapshot=()=>{}, snapshotFresh=()=>false;\n" +
      AK + '\n' + OK + '\n' + OR + '\n' + LH + '\n' + LL + '\nreturn loadLiveOrders;')(BASE + '/orders', ls, R4.f, { error: (...a) => logged4.push(a.map(String).join(' ')) }, { getElementById: (id) => (id === 'live-orders-list' ? el : null) });
    const r4 = await run(() => E());
    ok('⭐ end to end: a "…" orders key saved → the real loader draws the can’t-be-sent card; nothing sent, nothing logged', !r4.err && R4.rec.length === 0 && !logged4.length && /can’t be sent/.test(el.innerHTML) && !el.innerHTML.includes('Ab3'),
      { err: r4.err, sent: R4.rec.length, logged4, html: el.innerHTML.slice(0, 160) });
    put('ctmail-Ab3…'); }   // what the checks below were given
  const R2 = recorder(), logged = [];
  const L = new Function('ORDERS_API', 'localStorage', 'fetch', 'console',
    "let liveOrders=null, liveOrdersAt=null, ordersSnapshot=null; const saveOrdersSnapshot=()=>{}, snapshotFresh=()=>false, liveOrdersHTML=()=>'', document={getElementById:()=>null}, noteOrdersFeed=()=>{}, ordersUnreached=()=>{}, ordersBadge=()=>'';\n" +
    AK + '\n' + OK + '\n' + LL + '\nreturn { load: loadLiveOrders, state: () => liveOrders };')(BASE + '/orders', ls, R2.f, { error: (...a) => logged.push(a.map(String).join(' ')) });
  const r2 = await run(() => L.load());
  ok('⭐ live orders with a "…" token saved: shown as not connected (the "set key" link), no request, no error', !r2.err && L.state() === 'nokey' && R2.rec.length === 0 && !logged.length,
    { err: r2.err, state: L.state(), sent: R2.rec.length, logged });
}

console.log('\nA3. the Keys card calls a saved key that can\'t go in a header "missing", so you re-enter it');
{
  const AK = line('function ctAsciiKey(k){'), KM = line('function ctKeysMissing(){');
  ok('(the Keys card\'s check is where this check expects it)', !!AK && !!KM);
  const store = {}; const ls = { getItem: (k) => (k in store ? store[k] : null) };
  const missing = new Function('localStorage', AK + '\n' + KM + '\nreturn ctKeysMissing;')(ls);
  const ALL = { ct_kv_key: 'ctsync-Ab3_x9', ct_office_key: 'Off1ce-Key9', ct_sched_key: 'ctsched-Ab3', ct_mail_key: 'ctmail-Ab3' };
  const set = (o) => { for (const k of Object.keys(store)) delete store[k]; Object.assign(store, o); };
  set(ALL); ok('all four keys good: nothing missing', JSON.stringify(missing()) === '[]', missing());
  set({}); ok('none saved: all four missing', JSON.stringify(missing()) === JSON.stringify(['Sync', 'Back office', 'Schedule', 'Email']), missing());
  const CASES = [['ct_mail_key', 'ctmail-Ab3…', 'Email'], ['ct_kv_key', 'ctsync-\u201cAb3\u201d', 'Sync'], ['ct_office_key', 'Off1ce Key9', 'Back office'], ['ct_sched_key', 'ctsched-Ab3\n', 'Schedule'], ['ct_mail_key', '', 'Email']];
  for (const [k, v, label] of CASES) { set({ ...ALL, [k]: v }); ok('⭐ a saved ' + label + ' key of ' + JSON.stringify(v) + ': shown as missing', JSON.stringify(missing()) === JSON.stringify([label]), missing()); }
}

console.log('\nB. an attachment opens the link the server signed for that one file — never a link with a key in it');
{
  const MA = brace('function mailAttachHTML(mm,acctId,folder){'), ESC = brace('function esc(s){');
  ok('(mailAttachHTML and esc are where this check expects them)', !!MA && !!ESC);
  let keyReads = 0;
  const draw = (atts) => new Function('MAIL_BASE', 'mailKey', 'mailx', ESC + '\n' + MA + '\nreturn mailAttachHTML;')(BASE, () => { keyReads++; return 'SECRET-MAIL-KEY'; }, { acct: 'a1', folder: 'inbox' })(
    { uid: 7, folder: 'inbox', attachments: atts }, 'a1', 'inbox');
  // the opening tag of each chip, with its attributes read the way a browser would
  const chips = (html) => [...html.matchAll(/<(a|span)\b((?:[^>"]|"[^"]*")*)>/g)].filter((m) => /class="mail-attach-chip"/.test(m[2])).map((m) => {
    const at = {}; for (const a of m[2].matchAll(/([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:="([^"]*)")?/g)) at[a[1].toLowerCase()] = a[2] === undefined ? '' : decode(a[2]);
    return { tag: m[1], at };
  });
  const SIGNED = '/mail/attachment?acct=a1&uid=7&folder=inbox&idx=0&exp=1766500000&sig=Zm9v_-YmFy';
  if (MA && ESC) {
    let html = '', c = [];
    try { html = draw([{ idx: 0, filename: 'menu.pdf', contentType: 'application/pdf', size: 2048, url: SIGNED }]); c = chips(html); } catch (e) { html = 'THREW ' + e.message; }
    ok('a chip with the server\'s link opens exactly that link, on our backend', c.length === 1 && c[0].tag === 'a' && c[0].at.href === BASE + SIGNED, c);
    ok('…in a new tab, with nothing else on the tag (class, href, target, rel, title only)', c.length === 1 && c[0].at.target === '_blank' && c[0].at.rel === 'noopener' &&
      Object.keys(c[0].at).sort().join() === 'class,href,rel,target,title', c[0] && Object.keys(c[0].at));
    ok('⛔ the mail key is not read and is nowhere in the page it draws', keyReads === 0 && !html.includes('SECRET-MAIL-KEY') && !/[?&]key=/.test(decode(html)), { keyReads });
    keyReads = 0; html = ''; c = [];
    try { html = draw([{ idx: 1, filename: 'plan.png', contentType: 'image/png', size: 900 }]); c = chips(html); } catch (e) { html = 'THREW ' + e.message; }
    ok('no link from the server: the chip still shows the file, but opens nothing (no href), and says how to get a link', c.length === 1 && c[0].tag === 'span' && !('href' in c[0].at) &&
      html.includes('plan.png') && /open the email again/.test(c[0].at.title || ''), c);
    ok('…and still never falls back to a link with the key', keyReads === 0 && !html.includes('SECRET-MAIL-KEY'), { keyReads });
    const HOSTILE = { 'a javascript: address': 'javascript:alert(1)', 'another site': 'https://evil.test/mail/attachment?x=1', 'a protocol-relative address': '//evil.test/mail/attachment?x=1',
      'a leading space': ' /mail/attachment?x=1', 'a different path': '/mail/attachmentx?x=1', 'the list route': '/mail/list?acct=a1', 'not a string': { toString: () => '/mail/attachment?x=1' } };
    for (const [label, url] of Object.entries(HOSTILE)) {
      let h2 = '', c2 = [];
      try { h2 = draw([{ idx: 0, filename: 'x.pdf', contentType: 'application/pdf', size: 1, url }]); c2 = chips(h2); } catch (e) { h2 = 'THREW ' + e.message; }
      ok('a link that is not the server\'s own attachment link (' + label + ') gets no link at all', c2.length === 1 && c2[0].tag === 'span' && !('href' in c2[0].at), c2);
    }
    let h3 = '', c3 = [];
    try { h3 = draw([{ idx: 0, filename: '"><img src=x onerror=__pwned=1>', contentType: 'application/pdf', size: 1, url: '/mail/attachment?acct=a1"onmouseover="__pwned=1' }]); c3 = chips(h3); } catch (e) { h3 = 'THREW ' + e.message; }
    ok('a quote in the link or the file name stays inside its attribute (no new attribute, no new tag)', c3.length === 1 && c3[0].tag === 'a' &&
      c3[0].at.href === BASE + '/mail/attachment?acct=a1"onmouseover="__pwned=1' && !('onmouseover' in c3[0].at) && !/<img/i.test(h3), c3);
  }
}

console.log('\nC. a cached thread whose links ran out is drawn again from the refresh');
{
  const LS = line('function mailLinksStale(th){');
  ok('(mailLinksStale is where this check expects it)', !!LS);
  const now = Date.now() / 1000;
  const T = (...exps) => ({ messages: [{ uid: 7, attachments: exps.map((e, i) => (e === null ? { idx: i } : { idx: i, url: '/mail/attachment?acct=a1&uid=7&folder=inbox&idx=' + i + (e === 'none' ? '' : '&exp=' + Math.floor(now + e)) + '&sig=x' })) }] });
  if (LS) {
    const stale = new Function(LS + '\nreturn mailLinksStale;')();
    const cases = [['links good for 2 more hours', T(7200), false], ['a link with 30 minutes left', T(1800), true], ['a link that ran out', T(-60), true],
      ['a link with 3630 s left (just outside the hour)', T(3630), false], ['a link with 3570 s left (just inside the hour)', T(3570), true],
      ['one of three ran out', T(7200, -5, 9000), true], ['no link on it', T(null), false], ['a link with no exp', T('none'), false], ['no thread', null, false],
      ['no messages', { messages: null }, false], ['an empty attachment', { messages: [{ attachments: [null] }] }, false], ['a message that is not there', { messages: [null] }, false]];
    for (const [label, th, want] of cases) { let got; try { got = stale(th); } catch (e) { got = 'THREW ' + e.message; } ok('mailLinksStale: ' + label + ' → ' + want, got === want, got); }
  }
  // RUN the real openMailMsg: a cached thread is painted at once, then refreshed underneath
  const OM = brace('async function openMailMsg(uid,folder){');
  ok('(openMailMsg is where this check expects it)', !!OM);
  if (OM) {
    const open = async (cached, fresh) => {
      const renders = [];
      const W = { mailx: { acct: 'a1', folder: 'inbox', lists: {}, searchResults: null, composing: false, composeNew: false }, cache: { 'a1|inbox|7': cached } };
      const f = new Function('W', 'renders', 'fresh', LS + `
        const mailx=W.mailx, MAIL='mail'; let activeTab='mail'; let mailThreadCache=W.cache;
        const renderViewport=()=>renders.push(mailx.selThread);
        const mailFetch=async(p)=>({ok:true,json:async()=>(/^\\/mail\\/msg/.test(p)?{message:fresh.messages[0]}:fresh)});
        const mailSyncSnap=()=>{}, renderMailAccts=()=>{};
        ${OM}
        return openMailMsg;`)(W, renders, fresh);
      const r = await run(() => f(7, 'inbox'));
      return { renders, r, sel: W.mailx.selThread };
    };
    const freshTh = T(43200);
    let o = await open(T(-60), freshTh);
    ok('reopened after its links ran out: painted from the cache, then drawn AGAIN with the fresh links', !o.r.err && o.renders.length === 2 && o.renders[1] === freshTh && o.sel === freshTh, { err: o.r.err, renders: o.renders.length });
    o = await open(T(39600), freshTh);
    ok('reopened while its links are good: painted once, no second draw (no flash), the fresh copy kept for next time', !o.r.err && o.renders.length === 1 && o.sel === freshTh, { err: o.r.err, renders: o.renders.length });
    o = await open(undefined, freshTh);
    ok('never opened before: it ends on the fresh thread, as before', !o.r.err && o.renders.length >= 1 && o.renders[o.renders.length - 1] === freshTh, { err: o.r.err, renders: o.renders.length });
  }
}

console.log('\nD. the floor-plan reader sends the mail key in its header');
{
  const WP = brace('async function wedPdfVision(body){');
  ok('(wedPdfVision is where this check expects it)', !!WP);
  if (WP) {
    const R = recorder({ json: async () => ({ tables: [] }) });
    const r = await run(() => new Function('MAIL_BASE', 'mailKey', 'fetch', WP + '\nreturn wedPdfVision;')(BASE, () => 'K-mail', R.f)({ image: 'data:x' }));
    const g = R.rec[0] || {};
    ok('POST to exactly /plan/read, with the key as x-mail-token and the body as JSON', !r.err && g.u === BASE + '/plan/read' && g.o.method === 'POST' &&
      hdr(g.o, 'x-mail-token') === 'K-mail' && hdr(g.o, 'content-type') === 'application/json' && g.o.body === '{"image":"data:x"}', { err: r.err, url: g.u });
  }
}

console.log('\nE. the Watch Tower token goes as x-orders-token: Online tab commands, live orders, the busy level');
{
  const PC = brace('function pushCmd(action,args,target){'), RC = brace('async function refreshCmdConsole(){'),
    LL = brace('async function loadLiveOrders(){'), SB = brace('function setBusy(level){');
  ok('(pushCmd, refreshCmdConsole, loadLiveOrders and setBusy are where this check expects them)', !!PC && !!RC && !!LL && !!SB);
  const key = () => 'K-orders';
  if (PC) {
    const R = recorder();
    const r = await run(() => new Function('ordersKey', 'CMD_API', 'fetch', 'setTimeout', 'refreshCmdConsole', 'alert', PC + '\nreturn pushCmd;')(key, BASE + '/cmd', R.f, () => {}, () => {}, () => {})('availability', { item: 'Calamari', state: 'off' }, '/menus'));
    const g = R.rec[0] || {};
    ok('an Online tab command keeps its action, item and page in the address, with no key there', !r.err && g.u === BASE + '/cmd/push?action=availability&args=' +
      encodeURIComponent(JSON.stringify({ item: 'Calamari', state: 'off' })) + '&target=' + encodeURIComponent('/menus'), { err: r.err, url: g.u });
    ok('…and the token as x-orders-token', hdr(g.o, 'x-orders-token') === 'K-orders', hdr(g.o, 'x-orders-token'));
  }
  if (RC) {
    const R = recorder();
    const r = await run(() => new Function('ordersKey', 'CMD_API', 'fetch', 'renderCmdConsole', RC + '\nreturn refreshCmdConsole;')(key, BASE + '/cmd', R.f, () => {})());
    const g = R.rec[0] || {};
    ok('the command list: exactly /cmd/list, token as x-orders-token', !r.err && g.u === BASE + '/cmd/list' && hdr(g.o, 'x-orders-token') === 'K-orders', { err: r.err, url: g.u });
  }
  if (LL) {
    const R = recorder({ json: async () => ({ orders: [], updatedAt: '2026-12-23T12:00:00Z' }) });
    const logged = [];
    const r = await run(() => new Function('ordersKey', 'ORDERS_API', 'fetch', 'console',
      "let liveOrders=null, liveOrdersAt=null, ordersSnapshot=null; const saveOrdersSnapshot=()=>{}, snapshotFresh=()=>false, liveOrdersHTML=()=>'', document={getElementById:()=>null}, noteOrdersFeed=()=>{}, ordersUnreached=()=>{}, ordersBadge=()=>'';\n" +
      LL + '\nreturn loadLiveOrders;')(key, BASE + '/orders', R.f, { error: (...a) => logged.push(a.map(String).join(' ')) })());
    const g = R.rec[0] || {};
    ok('live orders: exactly /orders, token as x-orders-token, and the answer read without a hitch', !r.err && !logged.length && g.u === BASE + '/orders' && hdr(g.o, 'x-orders-token') === 'K-orders', { err: r.err, logged, url: g.u });
  }
  const CK = brace('async function checkOrdersKey(k){');
  ok('(checkOrdersKey is where this check expects it)', !!CK);
  if (CK) {
    const R = recorder();
    const r = await run(() => new Function('ORDERS_API', 'fetch', CK + '\nreturn checkOrdersKey;')(BASE + '/orders', R.f)('K-new'));
    const g = R.rec[0] || {};
    ok('the orders-key check: exactly /orders, the pasted key as x-orders-token', !r.err && r.v === 'connected' && g.u === BASE + '/orders' && hdr(g.o, 'x-orders-token') === 'K-new', { err: r.err, v: r.v, url: g.u });
  }
  if (SB) {
    const R = recorder();
    const r = await run(() => new Function('ordersKey', 'BUSY_API', 'fetch', 'localStorage', 'renderBusy', 'busyNote', 'busyNotSent', 'clearTimeout', 'let busyLevel=0, busyNoteTimer=null;\n' + SB + '\nreturn setBusy;')(key, BASE + '/busy/set', R.f, { setItem() {} }, () => {}, () => {}, () => { throw new Error('the level was not taken'); }, () => {})(2));
    const g = R.rec[0] || {};
    ok('the busy level: /busy/set?level=2, token as x-orders-token', !r.err && g.u === BASE + '/busy/set?level=2' && hdr(g.o, 'x-orders-token') === 'K-orders', { err: r.err, url: g.u });
  }
}

console.log('\nF. nowhere on the page does an address to our backend carry a key');
{
  const code = src.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  // every expression that starts from one of our backend's addresses, to the end of its statement
  const uses = [...code.matchAll(/\b(MAIL_BASE|CMD_API|ORDERS_API|BUSY_API|ASK_API)\b[^;\n]*/g)].map((m) => m[0]);
  ok('(the scan finds our backend\'s addresses: ' + uses.length + ')', uses.length >= 12, uses.length);
  const keyed = uses.filter((u) => /key=/.test(u));
  ok('⛔ none of them puts key= in the address', keyed.length === 0, keyed.map((u) => u.slice(0, 120)));
  const mf = [...code.matchAll(/mailFetch\([^;\n]*/g)].map((m) => m[0]).filter((u) => /key=/.test(u));
  ok('⛔ no path handed to mailFetch carries key=', mf.length === 0, mf.map((u) => u.slice(0, 120)));
  const built = [...code.matchAll(/\bu\+='[^']*key=/g)].map((m) => m[0]);
  ok('⛔ no address is extended with key= afterwards (u+=\'&key=…\')', built.length === 0, built);
  // exactly where a token is attached: the functions that talk to our backend, nowhere else (a scheduler feed carrying
  // x-mail-token would hand the mail key to another service)
  const fnOf = (i) => { const m = [...code.slice(0, i).matchAll(/(?:^|\n)(?:async\s+)?function\s+([A-Za-z0-9_$]+)\s*\(/g)].pop(); return m ? m[1] : '?'; };
  const at = (name) => [...code.matchAll(new RegExp("'" + name + "'", 'g'))].map((m) => fnOf(m.index));
  const mailAt = at('x-mail-token'), ordAt = at('x-orders-token');
  ok('x-mail-token is attached in exactly two places: mailFetch and the floor-plan reader', mailAt.length === 2 && mailAt.includes('mailFetch') && mailAt.includes('wedPdfVision'), mailAt);
  ok('x-orders-token in exactly five: the Online tab commands, its list, live orders, the busy level and the orders-key check (12/24)', ordAt.length === 5 && ['pushCmd', 'refreshCmdConsole', 'loadLiveOrders', 'setBusy', 'checkOrdersKey'].every((f) => ordAt.includes(f)), ordAt);
  const schedWithToken = [...code.matchAll(/\b(GMAIL_TOKEN_ENDPOINT|WED_FEED|WED_TS_FEED|TIPS_LOG_URL|EVENTS_TIPS_URL|EVENTS_HOURS_URL)\b[^;\n]*/g)].map((m) => m[0]).filter((u) => /x-(mail|orders)-token/.test(u));
  ok('⛔ no request to the scheduler carries our backend\'s tokens', schedWithToken.length === 0, schedWithToken.map((u) => u.slice(0, 120)));
}

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
