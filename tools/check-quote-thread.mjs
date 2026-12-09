// Catering EMAIL → a reply INSIDE the customer's own email conversation (Vinny 12/08: "is there anyway
// we can make that show in the email thread we have going?"). RUNS the Tower's real listener and
// quoteMailSend against a fake Gmail: what it searches, what it sends, and what it answers the form.
//     node tools/check-quote-thread.mjs
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t); };
const grab = (name) => {
  const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('missing ' + name);
  // the body starts after the parameter list — buildMime destructures {to,subject,…} in its parameters
  let pd = 0, k0 = src.indexOf('(', i);
  for (; k0 < src.length; k0++) { if (src[k0] === '(') pd++; else if (src[k0] === ')' && --pd === 0) break; }
  let d = 0, j = src.indexOf('{', k0);
  for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); }
};
const a = src.indexOf("// ── The catering form's EMAIL button"), b = src.indexOf('// Reservations predates multi-mailbox support', a);
if (a < 0 || b < 0) throw new Error('quote block not found');
const block = src.slice(a, b);
const ORIGIN = 'https://order.angeliscatering.com';

// One fake Tower per scenario. gmail: {found, list, read, send, token}
function tower(g = {}) {
  const calls = [], listeners = [], replies = [];
  const json = (status, body) => ({ ok: status < 300, status, json: async () => body, text: async () => JSON.stringify(body) });
  const fetch = async (url, opts = {}) => {
    calls.push({ url, opts });
    if (/messages\?q=/.test(url)) { if (g.listStatus) return json(g.listStatus, {}); return json(200, g.found === false ? {} : { messages: [{ id: 'm1', threadId: 'T-77' }] }); }
    if (/messages\/m1\?format=metadata/.test(url)) return json(200, { threadId: 'T-77', payload: { headers: [...(g.noMsgId ? [] : [{ name: 'Message-Id', value: '<abc@mail.example.com>' }]), { name: 'Subject', value: g.subject ?? 'Catering order for Saturday' }] } });
    if (/messages\/send$/.test(url)) { if (g.sendThrows) throw new Error('Load failed'); return json(g.sendStatus || 200, { id: 'sent1' }); }
    throw new Error('unexpected fetch ' + url);
  };
  const gmailAccessToken = async (email) => { calls.push({ token: email }); if (g.notConnected) { const e = new Error('not_connected'); e.notConnected = true; throw e; } return 'tok'; };
  const window = { addEventListener: (t, f) => { if (t === 'message') listeners.push(f); } };
  const fn = new Function('window', 'fetch', 'gmailAccessToken', 'btoa', 'unescape',
    [grab('b64url'), grab('encMimeHeader'), grab('buildMime'), block, 'return { quoteMailSend, QUOTE_MAILBOX };'].join('\n'));
  const api = fn(window, fetch, gmailAccessToken, (s) => Buffer.from(s, 'binary').toString('base64'), (s) => s.replace(/%([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))));
  const post = async (data, origin = ORIGIN) => {
    const source = { postMessage: (m, o) => replies.push({ m, o }) };
    await Promise.all(listeners.map((f) => f({ origin, data, source })));
  };
  const sent = () => calls.filter((c) => c.url && /messages\/send$/.test(c.url));
  const raw = () => { const s = sent()[0]; if (!s) return ''; const body = JSON.parse(s.opts.body); return Buffer.from(body.raw.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'); };
  return { api, calls, replies, post, sent, raw, done: () => (replies.find((r) => r.m.ctQuoteMailDone) || {}).m?.ctQuoteMailDone };
}
const Q = (over = {}) => ({ ctQuoteMail: { nonce: 'n1', to: 'dana@example.org', text: 'Hi Dana,\n\nHere is your catering order…\nTotal: $210.00', ...over } });

{ const t = tower(); await t.post(Q());
  const s = t.sent()[0], body = s && JSON.parse(s.opts.body), raw = t.raw();
  ok('⛔ found her email → ONE reply sent, inside her conversation (Gmail threadId)', t.sent().length === 1 && body.threadId === 'T-77');
  ok('…from the catering inbox, to her, as "Re: <her subject>"', /^From: angeliscatering1478@gmail\.com$/m.test(raw) && /^To: dana@example\.org$/m.test(raw) && /^Subject: Re: Catering order for Saturday$/m.test(raw));
  ok('…with In-Reply-To + References = her Message-ID', /^In-Reply-To: <abc@mail\.example\.com>$/m.test(raw) && /^References: <abc@mail\.example\.com>$/m.test(raw));
  ok('…carrying the quote text the form sent', /Total: \$210\.00/.test(raw));
  ok('the token is the CATERING inbox, never reservations', t.calls.filter((c) => c.token).every((c) => c.token === 'angeliscatering1478@gmail.com'));
  ok('the search is her address, newest, last 30 days', decodeURIComponent(t.calls.find((c) => /messages\?q=/.test(c.url || '')).url).includes('q=from:dana@example.org newer_than:30d') && /maxResults=1/.test(t.calls.find((c) => /messages\?q=/.test(c.url || '')).url));
  ok('the form is told: acked, then sent', t.replies[0].m.ctQuoteMailAck === 'n1' && t.done().status === 'sent' && t.replies.every((r) => r.o === ORIGIN)); }
{ const t = tower({ subject: 'RE: Catering order' }); await t.post(Q()); ok('a subject already "Re:" is not doubled', /^Subject: RE: Catering order$/m.test(t.raw())); }
{ const t = tower({ found: false }); await t.post(Q());
  ok('⛔ no email from her in 30 days → NOTHING sent, answer no-thread (the form sends its usual email)', t.sent().length === 0 && t.done().status === 'no-thread' && /no email from dana@example\.org/.test(t.done().why)); }
{ const t = tower({ noMsgId: true }); await t.post(Q()); ok('her email has no Message-ID to answer → nothing sent, no-thread', t.sent().length === 0 && t.done().status === 'no-thread'); }
{ const t = tower({ notConnected: true }); await t.post(Q()); ok('catering inbox not connected → nothing sent, no-thread', t.sent().length === 0 && t.done().status === 'no-thread'); }
{ const t = tower({ listStatus: 500 }); await t.post(Q()); ok('Gmail search fails → nothing sent, no-thread', t.sent().length === 0 && t.done().status === 'no-thread'); }
{ const t = tower({ sendStatus: 400 }); await t.post(Q()); ok('Gmail refuses the send → error (nothing went out)', t.done().status === 'error' && /Gmail 400/.test(t.done().error)); }
{ const t = tower({ sendThrows: true }); await t.post(Q()); ok('⛔ the send request itself breaks → unknown (it MAY have gone; the form must not re-send)', t.done().status === 'unknown'); }
{ const t = tower(); await t.post(Q({ to: 'a@example.org, b@example.org' })); await t.post(Q({ nonce: 'n2', to: 'x@example.org\r\nBcc: y@example.org' }));
  ok('⛔ only ONE plain address: lists or header tricks send nothing', t.sent().length === 0 && t.calls.length === 0); }
{ const t = tower(); await t.post(Q(), 'https://evil.example.com'); await t.post(Q(), 'https://vinny4567.github.io');
  ok('⛔ only the catering site can ask (other origins ignored, no answer)', t.calls.length === 0 && t.replies.length === 0); }
{ const t = tower(); await t.post(Q()); await t.post(Q());
  ok('the same press offered twice sends ONCE (both acked)', t.sent().length === 1 && t.replies.filter((r) => r.m.ctQuoteMailAck === 'n1').length === 2); }

console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
