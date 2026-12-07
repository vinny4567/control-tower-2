// THE MENU TAB'S SECOND PANEL — Vinny, 12/06/26: "on the right side here i want to be able
// to pull up a second panel with a second category".
//
//     node tools/check-pos-second-panel.mjs
//
// Panel 2 is the SAME list renderer run with its own search + category swapped into posS
// (posInPanel2), so these check the swap: each panel sees its own filter, panel 1's state
// comes back untouched (even if the renderer throws), the in-list "it's in Pasta" link
// moves the panel it was clicked in, and the open/category survive a reload. The id
// hand-over between panels (posPanelClaim) needs a real DOM — it was checked in a browser.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

let bad = 0;
const ok = (t, c) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t); };
const grab = (name) => {
  let i = src.indexOf('function ' + name + '(');
  if (i === -1) throw new Error('missing ' + name);
  let depth = 0, j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) {
    if (src[k] === '{') depth++;
    else if (src[k] === '}') { depth--; if (depth === 0) { j = k; break; } }
  }
  return src.slice(i, j + 1);
};
const stmt = (start) => { const i = src.indexOf(start); if (i < 0) throw new Error('missing ' + start); return src.slice(i, src.indexOf('})();', i) + 5); };

function world(saved) {
  const ctx = { store: {}, rerenders: 0, redraws: 0 };
  if (saved !== undefined) ctx.store.ct_pos_p2 = saved;
  new Function('ctx', `
    const localStorage={getItem:k=>k in ctx.store?ctx.store[k]:null,setItem:(k,v)=>{ctx.store[k]=String(v)}};
    let posS={q:'',catFilter:'all'};
    let throwNow=false;
    function posItemsBodyHTML(){const out='['+posS.catFilter+'|'+posS.q+']';if(throwNow)throw new Error('boom');
      if(posS.catFilter==='Gone')posS.catFilter='all';return out;}
    function posRerenderList(){ctx.rerenders++;} function posRedraw(){ctx.redraws++;}
    ${src.slice(src.indexOf("const POS_P2_KEY="), src.indexOf('\n', src.indexOf("const POS_P2_KEY=")))}
    ${stmt('let posP2=(()=>')}
    let posPanelActive=1;
    ${grab('posP2Save')}${grab('posInPanel2')}${grab('posItemsBody2HTML')}
    ${grab('posSetQ')}${grab('posSetCat')}${grab('posSetQ2')}${grab('posSetCat2')}${grab('posP2Toggle')}
    ctx.S=()=>posS; ctx.P=()=>posP2; ctx.act=n=>{posPanelActive=n}; ctx.active=()=>posPanelActive;
    ctx.boom=v=>{throwNow=v};
    Object.assign(ctx,{posItemsBodyHTML,posItemsBody2HTML,posSetQ,posSetCat,posSetQ2,posSetCat2,posP2Toggle,posInPanel2});
  `)(ctx);
  return ctx;
}

{
  const w = world();
  ok('closed by default — the Menu tab looks exactly as it did until he asks', w.P().open === false);
  w.posP2Toggle();
  ok('"＋ Second panel" opens it, and redraws the tab', w.P().open === true && w.redraws === 1);
  w.posSetCat('Pasta'); w.posSetQ('chick');                 // panel 1 (last touched)
  w.posSetCat2('Red Wine'); w.posSetQ2('cab');               // panel 2's own controls
  ok('each panel has its own category: left Pasta, right Red Wine',
    w.posItemsBodyHTML() === '[Pasta|chick]' && w.posItemsBody2HTML() === '[Red Wine|cab]');
  ok('…and rendering the right panel leaves the left one\'s state exactly as it was',
    w.S().catFilter === 'Pasta' && w.S().q === 'chick');
  w.boom(true); try { w.posItemsBody2HTML(); } catch (e) {} w.boom(false);
  ok('…even when the renderer throws half-way', w.S().catFilter === 'Pasta' && w.S().q === 'chick' && w.P().catFilter === 'Red Wine');
  w.posSetCat2('Gone'); w.posItemsBody2HTML();
  ok('a category the renderer resets (gone from the menu) resets on the RIGHT, not the left',
    w.P().catFilter === 'all' && w.S().catFilter === 'Pasta');
  // The in-list "it's in Pasta" link calls posSetCat — it must move the panel it is in.
  w.act(2); w.posSetCat('Salads');
  ok('the in-list category link clicked on the right moves the RIGHT panel', w.P().catFilter === 'Salads' && w.S().catFilter === 'Pasta');
  w.act(1); w.posSetCat('Desserts');
  ok('…and clicked on the left moves the left one', w.S().catFilter === 'Desserts' && w.P().catFilter === 'Salads');
  const saved = JSON.parse(w.store.ct_pos_p2 || 'null');
  ok('open + category are remembered for the next visit (search is not)', saved && saved.open === true && saved.catFilter === 'Salads' && !('q' in saved));
  const again = world(w.store.ct_pos_p2);
  ok('…and come back on reload', again.P().open === true && again.P().catFilter === 'Salads' && again.P().q === '');
  w.act(2); w.posP2Toggle();
  ok('✕ closes it, and the left panel takes the controls back', w.P().open === false && w.active() === 1 && w.P().q === '');
  ok('…and stays closed on the next visit', JSON.parse(w.store.ct_pos_p2).open === false);
  w.posSetCat('Pasta');
  ok('closed: the category link can only move the left panel', w.S().catFilter === 'Pasta');
}
{
  const w = world('{not json');
  ok('a garbled saved value opens closed, on every category — not a crash', w.P().open === false && w.P().catFilter === 'all');
}

// Wiring — read, because these are layout and the list redraw, not logic.
const rr = grab('posRerenderList'), html = grab('posItemsHTML');
ok('a redraw refreshes BOTH lists (a price typed on the left is the same item on the right)', /pos-items-body2[\s\S]*posItemsBody2HTML\(\)/.test(rr));
ok('…and hands the ids to the panel last touched afterwards', /posPanelClaim\(\)/.test(rr));
ok('both panels are marked, and touching or focusing one claims it',
  /data-pos-panel="1" onpointerdown="posPanelClaim\(1\)" onfocusin="posPanelClaim\(1\)"/.test(html)
  && /data-pos-panel="2" onpointerdown="posPanelClaim\(2\)" onfocusin="posPanelClaim\(2\)"/.test(html));
ok('side by side when wide, stacked when narrow (flex-wrap, each panel ≥580px)',
  /display:flex;gap:14px;flex-wrap:wrap/.test(html) && (html.match(/flex:1 1 580px/g) || []).length === 2);
// The POS area is capped at 1280px and a full row is ~730px, so two full rows never fit
// side by side. Two-panel mode lifts the cap on the Menu tab and lets the item column give.
ok('two-panel mode marks the lists pos-two (compact columns) — only while the panel is open',
  /class="\$\{posP2\.open\?'pos-two':''\}"/.test(html));
ok('…the header and every row carry pos-cols, so the header stays lined up with the rows',
  /const head=`<div class="pos-cols"/.test(src) && /const rowHTML=r=>`<div class="pos-cols" data-row=/.test(src));
ok('…the CSS gives the item column the slack and narrows "Prints at"',
  /\.pos-two \.pos-cols\{max-width:none!important\}/.test(src)
  && /\.pos-two \.pos-cols>span:nth-child\(2\)\{width:auto!important;flex:1 1 0;min-width:0/.test(src)
  && /\.pos-two \.pos-cols>span:nth-child\(4\)\{width:150px!important/.test(src));
ok('…and the 1280px cap lifts on the Menu tab with two panels open, nowhere else',
  /max-width:\$\{posS\.sec==='items'&&posP2\.open\?'none':'1280px'\}/.test(src));
ok('the right panel\'s picker marks ITS category, not the left one\'s', /posInPanel2\(\(\)=>posCatOptions\(cats\)\)/.test(html));
ok('the caret comes back in the panel it was typed in', /closest\('\[data-pos-panel\]'\)/.test(grab('posRedrawKeepScroll'))
  && /\(root&&root\.querySelector\(sel\)\)\|\|document\.querySelector\(sel\)/.test(grab('posRedrawKeepScroll')));

// "when i open the second panel categories i cant scroll down on them" (12/06): side by side,
// both lists rode ONE page scroll, so the right one went where the 14,000px left one took it.
ok('side by side, each list scrolls on its own (container query at the width they stop wrapping)',
  /@container \(min-width:1174px\)\{\.pos-two \.pos-split-body\{max-height:calc\(100vh - 190px\);min-height:320px;overflow-y:auto;overscroll-behavior:contain\}\}/.test(src)
  && /align-items:flex-start;container-type:inline-size">/.test(html));
ok('…both lists are the scrolling boxes, each named so a redraw can find it again',
  /id="pos-items-body" class="pos-split-body" data-keep-y="items1"/.test(html) && /id="pos-items-body2" class="pos-split-body" data-keep-y="items2"/.test(html));
{
  // RUN the keeper: a list scrolled to 300 is swapped out for a new node and must come back at 300.
  const mk = (name, top) => { const el = { scrollTop: top, scrollLeft: 0, getAttribute: (a) => a === 'data-keep-y' ? name : null }; return el; };
  let nodes = [mk('items1', 2000), mk('items2', 300)];
  const document = { querySelectorAll: (q) => q === '[data-keep-y]' ? nodes : [], getElementById: () => null, activeElement: null, scrollingElement: null, documentElement: null };
  const keep = new Function('document', 'window', 'requestAnimationFrame', grab('posScrollers') + grab('posRedrawKeepScroll') + 'return posRedrawKeepScroll;')(document, { scrollY: 0 }, undefined);
  keep(() => { nodes = [mk('items1', 0), mk('items2', 0)]; });   // the redraw: fresh nodes, at the top
  ok('…and a redraw puts each list back where it was scrolled (data-keep-y)', nodes[0].scrollTop === 2000 && nodes[1].scrollTop === 300);
}

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
