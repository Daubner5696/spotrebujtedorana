'use strict';
// Sám v chladničke: režim kvízu pre jedného hráča. Noc od 22:00 do 6:00, každá otázka je pol hodiny.
// Tri vrstvy alobalu sú životy, chyba jednu strhne, tri správne po sebe jednu vrátia. Tri pasce sa dajú použiť raz za noc.
const SAM = { questions: 16, final: 14, foil: 3, back: 3, more: 15000, helps: ['butter', 'ice', 'swap'] };
let sam = null; // { p, foil, streak, helps, el }

const samTime = min => `${Math.floor(min / 60) % 24}:${String(min % 60).padStart(2, '0')}`, samAt = i => 1320 + i * 30;
const samRecord = () => load('samrec', null);
// Ruka nočného jedlíka v pyžame. Hroty vidličky sú vľavo na x = 0
const forkArt = () => clay() ? strip(924, 187, 792, 792) : `<svg viewBox="0 0 940 190"><g stroke="${INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"><path d="M560 34h390v122H560z" fill="#5b7fc4"/><path d="M650 36v118M740 36v118M830 36v118M920 36v118" stroke="#dfe9fb" stroke-width="16"/><path d="M560 34h390M560 156h390" fill="none"/><path d="M112 44q70 0 84 34h260v26H196q-14 34-84 34 24-47 0-94z" fill="#cfd9de"/>${[46, 72, 98, 124].map(y => `<path d="M128 ${y}H14q-12 6 0 12h114z" fill="#cfd9de"/>`).join('')}<path d="M408 60q0-34 32-34h76q46 0 46 40v58q0 40-46 40h-76q-32 0-32-34z" fill="#f2c09a"/><path d="M410 80h66M408 106h70M412 132h64" fill="none"/><rect x="546" y="22" width="44" height="146" rx="16" fill="#fff"/></g></svg>`;
const plateArt = () => clay() ? strip(380, 81, 1724, 792) : `<svg viewBox="0 0 420 90"><ellipse cx="210" cy="46" rx="204" ry="38" fill="#fff" stroke="${INK}" stroke-width="6"/><ellipse cx="210" cy="40" rx="132" ry="20" fill="#dfe8ec"/></svg>`;

/* ---------- Scéna: vidlička vpravo, alobal a pasce vľavo ---------- */
function samScene(p) {
  samClear();
  const el = document.createElement('div'); el.id = 'sam';
  el.innerHTML = `<div class="fork"><div class="sway">${forkArt()}</div></div><div class="store"><div class="foils">${`<i>${sign('foil')}</i>`.repeat(SAM.foil)}</div><div class="traps">${SAM.helps.map(h => `<i data-h="${h}">${samPic(h, clay())}</i>`).join('')}</div></div>`;
  stage.insertBefore(el, $('#frame'));
  sam = { p, el, foil: SAM.foil, streak: 0, helps: [...SAM.helps] };
}
function samClear() { if (sam) sam.el.remove(); sam = null; }
// Čím neskôr a čím menej alobalu, tým je vidlička bližšie. Vráti x jej hrotov
function samFork(i, away = false) {
  const x = away ? 1980 : Math.round(1470 - i / (SAM.questions - 1) * 330 - (SAM.foil - sam.foil) * 22);
  sam.tip = x; sam.el.querySelector('.fork').style.transform = `translateX(${x}px)`;
}
function samStore() {
  [...sam.el.querySelectorAll('.foils > i')].forEach((x, k) => x.classList.toggle('off', k >= sam.foil));
  for (const x of sam.el.querySelectorAll('.traps > i')) x.classList.toggle('off', !sam.helps.includes(x.dataset.h));
}
function samPose(m = 'idle') { const p = sam.p; p.mood = m; p.fx = sam.foil > 0 ? ['foil'] : []; drawCast(); }
// Vidlička bodne: rozbeh, zásah a návrat. Zásah prichádza po 420 ms
async function samStab() {
  const go = 1000 - sam.tip;
  sam.el.querySelector('.sway').animate([{ transform: 'none', easing: OUT }, { transform: 'translateX(70px) rotate(2deg)', offset: .22, easing: IN }, { transform: `translateX(${go}px)`, offset: .42, easing: OUT }, { transform: `translateX(${go + 26}px)`, offset: .56, easing: IO }, { transform: 'none' }], { duration: 1000 / speed });
  Sfx.play('whoosh'); await rest(420);
}
const samNote = (text, down) => { const n = document.createElement('div'); n.className = 'note ' + (down ? 'down' : 'up'); n.textContent = text; n.style.fontSize = '40px'; sam.p.el.append(n); setTimeout(() => n.remove(), 2600 / speed); };

/* ---------- Otázka ---------- */
async function samAsk(i, packs) {
  const p = sam.p, last = i >= SAM.final, ms = last ? 12000 : rules.answerSeconds * 1000, level = cfg.level || (i < 5 ? 1 : i < 11 ? 2 : 3), label = `${samTime(samAt(i))} · ${T('question', { a: i + 1, b: SAM.questions })}`;
  let q, order, right, card, view;
  const answers = l => { const a = q.answers(l); return order.map(k => a[k]); };
  const deal = async pack => {
    q = draw(pack, level, true); order = shuffle([0, 1, 2, 3]); right = order.indexOf(0); const text = q.text(cfg.lang);
    card = `<div class="label ${q.img ? 'has' : ''} ${SMALL[q.img] ? 'flat' : ''}"><header><span>${topicIcon(pack)} ${esc(L(packOf(pack).name))}</span><span>${esc(T('lvl' + q.level))} · ${esc(label)}</span></header><div class="q ${text.length > 56 ? 'long' : ''}">${esc(text)}</div>${q.tune ? `<div class="eq">${'<i></i>'.repeat(9)}</div>` : ''}${q.img ? `<img class="pic" src="${pic(q.img)}" alt="">` : ''}</div>`;
    if (q.img) { const im = new Image(); im.src = pic(q.img); await im.decode().catch(() => 0); }
    card = await bigText(card, 335); panel.innerHTML = card; samPose('think'); arrive(panel.firstChild);
    show(p, wait('w_read', 'w_soon')); if (packOf(pack).sound) Sfx.play(packOf(pack).sound);
    tuneNow = q.tune || null; if (q.tune) Sfx.melody(q.tune);
    await rest(1300 + text.length * 32 + (q.img ? 1000 : 0));
    view = { v: 'question', img: q.img, q: q.text(p.lang), answers: answers(p.lang), fx: [], cut: [] };
  };
  const quiet = () => { if (q.tune) { tuneNow = null; Sfx.melody(null); } };
  Object.assign(p, { pick: null, gain: 0, time: 0, hit: false });
  await deal(packs());
  let left = ms + (q.tune ? 5000 : 0);
  for (;;) {
    let used = '';
    setClock(left); panel.innerHTML = card.replace('</span><span>', `</span><b>📱 ${esc(T('onphone'))}</b><span>`); Sfx.play('pop');
    show(p, { ...view, helps: SAM.helps.map(id => ({ id, on: sam.helps.includes(id) })) });
    input = (who, m) => {
      if (who !== p || p.pick !== null || used) return;
      if (m.t === 'answer' && m.i >= 0 && m.i < 4 && !view.cut.includes(m.i)) {
        p.pick = m.i; p.time = clock.left / clock.total; p.view.chosen = m.i; samPose('ready'); act(p, 'hop'); Sfx.play('pop');
      } else if (m.t === 'help' && sam.helps.includes(m.id)) {
        sam.helps = sam.helps.filter(x => x !== m.id); samStore(); act(p, 'hop'); samNote(T('sam_' + m.id));
        if (m.id === 'butter') { // z masla sa zošmyknú dve zlé odpovede
          Sfx.play('wipe'); view.cut = shuffle([0, 1, 2, 3].filter(k => k !== right)).slice(0, 2);
          show(p, { ...view, helps: SAM.helps.map(id => ({ id, on: sam.helps.includes(id) })) });
        } else { used = m.id; Sfx.play(m.id === 'ice' ? 'ice' : 'whoosh'); }
      }
    };
    await run(() => p.pick !== null || used);
    if (!used) break;
    if (used === 'ice') { FX.burst('ice', sam.tip, 780, 16); left = clock.left * speed + SAM.more; continue; }
    quiet(); await deal(packs()); left = ms + (q.tune ? 5000 : 0);
  }

  // Napätie pred odhalením: vidlička sa zachveje
  quiet(); show(p, wait('w_ready', 'w_tv')); Sfx.play('drum');
  sam.el.querySelector('.sway').animate([0, -9, 8, -7, 6, -4, 0].map(y => ({ transform: `translateY(${y}px)` })), { duration: 800 / speed });
  await rest(900);
  const ok = p.pick === right; p.hit = ok; p.gain = ok ? 1 : 0;
  if (ok) { p.score++; p.stats.right++; p.stats.time += p.time; sam.streak++; } else sam.streak = 0;
  const list = answers(cfg.lang), fact = q.fact(cfg.lang);
  tight(`${solved(card)}<div class="answers">${list.map((a, k) => `<div class="answer ${k === right ? 'yes' : 'no'}"><span>${esc(a)}</span><span>${p.pick === k ? mini(p) : ''}</span></div>`).join('')}</div>${fact ? `<p class="fact">${esc(fact)}</p>` : ''}`);
  Sfx.play(ok ? 'good' : 'bad');
  show(p, { v: 'result', next: 1, ok, title: ok ? 'ok' : p.pick === null ? 'late' : 'bad', text: 'correctis', vars: { x: answers(p.lang)[right] }, fact: q.fact(p.lang) });
  let back = false;
  if (ok) {
    samPose('ok'); act(p, 'cheer'); FX.burst('good', p.x, 680, 12);
    if (sam.streak >= SAM.back) { sam.streak = 0; if (sam.foil < SAM.foil) { sam.foil++; back = true; samStore(); samPose('ok'); samNote(T('sam_more')); FX.burst('foil', p.x, 760, 14); Sfx.play('foil'); } }
  } else {
    samPose('bad'); await samStab();
    sam.foil--; samStore(); samPose('bad'); act(p, 'shake'); quake(); Sfx.play('slam'); FX.burst('foil', p.x, 750, 18); samNote(T('sam_less'), true);
  }
  drawTags(); const view2 = p.view;
  await digest(3400, fact.length * 40);
  // Po komentári vidlička netrpezlivo ťukne o policu a cinkne
  sam.el.querySelector('.sway').animate([{ transform: 'none' }, { transform: 'rotate(1.6deg)', offset: .35, easing: IN }, { transform: 'rotate(-.9deg)', offset: .55, easing: OUT }, { transform: 'none' }], { duration: 420 / speed }); setTimeout(() => Sfx.play('clink'), 230 / speed); await rest(450);
  if (p.view === view2) show(p, wait('w_tv', ''));
  return back;
}

/* ---------- Celá noc ---------- */
async function soloNight() {
  const p = all()[0], one = seasonMode() === 'only'; samScene(p); samStore(); samPose();
  setHour(samAt(0), false); $('#act').textContent = T('sam_act0');
  await hostSays('host_solo', L(rules.name));
  // Témy sa miešajú ako karty: kým neprídu všetky, žiadna sa nezopakuje. Sezónna je medzi nimi navyše
  let bag = []; const packs = () => { if (!bag.length) bag = shuffle([...packsNow(), ...(seasonMode() === 'mix' && !one ? [season.id] : [])]); return bag.pop(); };
  let act = 0, warned = false, i = 0;
  for (; i < SAM.questions; i++) {
    const now = i >= SAM.final ? 3 : i >= 10 ? 2 : i >= 4 ? 1 : 0;
    setHour(samAt(i)); samFork(i); drawTags();
    if (now !== act) {
      act = now; stage.dataset.act = act; $('#act').textContent = T('sam_act' + act); panel.innerHTML = ''; samPose(); show(p, wait('w_tv', ''));
      if (act === 3) { Sfx.music(true, true); await hostTalk(T('host_solo_final'), esc(T('sam_act3')), 0, 3, ['host_solo_final']); } else await react('solo_mid', null, 3);
    }
    const back = await samAsk(i, packs);
    if (sam.foil <= 0) break;
    panel.innerHTML = ''; samPose();
    if (sam.foil === 1 && !warned) { warned = true; await react('solo_last', null, 3); } else if (back) await react('solo_back', null, 2); else if (i % 4 === 2) await comment();
  }
  return samEnd(i);
}
async function samEnd(i) {
  const p = sam.p, saved = i >= SAM.questions, till = samAt(i), old = samRecord(), best = !old || till > old.t || (till === old.t && p.score > old.r);
  if (best) localStorage.setItem('samrec', JSON.stringify({ t: till, r: p.score, n: p.name }));
  const r = remark(saved ? 'solo_win' : 'solo_lose'), rec = samRecord();
  sam.el.querySelector('.store').classList.add('off');
  if (saved) {
    samFork(0, true); await sunrise(); stage.classList.add('gala'); $('#act').textContent = T('act3');
    p.mood = 'ok'; p.fx = ['crown']; p.el.classList.add('star'); drawCast(); act(p, 'crowned'); quake(); FX.rain(); Sfx.play('win');
  } else {
    // Vidlička odíde, zhasne sa a na polici ostane tanier s posledným kúskom
    p.eaten = true; Sfx.music(false); panel.innerHTML = ''; samFork(0, true); Sfx.play('shut');
    const plate = document.createElement('div'); plate.className = 'plate'; plate.innerHTML = plateArt(); sam.el.style.zIndex = 2; sam.el.append(plate); plate.animate([{ transform: 'translateX(-1300px)' }, { transform: 'none' }], { duration: 700 / speed, easing: OUT });
    p.mood = 'bad'; p.fx = []; drawCast(); setTimeout(() => act(p, 'slip'), 350 / speed); await rest(1300);
  }
  panel.innerHTML = finalHtml(T(saved ? 'sam_saved' : 'sam_eaten', { name: p.name }), r ? r.text : '', [T('sam_till', { t: samTime(till) }), T('sam_right', { a: p.score, b: Math.min(SAM.questions, i + 1) }), best ? T('sam_new') : T('sam_rec', { t: samTime(rec.t), n: rec.r })].map((x, k) => `<div class="stat${k === 2 && best ? ' hot' : ''}"><span>${esc(x)}</span></div>`).join(''));
  if (saved) fitStar(); unfold(panel.firstChild, .7, 620);
  show(p, { v: 'result', ok: saved, title: saved ? 'sam_ok' : 'sam_eaten', text: 'sam_till', vars: { t: samTime(till) } });
  return again(p, ...(r ? [r.line] : []));
}
