'use strict';
// Kreslenie na TV: Hádaj, čo kreslím (guess), Dokonči čmáranicu (finish), Skladačka (puzzle) a Pokazený telefón (phone). Papier je v kresba.js, spoločné veci v tv.js.
// Mobil posiela: b = začiatok čiary, m = ďalšie body, u = krok späť, c = zmazať, z = začínam odznova (po pripojení), done = hotovo
let WORDS = { words: [], themes: [] };
const LETTERS = ['sk', 'en', 'uk'];
let drawTop = 1; // koľko bodov je najvyššia polica v priebežnom poradí

const wordIn = (w, l) => { const k = LETTERS.indexOf(l); return w[(k < 0 ? 1 : k) + 1].split('|')[0]; }; // riadok: [zložitosť, sk, en, uk], za | sú ďalšie uznané slová
const dots = p => Array.isArray(p) && p.length > 0 && p.length % 2 === 0 && p.length <= 2000 && p.every(v => Number.isFinite(v));
function ink(p, m) {
  const a = p.paper; if (!a) return false;
  if (m.t === 'b') { if (INKS.concat(RUBBER).indexOf(m.c) < 0 || PENS.indexOf(m.w) < 0 || !dots(m.p) || p.dots > 60000) return false; p.dots += m.p.length; a.begin(m.c, m.w, m.p); }
  else if (m.t === 'm') { if (!dots(m.p) || p.dots > 60000) return false; p.dots += m.p.length; a.move(m.p); }
  else if (m.t === 'u') a.undo(); else if (m.t === 'c') a.clear(); else if (m.t === 'z') { p.dots = 0; a.set([]); } else return false;
  return true;
}
const newPaper = (p, w = 800, canvas = document.createElement('canvas')) => { p.dots = 0; p.paper = Paper(canvas); p.paper.size(w); return canvas; };
const paint = on => stage.classList.toggle('paint', on); // postavy sa zmenšia, aby mala kresba viac miesta
const fresh = (kind, list, ok, n) => { // najprv to, čo ešte nebolo
  let free = list.map((_, i) => i).filter(i => ok(list[i])); const unused = free.filter(i => !used.has(kind + i));
  if (unused.length < n) free.forEach(i => used.delete(kind + i)); else free = unused;
  return shuffle(free).slice(0, n);
};
const spend = (kind, i) => { used.add(kind + i); localStorage.setItem('used2', JSON.stringify([...used])); };

async function drawNight() {
  await hostSays('host_' + rules.draw, L(rules.name));
  if (rules.draw === 'guess') await guessNight(); else if (rules.draw === 'phone') await phoneNight(); else await partyNight();
}

/* ---------- Hádaj, čo kreslím ---------- */
async function guessNight() {
  const n = all().length, each_ = Math.max(1, Math.round({ 5: 4, 8: 8, 12: 14 }[cfg.len] / n)), turns = n * each_, order = shuffle(all());
  drawTop = turns * 800;
  for (let i = 0; i < turns; i++) {
    setNight(Math.min(2, Math.floor(i / turns * 3)), i / turns);
    const p = order[i % n]; if (!p.online) continue;
    await guessTurn(p, T('d_round', { a: i + 1, b: turns }), cfg.level || Math.min(3, 1 + Math.floor(i / turns * 3)), i % 2 === 1);
    if (i === turns - 1 || (turns > 3 && i % 3 === 2)) await standings();
  }
}
// Koľko písmen sa líši. Preklep v dlhšom slove sa uzná
function typos(a, b) {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; }
  return row[b.length];
}
function judge(word, said) { // 2 = správne, 1 = veľmi blízko, 0 = vedľa. Slovo sa uzná v ktoromkoľvek jazyku
  const s = plain(said); let best = 0;
  for (const cell of word.slice(1)) for (const w of cell.split('|')) {
    const t = plain(w), d = typos(s, t);
    if (d <= (t.length > 8 ? 2 : t.length > 4 ? 1 : 0)) return 2;
    if ((t.length > 3 && d <= (t.length > 5 ? 2 : 1)) || (s.length > 3 && t.length > 3 && (t.includes(s) || s.includes(t)))) best = 1;
  }
  return best;
}
const mask = (word, open) => [...word].map((c, i) => /[\s-]/.test(c) ? (c === '-' ? '-' : '\u2002') : open.includes(i) ? c.toUpperCase() : '_').join('\u2006');
async function guessTurn(artist, label, level, chat) {
  const near = x => cfg.level ? x[0] === cfg.level : x[0] === level, picks = fresh('w:', WORDS.words, near, 3), guessers = all().filter(p => p !== artist);
  for (const p of all()) { p.pick = null; p.gain = 0; p.time = 0; p.fx = []; p.guessed = false; mood(p, p === artist ? 'think' : 'idle'); }
  panel.innerHTML = `<div class="big"><h2 style="font-size:112px">${emo('✏️')} ${esc(T('d_now', { name: artist.name }))}</h2><p>${esc(T('d_picks'))}</p></div>`; unfold(panel.firstChild); drawCast(); act(artist, 'hop'); Sfx.play('pop');
  each(p => p === artist ? { v: 'vote', title: 'd_pick', key: label, options: picks.map(i => wordIn(WORDS.words[i], p.lang)) } : wait('d_now', 'd_soon', { name: artist.name }));
  setClock(12000);
  input = (p, m) => { if (p === artist && m.t === 'vote' && picks[m.i] !== undefined && p.pick === null) { p.pick = m.i; p.view.chosen = m.i; Sfx.play('pop'); } };
  await run(() => artist.pick !== null || !artist.online);
  if (!artist.online) return;
  const k = picks[artist.pick === null ? 0 : artist.pick], word = WORDS.words[k], key = 'g' + Math.random(); spend('w:', k);
  // Poradie, v akom sa odkryjú písmená. Každý jazyk má iné slovo
  const opens = {}; for (const l of Object.keys(LANG)) { const w = [...wordIn(word, l)]; opens[l] = shuffle(w.map((_, i) => i).filter(i => !/[\s-]/.test(w[i]))).slice(0, w.length > 7 ? 3 : w.length > 3 ? 2 : 1); }
  let open = 0; const hint = l => mask(wordIn(word, l), opens[l].slice(0, open));

  paint(true); drawCast();
  panel.innerHTML = `<div class="atelier"><div class="sheet"><canvas></canvas></div><div class="desk"><h2>${mini(artist)}<span>${esc(T('d_now', { name: artist.name }))}</span></h2><div class="mask">${esc(hint(cfg.lang))}</div><div class="feed"></div></div></div>`;
  newPaper(artist, 800, panel.querySelector('canvas')); arrive(panel.querySelector('.sheet')); Sfx.play('whoosh');
  const feed = panel.querySelector('.feed'), maskEl = panel.querySelector('.mask');
  const line = (p, text, cls) => { feed.insertAdjacentHTML('afterbegin', `<p class="${cls}">${mini(p)}<b>${esc(p.name)}</b><span>${esc(text)}</span></p>`); while (feed.children.length > 5) feed.lastChild.remove(); feed.firstChild.animate([{ opacity: 0, transform: 'translateY(-24px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: OUT }); };
  const ask = (p, more) => show(p, { v: 'guess', key, mask: hint(p.lang), ...more });
  for (const p of guessers) mood(p, 'think'); drawCast();
  setClock(cfg.dtime * 1000); show(artist, { v: 'draw', key, title: 'd_you', word: wordIn(word, artist.lang), note: 'd_rule' }); for (const p of guessers) ask(p);
  input = (p, m) => {
    if (p === artist) { ink(p, m); return; }
    if (m.t !== 'guess' || p.guessed) return;
    const said = String(m.text || '').replace(/\s+/g, ' ').trim().slice(0, 24); if (!plain(said)) return;
    const how = judge(word, said);
    if (how < 2) { ask(p, { msg: how ? 'd_close' : 'd_no', said }); line(p, how ? T('d_near') : said, how ? 'near' : ''); Sfx.play(how ? 'hint' : 'move'); if (how) act(p, 'hop'); return; }
    p.guessed = true; p.time = clock.left / clock.total; p.gain = 300 + Math.round(p.time * 70) * 10; p.stats.right++; p.stats.time += p.time;
    show(p, wait('d_got', 'gain', { n: p.gain })); line(p, T('d_hit'), 'hit'); mood(p, 'ok'); drawCast(); act(p, 'cheer'); noteOn(p, '+' + p.gain); FX.burst('good', p.x, 760, 12); Sfx.play('good');
  };
  await run(() => {
    const part = 1 - clock.left / clock.total, n = part > .8 ? 3 : part > .6 ? 2 : part > .4 ? 1 : 0;
    if (n > open && n <= opens[cfg.lang].length) { open = n; maskEl.textContent = hint(cfg.lang); Sfx.play('hint'); for (const p of guessers) if (!p.guessed) ask(p, { said: p.view.said, msg: p.view.msg }); }
    return !artist.online || guessers.filter(p => p.online).every(p => p.guessed);
  });
  const hits = guessers.filter(p => p.guessed);
  artist.gain = Math.round(hits.length / guessers.length * 80) * 10; if (artist.gain) { artist.stats.art += hits.length; noteOn(artist, '+' + artist.gain); }
  for (const p of all()) { p.score += p.gain; mood(p, p.gain ? 'ok' : 'bad'); }
  drawCast(); act(artist, hits.length ? 'cheer' : 'shake'); Sfx.play(hits.length ? 'good' : 'bad');
  maskEl.textContent = wordIn(word, cfg.lang); maskEl.classList.add('open'); unfold(maskEl, .8);
  feed.innerHTML = `<p class="sum">${esc(T('d_ok', { a: hits.length, b: guessers.length }))}</p>`;
  each(p => ({ v: 'result', ok: p.gain > 0, title: p.gain ? 'ok' : 'late', head: wordIn(word, p.lang), text: p.gain ? 'gain' : '', vars: { n: p.gain } }));
  await rest(4600); paint(false); calm();
  if (!hits.length) await react('draw_none', artist, 3); else if (hits.length === guessers.length && guessers.length > 1) await react('draw_all', artist, 2); else if (chat) await react('draw_ok', artist, 1);
}

/* ---------- Dokonči čmáranicu a Skladačka ---------- */
// Obe hry majú rovnaký priebeh: všetci naraz kreslia na mobile, potom sa kresby ukážu na TV a každý dá každej cudzej 0 až 10 bodov
async function partyNight() {
  const rounds = { 5: 3, 8: 5, 12: 7 }[cfg.len] || 5; drawTop = rounds * 1100;
  for (let r = 0; r < rounds; r++) {
    setNight(Math.min(2, Math.floor(r / rounds * 3)), r / rounds);
    for (const p of all()) { p.pick = null; p.gain = 0; p.fx = []; p.done = false; mood(p, 'think'); newPaper(p, 640); }
    await (rules.draw === 'finish' ? finishRound : puzzleRound)(T('d_round', { a: r + 1, b: rounds }));
    if (r % 2 === 1 || r === rounds - 1) await standings();
  }
}
// Náhodná čiara, ktorú má každý dokresliť
function squiggle() {
  const r = (a, b) => a + Math.random() * (b - a), kind = Math.floor(r(0, 7)), P = [], turn = r(0, 6.28), size = r(150, 210), more = [];
  const put = (n, f) => { for (let i = 0; i <= n; i++) P.push(f(i / n)); };
  if (kind === 0) { const w = r(1.5, 3); put(40, t => [(t - .5) * 2.6, Math.sin(t * w * 6.28) * .5]); }
  else if (kind === 1) { const w = r(1.6, 2.6); put(50, t => [Math.cos(t * w * 6.28) * (.15 + t), Math.sin(t * w * 6.28) * (.15 + t)]); }
  else if (kind === 2) { const n = 4 + Math.floor(r(0, 3)); for (let i = 0; i <= n; i++) { const a = [(i / n - .5) * 2.6, (i % 2 ? -.5 : .5) * r(.6, 1.2)]; P.push(a, a, a); } }
  else if (kind === 3) put(50, t => [(t - .5) * 2.4 + Math.sin(t * 6.28) * .7, -Math.cos(t * 6.28) * .6 * Math.sin(t * 3.14)]);
  else if (kind === 4) { const g = r(.55, .85); put(40, t => [Math.cos(t * g * 6.28), Math.sin(t * g * 6.28) * .8]); more.push([r(-.3, .3), r(-.3, .3)]); }
  else if (kind === 5) { put(20, t => [-1 + t * .9, -.7 + t * t * 1.4]); put(20, t => [-.1 + t, .7 - Math.sin(t * 3.14) * 1.1]); }
  else { const a = r(2, 4), b = r(1, 3); put(60, t => [Math.sin(t * a * 2.2) * .95, Math.cos(t * b * 2.6) * .85]); }
  const c = Math.cos(turn), s = Math.sin(turn), ox = r(420, 580), oy = r(330, 420);
  const at = ([x, y]) => [Math.round(Math.max(40, Math.min(960, ox + (x * c - y * s) * size * 1.25))), Math.round(Math.max(40, Math.min(710, oy + (x * s + y * c) * size)))];
  return [{ c: INKS[0], w: 18, p: [].concat(...P.map(at)) }].concat(more.map(d => ({ c: INKS[0], w: 38, p: at(d) })));
}
// Kto už odovzdal: zoznam vedľa zadania. tick = čo sa má robiť popri kreslení
async function drawAll(view, tick = () => {}) {
  const list = panel.querySelector('.ready'), key = 'd' + Math.random();
  const ready = () => { list.innerHTML = all().map(p => `<span class="${p.done ? 'on' : ''}">${mini(p)}<i>${p.done ? '✓' : ''}</i></span>`).join(''); };
  ready(); drawCast(); setClock(cfg.dtime * 1000); each(p => ({ v: 'draw', key, slow: true, ...view(p) }));
  input = (p, m) => {
    if (p.done) return;
    if (m.t === 'done') { p.done = true; show(p, wait('w_ready', 'w_others')); mood(p, 'ready'); drawCast(); act(p, 'hop'); Sfx.play('pop'); ready(); return; }
    if (ink(p, m)) p.inked = true; if (m.t === 'z') p.want = true;
  };
  await run(() => { tick(); return everyone(p => p.done); });
  each(() => wait('w_tv', '')); Sfx.play('drum'); await rest(900);
}
async function finishRound(label) {
  const base = squiggle();
  paint(true); drawCast();
  panel.innerHTML = `<div class="atelier"><div class="sheet"><canvas></canvas></div><div class="desk"><h2>${esc(T('d_same'))}</h2><p class="todo">${esc(T('d_same2'))}</p><div class="ready"></div><p class="round">${esc(label)}</p></div></div>`;
  const show_ = Paper(panel.querySelector('canvas')); show_.size(800); show_.set(base); arrive(panel.querySelector('.sheet')); Sfx.play('whoosh');
  each(() => wait('w_tv', '')); await rest(2200);
  await drawAll(() => ({ title: 'd_finish', base }));
  const works = shuffle(all().filter(p => p.paper.strokes.length)).map(p => ({ p }));
  const w = works.length < 4 ? 500 : works.length === 4 ? 372 : 276;
  await exhibit(works, T('d_vote'), `<div class="wallpapers ${works.length > 4 ? 'lots' : ''}">${works.map((_, i) => `<div class="sheet work" data-i="${i}" style="width:${w + 24}px"><div class="page2" style="width:${w}px;height:${w * .75}px"></div><b><em>${i + 1}</em></b></div>`).join('')}</div>`, i => {
    const under = document.createElement('canvas'), b = Paper(under); b.size(640); b.set(base); return [under, works[i].p.paper.canvas];
  });
}

// Skladačka: jeden obrázok majú 2 až 4 hráči, pri piatich a viac vzniknú dva obrázky
const SIDES = { l: [-1, 0, [890, 0, 110, 750]], r: [1, 0, [0, 0, 110, 750]], t: [0, -1, [0, 640, 1000, 110]], b: [0, 1, [0, 0, 1000, 110]] };
// Čiary suseda, ktoré sú pri spoločnom okraji
function edgeOf(p, [bx, by, bw, bh]) {
  const near = (x, y) => x >= bx - 60 && x <= bx + bw + 60 && y >= by - 60 && y <= by + bh + 60, out = []; let n = 0;
  for (const s of p.paper.strokes) {
    let part = null;
    for (let i = 0; i < s.p.length; i += 2) {
      const now = near(s.p[i], s.p[i + 1]);
      if (now && !part) { part = i ? [s.p[i - 2], s.p[i - 1]] : []; out.push({ c: s.c, w: s.w, p: part }); }
      if (part) { part.push(s.p[i], s.p[i + 1]); n += 2; if (!now) part = null; }
    }
  }
  while (n > 7000 && out.length) n -= out.shift().p.length; // správa má najviac 64 KB
  return out;
}
async function puzzleRound(label) {
  const k = fresh('t:', WORDS.themes, () => true, 1)[0], theme = l => WORDS.themes[k][Math.max(0, LETTERS.indexOf(l))]; spend('t:', k);
  const crew = shuffle(all()), half = crew.length > 4 ? Math.ceil(crew.length / 2) : crew.length, groups = [crew.slice(0, half), crew.slice(half)].filter(g => g.length);
  const works = [];
  for (const g of groups) { const cols = g.length === 4 ? 2 : g.length; g.forEach((p, i) => { p.cell = { g, cols, rows: Math.ceil(g.length / cols), x: i % cols, y: Math.floor(i / cols) }; p.inked = p.want = false; works.push({ p }); }); }
  const beside = (p, side) => p.cell.g.find(q => q.cell.x === p.cell.x + SIDES[side][0] && q.cell.y === p.cell.y + SIDES[side][1]), sides = p => Object.keys(SIDES).filter(s => beside(p, s));
  const plan = (g, me) => `<i class="plan" style="grid-template-columns:repeat(${g[0].cell.cols},1fr)">${g.map(p => `<u class="${p === me ? 'on' : ''}"></u>`).join('')}</i>`;
  paint(true); drawCast();
  panel.innerHTML = `<div class="atelier wide"><div class="desk"><p class="todo">${esc(T('d_theme'))}</p><h2>${esc(theme(cfg.lang))}</h2><p class="todo">${esc(T('d_theme2'))}</p><div class="plans">${groups.map(g => plan(g)).join('')}</div><div class="ready"></div><p class="round">${esc(label)}</p></div></div>`;
  unfold(panel.firstChild); Sfx.play('whoosh'); each(() => wait('w_tv', '')); await rest(2600);
  let last = 0;
  await drawAll(p => ({ title: 'd_you', word: theme(p.lang), note: 'd_part', sides: sides(p), cell: [p.cell.cols, p.cell.rows, p.cell.x + p.cell.y * p.cell.cols] }), () => {
    if (performance.now() - last < 350) return; last = performance.now();
    for (const p of crew) for (const s of sides(p)) { const q = beside(p, s); if ((q.inked || p.want) && p.online && !p.done) raw(p.id, { v: 'edge', side: s, s: edgeOf(q, SIDES[s][2]) }); }
    for (const p of crew) p.inked = p.want = false;
  });
  // Diely priletia z rôznych strán a spoja sa do jedného obrázka
  const cw = groups.length > 1 ? (half > 3 ? 320 : 270) : crew.length === 4 ? 345 : crew.length === 3 ? 520 : 610; let i = 0;
  const html = `<div class="wallpapers">${groups.map(g => { const c = g[0].cell; return `<div class="sheet joined" style="width:${cw * c.cols + 24}px"><div class="grid2" style="grid-template-columns:repeat(${c.cols},${cw}px)">${g.map(() => `<div class="work" data-i="${i++}"><div class="page2" style="width:${cw}px;height:${cw * .75}px"></div><b><em>${i}</em></b></div>`).join('')}</div></div>`; }).join('')}</div>`;
  await exhibit(works, T('d_votepart'), html, n => [works[n].p.paper.canvas], theme(cfg.lang), (el, n) => { const c = works[n].p.cell; el.animate([{ transform: `translate(${(c.x - (c.cols - 1) / 2) * 260}px,${(c.y - (c.rows - 1) / 2) * 200 - 40}px) rotate(${(c.x - c.y) * 8 + 5}deg)`, opacity: 0 }, { opacity: 1, offset: .35 }, { transform: 'none', opacity: 1 }], { duration: 760 / speed, easing: IN }); });
}
// Výstava kresieb a hodnotenie. Autorov ukáže až po ňom
async function exhibit(works, question, html, layers, title, enter) {
  if (works.filter(w => w.p.paper.strokes.length).length < 2) { paint(false); calm(); return react('draw_blank', null, 3); }
  const head = text => `<h2 class="ask3">${esc(text)}</h2>`;
  for (const p of all()) mood(p, 'idle'); drawCast();
  panel.innerHTML = head(title || T('d_vote0')) + html;
  const cards = [...panel.querySelectorAll('.work')];
  cards.forEach((el, i) => { layers(i).forEach(c => el.querySelector('.page2').append(c)); if (enter) el.style.opacity = 0; else el.animate([{ transform: 'translateY(-300px) rotate(-6deg)', opacity: 0 }, { opacity: 1, offset: .5 }, { transform: 'none', opacity: 1 }], { duration: 650 / speed, delay: i * 140 / speed, easing: OUT, fill: 'backwards' }); });
  if (enter) { // časti prilietajú po jednej, posledná s veľkým buchnutím
    await rest(500); const order = shuffle(cards.map((_, i) => i));
    for (const [k, i] of order.entries()) {
      cards[i].style.opacity = ''; enter(cards[i], i); Sfx.play('whoosh'); await rest(760);
      if (k < order.length - 1) { Sfx.play('thud'); await rest(order.length > 5 ? 200 : 420); } else { Sfx.play('slam'); quake(); for (const p of all()) act(p, 'hop'); }
    }
    await rest(3000);
  } else { Sfx.play('whoosh'); await rest(2200 + works.length * 500); }

  // Každý dá každej cudzej kresbe 0 až 10 bodov
  panel.querySelector('.ask3').textContent = question; panel.classList.add('voting'); setClock(20000 + works.length * 3000); Sfx.play('hint');
  for (const p of all()) { p.rated = null; mood(p, 'think'); } drawCast(); const key = 'v' + Math.random();
  each(p => ({ v: 'rate', key, n: works.length, mine: works.findIndex(w => w.p === p) }));
  input = (p, m) => {
    if (m.t !== 'rate' || p.rated || !Array.isArray(m.v) || !works.every((w, i) => w.p === p || (Number.isInteger(m.v[i]) && m.v[i] >= 0 && m.v[i] <= 10))) return;
    p.rated = works.map((w, i) => w.p === p ? null : m.v[i]); show(p, wait('w_ready', 'w_others')); mood(p, 'ready'); drawCast(); act(p, 'hop'); Sfx.play('pop');
  };
  try { await run(() => everyone(p => p.rated)); } finally { panel.classList.remove('voting'); }
  each(() => wait('w_tv', '')); Sfx.play('drum'); await rest(1100);
  // Body = priemer × 100, najlepšia kresba dostane 300 navyše
  const mean = works.map((_, i) => { const v = all().filter(p => p.rated && p.rated[i] !== null).map(p => p.rated[i]); return v.length ? Math.round(v.reduce((x, y) => x + y, 0) / v.length * 10) / 10 : 0; }), top = Math.max(...mean);
  const say = (n, l) => { const t = n.toFixed(1); return l === 'en' ? t : t.replace('.', ','); };
  works.forEach((w, i) => {
    w.p.gain = Math.round(mean[i] * 10) * 10 + (top && mean[i] === top ? 300 : 0); w.p.stats.art += mean[i];
    cards[i].querySelector('b').innerHTML = `<span>${esc(w.p.name)}</span><u>${say(mean[i], cfg.lang)}</u>`; cards[i].classList.toggle('best', top > 0 && mean[i] === top);
  });
  for (const p of all()) { p.score += p.gain; mood(p, p.gain >= 500 ? 'ok' : 'idle'); if (p.gain) { noteOn(p, '+' + p.gain); act(p, 'cheer'); } }
  drawCast(); Sfx.play(top ? 'good' : 'bad');
  const best = works.filter((_, i) => top && mean[i] === top); for (const w of best) FX.burst('good', w.p.x, 760, 14);
  each(p => ({ v: 'result', ok: p.gain >= 500, title: 'd_avg', text: 'gain', vars: { x: say(works.reduce((s, w, i) => w.p === p ? mean[i] : s, 0), p.lang), n: p.gain } }));
  if (top) panel.querySelector('.ask3').textContent = T('d_best', { name: best.map(w => w.p.name).join(', ') });
  await rest(6000); paint(false); calm();
  // Nálev raz pochváli najlepšiu kresbu, inokedy si uťahuje z najslabšej
  const low = Math.min(...mean), worst = works.filter((_, i) => mean[i] === low);
  if (low < 4.5 && worst.length === 1 && best.length && Math.random() < .5) await react('draw_bad', worst[0].p, 1); else if (best.length === 1) await react('draw_best', best[0].p, 2);
}

/* ---------- Pokazený telefón ---------- */
// Každý má svoj papier so slovom. Papiere kolujú: jeden kreslí, ďalší napíše, čo vidí, ďalší nakreslí to, čo si prečítal
async function phoneNight() {
  const n = all().length, steps = n < 4 ? 3 : n > 5 && cfg.len > 5 ? 6 : 4, rounds = { 5: 1, 8: 2, 12: 3 }[cfg.len] - (steps > 4 ? 1 : 0) || 1;
  drawTop = rounds * steps * 350;
  for (let r = 0; r < rounds; r++) { await phoneRound(r, rounds, steps); await standings(); }
}
// Kresba pre mobil: správa má najviac 64 KB, preto sa dlhé čiary preriedia
function light(strokes) {
  let list = strokes.map(s => ({ c: s.c, w: s.w, p: s.p.slice() }));
  for (let k = 0; k < 6 && list.reduce((n, s) => n + s.p.length + 6, 0) > 7000; k++) list = list.map(s => ({ c: s.c, w: s.w, p: s.p.filter((_, i) => { const d = i >> 1, end = s.p.length / 2 - 1; return d === 0 || d === end || d % 2 === 0; }) }));
  while (list.reduce((n, s) => n + s.p.length + 6, 0) > 9000) list.shift();
  return list;
}
async function phoneRound(r, rounds, steps) {
  const crew = shuffle(all()), n = crew.length, level = cfg.level || Math.min(3, r + 1), picks = fresh('w:', WORDS.words, w => w[0] === level, n);
  const chains = crew.map((p, i) => ({ word: WORDS.words[picks[i]], list: [] })); for (const i of picks) spend('w:', i);
  const askFor = (c, l) => { for (let i = c.list.length - 1; i >= 0; i--) if (c.list[i].text) return c.list[i].text; return wordIn(c.word, l); }; // čo má nakresliť ďalší
  const chainOf = (p, s) => chains[(crew.indexOf(p) + s) % n];
  for (const p of all()) { p.gain = 0; p.fx = []; }
  for (let s = 0; s < steps; s++) {
    setNight(Math.min(2, Math.floor((r + s / steps) / rounds * 3)), (r + s / steps) / rounds);
    const drawn = s % 2 === 0; paint(true);
    for (const p of all()) { p.done = false; p.said = ''; p.pick = null; mood(p, 'think'); if (drawn) newPaper(p, 640); } drawCast();
    panel.innerHTML = `<div class="atelier wide"><div class="desk"><h2>${emo(drawn ? '✏️' : '👀')} ${esc(T(drawn ? s ? 'd_again' : 'd_pass' : 'd_tell'))}</h2><p class="todo">${esc(T(drawn ? 'd_pass2' : 'd_tell2'))}</p><div class="ready"></div><p class="round">${rounds > 1 ? esc(T('d_round', { a: r + 1, b: rounds })) + ' · ' : ''}${esc(T('d_step', { a: s + 1, b: steps }))}</p></div></div>`;
    unfold(panel.firstChild); Sfx.play('whoosh'); each(() => wait('w_tv', '')); await rest(1500);
    if (drawn) {
      await drawAll(p => ({ title: 'd_you', word: askFor(chainOf(p, s), p.lang), note: 'd_rule' }));
      for (const p of crew) chainOf(p, s).list.push({ p, paper: p.paper });
    } else {
      await tellAll(p => { const l = chainOf(p, s).list; return light(l[l.length - 1].paper.strokes); });
      for (const p of crew) chainOf(p, s).list.push({ p, text: p.said });
    }
  }
  // Papiere sa ukážu jeden po druhom. Uhádnuté body dostane ten, kto písal, aj ten, kto kreslil
  setNight(2, (r + 1) / rounds); const cols = Math.ceil(steps / 2), w = cols > 2 ? 400 : 430;
  for (const c of chains) {
    for (const p of all()) mood(p, 'idle'); drawCast();
    panel.innerHTML = `<h2 class="ask3">${esc(T('d_first', { x: wordIn(c.word, cfg.lang) }))}</h2><div class="wallpapers chain">${Array.from({ length: cols }, (_, i) => `<div class="link"><div class="sheet work" style="width:${w + 24}px;opacity:0"><div class="page2" style="width:${w}px;height:${w * .72}px"></div><b><span>${esc(c.list[i * 2].p.name)}</span></b></div>${c.list[i * 2 + 1] ? '<p class="tale" style="opacity:0"></p>' : ''}</div>`).join('')}</div>`;
    arrive(panel.querySelector('.ask3')); Sfx.play('whoosh'); await rest(1700);
    let word = c.word;
    for (let i = 0; i < cols; i++) {
      const d = c.list[i * 2], t = c.list[i * 2 + 1], link = panel.querySelectorAll('.link')[i], page = link.querySelector('.work');
      link.querySelector('.page2').append(d.paper.canvas); page.style.opacity = ''; arrive(page); act(d.p, 'hop'); Sfx.play('thud'); await rest(2300);
      if (!t) continue;
      const how = t.text && d.paper.strokes.length ? judge(word, t.text) : 0, tale = link.querySelector('.tale');
      tale.innerHTML = `${mini(t.p)}<span style="font-size:${fitName(t.text || T('d_nothing'), w - 110, 40)}px">${esc(t.text || T('d_nothing'))}</span>${how === 2 ? '<i>✓</i>' : ''}`; tale.className = 'tale ' + ['', 'near', 'hit'][how];
      tale.style.opacity = ''; unfold(tale, .8); Sfx.play(how === 2 ? 'good' : 'pop'); act(t.p, how ? 'cheer' : 'hop');
      if (how) for (const [p, k] of [[t.p, how === 2 ? 500 : 200], [d.p, how === 2 ? 300 : 100]]) { p.gain += k; p.score += k; p.stats.art += how === 2 && p === d.p ? 1 : 0; noteOn(p, '+' + k); }
      if (t.text) word = [0, t.text, t.text, t.text];
      if (how) { for (const p of [t.p, d.p]) mood(p, 'ok'); drawCast(); }
      await rest(2300);
    }
    await rest(1300);
  }
  paint(false); calm();
  // Hlasuje sa o hráčovi, za seba sa nedá. Každý hlas je 200 bodov
  for (const p of all()) { p.pick = null; p.votes = 0; mood(p, 'think'); } drawCast();
  panel.innerHTML = `<div class="big"><h2 style="font-size:92px">${esc(T('d_fun'))}</h2><p>${esc(T('d_fun2'))}</p></div>`; unfold(panel.firstChild); Sfx.play('hint');
  const key = 'f' + Math.random(), others = p => all().filter(q => q !== p), lists = new Map(all().map(p => [p.id, others(p)]));
  each(p => ({ v: 'vote', title: 'd_fun', key, options: (lists.get(p.id) || []).map(q => q.name) })); setClock(20000);
  input = (p, m) => { const q = m.t === 'vote' && p.pick === null && (lists.get(p.id) || [])[m.i]; if (!q) return; p.pick = m.i; p.view.chosen = m.i; q.votes++; mood(p, 'ready'); drawCast(); act(p, 'hop'); Sfx.play('pop'); };
  await run(() => everyone(p => p.pick !== null));
  each(() => wait('w_tv', '')); Sfx.play('drum'); await rest(1100);
  const top = Math.max(...all().map(p => p.votes)), best = all().filter(p => top && p.votes === top);
  for (const p of all()) { const k = p.votes * 200; p.gain += k; p.score += k; mood(p, p.gain ? 'ok' : 'idle'); if (k) { noteOn(p, '+' + k); act(p, 'cheer'); } } drawCast();
  if (best.length) { panel.innerHTML = `<div class="big"><h2 style="font-size:92px">${esc(T('d_fun3', { name: best.map(p => p.name).join(', ') }))}</h2></div>`; unfold(panel.firstChild); for (const p of best) FX.burst('good', p.x, 760, 14); Sfx.play('good'); }
  each(p => ({ v: 'result', ok: p.gain > 0, title: 'd_sum', text: 'gain', vars: { n: p.gain } })); await rest(3800);
  await react('draw_chain', best.length === 1 ? best[0] : null, 2);
}
// Všetci naraz píšu, čo vidia na kresbe. Rozpísaný text sa ukladá, aby po vypršaní času neprepadol
async function tellAll(strokes) {
  const list = panel.querySelector('.ready'), key = 't' + Math.random();
  const ready = () => { list.innerHTML = all().map(p => `<span class="${p.done ? 'on' : ''}">${mini(p)}<i>${p.done ? '✓' : ''}</i></span>`).join(''); };
  ready(); setClock(40000); each(p => ({ v: 'tell', key, s: strokes(p) }));
  input = (p, m) => {
    if (p.done || m.t !== 'tell') return;
    const text = String(m.text || '').replace(/\s+/g, ' ').trim().slice(0, 36), ok = !!plain(text); p.said = ok ? text : '';
    if (m.draft || !ok) return;
    p.done = true; show(p, wait('w_ready', 'w_others')); mood(p, 'ready'); drawCast(); act(p, 'hop'); Sfx.play('pop'); ready();
  };
  await run(() => everyone(p => p.done));
  each(() => wait('w_tv', '')); Sfx.play('drum'); await rest(900);
}
