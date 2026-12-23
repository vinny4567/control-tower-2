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
const recorder = (answer = {}) => { const rec = []; const f = async (u, o) => { rec.push({ u: String(u), o: o || {} }); return { ok: true, status: 200, json: async () => ({}), ...answer }; }; return { rec, f }; };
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
  }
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
      "let liveOrders=null, liveOrdersAt=null, ordersSnapshot=null; const saveOrdersSnapshot=()=>{}, snapshotFresh=()=>false, liveOrdersHTML=()=>'', document={getElementById:()=>null};\n" +
      LL + '\nreturn loadLiveOrders;')(key, BASE + '/orders', R.f, { error: (...a) => logged.push(a.map(String).join(' ')) })());
    const g = R.rec[0] || {};
    ok('live orders: exactly /orders, token as x-orders-token, and the answer read without a hitch', !r.err && !logged.length && g.u === BASE + '/orders' && hdr(g.o, 'x-orders-token') === 'K-orders', { err: r.err, logged, url: g.u });
  }
  if (SB) {
    const R = recorder();
    const r = await run(() => new Function('ordersKey', 'BUSY_API', 'fetch', 'localStorage', 'renderBusy', 'let busyLevel=0;\n' + SB + '\nreturn setBusy;')(key, BASE + '/busy/set', R.f, { setItem() {} }, () => {})(2));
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
}

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
