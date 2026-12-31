'use strict';
// Režimy Polica proti polici (teams), Horúci zemiak (potato) a Klamár (liar). Spoločné veci (otázky, čas, postavy) sú v tv.js.

const ROUNDS = () => ({ 5: 4, 8: 6, 12: 9 })[cfg.len] || 6; // zemiak a klamár: koľko kôl má krátka, stredná a dlhá hra
const atLeast = () => rules.min || (rules.teams || rules.potato || rules.liar ? 2 : 1);
function resetModes() {
  clearTug(); samClear(); paint(false); panel.classList.remove('voting');
  for (const p of all()) { if (p.fell) p.fell.cancel(); p.fell = null; p.team = undefined; p.dead = false; if (p.el) { p.el.style.removeProperty('--k'); p.el.classList.remove('spot'); } }
}
const noteOn = (p, text, cls = 'up') => { const n = document.createElement('div'); n.className = 'note ' + cls; n.textContent = text; p.el.append(n); setTimeout(() => n.remove(), 2400 / speed); };

/* ---------- Polica proti polici ---------- */
// Tímy sa ťahajú lanom ponad kôš. Lano stojí podľa rozdielu bodov; keď jeden tím stiahne druhý až ku košu, hra sa končí.
// Tím dostane priemer bodov svojich hráčov, preto môže byť v jednom o hráča viac.
var tug = null; // at: -1 až 1, kladné = vyhráva ľavý tím, lano ide doľava
const TEAMS = [{ c: '#3f8fd6', light: ['#d3e9fb', '#a3cff3'], deep: ['#17486b', '#0a2236'] }, { c: '#e98a2f', light: ['#fde6ca', '#f8c994'], deep: ['#74400f', '#331a05'] }];
const teamOf = k => all().filter(p => p.team === k), teamName = (k, l) => T('team' + k, {}, l), GAP = 130;
const tugW = () => Math.min(190, 590 / (Math.max(1, teamOf(0).length, teamOf(1).length) + .5));
const middle = () => 960 - tug.at * (GAP + tugW() / 2); // pri plnom posune stojí prvý porazený rovno nad košom
function tugSlot(i) {
  const p = all()[i], w = tugW(), out = GAP + w * (teamOf(p.team).indexOf(p) + .5);
  return { w, x: middle() + (p.team ? out : -out) };
}
function drawTug() {
  const w = tugW(), left = GAP + w * teamOf(0).length, right = GAP + w * teamOf(1).length;
  if (!$('#tug').firstChild) {
    $('#tug').innerHTML = `<i class="zone" style="background:${TEAMS[0].c}"></i><i class="zone" style="background:${TEAMS[1].c}"></i><div class="can">${clay() ? PROP.bin() : BIN}</div>`;
    $('#rope').innerHTML = `<i class="${clay() ? 'img' : ''}" style="left:${-left}px;width:${left + right}px">${clay() ? PROP.rope(Math.round((left + right) * 1.75)) : ''}</i><b></b>`;
    $('#duo').innerHTML = TEAMS.map((t, k) => `<b style="--c:${t.c}"><span>${esc(teamName(k))}</span><em></em></b>`).join('');
  }
  $('#rope').style.transform = `translateX(${middle()}px)`;
  $('#duo').querySelectorAll('em').forEach((el, k) => { el.textContent = tug.score[k]; });
  all().forEach(p => p.el && p.el.style.setProperty('--k', Math.min(1, w / 150)));
}
const clearTug = () => { tug = null; stage.classList.remove('tug'); for (const id of ['#tug', '#duo', '#rope']) $(id).innerHTML = ''; };
async function teamsNight() {
  const n = cfg.len, limit = n * 450;
  shuffle(all()).forEach((p, i) => { p.team = i % 2; });
  tug = { at: 0, score: [0, 0] }; stage.classList.add('tug'); drawCast(); drawTug();
  await hostSays('host_teams', L(rules.name));
  calm();
  panel.innerHTML = `<div class="sides">${TEAMS.map((t, k) => `<div class="side" style="--c:${t.c}"><h2>${esc(teamName(k))}</h2>${teamOf(k).map(p => `<div class="mate">${mini(p)} ${esc(p.name)}</div>`).join('')}</div>`).join('')}</div>`;
  each(p => wait('t_you', 'w_tv', { x: teamName(p.team, p.lang) })); Sfx.play('slam'); await rest(3400);
  let sly = false;
  for (let i = 0; i < n + 5; i++) {
    if (i >= n && tug.score[0] !== tug.score[1]) break; // po poslednej otázke sa hrá ďalej len pri rovnosti
    const now = Math.min(2, Math.floor(i / n * 3)); setNight(now, Math.min(.97, i / n));
    const pack = await vote(i, n);
    if (i % 2 && rules.powers.length) { if (!sly) { sly = true; calm(); await react('tricks', null, 3); } await sabotage(); }
    await question(pack, i < n ? T('question', { a: i + 1, b: n }) : T('t_extra'), rules.answerSeconds * 1000, cfg.level || now + 1);
    if (await shove(limit)) break;
  }
  const win = tug.score[0] === tug.score[1] ? Math.round(Math.random()) : tug.score[0] > tug.score[1] ? 0 : 1;
  if (Math.abs(tug.at) === 1) {
    // Porazení skočia jeden po druhom do koša
    for (const p of teamOf(1 - win)) {
      const to = (x, y, k, r, o = 1) => ({ transform: `translate(${x - 88}px,${y}px) scale(${k}) rotate(${r}deg)`, opacity: o });
      p.fell = p.el.animate([to(p.x, p.y, 1, 0), to((p.x + 960) / 2, p.y - 190, .8, 120), to(960, p.y + 10, .4, 300), to(960, p.y + 70, .3, 330, 0)], { duration: 760 / speed, easing: 'ease-in', fill: 'forwards' });
      Sfx.play('toss'); await rest(620); Sfx.play('thud'); FX.burst('mould', 960, 740, 12);
      $('#tug .can > *').style.transformOrigin = '50% 100%'; $('#tug .can > *').animate([0, -7, 6, -3, 0].map(a => ({ transform: `rotate(${a}deg)` })), 420 / speed);
    }
    for (const p of teamOf(1 - win)) p.dead = true;
    calm(); quake(); await react('team_ko', null, 2);
  }
  return teamDawn(win);
}
// Po otázke: tímy potiahnu a lano sa posunie. Vráti true, keď je jeden tím pri koši
async function shove(limit) {
  const gain = [0, 1].map(k => { const t = teamOf(k); return Math.round(t.reduce((s, p) => s + p.gain, 0) / t.length / 10) * 10; }), before = tug.at, had = tug.score.map((s, k) => Math.max(-s, gain[k]));
  tug.score = tug.score.map((s, k) => s + had[k]);
  const by = had[0] - had[1], strong = by > 0 ? 0 : by < 0 ? 1 : -1; // kto v tomto kole potiahol
  for (const p of all()) { p.fx = []; mood(p, p.team === strong ? 'ok' : strong < 0 ? 'idle' : 'bad'); }
  panel.innerHTML = `<div class="push"><h2>${esc(strong < 0 ? T('t_even') : T('t_push', { x: teamName(strong) }))}</h2><div class="sides">${TEAMS.map((t, k) => `<div class="side" style="--c:${t.c}"><small>${esc(teamName(k))}</small><b>${tug.score[k]}</b><em>${had[k] < 0 ? '−' : '+'}${Math.abs(had[k])}</em></div>`).join('')}</div></div>`;
  drawCast();
  each(p => ({ v: 'result', ok: p.team === strong || strong < 0, title: strong < 0 ? 't_even' : p.team === strong ? 't_we' : 't_they', text: 't_score', vars: { a: tug.score[p.team], b: tug.score[1 - p.team] } }));
  $('#rope').classList.add('taut'); for (const p of all()) { const lean = p.team ? 1 : -1, art = p.el.querySelector('.art'); art.style.transformOrigin = '50% 100%'; art.animate([0, 13, 8, 14, 0].map(a => ({ transform: `rotate(${a * lean * (p.team === strong ? 1 : -.7)}deg)`, easing: IO })), { duration: 1500 / speed }).onfinish = () => { art.style.transformOrigin = ''; }; }
  Sfx.play('push'); await rest(550);
  tug.at = Math.max(-1, Math.min(1, (tug.score[0] - tug.score[1]) / limit));
  $('#rope i').animate([0, -5, 4, -4, 3, 0].map(y => ({ transform: `translateY(${y}px)` })), { duration: 260 / speed, iterations: 4 });
  drawTug(); drawCast(); await rest(2000);
  if (Math.abs(tug.at) === 1) return true;
  const kind = before && Math.sign(before) === -Math.sign(tug.at) ? 'team_turn' : Math.abs(tug.at) > .65 ? 'team_edge' : Math.abs(tug.at) < .12 ? 'team_tight' : 'team_push';
  calm(); await react(kind, null, kind === 'team_edge' ? 3 : 2);
  return false;
}
async function teamDawn(win) {
  const score = tug.score, order = all().sort((a, b) => (b.team === win) - (a.team === win) || b.score - a.score), best = order.filter(p => p.team === win), teams = all().map(p => [p, p.team]);
  await sunrise(); clearTug(); $('#act').textContent = T('act3');
  for (const [p] of teams) { p.dead = false; p.fx = []; if (p.fell) p.fell.cancel(); p.fell = null; p.el.style.removeProperty('--k'); mood(p, 'think'); } drawCast();
  stage.classList.add('gala');
  panel.innerHTML = `<div class="push"><h2>${esc(T('t_who'))}</h2><div class="sides">${TEAMS.map((t, k) => `<div class="side" style="--c:${t.c}"><small>${esc(teamName(k))}</small><b>${score[k]}</b></div>`).join('')}</div></div>`;
  for (let k = 0; k < 3; k++) { Sfx.play('drum'); for (const p of all()) act(p, 'shake'); await rest(1000); }
  for (const [p, k] of teams) { mood(p, k === win ? 'ok' : 'bad'); p.fx = [k === win ? 'crown' : 'sale']; p.el.classList.toggle('out', k !== win); }
  drawCast(); best.forEach(p => act(p, 'hop')); quake(); FX.rain(); Sfx.play('win');
  const r = remark('team_win');
  panel.innerHTML = finalHtml(T('t_win', { x: teamName(win) }), r.text, best.slice(0, 3).map(p => `<div>${mini(p)}<span>${esc(p.name)}<br>${p.score}</span></div>`).join(''));
  unfold(panel.firstChild, .7, 620);
  each(p => ({ v: 'result', ok: p.team === win, title: p.team === win ? 't_youwin' : 't_lost', text: 'whowon', vars: { name: teamName(win, p.lang) } }));
  return again(best[0], r.line);
}

/* ---------- Horúci zemiak ---------- */
// Zemiak drží jeden hráč a len on odpovedá. Správna odpoveď = hodí ho ďalej, zlá = ostáva mu a dostane novú otázku.
// Nikto nevidí, kedy vybuchne: zemiak sa len čoraz rýchlejšie trasie a tiká.
async function potatoNight() {
  const rounds = ROUNDS(); let burned = null;
  await hostSays('host_potato', L(rules.name));
  for (let r = 0; r < rounds; r++) {
    setNight(Math.min(2, Math.floor(r / rounds * 3)), r / rounds);
    burned = await potatoRound(burned, T('p_round', { a: r + 1, b: rounds }), cfg.level || (r < rounds / 2 ? 1 : 2));
    if (r % 2 === 1 || r === rounds - 1) await standings();
  }
}
// Krátka otázka bez obrázka, aby sa dala prečítať so zemiakom v rukách
function quickQuestion(level) {
  let q;
  for (let k = 0; k < 40; k++) {
    q = draw(shuffle(packsNow())[0], level);
    if (!q.img && q.text(cfg.lang).length <= 70) return q;
    if (q.key) used.delete(q.key);
  }
  return q;
}
async function potatoRound(skipped, label, level) {
  const LONG = 44000; let fuse = 20000 + Math.random() * 22000, spent = 0, beat = 0;
  const free = p => p.online, others = p => { const o = all().filter(x => x !== p); return o.some(free) ? o.filter(free) : o; };
  let holder = shuffle(others(skipped))[0];
  calm(); for (const p of all()) p.gain = 0;
  const pot = document.createElement('div'); pot.id = 'potato'; pot.innerHTML = clay() ? PROP.potato() : POTATO; $('#fly').append(pot);
  const at = p => `translate(${p.x - 80}px,${p.y + 74}px)`, spot = () => { for (const p of all()) mood(p, p === holder ? 'think' : 'idle'); drawCast(); };
  pot.style.transform = at(holder);
  // Hodiny výbuchu bežia len tu. Vráti false, keď zemiak vybuchol
  const burn = async (ms, done) => {
    const part = Math.min(ms, fuse); setClock(part, false);
    await run(() => {
      const gone = (spent + (clock.total - clock.left) * speed) / LONG; pot.style.setProperty('--t', (.7 - gone * .58).toFixed(2) + 's');
      if (performance.now() > beat) { beat = performance.now() + (950 - 780 * gone) / speed; Sfx.play('tick'); }
      return done && done();
    });
    const used = (clock.total - clock.left) * speed; fuse -= used; spent += used; return fuse > 20;
  };
  let alive = true;
  try {
    while (alive) {
      const q = quickQuestion(level), order = shuffle([0, 1, 2, 3]), right = order.indexOf(0), answers = l => { const a = q.answers(l); return order.map(i => a[i]); }, me = holder;
      const card = await bigText(`<div class="label"><header><span>${emo('🥔')} ${esc(T('p_has', { name: me.name }))}</span><span>${esc(label)}</span></header><div class="q">${esc(q.text(cfg.lang))}</div></div>`, 200);
      const paint = open => tight(`${card}<div class="answers">${answers(cfg.lang).map((a, i) => `<div class="answer ${!open ? '' : i === right ? 'yes' : 'no'}"><span>${esc(a)}</span><span>${open && me.pick === i ? mini(me) : ''}</span></div>`).join('')}</div>`);
      me.pick = null; spot(); paint(false);
      each(p => p === me ? { v: 'question', img: '', q: q.text(p.lang), answers: answers(p.lang), fx: [] } : wait('p_has', 'p_wait', { name: me.name }));
      input = (p, m) => { if (p === me && m.t === 'answer' && p.pick === null && m.i >= 0 && m.i < 4) { p.pick = m.i; p.view.chosen = m.i; p.time = clock.left / clock.total; } };
      if (!(alive = await burn(15000, () => me.pick !== null || !me.online))) break;
      const ok = me.pick === right; paint(true); mood(me, ok ? 'ok' : 'bad'); drawCast(); Sfx.play(ok ? 'good' : 'bad'); act(me, ok ? 'cheer' : 'shake');
      if (ok) { me.gain += 200; me.stats.right++; me.stats.time += me.time; noteOn(me, '+200'); }
      if (!ok && me.online) { show(me, wait('p_keep', 'p_next')); alive = await burn(1900); continue; }
      let to = null; const targets = others(me);
      if (targets.length > 1 && me.online) {
        show(me, { v: 'toss', targets: targets.map(x => ({ id: x.id, name: x.name, look: x.look })) });
        input = (p, m) => { if (p === me && m.t === 'toss') to = targets.find(x => x.id === m.target) || null; };
        if (!(alive = await burn(6000, () => to || !me.online))) break;
      } else if (!(alive = await burn(900))) break;
      to = to || shuffle(targets)[0]; act(me, 'throw'); Sfx.play('toss'); show(me, wait('p_gone', 'w_tv'));
      const frames = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return { transform: `translate(${me.x - 80 + (to.x - me.x) * t}px,${me.y + 74 - Math.sin(t * Math.PI) * 210}px) rotate(${t * 720}deg)` }; });
      pot.style.transform = at(to); pot.animate(frames, { duration: 560 / speed }); await rest(560);
      if (me.stats) me.stats.evil++;
      holder = to; act(to, 'shake');
    }
  } finally { pot.remove(); }
  // Výbuch
  quake(); Sfx.play('boom'); FX.burst('boom', holder.x, 720, 60); holder.stats.hit++;
  for (const p of all()) { p.fx = p === holder ? ['dark'] : []; mood(p, p === holder ? 'bad' : 'ok'); if (p !== holder) { p.gain += 800; noteOn(p, '+800'); } p.score += p.gain; }
  panel.innerHTML = `<div class="big"><h2 class="boom">${esc(T('p_boom'))}</h2><p>${esc(T('p_burned', { name: holder.name }))}</p></div>`; unfold(panel.firstChild, .5, 420);
  drawCast(); act(holder, 'shake');
  each(p => ({ v: 'result', ok: p !== holder, title: p === holder ? 'p_boom' : 'p_safe', text: 'gain', vars: { n: p.gain } }));
  await rest(3000); const p = holder; calm(); await react('potato', p, 3);
  return holder;
}

/* ---------- Klamár ---------- */
// Otázky sú v content/lies.json: otázka, pravda, dve náhradné klamstvá, zaujímavosť. Každý napíše klamstvo, potom všetci hľadajú pravdu.
const plain = s => String(s).toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '');
const tidy = s => { s = String(s || '').replace(/\s+/g, ' ').trim().replace(/[.!?,;:]+$/, '').slice(0, 28).trim(); return s && s[0].toUpperCase() + s.slice(1); };
async function liarNight() {
  const rounds = ROUNDS(); await hostSays('host_liar', L(rules.name));
  for (let r = 0; r < rounds; r++) {
    setNight(Math.min(2, Math.floor(r / rounds * 3)), r / rounds);
    await liarRound(T('question', { a: r + 1, b: rounds }));
    if (r % 2 === 1 || r === rounds - 1) await standings();
  }
}
async function liarRound(label) {
  const total = L(LIES).length; let left = [...Array(total).keys()].filter(i => !used.has('l:' + i));
  if (!left.length) { left = [...Array(total).keys()]; left.forEach(i => used.delete('l:' + i)); }
  const k = shuffle(left)[0]; used.add('l:' + k); localStorage.setItem('used2', JSON.stringify([...used]));
  const row = l => L(LIES, l)[k], truths = Object.keys(LANG).map(l => plain(row(l)[1])), text = row(cfg.lang)[0];
  const isTrue = s => { const x = plain(s); return truths.some(t => t === x || (x.length > 3 && t.length > 3 && (t.includes(x) || x.includes(t)))); };
  for (const p of all()) { p.pick = null; p.gain = 0; p.time = 0; p.lie = null; p.fx = []; mood(p, 'think'); }
  const raw = await bigText(`<div class="label"><header><span>${esc(L(rules.name))}</span><span>${esc(label)}</span></header><div class="q">${esc(text)}</div></div>`, 300);
  panel.innerHTML = raw; drawCast(); arrive(panel.firstChild); Sfx.play('pop'); each(() => wait('w_read', 'l_soon')); await rest(1200 + text.length * 32);

  // 1. Písanie klamstiev
  setClock(50000); tight(`${raw}<p class="ask2">✍️ ${esc(T('l_write'))}</p>`);
  each(p => ({ v: 'lie', q: row(p.lang)[0] }));
  input = (p, m) => {
    if (m.t !== 'lie' || p.lie) return;
    const s = tidy(m.text); if (!plain(s)) return;
    if (isTrue(s)) return show(p, { v: 'lie', q: row(p.lang)[0], err: 'l_true' });
    p.lie = s; show(p, wait('w_ready', 'w_others')); mood(p, 'ready'); drawCast(); act(p, 'hop'); Sfx.play('pop');
  };
  await run(() => everyone(p => p.lie));

  // 2. Hľadanie pravdy. Rovnaké klamstvá sa spoja, chýbajúce doplnia náhradné
  let options = [{ truth: true, text: l => tidy(row(l)[1]), by: [] }];
  for (const p of all()) if (p.lie) { const same = options.find(o => !o.truth && plain(o.text()) === plain(p.lie)); if (same) same.by.push(p); else { const s = p.lie; options.push({ text: () => s, by: [p] }); } }
  for (const i of shuffle([2, 3])) if (options.length < 4 && !options.some(o => plain(o.text(cfg.lang)) === plain(row(cfg.lang)[i]))) options.push({ text: l => tidy(row(l)[i]), by: [] });
  options = shuffle(options);
  const card = raw.replace('class="q ', 'class="q done ').replace('class="q"', 'class="q done"'), known = new Set();
  const paint = () => tight(`${known.size ? card.replace('class="label', 'class="label over') : card}<div class="answers lies ${options.length > 6 ? 'three' : ''}">${options.map((o, i) => `<div class="answer ${!known.has(i) ? '' : o.truth ? 'yes' : 'lie'}"><span>${esc(o.text(cfg.lang))}${known.has(i) && !o.truth ? `<small>${esc(o.by.length ? T('l_by', { x: o.by.map(p => p.name).join(', ') }) : T('l_nalev'))}</small>` : ''}</span><span>${known.has(i) ? all().filter(p => p.pick === i).map(mini).join('') : ''}</span></div>`).join('')}</div>`);
  for (const p of all()) mood(p, 'think');
  setClock(28000); paint(); drawCast(); Sfx.play('hint');
  each(p => ({ v: 'lies', q: row(p.lang)[0], options: options.map(o => o.text(p.lang)), mine: options.findIndex(o => o.by.includes(p)) }));
  input = (p, m) => {
    if (m.t !== 'answer' || p.pick !== null || !options[m.i] || options[m.i].by.includes(p)) return;
    p.pick = m.i; p.time = clock.left / clock.total; p.view.chosen = m.i; mood(p, 'ready'); drawCast(); act(p, 'hop'); Sfx.play('pop');
  };
  await run(() => everyone(p => p.pick !== null));

  // 3. Odhalenie: najprv klamstvá, na ktoré niekto naletel, nakoniec pravda
  each(() => wait('w_tv', '')); Sfx.play('drum'); await rest(1100);
  const right = options.findIndex(o => o.truth), fooled = i => all().filter(p => p.pick === i);
  for (const i of options.keys()) {
    const o = options[i], hit = fooled(i); if (o.truth || !hit.length) continue;
    known.add(i); paint(); Sfx.play('lie');
    for (const p of hit) { mood(p, 'bad'); act(p, 'shake'); p.stats.hit++; }
    for (const p of o.by) { p.gain += 500 * hit.length; p.stats.evil += hit.length; noteOn(p, '+' + 500 * hit.length); act(p, 'hop'); }
    drawCast(); await rest(2300);
  }
  options.forEach((_, i) => known.add(i));
  for (const p of fooled(right)) { p.gain += 1000; p.stats.right++; p.stats.time += p.time; mood(p, 'ok'); noteOn(p, '+1000'); act(p, 'cheer'); FX.burst('good', p.x, 680, 12); }
  for (const p of all()) { p.score += p.gain; if (p.pick === null) mood(p, 'bad'); }
  const fact = row(cfg.lang)[4]; paint(); panel.firstChild.insertAdjacentHTML('beforeend', `<p class="fact">${esc(fact)}</p>`); tight(panel.firstChild.innerHTML);
  drawCast(); Sfx.play(fooled(right).length ? 'good' : 'bad');
  each(p => ({ v: 'result', ok: p.gain > 0, next: 1, title: p.pick === right ? 'ok' : p.pick === null ? 'late' : 'l_fell', text: p.gain ? 'gain' : 'correctis', vars: { n: p.gain, x: options[right].text(p.lang) }, fact: row(p.lang)[4] }));
  await digest(3400, fact.length * 40);
  const star = all().filter(p => p.lie).map(p => [p, fooled(options.findIndex(o => o.by.includes(p))).length]).sort((a, b) => b[1] - a[1])[0];
  calm();
  if (star && star[1]) await react('liar_best', star[0], 3); else if (fooled(right).length === all().length) await react('liar_none', null, 2); else if (!fooled(right).length) await react('liar_all', null, 3);
}
