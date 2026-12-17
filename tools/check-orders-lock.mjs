// The customer order list is LOCKED (angelis-backend ordersReadGate, Vinny 12/17 "yes lock it").
//
//     node tools/check-orders-lock.mjs
//
// The Tower reads it with the sync key it holds, and hands that key ONLY to its own staff forms on
// order.angeliscatering.com when they ask. RUNS the real helper + listener out of index.html. Keys are made up.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x))); };
const a = src.indexOf('function ordersReadHeaders(){'), b = src.indexOf("const CATERING_ORDERS_API='https://order.angeliscatering.com/api/orders';");
if (a < 0 || b < a) { console.log('  FAIL  could not find the block'); process.exit(1); }
function rig(store) {
  const ls = { getItem: (k) => (k in store ? store[k] : null) };
  const L = [];
  const window = { addEventListener: (t, f) => { if (t === 'message') L.push(f); } };
  const api = new Function('localStorage', 'window', src.slice(a, b) + '\nreturn { ordersReadHeaders };')(ls, window);
  const send = (origin, data) => { const got = []; const source = { postMessage: (m, o) => got.push([m, o]) }; L.forEach((f) => f({ origin, data, source })); return got; };
  return { ...api, send };
}
let R = rig({ ct_kv_key: 'sync-key-test' });
ok('every order read sends the sync key this device holds', JSON.stringify(R.ordersReadHeaders()) === '{"x-sync-token":"sync-key-test"}');
ok('a device with no key sends no header (the server then says locked)', JSON.stringify(rig({}).ordersReadHeaders()) === '{}');
let got = R.send('https://order.angeliscatering.com', { ctKvKeyAsk: 1 });
ok('the staff form asks → gets the key, addressed ONLY to its origin', got.length === 1 && got[0][0].ctKvKey === 'sync-key-test' && got[0][1] === 'https://order.angeliscatering.com', got);
ok('⛔ any other origin asking gets nothing', R.send('https://evil.example.com', { ctKvKeyAsk: 1 }).length === 0 && R.send('https://vinny4567.github.io', { ctKvKeyAsk: 1 }).length === 0 && R.send('http://order.angeliscatering.com', { ctKvKeyAsk: 1 }).length === 0);
ok('a message that isn’t the ask gets nothing', R.send('https://order.angeliscatering.com', { ctNewOrderAck: 1 }).length === 0);
// every order-list READ in the page goes through the helper (writes are a different matter)
const reads = [...src.matchAll(/fetch\((CATERING_ORDERS_API|AG_ORDERS_API)[^\n]{0,120}/g)].map((m) => m[0]).filter((l) => !/method:'POST'/.test(l));
ok('⛔ every order-list read sends the key (' + reads.length + ' of them)', reads.length >= 3 && reads.every((l) => /headers:ordersReadHeaders\(\)/.test(l)), reads);
const writes = [...src.matchAll(/fetch\((CATERING_ORDERS_API|AG_ORDERS_API),\{method:'(POST|DELETE)'[^\n]{0,160}/g)].map((m) => m[0]);
ok('⛔ every order WRITE from the Tower sends the key too (' + writes.length + ')', writes.length >= 1 && writes.every((l) => /\.\.\.ordersReadHeaders\(\)/.test(l)), writes);
console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
