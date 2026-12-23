// ⛔ AN ORDER'S ID AND EVERY FIELD ON IT CAN BE A STRANGER'S TEXT (backend sweep F1, 12/23): the website's save took no key,
// and this page shares its origin (and its keys in localStorage) with the Control Tower. The order cards here — Upcoming
// Orders, the agenda, the catering list, the pickup rows and their editor — escape what they draw and carry the id in
// data-id, read back as text by the click. esc() has no ' in it, so an id inside an onclick '…' string could step out.
// RUNS the real card functions out of index.html on a hostile id and hostile names, beside the same orders with plain
// words: the tags, attributes and handlers must be the same for both (anything the hostile one adds is an injection),
// no handler may carry the id, and the id must come back whole from data-id.
//     node tools/check-order-ids.mjs
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 400))); };

// the page's own code, by name ('' when it isn't there: a FAIL below, never a crash)
const brace = (from) => { const i = src.indexOf(from); if (i < 0) return ''; let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); } } return ''; };
const line = (from) => { const i = src.indexOf(from); return i < 0 ? '' : src.slice(i, src.indexOf('\n', i)); };
const need = (from, got) => { ok('index.html has ' + from.replace(/\(.*$/, ''), !!got); return got; };
const ESC = need('function esc(s){', brace('function esc(s){'));

// ── what a browser would parse ──
function tokens(html) {
  const out = []; const s = String(html); let i = 0;
  while (i < s.length) {
    const lt = s.indexOf('<', i); if (lt < 0) break;
    const m = /^<(\/?)([A-Za-z][A-Za-z0-9-]*)/.exec(s.slice(lt));
    if (!m) { i = lt + 1; continue; }
    const tag = { name: m[2].toLowerCase(), close: m[1] === '/', attrs: [] };
    let j = lt + m[0].length;
    for (;;) {
      while (j < s.length && /[\s/]/.test(s[j])) j++;
      if (j >= s.length) break;
      if (s[j] === '>') { j++; break; }
      const an = /^[^\s"'>/=]+/.exec(s.slice(j)); if (!an) { j++; continue; }
      j += an[0].length; let val = null; let k = j; while (k < s.length && /\s/.test(s[k])) k++;
      if (s[k] === '=') {
        j = k + 1; while (j < s.length && /\s/.test(s[j])) j++;
        if (s[j] === '"' || s[j] === "'") { const q = s[j], e = s.indexOf(q, j + 1); val = s.slice(j + 1, e < 0 ? s.length : e); j = e < 0 ? s.length : e + 1; }
        else { const uv = /^[^\s>]*/.exec(s.slice(j))[0]; val = uv; j += uv.length; }
      }
      tag.attrs.push([an[0].toLowerCase(), val]);
    }
    out.push(tag); i = j;
    if (!tag.close && /^(script|style|title|textarea)$/.test(tag.name)) { const end = s.toLowerCase().indexOf('</' + tag.name, i); tag.raw = s.slice(i, end < 0 ? s.length : end); i = end < 0 ? s.length : end; }
  }
  return out;
}
const decode = (v) => String(v == null ? '' : v).replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
// (a tel: link is built from the phone's digits only — any digits are the same shape)
const skeleton = (html) => tokens(html).map((t) => (t.close ? '/' : '') + t.name + t.attrs.map(([n, v]) => ' ' + n + (/^on|^(href|src)$/.test(n) ? '=' + String(v).replace(/^tel:\d*$/, 'tel:N') : '')).join('') + (t.name === 'script' ? ' {' + t.raw + '}' : '')).join('\n');
const firstDiff = (a, b) => { const A = a.split('\n'), B = b.split('\n'); for (let i = 0; i < Math.max(A.length, B.length); i++) if (A[i] !== B[i]) return { plain: (A[i] || '∅').slice(0, 200), hostile: (B[i] || '∅').slice(0, 200) }; return null; };
const sameShape = (t, plain, hostile) => { const a = skeleton(plain), b = skeleton(hostile); ok(t, a === b && a.length > 0, firstDiff(a, b)); };
// (an id that ends the attribute early leaves the rest as attributes of its own — their NAMES carry it then)
const noHandlerHasId = (t, html, id) => ok(t, !tokens(html).some((x) => x.attrs.some(([n, v]) => /pwned/.test(n) || (/^on/.test(n) && (decode(v).includes(id) || /window\.__pwned/.test(decode(v)))))));
const idsBack = (html, fnName) => tokens(html).filter((x) => x.attrs.some(([n, v]) => n === 'onclick' && v.includes(fnName + '(this.getAttribute('))).map((x) => decode(Object.fromEntries(x.attrs)['data-id']));

// the hostile id steps out of an onclick '…' string and out of a data-id "…"; the plain twin is a legal id of the same length
const HID = "web-x\"');window.__pwned=1;('<b>";
const PID = 'web-plain-order-id-000000000';
const EVIL = '<img src=x onerror="window.__pwned=1">"\'><script>window.__pwned=1</script>';
const T = '2026-12-21';
const order = (id, w) => ({ id, name: w('Test Guest'), eventDateRaw: '2026-12-24', eventTime: w('11:30 AM'), serviceType: 'Delivery', isDelivery: true, total: w('$86.11'),
  guests: w('12'), phone: w('(708) 555-0100'), address: w('1 Test St'), orderDesc: w('Small Tray Pasta'), specialInstructions: w('call first'), printed: true });

// ── 1. Upcoming Orders (rqItems / readyCardHTML) and the agenda (agItems / agendaCardHTML / agDetailHTML) ──
const ra = src.indexOf('function rqItems(){'), rb = src.indexOf('function agendaCardHTML(){');
const fa = src.indexOf("let rqFilter='all';"), fb = src.indexOf('\n', src.indexOf('function rqSetFilter(f){'));
ok('index.html has the Upcoming Orders card', ra > 0 && rb > ra && fa > 0 && fb > fa);
const AGENDA = [line('const AG_KIND='), brace('function agItems(){'), brace('function agDetailHTML(it){'), brace('function agendaCardHTML(){')];
ok('index.html has the agenda card', AGENDA.every(Boolean));
const cards = (o) => {
  const ag = { orders: [o], feed: { events: [] }, at: 1, err: null, loading: false };
  const W = new Function('ag', 'document', 'fetch', 'setTimeout', 'agToday', 'agPretty', 'renderViewport',
    "const CATERING_ORDERS_API='https://order.example.test/api/orders';const DASH='dash';let activeTab='dash';let agMonth='2026-12', agSel='', agOpen={};\n" +
    "function ordersReadHeaders(){return {}}\n" + ESC + '\n' + src.slice(fa, fb) + '\n' + src.slice(ra, rb) + '\n' + AGENDA.join('\n') +
    '\nreturn { readyCardHTML, agendaCardHTML, open(id){ agOpen[id] = true; } };')(
    ag, { activeElement: null, getElementById: () => null, querySelectorAll: () => [] }, () => Promise.reject(new Error('no server')), () => 0, () => T, (d) => d, () => {});
  return W;
};
try {
  const P = cards(order(PID, (s) => s)), E = cards(order(HID, () => EVIL));
  const p = P.readyCardHTML(), e = E.readyCardHTML();
  sameShape('⛔ Upcoming Orders: a hostile order makes the same tags, attributes and handlers as a plain one', p, e);
  noHandlerHasId('⛔ Upcoming Orders: no handler carries the id', e, HID);
  ok('Upcoming Orders: the PAID chip and the → open arrow read the id back from data-id, whole',
    JSON.stringify(idsBack(e, 'rqTogglePaid')) === JSON.stringify([HID]) && JSON.stringify(idsBack(e, 'agOpenCat')) === JSON.stringify([HID]), [idsBack(e, 'rqTogglePaid'), idsBack(e, 'agOpenCat')]);
  P.open('cat:' + PID); E.open('cat:' + HID); P.open(PID); E.open(HID);   // the agenda's open row shows the details too
  const pa = P.agendaCardHTML(), ea = E.agendaCardHTML();
  sameShape('⛔ agenda: a hostile order makes the same tags, attributes and handlers as a plain one', pa, ea);
  noHandlerHasId('⛔ agenda: no handler carries the id', ea, HID);
  ok('agenda: its row, and its → open arrow, read the id back from data-id, whole', JSON.stringify(idsBack(ea, 'agTap')) === JSON.stringify([HID])
    && JSON.stringify(idsBack(ea, 'agOpenCat')) === JSON.stringify([HID]), [idsBack(ea, 'agTap'), idsBack(ea, 'agOpenCat')]);
} catch (err) { ok('the Upcoming Orders card and the agenda render (' + err.message + ')', false); }

// ── 2. the catering list (cateringOrdersHTML) ──
const CO = need('function cateringOrdersHTML(){', brace('function cateringOrdersHTML(){'));
try {
  const list = (o) => new Function('cateringOrders', 'cateringExpanded', ESC + '\n' + CO + '\nreturn cateringOrdersHTML();')([{ ...o, eventDateRaw: '2099-12-24T06:00:00.000Z' }], { [o.id]: true });
  const p = list(order(PID, (s) => s)), e = list(order(HID, () => EVIL));
  sameShape('⛔ catering list: a hostile order makes the same tags, attributes and handlers as a plain one', p, e);
  noHandlerHasId('⛔ catering list: no handler carries the id', e, HID);
  ok('catering list: its row reads the id back from data-id, whole', JSON.stringify(idsBack(e, 'toggleCateringOrder')) === JSON.stringify([HID]), idsBack(e, 'toggleCateringOrder'));
} catch (err) { ok('the catering list renders (' + err.message + ')', false); }

// ── 3. the pickup rows (xmRows / xmRowHTML) and their editor (xmOpen) ──
const XM = [line('const xm12='), brace('function xmTime(o){'), brace('function xmRows(){'), brace('function xmRowHTML(r,showTime){'), brace('function xmOpen(id){')];
ok('index.html has the pickup rows and their editor', XM.every(Boolean));
try {
  const xm = (o) => {
    const form = { innerHTML: '', classList: { add() {}, remove() {}, toggle() {} }, style: {} };
    const el = () => ({ innerHTML: '', style: {}, classList: { add() {}, remove() {}, toggle() {} }, focus() {}, addEventListener() {}, setAttribute() {} });
    const document = { getElementById: (id) => (id === 'xm-form' ? form : el()), querySelector: () => null, querySelectorAll: () => [], body: el() };
    const r = new Function('document', 'xmOrders', 'xmMarks', ESC + '\nlet xmEditing = null, xmBusy = {};\n' + XM.join('\n') + '\nconst rows = xmRows(); xmOpen(rows[0] && rows[0].id); return rows.map((x) => xmRowHTML(x, true)).join("");')(
      document, [{ ...o, serviceType: 'Pickup', isDelivery: false }], { [o.id]: { paper: 'cold' } });   // printed cold, now hot: the reprint buttons show
    return { rows: r, form: form.innerHTML };
  };
  const P = xm(order(PID, (s) => s)), E = xm(order(HID, () => EVIL));
  sameShape('⛔ pickup rows: a hostile order makes the same tags, attributes and handlers as a plain one', P.rows, E.rows);
  noHandlerHasId('⛔ pickup rows: no handler carries the id', E.rows, HID);
  ok('pickup rows: the row, Hot / Cold and the ticket buttons read the id back from data-id, whole', ['xmOpen', 'xmTemp', 'xmTicket'].every((f) => idsBack(E.rows, f).length > 0 && idsBack(E.rows, f).every((x) => x === HID)),
    ['xmOpen', 'xmTemp', 'xmTicket'].map((f) => idsBack(E.rows, f)));
  sameShape('⛔ pickup editor: the same for a hostile order', P.form, E.form);
  noHandlerHasId('⛔ pickup editor: no handler carries the id', E.form, HID);
  ok('pickup editor: "open the order" reads the id back from data-id, whole', JSON.stringify(idsBack(E.form, 'xmOpenOrder')) === JSON.stringify([HID]), idsBack(E.form, 'xmOpenOrder'));
} catch (err) { ok('the pickup rows and editor render (' + err.message + ')', false); }

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
