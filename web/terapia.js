'use strict';
// Chladničková terapia: kolá o hráčoch samotných. Otázky sú v content/therapy.json, riadok = [nálada 1 až 3, sk, en, uk].
// Odpovedá sa bez odpočtu. Po odhalení ostane výsledok na TV, kým všetci na mobile neťuknú, že dokecali (alebo OK na ovládači).
let SOUL = {}, soulTop = 1;
const SOUL_ICON = { couch: '🛋️', who: '🧲', rather: '⚖️', yesno: '🙋', confess: '🥒', open: '💬', meter: '🌡️', lie: '🦠', order: '🔢', twins: '👯', task: '📜', both: '💞', past: '🤫' };
let heat = 1; // Spicy: 1 jemne, 2 pikantne, 3 naostro
let LIMITS = new Set(); // na čom sa v Spicy zhodli obaja
const book = () => rules.duo ? SOUL[spicy() ? 'spicy' : 'duo'] : SOUL, shelfKey = kind => (rules.duo ? spicy() ? 'sx' : 'sd' : 's') + kind + ':';
const allowed = r => rules.duo ? !spicy() || !r[0] || LIMITS.has(r[0]) : !cfg.smood || r[0] === cfg.smood;
const inLang = (row, l) => row[Math.max(0, LETTERS.indexOf(l)) + 1];
function soulPick(kind) {
  const rows = book()[kind]; let i = -1;
  if (spicy()) for (let d = 0; d < 3 && i < 0; d++) { const free = rows.map((_, k) => k).filter(k => allowed(rows[k]) && !used.has(shelfKey(kind) + k) && Math.abs(rows[k][rows[k].length - 1] - heat) === d); if (free.length) i = shuffle(free)[0]; } // najbližší stupeň, ktorý ešte nebol
  if (i < 0) i = fresh(shelfKey(kind), rows, allowed, 1)[0]; spend(shelfKey(kind), i);
  return { q: l => inLang(rows[i], l).split('|')[0], opts: l => inLang(rows[i], l).split('|').slice(1), all: l => inLang(rows[i], l).split('|'), row: rows[i] };
}

/* ---------- Spoločné časti ---------- */
// Bez odpočtu: skončí, keď platí podmienka, alebo keď niekto stlačí OK na ovládači
async function untimed(done) { hurried = false; setClock(1e9, false); try { await run(() => hurried || done()); } finally { hurried = null; } }
// Zmenší obsah, aby ho postavičky nezakryli
function snug() {
  const el = panel.firstChild; if (!el || !el.style) return; el.style.zoom = 1;
  const low = () => { const k = stage.getBoundingClientRect(); return (el.getBoundingClientRect().bottom - k.top) / k.height * 1080; };
  for (let z = .97; z > .5 && low() > 648; z -= .03) el.style.zoom = z;
}
// Kuchynská kresba s dvojzmyslom ku každej otázke: v partii jemná, v Spicy odvážnejšia. Kreslia sa len potraviny a náradie, zvyšok dopovie veta
const pairOf = (a, b) => `<i class="l">${a}</i><i class="r">${b}</i>`;
const GAGS = [
  [() => pairOf(look('vajce', 'ok'), look('vajce', 'think')) + `<i class="low">${PROP.carton()}</i>`, 'Vždy sme boli dve.', 'There were always two of us.', 'Нас завжди було двоє.'],
  [() => pairOf(look('mrkva', 'bad'), PROP.grater()), 'Pozeráš na mňa nejako ostro.', 'That is quite a sharp look.', 'Ти дивишся на мене якось гостро.'],
  [() => pairOf(look('klobasa', 'ok'), PROP.mustard()), 'Bez teba som suchá.', 'I am dry without you.', 'Без тебе я суха.'],
  [() => pairOf(look('mlieko', 'ok'), PROP.mug()), 'Pustíš ma do kávy?', 'May I come in for coffee?', 'Пустиш мене в каву?'],
  [() => pairOf(look('avokado', 'think'), PROP.salt()), 'Zrelé som len chvíľu. Využi to.', 'I am only ripe for a moment. Use it.', 'Я стигле лише мить. Скористайся.'],
  [() => `<i class="one wide">${PROP.butter()}</i>`, 'Stačí dotyk a som mäkké.', 'One touch and I go soft.', 'Один дотик, і я м’яке.'],
  [() => pairOf(look('syr', 'ok'), PROP.candle()), 'Vekom som len lepší. A voňavejší.', 'I get better with age. And smellier.', 'З віком я лише кращий. І запашніший.'],
  [() => `<i class="one">${PROP.cucumber()}</i>`, 'Prečo sa všetci tak pozeráte?', 'Why are you all staring?', 'Чого ви всі так дивитеся?'],
], GAGS18 = [
  [() => `<i class="one">${PROP.cucumber()}</i>`, 'Nie som veľká. To ten pohár je malý.', 'I am not big. The jar is small.', 'Я не великий. То банка мала.'],
  [() => pairOf(look('vajce', 'think'), look('vajce', 'ok')) + `<i class="low">${PROP.carton()}</i>`, 'Na mäkko, či na tvrdo?', 'Soft or hard?', 'На м’яко чи на твердо?'],
  [() => `<i class="one">${look('baklazan', 'think')}</i>`, 'Nič nehovorím. Viete svoje.', 'I am saying nothing. You know.', 'Мовчу. Ви й так знаєте.'],
  [() => pairOf(look('mrkva', 'ok'), PROP.grater()), 'Pomaly. A opatrne, prosím.', 'Slowly. And carefully, please.', 'Повільно. І обережно, будь ласка.'],
  [() => `<i class="one">${PROP.whisk()}</i>`, 'Šľahačka nemusí skončiť na torte.', 'Cream does not have to go on a cake.', 'Вершкам не обов’язково на торт.'],
  [() => `<i class="one">${PROP.peach()}</i>`, 'Najprv treba jemne postláčať.', 'Give me a gentle squeeze first.', 'Спершу треба ніжно помацати.'],
  [() => `<i class="one wide">${PROP.dough()}</i>`, 'Vaľkaj ma pomaly. Vykysnem.', 'Roll me slowly. I will rise.', 'Розкачуй повільно. Я підійду.'],
  [() => pairOf(look('klobasa', 'ok'), PROP.mustard()), 'Najradšej namočená.', 'Best when dipped.', 'Найкраще, коли вмочена.'],
  [() => `<i class="one">${PROP.banana()}</i>`, 'Pomaly. Prvýkrát sa šúpem pred ľuďmi.', 'Slowly. I have never peeled in public.', 'Повільно. Я вперше чищуся на людях.'],
  [() => `<i class="one wide">${PROP.buns()}</i>`, 'Na jednom plechu sa pritlačíme.', 'One tray. We have to squeeze up.', 'Деко одне. Доведеться притиснутися.'],
  [() => `<i class="one wide">${PROP.wrap()}</i>`, 'Zababuš ma, ale nech mi trčí hlava.', 'Wrap me up, but leave the tip out.', 'Загорни мене, але кінчик лиши.'],
  [() => `<i class="one wide">${PROP.oyster()}</i>`, 'Otváram sa len tomu, kto to vie.', 'I only open for someone who knows how.', 'Відкриваюся лише тому, хто вміє.'],
  [() => pairOf(PROP.whisk(), look('mlieko', 'bad')), 'Ešte chvíľu a budem šľahačka.', 'A bit longer and I will be whipped cream.', 'Ще трохи, і я стану вершками.'],
  [() => pairOf(look('baklazan', 'ok'), PROP.oven ? PROP.candle() : ''), 'Predhriať. To platí aj pri mne.', 'Preheat first. That goes for me too.', 'Спершу розігріти. Мене теж.'],
  [() => `<i class="one wide">${PROP.butter()}</i>`, 'Kam ma natrieš, tam ostanem.', 'I stay wherever you spread me.', 'Де намажеш, там і лишуся.'],
];
// Slovné hračky k poukážkam a trestom: doslovný obrázok z kuchyne
const PUNS = [[/lyžičky/, () => PROP.spoons()], [/koníka|otočená jazda/, () => PROP.horse()], [/69/, () => PROP.digits()], [/zozadu/, () => PROP.back()], [/stoličke/, () => PROP.chair()], [/postojačky/, () => PROP.bottle()]];
const pun = r => { const x = PUNS.find(p => p[0].test(r[1])); if (x) return `<i class="one wide tall2">${x[1]()}</i>`; return `<i class="one">${PROP.candle()}</i>`; };
let gagAt = 0;
const doodle = () => { const list = spicy() ? GAGS18 : GAGS, g = list[gagAt++ % list.length]; return `<div class="doodle"><div>${g[0]()}</div><p>${esc(g[Math.max(0, LETTERS.indexOf(cfg.lang)) + 1])}</p></div>`; };
function soulFrame(kind, label, q, inner = '', p = null) {
  const size = q.length > 95 ? 42 : q.length > 60 ? 48 : 56;
  panel.innerHTML = `<div class="soul ${p ? 'two' : ''}">${p ? `<div class="couch"><div class="lying">${look(p.look, 'think')}</div>${PROP.butter()}<b>${esc(p.name)}</b></div>` : ''}<div class="talk"><p class="kind"><b>${SOUL_ICON[kind]} ${esc(T(kind === 'task' && spicy() ? 'soul_diva' : 'soul_' + kind))}</b><span>${esc(label)}</span></p><h2 style="font-size:${size}px">${esc(q)}</h2>${inner}<div class="ready"></div></div>${all().length > 5 && (kind === 'who' || kind === 'confess' || kind === 'yesno') ? '' : doodle()}</div>`;
  snug(); unfold(panel.firstChild); Sfx.play('whoosh');
}
const optGrid = (list, cls = '') => `<div class="opts ${cls}" style="grid-template-columns:repeat(${list.length},1fr)">${list.map((t, i) => `<div class="opt" data-i="${i}"><span>${t}</span><div class="tips"></div></div>`).join('')}</div>`;
const nameCard = p => `${mini(p)}<br>${esc(p.name)}`;
const sinkIn = depth => { const el = panel.querySelector('.lying'); if (el) el.style.transform = `translateY(${depth}px)`; }; // pacient sa prepadáva do masla
const feels = (p, m) => { mood(p, m); const el = panel.querySelector('.lying'); if (el && el.parentNode.querySelector('b').textContent === p.name) el.innerHTML = look(p.look, m); };
// Všetci alebo vybraní niečo pošlú. take vráti true, keď má hráč hotovo
async function collect(view, take, { who = all(), stop = () => false, secret = false } = {}) {
  const key = 'k' + Math.random(), list = () => panel.querySelector('.ready');
  const ready = () => { const el = list(); if (el) el.innerHTML = secret ? '' : who.map(p => `<span class="${p.done ? 'on' : ''}">${mini(p)}<i>${p.done ? '✓' : ''}</i></span>`).join(''); };
  for (const p of all()) { p.pick = null; p.done = !who.includes(p); mood(p, p.done ? 'idle' : 'think'); } drawCast(); ready();
  each(p => ({ key: key + p.id, ...view(p) })); sinkIn(0); setTimeout(() => sinkIn(74), 60);
  input = (p, m) => {
    if (p.done || !take(p, m)) return;
    p.done = true; show(p, wait('w_ready', 'w_others')); mood(p, secret ? 'think' : 'ready'); drawCast(); if (!secret) act(p, 'hop'); Sfx.play('pop'); ready();
  };
  await untimed(() => stop() || everyone(p => p.done));
  each(() => wait('w_tv', ''));
}
const ticked = n => (p, m) => { if (m.t !== 'vote' || !Number.isInteger(m.i) || m.i < 0 || m.i >= n) return false; p.pick = m.i; return true; };
const clean = (t, n) => { const s = String(t || '').replace(/\s+/g, ' ').trim().slice(0, n); return plain(s) ? s : ''; };
const pay = (p, n) => { if (!n) return; p.gain += n; p.score += n; noteOn(p, '+' + n); mood(p, 'ok'); act(p, 'cheer'); };
// Tipy pristanú jeden po druhom pri možnostiach
async function landTips(voters) {
  const cells = panel.querySelectorAll('.opt .tips');
  for (const p of shuffle(voters.filter(p => p.pick !== null))) {
    if (!cells[p.pick]) continue;
    cells[p.pick].insertAdjacentHTML('beforeend', mini(p)); cells[p.pick].lastChild.animate([{ transform: 'translateY(-90px) scale(1.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320 / speed, easing: IN }); Sfx.play('pop'); await rest(voters.length > 5 ? 260 : 420);
  }
  snug(); await rest(500);
}
async function truth(i) { Sfx.play('drum'); await rest(1300); panel.querySelectorAll('.opt').forEach((el, k) => el.classList.add(k === i ? 'yes' : 'no')); const el = panel.querySelector('.opt.yes'); if (el) unfold(el, .85); Sfx.play('good'); }
// Výsledok ostane na TV a môže sa debatovať. Nálev sa pýta, či už dokecali
async function discuss(kind) {
  drawCast(); const a = remark(spicy() ? kind === 'soul_yes2' ? 'diva_yes' : 'diva_all' : kind), b = remark(spicy() ? 'diva_talk' : 'soul_talk'), box = panel.querySelector('.talk') || panel.firstChild, old = panel.querySelector('.ready'); if (old) old.remove();
  box.insertAdjacentHTML('beforeend', `<div class="chat">${a ? `<p>${esc(a.text)}</p>` : ''}<p class="ask4">${spicy() ? '💋' : '🥒'} ${esc(b ? b.text : T('soul_done'))}</p><div class="ready"></div></div>`); box.querySelector('.ready').innerHTML = mini(all()[0]); snug(); unfold(box.lastChild, .9);
  if (a) sayLine(a.line);
  let asked = false; const list = box.querySelector('.ready'), key = 'd' + Math.random();
  const ready = () => { list.innerHTML = all().map(p => `<span class="${p.done ? 'on' : ''}">${mini(p)}<i>${p.done ? '✓' : ''}</i></span>`).join(''); };
  for (const p of all()) p.done = false; ready();
  each(p => ({ v: 'soul', key: key + p.id, head: T('soul_done', {}, p.lang), q: p.gain ? T('soul_got', { n: p.gain }, p.lang) : '', options: [T('soul_go', {}, p.lang)], big: true }));
  input = (p, m) => { if (p.done || m.t !== 'vote') return; p.done = true; show(p, wait('soul_wait', 'w_others')); act(p, 'hop'); Sfx.play('pop'); ready(); if (!asked && b) { asked = true; sayLine(b.line); } };
  await untimed(() => everyone(p => p.done)); Sfx.hush();
}
async function dozed(p) { panel.innerHTML = ''; each(() => wait('w_tv', '')); await react(spicy() ? 'diva_sleep' : 'soul_sleep', p, 1); }
// Radšej nie: pacient si vyberie inú otázku alebo úlohu. Vráti true, keď chce úlohu
async function passing(p) {
  p.soul.pass++; let task = null; const key = 'p' + Math.random();
  each(q => q === p ? { v: 'soul', key, head: T('soul_pass2', {}, p.lang), q: '', options: [T('soul_swap', {}, p.lang), T('soul_dotask', {}, p.lang)] } : wait('soul_passed', '', { name: p.name }));
  input = (q, m) => { if (q === p && m.t === 'vote' && (m.i === 0 || m.i === 1)) task = m.i === 1; };
  await untimed(() => task !== null || !p.online); return !!task;
}
const others = p => all().filter(q => q !== p);
const pct = (hits, n, top) => n ? Math.round(hits / n * top / 10) * 10 : 0;

/* ---------- Kolá ---------- */
const ROUND = {
  // Pacient si vyberie, ostatní tipujú. Rovnako funguje aj Radšej by si…?
  async couch(label, p, kind = 'couch') {
    for (;;) {
      const x = soulPick(kind), opts = l => kind === 'couch' ? x.opts(l) : kind === 'past' ? [T('soul_yes', {}, l), T('soul_no', {}, l)] : x.all(l), q = l => kind !== 'rather' ? x.q(l) : T('soul_rather2', {}, l), crowd = others(p); let passed = false;
      soulFrame(kind, label, q(cfg.lang), optGrid(opts(cfg.lang).map(esc)), p);
      const take = ticked(opts(cfg.lang).length);
      await collect(r => ({ v: 'soul', head: r === p ? T('soul_you', {}, r.lang) : T('soul_tip', { name: p.name }, r.lang), q: q(r.lang), options: opts(r.lang), pass: r === p }), (r, m) => { if (r === p && m.t === 'pass') passed = true; return take(r, m); }, { stop: () => passed || !p.online });
      if (passed) { if (await passing(p)) return ROUND.task(label, p); continue; }
      const real = p.pick; if (real === null) return dozed(p);
      await landTips(crowd); await truth(real); feels(p, 'ok');
      const hits = crowd.filter(r => r.pick === real); score2(p, crowd, hits, kind === 'couch' ? 500 : 400, 600);
      panel.querySelector('h2').textContent = `${p.name}: ${opts(cfg.lang)[real]}`;
      return discuss(hits.length === crowd.length ? 'soul_all' : hits.length ? 'soul_ok' : 'soul_none');
    }
  },
  rather(label, p) { return ROUND.couch(label, p, 'rather'); },
  past(label, p) { return ROUND.couch(label, p, 'past'); },
  // Kto z nás? Body dostane, kto sa trafil do názoru väčšiny
  async who(label) {
    const x = soulPick('who'), crew = all();
    soulFrame('who', label, x.q(cfg.lang), optGrid(crew.map(nameCard), 'people'));
    await collect(p => ({ v: 'soul', head: T('soul_who', {}, p.lang), q: x.q(p.lang), options: crew.map(q => q.name) }), ticked(crew.length));
    // Kto za koho hlasoval, sa neukáže, len počet magnetov
    const count = crew.map((_, i) => crew.filter(p => p.pick === i).length), top = Math.max(...count), cells = panel.querySelectorAll('.opt .tips');
    for (let k = 0; k < top; k++) { crew.forEach((_, i) => { if (count[i] > k) { cells[i].insertAdjacentHTML('beforeend', '<i class="dot"></i>'); cells[i].lastChild.animate([{ transform: 'translateY(-160px) scale(1.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300 / speed, easing: IN }); } }); Sfx.play('thud'); await rest(520); }
    Sfx.play('drum'); await rest(1000);
    crew.forEach((p, i) => { panel.querySelectorAll('.opt')[i].classList.add(top && count[i] === top ? 'yes' : 'no'); p.soul.mag += count[i]; if (top && count[i] === top) { act(p, 'hop'); FX.burst('good', p.x, 760, 12); } });
    Sfx.play('good'); for (const p of crew) if (p.pick !== null && count[p.pick] === top) pay(p, 300);
    return discuss('soul_who');
  },
  // Koľkí z nás dali áno? Mená sa neukážu
  async yesno(label) {
    const x = soulPick('yesno'), n = all().length, nums = Array.from({ length: n + 1 }, (_, i) => String(i)); for (const p of all()) p.said = undefined;
    soulFrame('yesno', label, x.q(cfg.lang), optGrid(nums, 'nums'));
    const next = p => show(p, { v: 'soul', key: 'n' + Math.random(), head: T('soul_count', {}, p.lang), q: x.q(p.lang), options: nums });
    const take = ticked(n + 1);
    await collect(p => ({ v: 'soul', head: T('soul_self', {}, p.lang), q: x.q(p.lang), options: [T('soul_yes', {}, p.lang), T('soul_no', {}, p.lang)], pass: true }), (p, m) => {
      if (p.said !== undefined) return take(p, m);
      if (m.t === 'pass') { p.said = null; p.soul.pass++; next(p); } else if (m.t === 'vote' && (m.i === 0 || m.i === 1)) { p.said = m.i === 0; if (p.said) p.soul.yes++; next(p); }
      return false;
    });
    const yes = all().filter(p => p.said).length; await landTips(all()); await truth(yes);
    panel.querySelector('h2').textContent = T('soul_yescount', { a: yes, b: n });
    for (const p of all()) if (p.pick !== null) { const d = Math.abs(p.pick - yes); if (!d) p.soul.read++; pay(p, d ? d === 1 ? 200 : 0 : 500); }
    return discuss('soul_secret');
  },
  // Kyslé priznanie: anonymné vety, háda sa autor
  async confess(label) {
    const x = soulPick('confess'); for (const p of all()) { p.said = ''; p.hide = false; }
    soulFrame('confess', label, x.q(cfg.lang), `<p class="todo">${esc(T('soul_confess2'))}</p>`);
    await collect(p => ({ v: 'say', head: T('soul_self', {}, p.lang), q: x.q(p.lang), max: 70, hide: true, pass: true }), (p, m) => {
      if (m.t === 'pass') { p.said = ''; p.soul.pass++; return true; }
      if (m.t !== 'tell') return false; p.said = clean(m.text, 70); p.hide = !!m.hide; return !m.draft && !!p.said;
    });
    const notes = shuffle(all().filter(p => p.said)).slice(0, 3).map(p => ({ p, text: p.said, hide: p.hide })), crew = all(); if (!notes.length) return react(spicy() ? 'diva_sleep' : 'soul_sleep', null, 1);
    for (const [k, note] of notes.entries()) {
      for (const p of all()) p.gain = 0;
      soulFrame('confess', `${label} · ${k + 1}/${notes.length}`, `„${note.text}“`, optGrid(crew.map(nameCard), 'people'));
      // Autor má tiež na čo ťukať, aby sa neprezradil
      await collect(p => ({ v: 'soul', head: T(p === note.p ? 'soul_decoy' : 'soul_whose', {}, p.lang), q: note.text, options: crew.map(q => q.name) }), ticked(crew.length), { secret: true });
      const tips = crew.filter(p => p !== note.p); await landTips(tips);
      if (note.hide) { Sfx.play('drum'); await rest(1300); panel.querySelector('h2').textContent = T('soul_hidden'); Sfx.play('thud'); await discuss('soul_secret'); continue; }
      const i = crew.indexOf(note.p); await truth(i); let fooled = 0;
      for (const p of tips) if (p.pick === i) { p.soul.read++; pay(p, 400); } else if (p.pick !== null) fooled++;
      note.p.soul.fool += fooled; pay(note.p, Math.min(600, fooled * 150)); await discuss('soul_secret');
    }
  },
  // Voľná odpoveď: hra zhodu navrhne podľa slov, pacient ju potvrdí alebo opraví
  async open(label, p) {
    for (;;) {
      const x = soulPick('open'); let passed = false; for (const q of all()) q.said = '';
      soulFrame('open', label, x.q(cfg.lang), `<p class="todo">${esc(T('soul_open2', { name: p.name }))}</p>`, p);
      await collect(q => ({ v: 'say', head: q === p ? T('soul_you', {}, q.lang) : T('soul_tip2', { name: p.name }, q.lang), q: x.q(q.lang), max: 40, pass: q === p }), (q, m) => { if (q === p && m.t === 'pass') passed = true; if (m.t !== 'tell') return false; q.said = clean(m.text, 40); return !m.draft && !!q.said; }, { stop: () => passed || !p.online });
      if (passed) { if (await passing(p)) return ROUND.task(label, p); continue; }
      if (!p.said) return dozed(p);
      const tips = shuffle(others(p).filter(q => q.said)), marks = tips.map(q => kin(p.said, q.said, x.row[4])); let fine = !tips.length;
      if (tips.length) {
        panel.querySelector('.todo').textContent = T('soul_compare', { name: p.name });
        each(q => q === p ? { v: 'match', key: 'm' + Math.random(), head: T('soul_match', {}, p.lang), q: p.said, tips: tips.map((t, i) => ({ text: t.said, how: marks[i] })) } : wait('w_tv', ''));
        input = (q, m) => { if (q !== p || m.t !== 'match' || !Array.isArray(m.v) || m.v.length !== tips.length || !m.v.every(k => k === 0 || k === 1 || k === 2)) return; m.v.forEach((k, i) => { marks[i] = k; }); fine = true; show(p, wait('w_tv', '')); };
        await untimed(() => fine || !p.online);
      }
      soulFrame('open', label, x.q(cfg.lang), `<p class="answer4">${esc(p.name)}: ${esc(p.said)}</p><div class="rows2"></div>`, p); unfold(panel.querySelector('.answer4'), .6); Sfx.play('good'); await rest(1500);
      for (const [i, t] of tips.entries()) {
        panel.querySelector('.rows2').insertAdjacentHTML('beforeend', `<p class="tale ${['', 'near', 'hit'][marks[i]]}">${mini(t)}<span style="font-size:${fitName(t.said, 330, 34)}px">${esc(t.said)}</span></p>`); snug(); unfold(panel.querySelector('.rows2').lastChild, .7); Sfx.play(marks[i] === 2 ? 'good' : 'pop');
        if (marks[i] === 2) t.soul.read++; pay(t, [0, 250, 500][marks[i]]); await rest(650);
      }
      const hits = marks.filter(k => k === 2).length + marks.filter(k => k === 1).length / 2; p.soul.asked += tips.length; p.soul.open += hits; pay(p, pct(hits, tips.length, 600)); feels(p, 'ok');
      return discuss(hits ? hits >= tips.length ? 'soul_all' : 'soul_ok' : 'soul_none');
    }
  },
  // Teplomer: pacient sa ohodnotí, ostatní hádajú číslo
  async meter(label, p) {
    for (;;) {
      const x = soulPick('meter'); let passed = false;
      soulFrame('meter', label, x.q(cfg.lang), meterBox(), p);
      await collect(q => ({ v: 'slide', head: q === p ? T('soul_you', {}, q.lang) : T('soul_tip', { name: p.name }, q.lang), q: x.q(q.lang), pass: q === p }), (q, m) => { if (q === p && m.t === 'pass') passed = true; if (m.t !== 'num' || !Number.isInteger(m.n) || m.n < 0 || m.n > 10) return false; q.pick = m.n; return true; }, { stop: () => passed || !p.online });
      if (passed) { if (await passing(p)) return ROUND.task(label, p); continue; }
      const real = p.pick; if (real === null) return dozed(p);
      const crowd = others(p).filter(q => q.pick !== null); await meterTips(crowd); await meterRise(real); feels(p, 'ok');
      let hits = 0; for (const q of crowd) { const d = Math.abs(q.pick - real); if (!d) { hits++; q.soul.read++; } pay(q, [500, 300, 100][d] || 0); }
      p.soul.asked += crowd.length; p.soul.open += crowd.filter(q => Math.abs(q.pick - real) < 2).length; pay(p, pct(crowd.filter(q => Math.abs(q.pick - real) < 2).length, crowd.length, 600));
      panel.querySelector('h2').textContent = `${p.name}: ${real}`;
      return discuss(hits === crowd.length ? 'soul_all' : hits ? 'soul_ok' : 'soul_none');
    }
  },
  // Plesnivá lož: dve pravdy a jedna lož
  async lie(label, p) {
    soulFrame('lie', label, T('soul_lie2', { name: p.name }), '', p); let texts = null, passed = false;
    await collect(q => q === p ? { v: 'three', head: T('soul_lie3', {}, p.lang), pass: true } : wait('soul_lie4', '', { name: p.name }), (q, m) => { if (m.t === 'pass') passed = true; if (m.t !== 'three' || !Array.isArray(m.v) || m.v.length !== 3) return false; const v = m.v.map(t => clean(t, 50)); if (!v.every(Boolean)) return false; texts = v; return true; }, { who: [p], stop: () => passed || !p.online });
    if (passed) { p.soul.pass++; return ROUND.task(label, p); }
    if (!texts) return dozed(p);
    const mix = shuffle([0, 1, 2]), crowd = others(p), real = mix.indexOf(2), opts = mix.map(i => texts[i]);
    soulFrame('lie', label, T('soul_whichlie', { name: p.name }), optGrid(opts.map(esc), 'tall'), p);
    await collect(q => q === p ? wait('soul_poker', '') : { v: 'soul', head: T('soul_whichlie', { name: p.name }, q.lang), q: '', options: opts }, ticked(3), { who: crowd });
    await landTips(crowd); await truth(real); panel.querySelector('.opt.yes').classList.add('mould'); feels(p, 'ok');
    let fooled = 0; for (const q of crowd) if (q.pick === real) { q.soul.read++; pay(q, 400); } else if (q.pick !== null) fooled++;
    p.soul.fool += fooled; pay(p, Math.min(800, fooled * 200)); return discuss(fooled ? 'soul_secret' : 'soul_all');
  },
  // Zoraď to: body za každé správne miesto
  async order(label, p) {
    for (;;) {
      const x = soulPick('order'), good = v => Array.isArray(v) && v.length === 4 && [0, 1, 2, 3].every(i => v.includes(i)), mix = shuffle([0, 1, 2, 3]); let passed = false; for (const q of all()) q.sortd = null;
      soulFrame('order', label, x.q(cfg.lang), optGrid(mix.map(i => esc(x.opts(cfg.lang)[i]))), p);
      await collect(q => ({ v: 'sorter', head: q === p ? T('soul_you', {}, q.lang) : T('soul_tip', { name: p.name }, q.lang), q: x.q(q.lang), items: mix.map(i => [i, x.opts(q.lang)[i]]), pass: q === p }), (q, m) => { if (q === p && m.t === 'pass') passed = true; if (m.t !== 'order' || !good(m.v)) return false; q.sortd = m.v; return true; }, { stop: () => passed || !p.online });
      if (passed) { if (await passing(p)) return ROUND.task(label, p); continue; }
      if (!p.sortd) return dozed(p);
      panel.querySelector('.opts').outerHTML = `<div class="ladder">${p.sortd.map((i, k) => `<p class="tale" style="opacity:0"><b>${k + 1}.</b><span>${esc(x.opts(cfg.lang)[i])}</span><u></u></p>`).join('')}</div>`;
      const rows = panel.querySelectorAll('.ladder .tale'), crowd = others(p).filter(q => q.sortd); let sum = 0; for (const q of crowd) q.hits = 0;
      for (let k = 3; k >= 0; k--) { if (!k) { Sfx.play('drum'); await rest(1200); } rows[k].style.opacity = ''; unfold(rows[k], .8); Sfx.play(k ? 'pop' : 'good'); for (const q of crowd) if (q.sortd[k] === p.sortd[k]) { q.hits++; sum++; rows[k].lastChild.insertAdjacentHTML('beforeend', mini(q)); } await rest(1100); }
      for (const q of crowd) { if (q.hits === 4) q.soul.read++; pay(q, q.hits * 120); } p.soul.asked += crowd.length; p.soul.open += sum / 4; pay(p, pct(sum, crowd.length * 4, 600)); feels(p, 'ok');
      return discuss(sum >= crowd.length * 4 ? 'soul_all' : sum ? 'soul_ok' : 'soul_none');
    }
  },
  // Dvojníci: dvaja odpovedia na to isté, ostatní tipujú, či sa zhodnú
  async twins(label, p) {
    const q = shuffle(others(p).filter(r => r.online))[0]; if (!q) return;
    const x = soulPick('rather'), pair = [p, q], crowd = all().filter(r => !pair.includes(r));
    soulFrame('twins', label, T('soul_twins2', { a: p.name, b: q.name }), optGrid(x.all(cfg.lang).map(esc)));
    await collect(r => pair.includes(r) ? { v: 'soul', head: T('soul_you', {}, r.lang), q: T('soul_rather2', {}, r.lang), options: x.all(r.lang) } : { v: 'soul', head: T('soul_twins2', { a: p.name, b: q.name }, r.lang), q: x.all(r.lang).join(' / '), options: [T('soul_yes', {}, r.lang), T('soul_no', {}, r.lang)] }, ticked(2));
    if (p.pick === null || q.pick === null) return dozed(p.pick === null ? p : q);
    const same = p.pick === q.pick; await landTips(pair); Sfx.play('drum'); await rest(700);
    panel.querySelector('h2').textContent = T(same ? 'soul_same' : 'soul_differ', { a: p.name, b: q.name }); unfold(panel.querySelector('h2'), .7); Sfx.play(same ? 'good' : 'bad');
    if (same) for (const r of pair) { pay(r, 300); FX.burst('good', r.x, 760, 12); }
    const hits = crowd.filter(r => r.pick === (same ? 0 : 1)); for (const r of hits) { r.soul.read++; pay(r, 300); }
    return discuss(same ? 'soul_all' : 'soul_ok');
  },
  // Obaja áno: ukáže sa len vtedy, keď súhlasia obaja. Inak ostane tajné, kto povedal nie
  async both(label) {
   for (;;) {
    const x = soulPick('both'); let passed = false;
    soulFrame('both', label, x.q(cfg.lang), `<p class="todo">${esc(T('soul_both2'))}</p>`);
    await collect(p => ({ v: 'soul', head: T('soul_both2', {}, p.lang), q: x.q(p.lang), options: [1, 2, 3, 4].map(k => T('both' + k, {}, p.lang)), pass: true }), (p, m) => { if (m.t === 'pass') { passed = true; p.soul.pass++; } return ticked(4)(p, m); }, { secret: true, stop: () => passed });
    if (passed) continue; // kto preskočil, sa neukáže
    const yes = all().every(p => p.pick !== null && p.pick < 2), now = all().every(p => p.pick === 0); Sfx.play('drum'); await rest(1300);
    panel.querySelector('.todo').textContent = T(yes ? now ? 'soul_bothyes' : 'soul_bothmay' : 'soul_bothno'); panel.querySelector('.todo').classList.add(yes ? 'match2' : 'kept'); unfold(panel.querySelector('.todo'), .7); Sfx.play(yes ? 'good' : 'thud');
    if (yes) for (const p of all()) { pay(p, 300); FX.burst('good', p.x, 760, 14); } else for (const p of all()) mood(p, 'idle');
    return discuss(yes ? 'soul_yes2' : 'soul_secret');
   }
  },
  // Nálevov recept: úloha na čas, ostatní ju ohodnotia. Polovica úloh patrí k postavičke hráča
  async task(label, p) {
    const role = rules.duo ? [] : (SOUL.role || {})[p.look] || []; let text = null, tries = 0, step = '';
    const pickTask = () => {
      const own = role.length && Math.random() < .5 && !p.soul.role, free = own ? fresh('srole' + p.look + ':', role, () => true, 1)[0] : 0;
      if (own) { p.soul.role = 1; spend('srole' + p.look + ':', free); text = l => role[free][Math.max(0, LETTERS.indexOf(l))]; } else { const x = soulPick('task'); text = x.q; }
    };
    for (;;) {
      pickTask(); step = ''; soulFrame('task', label, text(cfg.lang), `<p class="todo">${esc(T('soul_task2', { name: p.name }))}</p>`, p);
      await collect(q => q === p ? { v: 'soul', head: T('soul_yourtask', {}, p.lang), q: text(p.lang), options: [T('soul_start', {}, p.lang)], big: true, pass: tries < 2 && 'soul_other' } : wait('soul_watch', '', { name: p.name }), (q, m) => { if (m.t === 'pass' && tries < 2) step = 'pass'; if (m.t === 'vote') { step = 'go'; return true; } return false; }, { who: [p], stop: () => step === 'pass' || !p.online });
      if (step !== 'pass') break; tries++;
    }
    if (step !== 'go') return dozed(p);
    // Iba tu beží čas, patrí k zábave
    let over = false; feels(p, 'ready'); drawCast(); Sfx.play('bell'); show(p, { v: 'soul', key: 'e' + Math.random(), head: T('soul_yourtask', {}, p.lang), q: text(p.lang), options: [T('d_done', {}, p.lang)], big: true });
    setClock(45000); input = (q, m) => { if (q === p && m.t === 'vote') over = true; }; await run(() => over || !p.online); Sfx.play('bell');
    const crowd = others(p); panel.querySelector('.todo').outerHTML = meterBox();
    await collect(q => q === p ? wait('soul_poker', '') : { v: 'slide', head: T('soul_rate', { name: p.name }, q.lang), q: text(q.lang) }, (q, m) => { if (m.t !== 'num' || !Number.isInteger(m.n) || m.n < 0 || m.n > 10) return false; q.pick = m.n; return true; }, { who: crowd });
    const got = crowd.filter(q => q.pick !== null), mean = got.length ? got.reduce((s, q) => s + q.pick, 0) / got.length : 0;
    await meterRise(mean); feels(p, mean >= 5 ? 'ok' : 'idle'); pay(p, Math.round(mean * 8) * 10); if (mean >= 7) FX.burst('good', p.x, 760, 16);
    return discuss('soul_task');
  },
};
function score2(p, crowd, hits, each_, top) { for (const q of hits) { q.soul.read++; pay(q, each_); } p.soul.asked += crowd.length; p.soul.open += hits.length; pay(p, pct(hits.length, crowd.length, top)); }
const meterBox = () => `<div class="meter"><div class="pins"></div><div class="tube"><i></i></div><div class="marks">${Array.from({ length: 11 }, (_, i) => `<b>${i}</b>`).join('')}</div></div>`;
async function meterTips(list) { const box = panel.querySelector('.pins'), at = {}; for (const q of shuffle(list)) { const k = at[q.pick] = (at[q.pick] || 0) + 1; box.insertAdjacentHTML('beforeend', `<div style="left:${q.pick * 10}%;bottom:${(k - 1) * 20}px">${mini(q)}</div>`); box.lastChild.animate([{ transform: 'translateY(-80px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320 / speed, easing: IN }); Sfx.play('pop'); await rest(380); } await rest(400); }
async function meterRise(n) { Sfx.play('drum'); const el = panel.querySelector('.tube i'); el.style.transition = `transform ${1500 / speed}ms ease-in-out`; el.style.transform = `scaleX(${n / 10})`; await rest(1650); Sfx.play('good'); }

// Zhoda dvoch krátkych odpovedí podľa kľúčových slov: 2 = sedí, 1 = skoro, 0 = vedľa. Pacient ju môže opraviť
const FILLER = new Set('a aj ale asi by byt bez ci co do ho ja je k ma mam mi mne moj moja moje na o po pre s sa si so som sve svoj svoje to ten ta tak u v vo z za ze i am an and at be for in is it me my of on or the to with я й і та в у на з із до за не мій моя моє мої це що як'.split(' '));
const NEGATION = new Set('nie nikdy nic nemam nechcem nerad nerada neznasam nebudem not no never nothing dont ні не ніколи нічого'.split(' '));
function kin(a, b, groups = []) {
  const words = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const A = words(a), B = words(b), no = l => l.some(w => NEGATION.has(w)), key = l => { const r = l.filter(w => !FILLER.has(w) && !NEGATION.has(w)); return r.length ? r : l; };
  if (plain(a) === plain(b)) return 2;
  const near = (x, y) => { if (x === y) return true; const n = Math.min(x.length, y.length); if (n < 3) return false; let k = 0; while (k < n && x[k] === y[k]) k++; return k >= Math.max(3, n - 2) || (n > 4 && typos(x, y) < 2); };
  const sets = groups.map(words), same = (x, y) => near(x, y) || sets.some(g => g.some(w => near(w, x)) && g.some(w => near(w, y)));
  const X = key(A), Y = key(B), [S, M] = X.length <= Y.length ? [X, Y] : [Y, X], hits = S.filter(x => M.some(y => same(x, y))).length;
  if (!hits) return 0;
  return hits / S.length >= .6 && no(A) === no(B) ? 2 : 1;
}

/* ---------- Celá noc ---------- */
async function soulNight() {
  for (const p of all()) p.soul = { read: 0, open: 0, asked: 0, mag: 0, fool: 0, pass: 0, yes: 0, role: 0 };
  if (spicy()) await agree();
  await hostSays(spicy() ? 'host_spicy' : rules.duo ? 'host_duo' : 'host_soul', L(rules.name));
  const rounds = { 5: 6, 8: 10, 12: 16 }[cfg.len] || 10, first = rules.duo ? ['couch', 'task', 'meter'] : ['couch', 'who', 'task'], pool = rules.duo ? ['couch', 'rather', 'meter', 'open', 'both', 'task', ...(spicy() ? ['past'] : [])] : Object.keys(ROUND).filter(k => k !== 'both' && k !== 'past'), rest_ = pool.filter(k => !first.includes(k)), plan = [...first, ...shuffle(rest_)];
  while (plan.length < rounds) { const more = shuffle(pool); if (more[0] === plan[plan.length - 1]) more.push(more.shift()); plan.push(...more); }
  soulTop = rounds * 420; let turn = shuffle(all());
  for (let r = 0; r < rounds; r++) {
    setNight(Math.min(2, Math.floor(r / rounds * 3)), r / rounds); heat = cfg.tempo === 2 ? 3 : 1 + Math.min(2, Math.floor(r / rounds * 3)); for (const p of all()) { p.gain = 0; p.fx = []; mood(p, 'idle'); }
    let p = null; for (let i = 0; i < turn.length && !p; i++) { const q = turn.shift(); turn.push(q); if (q.online) p = q; } if (!p) p = all()[0]; // na pohovke sa všetci vystriedajú
    paint(true); drawCast(); await ROUND[plan[r]](T('d_round', { a: r + 1, b: rounds }), p); paint(false); calm();
    if (r % 3 === 2 && r < rounds - 1) await standings();
  }
  await standings(); await diagnoses(); if (rules.duo) await verdict();
}
// Každý dostane inú diagnózu podľa toho, ako hral
async function diagnoses() {
  const left = new Set(all()), got = [], value = { mag: s => s.mag, read: s => s.read, fool: s => s.fool, open: s => s.asked ? s.open / s.asked : 0, sealed: s => s.asked ? 1 - s.open / s.asked : 0, pass: s => s.pass, yes: s => s.yes };
  for (const k of Object.keys(value)) { const p = [...left].sort((a, b) => value[k](b.soul) - value[k](a.soul))[0]; if (p && value[k](p.soul) > 0) { got.push([p, k]); left.delete(p); } }
  const spare = ['later', 'well']; for (const p of left) got.push([p, spare[got.length % 2]]);
  const card = (p, k, l) => [T('diag_' + k, {}, l), T('cure_' + k, {}, l)];
  each(() => wait('soul_diag', '')); panel.innerHTML = `<div class="big"><h2 style="font-size:104px">📋 ${esc(T('soul_diag'))}</h2></div>`; unfold(panel.firstChild); Sfx.play('drum'); await rest(1800);
  hurried = false;
  try {
    for (const [p, k] of shuffle(got)) {
      const [name, cure] = card(p, k, cfg.lang); mood(p, 'ok'); drawCast(); act(p, 'hop');
      panel.innerHTML = `<div class="reveal" style="--c:${FOODS[p.look].color}"><div class="who">${look(p.look, 'think')}</div><div><b>${esc(p.name)}</b><h2 style="font-size:${fitName(name, 900, 84)}px">${esc(name)}</h2><p>${esc(cure)}</p></div></div>`; unfold(panel.firstChild, .8); Sfx.play('pop');
      const own = card(p, k, p.lang); show(p, { v: 'result', ok: true, head: own[0], title: 'ok', text: '', fact: own[1] });
      const spoken = hurried ? 0 : await sayLine((spicy() ? 'diva_' : '') + 'diag_' + k); setClock(Math.max(5200, spoken + 500), false); await run(() => hurried); mood(p, 'idle'); if (hurried) break;
    }
    for (const [p, k] of got) { const own = card(p, k, p.lang); show(p, { v: 'result', ok: true, head: own[0], title: 'ok', text: '', fact: own[1] }); }
  } finally { hurried = null; Sfx.hush(); }
  calm();
}

/* ---------- Párová terapia ---------- */
// Pred Spicy si každý súkromne označí, čo je preňho v poriadku. Hra použije len prienik a nikomu neukáže, čo druhý neoznačil
// Neónová tabuľka 18+ na úvod Spicy. OK na ovládači ju preskočí
async function sign18() {
  const el = $('#story'); el.innerHTML = `<div class="adult"><div><b>18+</b><span>${esc(T('adult'))}</span></div></div>`; el.classList.add('on'); Sfx.play('neon'); each(p => wait('w_tv', '')); hurried = false;
  try { setClock(4200, false); await run(() => hurried); } finally { hurried = null; closeStory(); }
}
async function agree() {
  const ids = [1, 2, 3, 4, 5, 6, 7, 8]; let no = false; for (const p of all()) p.ok18 = null;
  panel.innerHTML = `<div class="big"><h2>${esc(T('pmood2'))}</h2><p>${esc(T('lim_tv'))}</p><div class="ready"></div></div>`; unfold(panel.firstChild);
  await collect(p => ({ v: 'limits', head: T('lim_head', {}, p.lang), options: ids.map(i => T('lim' + i, {}, p.lang)) }), (p, m) => { if (m.t === 'pass') { no = true; return true; } if (m.t !== 'limits' || !Array.isArray(m.v)) return false; p.ok18 = m.v.filter(i => ids.includes(i)); return true; }, { stop: () => no });
  if (!no && all().every(p => p.ok18)) { LIMITS = new Set(ids.filter(i => all().every(p => p.ok18.includes(i)))); return; }
  cfg.pmood = 1; tune(); panel.innerHTML = ''; each(() => wait('w_tv', '')); await hostTalk(T('lim_no'), '', 1800, 1); // stačí, že jeden nechce
}
// Na konci poukážka pre víťaza, v Spicy vyžrebovaný trest pre porazeného. Platí, až keď súhlasia obaja
async function verdict() {
  const hot = spicy(), [win, lose] = ranking(), tie = !lose || win.score === lose.score, list = shuffle(book().prize.filter(allowed)); if (hot && cfg.tempo === 2) list.sort((a, b) => b[4] - a[4]); // rovno ostré: najodvážnejšie idú prvé
  if (!list.length) return hostTalk(T('soul_free'), '', 1800, 1);
  const text = (r, l) => inLang(r, l), title = l => tie ? T('soul_tie', {}, l) : T(hot ? 'soul_penalty' : 'soul_prize', { name: hot ? lose.name : win.name }, l);
  for (const r of list) {
    panel.innerHTML = `<div class="soul"><div class="talk"><p class="kind"><b>${hot ? '🎰' : '🎟️'} ${esc(title(cfg.lang))}</b></p><div class="wheel"><h2></h2></div><p class="todo" style="opacity:0">${esc(T('soul_take2'))}</p><div class="ready"></div></div><div class="doodle"><div>${pun(r)}</div></div></div>`; panel.querySelector('.doodle').style.opacity = 0; const h = panel.querySelector('.wheel h2'), all_ = book().prize.filter(allowed);
    each(() => wait('w_tv', ''));
    for (let i = 0; i < 16; i++) { h.textContent = text(i === 15 ? r : all_[i % all_.length], cfg.lang); Sfx.play('tick'); await rest(70 + i * i * 1.9); }
    panel.querySelector('.wheel').classList.add('won'); panel.querySelector('.doodle').style.opacity = ''; snug(); unfold(panel.querySelector('.wheel'), .85); Sfx.play('good'); panel.querySelector('.todo').style.opacity = ''; let no = false;
    await collect(p => ({ v: 'soul', head: title(p.lang), q: text(r, p.lang), options: [T('soul_take', {}, p.lang)], big: true, pass: 'soul_other' }), (p, m) => { if (m.t === 'pass') { no = true; return false; } return m.t === 'vote'; }, { stop: () => no });
    if (!no) { for (const p of all()) { act(p, 'cheer'); FX.burst('good', p.x, 760, 18); } Sfx.play('win'); await rest(2600); return calm(); }
  }
  await hostTalk(T('soul_free'), '', 1800, 1);
}
