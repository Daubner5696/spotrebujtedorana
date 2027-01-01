'use strict';
// Celá hra beží tu. Mobily iba zobrazujú, čo im TV pošle, a vracajú voľby hráčov.

const MAX_PLAYERS = 8, TOP = 8, FEET = 660;
const POWERS = { ice: 1, ketchup: 1, mould: 1, slam: 1, dark: 1, flip: 1, foil: 0, double: 0 }; // 0 = trik na seba
const params = new URLSearchParams(location.search);
const speed = Number(params.get('speed')) || 1; // ?speed=4 zrýchli hru pri testovaní

const $ = s => document.querySelector(s);
const stage = $('#stage'), panel = $('#panel'), cast = $('#cast'), tags = $('#tags'), bar = $('#bar'), menu = $('#menu'), dark = $('#dark');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const after = (list, item) => list[(list.indexOf(item) + 1) % list.length];
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };

let SEASONS = [], season = null;
let LANG, PACKS, MODES, THEMES, ESTIMATES, SORTS, HINTS, LIES, Q = {};
let cfg = { lang: 'sk', game: 'quiz', mode: '', dmode: '', dtime: 70, smood: 0, theme: '', len: 8, level: 0, gfx: 'clay', country: '', topics: [], barena: 'mix', bots: 0, sound: true, voice: true, story: true, snow: true, ...load('cfg', {}), pmood: 1 }; // Spicy sa nepamätá, po každom zapnutí ho treba znova potvrdiť
const VERSION = 60; // zapisuje vydat.py
let rules, theme, news = null, url = '', ws;
let used = new Set(load('used2', []));
const players = new Map();
// Štyri hry: kvíz, kreslenie, terapia a bitka. Každá má svoje režimy a pamätá si ten posledný
const gameOf = m => m.draw ? 'draw' : m.soul ? 'soul' : m.battle ? 'bitka' : 'quiz', quizzing = () => gameOf(rules) === 'quiz', modesNow = () => MODES.filter(m => gameOf(m) === cfg.game), modeKey = () => ({ draw: 'dmode', soul: 'smode', bitka: 'bmode' })[cfg.game] || 'mode';
const pickRules = () => { if (!modesNow().length) cfg.game = 'quiz'; rules = modesNow().find(m => m.id === cfg[modeKey()]) || modesNow()[0]; };
let hurried = null; // vyhodnotenie: false = dá sa preskočiť, true = preskočené
let pickle = null, mode = 'intro', input = null, clock = { left: 0, total: 1, show: false }, paused = false, lonely = false, lonelyT = 0, ending = false, aborted = false, skip = null;

const L = (obj, l = cfg.lang) => obj[l] || obj.en || Object.values(obj)[0];
let onPc = false; // PC verzia: má klávesnicu, preto iné texty (kľúč s _pc), kurzor sa skrýva a okno sa vie zavrieť
const T = (k, v = {}, l = cfg.lang) => ((onPc && (LANG[l] || {})[k + '_pc']) || (LANG[l] || {})[k] || LANG.en[k] || k).replace(/\{(\w+)\}/g, (_, x) => v[x] === undefined || v[x] === null ? '' : v[x]);
const saveCfg = () => localStorage.setItem('cfg', JSON.stringify(cfg));

/* ---------- Spojenie s mobilmi ---------- */
function connect() {
  ws = new WebSocket(`ws://${location.host}/ws?role=tv`);
  ws.onmessage = e => { const m = JSON.parse(e.data); receive(m.from, m.data); };
  ws.onclose = e => {
    if (e.code === 4000) { aborted = true; mode = 'closed'; Sfx.music(false); panel.innerHTML = `<h2>${esc(T('otherscreen'))}</h2>`; return; }
    setTimeout(connect, 1000);
  };
}
const raw = (id, data) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ to: id, data })); };
function show(p, view) {
  p.view = view;
  if (p.online) raw(p.id, { ...view, left: clock.show ? clock.left : 0, me: { name: p.name, look: p.look }, lang: p.lang, theme: colors(), gfx: clay() ? '3d' : '2d', hat: food.hat || false, snd: !!cfg.sound, paused, pickle: pickle ? 2 : pickling() ? 1 : 0, team: p.team === undefined ? null : { bg: TEAMS[p.team][clay() ? 'deep' : 'light'], name: teamName(p.team, p.lang), c: TEAMS[p.team].c } });
}
const each = fn => { for (const p of all()) show(p, fn(p)); };
const wait = (title, text, v = {}) => ({ v: 'wait', title, text, vars: v });

function receive(id, m) {
  let p = players.get(id);
  if (mode === 'bitka') return battleMessage(id, m, p);
  const open = mode === 'menu' || mode === 'topics' || mode === 'intro';
  if (m.t === 'join') {
    const name = String(m.name || '').trim().slice(0, 12), lang = LANG[m.lang] ? m.lang : cfg.lang;
    if (p) { p.online = true; p.lang = lang; if (name && open) p.name = name; }
    else {
      if (!name) return;
      if (!open) return raw(id, { ...wait('w_late', 'w_late2'), lang, retry: true });
      if (players.size >= MAX_PLAYERS) return raw(id, { ...wait('w_full', 'w_full2'), lang, retry: true });
      const taken = all().map(x => x.look);
      p = { id, name, lang, look: shuffle(FOOD_IDS.filter(f => !taken.includes(f)))[0], online: true, score: 0, step: 0, fx: [], mood: 'idle' };
      players.set(id, p); greet(p);
      if (mode !== 'intro') Sfx.play('pop');
    }
    if (open) lobbyChanged(); else { if (lonely) setPaused(false); show(p, p.view); drawTags(); }
    return;
  }
  if (!p) return;
  if (m.t === 'leave') {
    p.online = false;
    if (open) { players.delete(id); lobbyChanged(); } else { drawTags(); clearTimeout(lonelyT); lonelyT = setTimeout(alone, 1500); }
  } else if (m.t === 'look' && open) {
    if (FOODS[m.id] && !all().some(x => x.look === m.id)) { p.look = m.id; greet(p); Sfx.play('pop'); lobbyChanged(); act(p, 'hop'); }
  } else if (m.t === 'start') { if (open && mode !== 'intro' && p === host()) start(); }
  else if (m.t === 'pickle') pickled();
  else if (input && !paused) input(p, m);
}
const all = () => [...players.values()];
const live = () => all().filter(p => !p.dead); // dead = v režime Posledný v chladničke už letí v koši
const host = () => all().find(p => p.online);
const everyone = test => { const on = all().filter(p => p.online); return on.length > 0 && on.every(test); };
const ranking = () => all().sort((a, b) => b.score - a.score);

/* ---------- Čas ---------- */
function setClock(ms, visible = true) { clock = { left: ms / speed, total: ms / speed, show: visible }; }
function run(done = () => false) {
  return new Promise((resolve, reject) => {
    let last = performance.now(), beat = 0;
    // Pásik posúva prehliadač sám, preto ide plynulo aj na pomalšej TV
    const strip = clock.show ? bar.animate([{ transform: `scaleX(${clock.left / clock.total})` }, { transform: 'scaleX(0)' }], { duration: clock.left, fill: 'forwards' }) : null;
    const stop = () => { clearInterval(timer); input = null; if (strip) { strip.cancel(); countdown = 0; drawClock(); } };
    const timer = setInterval(() => {
      const now = performance.now(), dt = now - last;
      last = now;
      if (aborted) { stop(); return reject(new Error('abort')); }
      if (strip && paused !== (strip.playState === 'paused')) { if (paused) strip.pause(); else if (clock.left > 0) strip.play(); }
      if (paused) return;
      clock.left = Math.max(0, clock.left - dt);
      if (clock.show) {
        const s = Math.ceil(clock.left / 1000);
        if (s !== countdown) { countdown = s; drawClock(); }
        // Tikanie sa ku koncu zrýchľuje: od desiatej sekundy raz za sekundu, od piatej dvakrát, posledné dve štyrikrát
        const from = clock.total * speed >= 14000 ? 10000 : 5000, left = clock.left * speed;
        if (left > 0 && left <= from) { const now_ = left > 5000 ? 1000 : left > 2000 ? 500 : 250, k = now_ + ':' + Math.ceil(left / now_); if (k !== beat) { beat = k; Sfx.play('tick'); } }
      }
      if (clock.left === 0 || done()) { if (clock.left === 0 && clock.show) Sfx.play('bell'); stop(); resolve(); }
    }, 50);
  });
}
// V rohu: kým beží čas na odpoveď, zostávajúce sekundy; inak hodiny noci, ktoré sa k novému času plynule pretočia
let countdown = 0, nightMin = 0, nightRoll = 0;
function drawClock() {
  const el = $('#clock'), m = Math.round(nightMin) % 1440;
  el.classList.toggle('count', countdown > 0); el.classList.toggle('hurry', countdown > 0 && countdown <= 5);
  el.textContent = countdown > 0 ? countdown : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
function setHour(min, roll = true) {
  clearInterval(nightRoll);
  if (!roll || min <= nightMin) { nightMin = min; return drawClock(); }
  const step = (min - nightMin) / 25;
  nightRoll = setInterval(() => { nightMin = Math.min(min, nightMin + step); if (nightMin >= min) clearInterval(nightRoll); if (!countdown) drawClock(); }, 50);
}
const rest = ms => { setClock(ms, false); return run(); };
// Tempo podľa počtu hráčov: vo dvojici je na obrazovke menej čo pozerať, preto sú prestávky kratšie. Čas na odpoveď sa nemení
const crowd = () => { const n = all().length; return n < 3 ? .75 : n < 5 ? .85 : n < 7 ? .93 : 1; };
// Výsledok otázky: base = pozretie, kto uhádol, read = čítanie zaujímavosti. Keď všetci stlačia na mobile Ďalej alebo niekto OK na ovládači, ide sa hneď ďalej
async function digest(base, read = 0) {
  for (const p of all()) p.next = false;
  input = (p, m) => { if (m.t === 'next') { p.next = true; if (p.view) p.view.next = 2; } };
  setClock(Math.round(base * crowd()) + read, false); hurried = false;
  try { await run(() => hurried || everyone(p => p.next || p.dead)); } finally { hurried = null; }
}

/* ---------- 3D verzia (cfg.gfx: clay = 3D, draw = 2D) ---------- */
let clayReady = false;
const clay = () => stage.classList.contains('clay');
const look = (id, m, fx) => (clay() ? clayFood : food)(id, m, fx);
const CLAY_COLORS = { wall: '#1d3a47', wall2: '#0a1820', shelf: '#9fc4d2', text: '#fff3d6' };
// Spicy má vlastný kabaretný vzhľad. Prebije zvolenú tému, tá sa po odchode vráti sama, lebo cfg.theme sa nemení
const CABARET = { wall: '#7d1230', wall2: '#2f0618', shelf: '#d9a441', text: '#fff1d6', ink: '#2f0a16', paper: '#fff8ec', tag: '#ffcf5a', pop: '#d6202a' };
const colors = () => rules && spicy() && !clay() ? CABARET : clay() ? { ...THEMES[0].colors, ...CLAY_COLORS } : theme.colors;
// Dizajny 3D chladničky (cfg.fridge). Zatiaľ je len retro, ostatné sa budú skladať nanovo; výber v Nastaveniach sa ukáže, keď ich bude viac. Pikantné má z každého červenú podobu, z retra kabaret (dizajny18.json)
const FRIDGES = ['retro'], fridgeNow = () => FRIDGES.includes(cfg.fridge) ? cfg.fridge : 'retro';
const outfit = () => !clay() ? '' : rules && spicy() ? (fridgeNow() === 'retro' ? 'kabaret' : fridgeNow()) + '18' : fridgeNow() === 'retro' ? '' : fridgeNow();
let worn = '', wornParts = [];
async function dress() {
  Sfx.tune(musicStyle()); fridge();
  const want = outfit(), root = document.documentElement.style; if (want === worn) return;
  let parts = [];
  if (want) {
    const red = want.endsWith('18'), r = await fetch(`clay/dizajny${red ? '18' : ''}.json`); if (!r.ok) throw new Error('dizajny');
    const pack = (await r.json())[want.replace('18', '')];
    parts = await Promise.all(Object.keys(pack).map(async part => { const raw = atob(pack[part]), bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i); const img = new Image(); img.src = URL.createObjectURL(new Blob([bytes], { type: 'image/webp' })); await img.decode(); return { part, img }; }));
  }
  const old = wornParts; if (outfit() !== want) return parts.forEach(p => URL.revokeObjectURL(p.img.src)); // medzitým si vybrali iný
  for (const part of ['ram', 'dvere', 'noc', 'rano', 'nalev', 'ozdoba']) { const p = parts.find(x => x.part === part); if (p) root.setProperty('--d-' + part, `url(${p.img.src})`); else root.removeProperty('--d-' + part); }
  worn = want; wornParts = parts; stage.classList.toggle('dz', !!want); if (want) stage.dataset.fridge = want; else delete stage.dataset.fridge;
  setTimeout(() => old.forEach(p => URL.revokeObjectURL(p.img.src)), 2000);
}
const redress = () => dress().catch(() => { /* balík chýba: ostane retro chladnička */ });
function applyGfx() {
  const on = clayReady && cfg.gfx === 'clay';
  if (clay() === on) return;
  stage.classList.toggle('clay', on); FX.skin = on ? loadClay.keep.find(i => /castice/.test(i.src)) : null; setTheme(theme); if (rules && spicy()) loadKab(); else redress();
  if (mode === 'menu' || mode === 'topics') { lobbyChanged(); if (page === 'bye') askExit(); else if (page) settings(page); }
}
// keep: obrázky ostávajú načítané v pamäti, aby pri zmene postoja nepreblikli
async function loadClay() {
  if (!clayReady && cfg.gfx === 'clay') {
    try { await Promise.all(['potraviny', 'chladnicka', 'veci', 'nalev', 'rano', 'chodza', 'dvere', 'ram', 'ikony', 'oci', 'castice', 'magnety', 'kolo', 'gala', 'hlina'].map(n => { const i = new Image(); i.src = `clay/${n}.webp`; loadClay.keep.push(i); return i.decode(); })); clayReady = true; stage.classList.add('has-gala'); for (const n of ['kos']) { const i = new Image(); i.onload = () => stage.classList.add('has-' + n); i.src = `clay/${n}.webp`; } if (season && season.image) { const i = new Image(); i.src = `clay/${season.id}.webp`; await i.decode().catch(() => { season.image = false; }); } }
    catch { cfg.gfx = 'draw'; /* obrázky chýbajú: hrá sa v 2D */ }
  }
  applyGfx(); await redress();
}

loadClay.keep = [];
// Kabaret má v 3D vlastné obrázky. Načítajú sa až pri zapnutí Pikantného a scéna sa prepne naraz, keď sú hotové
let kabReady = 0;
function loadKab() {
  if (kabReady || !clay()) return redress(); kabReady = 1;
  const get = n => { const i = new Image(); i.src = `clay/${n}.webp`; loadClay.keep.push(i); return i.decode(); };
  return Promise.all([redress(), ...['zaves', 'lem', 'madam', 'opona'].map(get)]).then(() => { stage.classList.add('kab'); for (const k of Object.keys(P3)) get('p-' + k).catch(() => {}); }).catch(() => { kabReady = 0; });
}

/* ---------- Postavy na polici ---------- */
// Pri lezení je vľavo miesto na nápis Čerstvé a kôš, preto sú postavy bližšie pri sebe a viac vpravo
const climbing = () => stage.classList.contains('climb'), slotW = i => tug && i !== undefined ? tugSlot(i).w : Math.min(climbing() ? 190 : 216, (climbing() ? 1400 : 1728) / Math.max(1, all().length));
const slotX = i => tug ? tugSlot(i).x : (climbing() ? 1124 : 960) + (i - (all().length - 1) / 2) * slotW();
const levelY = step => FEET - Math.min(TOP, step) * 80;
function drawCast() {
  const list = all(); FX.zoom = climbing() ? zoomNow() : 1;
  for (const el of [...cast.children]) if (!list.some(p => p.el === el) && !el.classList.contains('extra')) el.remove();
  list.forEach((p, i) => {
    if (!p.el) {
      p.el = document.createElement('div'); p.el.className = 'actor';
      p.el.innerHTML = '<div class="size"><i class="odraz"><u class="sprite"></u></i><i class="tien"></i><div class="bob"><div class="art"></div></div></div>';
      // Každý dýcha a prešľapuje iným tempom, inak by sa hýbali ako jeden
      const bob = p.el.querySelector('.bob'), r = Math.random; bob.style.animationDelay = -r() * 5 + 's'; bob.style.setProperty('--dych', (4.4 + r() * 2).toFixed(2) + 's'); bob.style.setProperty('--hlava', (1.7 + r() * .7).toFixed(2) + 's');
      p.el.style.transition = 'none'; cast.append(p.el); p.fresh = true;
    }
    p.x = slotX(i); p.y = climbing() ? levelY(p.step) : FEET;
    p.el.style.transform = `translate(${p.x - 88}px,${p.y}px)`; p.el.classList.toggle('dead', !!p.dead);
    const key = [p.look, p.mood, p.fx, clay(), food.hat].join();
    if (p.drawn !== key) {
      // Nová póza sa vymení v najnižšom bode prikrčenia a každý ju zmení o chvíľku neskôr, nie všetci naraz
      const art = p.el.querySelector('.art'), swap = () => { p.el.dataset.mood = p.mood; art.innerHTML = look(p.look, p.mood, p.fx); mirror(p); }, soft = !p.fresh && p.posed !== p.mood && art.firstElementChild && !document.hidden;
      p.drawn = key; p.posed = p.mood; clearTimeout(p.swap);
      if (!soft) swap();
      else p.swap = setTimeout(() => {
        art.firstElementChild.animate([{ transform: 'none' }, { transform: 'scale(1.05,.9)' }], { duration: 130, easing: IO, fill: 'forwards' });
        p.swap = setTimeout(() => { swap(); art.firstElementChild.animate([{ transform: 'scale(1.05,.9)' }, { transform: 'scale(.985,1.025)', offset: .55 }, { transform: 'none' }], { duration: 380, easing: OUT }); }, 125);
      }, i * 60);
    }
    if (p.fresh) { p.fresh = false; p.el.offsetWidth; p.el.style.transition = ''; if (mode !== 'intro') act(p, 'drop'); }
  });
  drawTags();
}
// Odraz nôh v skle police: tá istá póza hore nohami
function mirror(p) { const from = p.el.querySelector('.art .sprite'), to = p.el.querySelector('.odraz'); to.style.display = from && !p.fx.includes('flip') ? '' : 'none'; if (from) to.firstChild.style.backgroundPosition = from.style.backgroundPosition; }
function drawTags() {
  tags.innerHTML = all().map((p, i) => { const w = slotW(i) - 12; return `<div class="price ${p.online && !p.dead ? '' : 'off'}" style="--c:${FOODS[p.look].color};width:${w}px;left:${slotX(i) - w / 2}px"><span style="font-size:${fitName(p.name, w - 16, 36)}px">${esc(p.name)}</span><b>${p.dead ? esc(T('bin')) : shy() && mode === 'game' ? emo('💋') : p.score + (rules.last && mode === 'game' ? ' %' : rules.solo && mode === 'game' ? ' / ' + SAM.questions : '')}</b></div>`; }).join('');
  drawRank();
}
// Priebežné poradie v pravom hornom rohu, len pri kreslení: miesto, meno, body. Pri zmene sa riadky plynulo vymenia
function drawRank() {
  const box = $('#rank'), list = ranking(), on = mode === 'game' && !!rules.draw && list.length > 1 && list.some(p => p.score > 0), W = 238;
  box.classList.toggle('on', on); if (!on) { box.innerHTML = ''; return; }
  for (const el of [...box.children]) if (!list.some(p => p.id === el.dataset.p)) el.remove();
  box.style.width = Math.ceil(list.length / 2) * W + 'px';
  list.forEach((p, i) => {
    let el = [...box.children].find(x => x.dataset.p === p.id);
    if (!el) { el = document.createElement('p'); el.dataset.p = p.id; el.innerHTML = `<b></b><span style="font-size:${fitName(p.name, 104, 28)}px">${esc(p.name)}</span><i></i>`; el.style.borderColor = FOODS[p.look].color; box.append(el); }
    el.firstChild.textContent = 1 + list.filter(x => x.score > p.score).length + '.'; el.lastChild.textContent = p.score;
    el.style.transform = `translate(${Math.floor(i / 2) * W}px,${i % 2 * 41}px)`;
  });
}
const fitName = (name, width, max) => { const c = fitName.c = fitName.c || document.createElement('canvas').getContext('2d'); c.font = '700 100px ' + getComputedStyle(document.body).fontFamily; return Math.min(max, Math.floor(width / c.measureText(name).width * 100)); };
const mood = (p, m) => { p.mood = m; };
// Každý úsek pohybu má vlastné zrýchlenie: IN = padá, OUT = dobieha, IO = plynulo tam aj späť. Bez toho by v každom bode trhlo
const IN = 'cubic-bezier(.45,0,.9,.6)', OUT = 'cubic-bezier(.15,.6,.4,1)', IO = 'cubic-bezier(.45,0,.55,1)';
const key = (offset, transform, easing = IO) => ({ offset, transform, easing });
const pos = (y, x = 1, s = 1, r = 0) => `translateY(${y}px) rotate(${r}deg) scale(${x},${s})`;
const MOVES = {
  drop: [[key(0, pos(-1300, .97, 1.06), IN), key(.5, pos(0, .97, 1.06), OUT), key(.61, pos(0, 1.1, .82), OUT), key(.77, pos(-38, .98, 1.04), IN), key(.9, pos(0, 1.03, .95), OUT), key(1, pos(0))], 1050],
  hop: [[key(0, pos(0)), key(.22, pos(0, 1.07, .86), OUT), key(.52, pos(-70, .97, 1.05), IN), key(.8, pos(0, 1.05, .93), OUT), key(1, pos(0))], 620], crowned: [[key(0, pos(0)), key(.22, pos(0, 1.07, .86), OUT), key(.52, pos(-16, .97, 1.05), IN), key(.8, pos(0, 1.05, .93), OUT), key(1, pos(0))], 620],
  cheer: [[key(0, pos(0)), key(.22, pos(0, 1.05, .9), OUT), key(.52, pos(-26, .98, 1.03), IN), key(.8, pos(0, 1.03, .96), OUT), key(1, pos(0))], 560],
  slip: [[key(0, pos(0), OUT), key(.3, pos(-70, 1, 1, -8)), key(.48, pos(-55, 1, 1, 14), IN), key(.76, pos(0, 1.06, .84, -6), OUT), key(1, pos(0))], 950],
  shake: [[0, -14, 12, -9, 6, -3, 0].map((x, i) => key(i / 6, `translateX(${x}px) rotate(${x / 2}deg)`)), 620],
  throw: [[key(0, pos(0)), key(.4, pos(0, 1, 1, -14), IN), key(.62, pos(-20, 1, 1, 16), OUT), key(1, pos(0))], 560],
};
const AIR = { drop: [0, .5, 1050], hop: [.24, .78, 620], cheer: [.24, .78, 560], slip: [.05, .74, 950] }; // kedy je postava vo vzduchu
const move = (el, name, more = {}) => el.animate(MOVES[name][0], { duration: MOVES[name][1], ...more });
// Príchod kartičky zhora a rozbalenie nápisu: jeden ťah, ktorý na konci len dobehne
const arrive = (el, ms = 620) => el.animate([{ transform: 'translateY(-420px) rotate(-2deg)', opacity: 0 }, { opacity: 1, offset: .45 }, { transform: 'translateY(0) rotate(0deg)', opacity: 1 }], { duration: ms / speed, easing: OUT });
const unfold = (el, from = .82, ms = 480) => el.animate([{ transform: `scale(${from})`, opacity: 0 }, { opacity: 1, offset: .5 }, { transform: 'scale(1)', opacity: 1 }], { duration: ms / speed, easing: OUT });
function act(p, name) {
  if (name === 'hop' && mode === 'game' && !climbing() && !stage.classList.contains('gala')) name = 'cheer'; // nad hlavami je text, preto len malý výskok
  if (!p.el) return; move(p.el.querySelector('.art'), name);
  if (!clay() || !AIR[name]) return;
  // Vo vzduchu odraz zmizne a tieň sa zmenší, pri dopade sa vrátia
  const [up, down, ms] = AIR[name], from = up ? 1 : 0;
  p.el.querySelector('.odraz').animate([{ opacity: from }, { opacity: 0, offset: up || .01 }, { opacity: 0, offset: down }, { opacity: 1, offset: Math.min(1, down + .12) }, { opacity: 1 }], { duration: ms });
  p.el.querySelector('.tien').animate([{ transform: up ? 'none' : 'scale(.4)', opacity: from }, { transform: 'scale(.72)', opacity: .5, offset: (up + down) / 2 }, { transform: 'none', opacity: 1, offset: down + .08 }, { transform: 'none', opacity: 1 }], { duration: ms });
}
// Vysoký obsah zmenší tak, aby ho postavy pod ním nezakryli ani pri výskoku
function tight(html, room = 414) {
  panel.innerHTML = `<div class="tight">${html}</div>`; const el = panel.firstChild;
  for (let k = 1; k > .55 && el.getBoundingClientRect().height / stage.getBoundingClientRect().height * 1080 / zoomNow() > room; k -= .04) el.style.zoom = k;
}
// Najväčšie písmo otázky, pri ktorom sa kartička ešte zmestí nad postavičky (zoom obrazu na výsledok nemá vplyv)
async function bigText(card, room) {
  const box = document.createElement('div'); box.style.cssText = 'position:absolute;left:0;right:0;visibility:hidden'; box.innerHTML = card; panel.append(box);
  const q = box.querySelector('.q'), pic = box.querySelector('.pic'); let size = 108;
  if (pic) await pic.decode().catch(() => 0); // bez načítanej fotky by jej výška bola nula
  const limit = pic ? Math.max(pic.offsetHeight, 300) : room;
  for (; size > 58; size -= 5) { box.firstChild.style.setProperty('--q', size + 'px'); if ((pic ? q : box).offsetHeight <= limit && q.scrollWidth <= q.clientWidth) break; }
  box.remove(); return card.replace('<div class="label', `<div style="--q:${size}px" class="label`);
}
const solved = card => card.replace('class="label', 'class="label over').replace('class="q ', 'class="q done '); // vyhodnotenie: bez hlavičky, miesto patrí odpovediam
// Jemné prelínanie: keď sa v hre vymení obsah obrazovky, starý sa rozplynie a nový nabehne.
// Prekreslenie tej istej obrazovky (napr. pribudne hlas) sa neprelína, inak by blikala.
const sceneKey = () => { const x = panel.querySelector('.q, .trick, .bubble, .reveal b, h2'); return x ? x.className + x.textContent + !!panel.querySelector('.scale') + (panel.querySelector('.pic') ? panel.querySelector('.pic').src.slice(-60) : '') : ''; };
let lastScene = '', lastDoor = true;
new MutationObserver(() => { panel.classList.toggle('end', !!panel.querySelector('.awards.end')); panel.classList.toggle('asks', !!panel.querySelector('.page > .ask')); }).observe(panel, { childList: true, subtree: true }); // namiesto :has(), ktoré staré televízory nepoznajú
new MutationObserver(list => {
  const key = sceneKey(), door = stage.classList.contains('door'), soft = mode === 'game' && !door && !lastDoor && key !== lastScene;
  lastScene = key; lastDoor = door;
  if (!soft) return;
  const ghost = $('#ghost'), old = list.flatMap(m => [...m.removedNodes]).filter(n => n.nodeType === 1 && !n.isConnected);
  ghost.getAnimations().forEach(a => a.cancel()); ghost.replaceChildren(...old);
  for (const el of ghost.querySelectorAll('[id]')) el.removeAttribute('id');
  ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 280 / speed, easing: 'ease-in-out', fill: 'forwards' }).onfinish = () => ghost.replaceChildren();
  for (const el of panel.children) if (!el.getAnimations().length) el.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 420 / speed, delay: 50 / speed, easing: OUT, fill: 'backwards' });
}).observe(panel, { childList: true });
const ZOOM_MIN = 70, ZOOM = 80; // predvolená veľkosť obrazu v percentách, kým si ju niekto nenastaví
const zoomNow = () => Math.max(ZOOM_MIN, cfg.zoom || ZOOM) / 100;
const quake = () => (stage.classList.contains('gala') ? cast : stage).animate([0, -14, 11, -7, 4, 0].map(y => ({ translate: `0 ${y}px`, easing: IO })), 460);
// <div> by v odseku <p> prehliadač vyhodil von, preto je malá postavička z <u>
const mini = p => `<span class="mini">${clay() ? clayFood(p.look, p.mood).replace(/<(\/?)div/g, '<$1u') : food(p.look)}</span>`;
// 3D obrázok má každá bežná téma v spoločnom hárku, sezóna vlastný súbor clay/<id>.webp ("image": true v seasons.json)
const look3d = id => packOf(id).like || id, has3d = id => THINGS.includes(look3d(id)) || !!packOf(id).image;
// Témy, v ktorých TV hrá ukážky, majú v menu aj v hlasovaní značku s reproduktorom
const noisy = id => !!((Q[id] || {}).tune || []).some(x => x);
const LOUD = '<s class="loud"><svg viewBox="0 0 24 24"><path d="M3 9.2v5.600h3.800L12 19V5L6.800 9.200z" fill="#fff"/><path d="M14.800 9q2.200 3 0 6M17.400 6.600q4.200 5.400 0 10.800" fill="none" stroke="#fff" stroke-width="2.100" stroke-linecap="round"/></svg></s>';
const topicIcon = id => clay() ? has3d(id) ? thing(look3d(id)) : `<span class="emo">${packOf(id).icon}</span>` : packOf(id).icon;

/* ---------- Moderátor Nálev ---------- */
const HOST_POSE = { host_intro: 2, host_act0_tricks: 3, host_act1: 3, host_act2: 3, host_finale: 2 }; // 1 = pokojný, 2 = smeje sa, 3 = niečo chystá
// Ukážka a pravidlá: pri každom režime zaznejú prvýkrát celé a potom sa samy vypnú. V nastaveniach sa dajú pre vybraný režim znova zapnúť.
// known = režim už tu niekto hral, dlhé vysvetlenia preto nahradí krátky nadpis. Pikantné vysvetľuje vždy, hovorí sa tam o súhlase
let known = false; const helpId = () => spicy() ? 'spicy' : rules.id;
const helped = () => { const s = (cfg.seen || {})[helpId()]; return s === undefined ? cfg.story === false : !!s; }, setHelped = on => { cfg.seen = { ...cfg.seen, [helpId()]: on ? 1 : 0 }; saveCfg(); };
const RULES = new Set(['intro', 'act0', 'act0_tricks', 'act1', 'act2', 'estimate', 'sort', 'hints', 'finale', 'last', 'teams', 'potato', 'liar', 'finish', 'guess', 'phone', 'puzzle', 'soul', 'duo', 'xtf', 'xorder', 'xpairs', 'solo'].map(x => 'host_' + x));
const hostSays = (key, title = '', ms = 0) => known && RULES.has(key) ? title ? hostTalk(title, '', 1100, HOST_POSE[key] || 1) : null : hostTalk(T(key), title && esc(title), ms, HOST_POSE[key] || 1, [key.replace('host_intro', 'intro')]);
// lines = nahrávky k textu. Obrazovka počká, kým Nálev dohovorí; OK na ovládači alebo klik ho preskočí
// Komentáre podľa toho, čo sa práve stalo (content/remarks.json). Vety sa striedajú; nahrávka sk-remark_lead_new0.mp3 sa prehrá, keď existuje
let REMARKS = {};
function remark(kind) {
  const list = (REMARKS[cfg.lang] || {})[kind] || []; if (!list.length) return null;
  const i = remark[kind] = ((remark[kind] === undefined ? Math.floor(Math.random() * list.length) : remark[kind]) + 1) % list.length;
  return { text: list[i].replace(/^~/, ''), line: `remark_${kind}${i}`, fizz: list[i][0] === '~' }; // ~ na začiatku = so syčaním šľahačky
}
async function react(kind, p = null, pose = 1) {
  const r = remark(kind); if (!r) return;
  each(() => wait('w_tv', '')); if (p) act(p, 'hop');
  await hostTalk(r.text, p ? `${mini(p)} ${esc(fullName(p))}` : '', 1000 + r.text.length * 34, pose, p ? [p.look, r.line] : [r.line]);
}
// Nálev na scénu vyskočí, dopadne a usadí sa
function hopIn(jar) {
  if (jar && clay()) jar.animate([{ transform: 'translateY(70px) scale(1.06,.84)', opacity: 0, easing: OUT }, { transform: 'translateY(-34px) scale(.96,1.06)', opacity: 1, offset: .4, easing: IN }, { transform: 'scale(1.06,.91)', offset: .66, easing: OUT }, { transform: 'translateY(-5px) scale(.99,1.015)', offset: .84, easing: IN }, { transform: 'none', opacity: 1 }], 640 / speed);
}
// Pri dlhšej reči strieda gestá: zdvihne prst a vráti sa k pôvodnému postoju. Výmenu obrázka schová malé prikrčenie
function gestures(el, pose, ms) {
  if (!el || ms < 3600) return; const jar = el.parentNode, list = pose === 1 ? [0, 1] : [0, pose], step = Math.max(1700, ms / 3);
  list.forEach((p, i) => setTimeout(() => {
    if (!el.isConnected) return;
    jar.animate([{ transform: 'none', easing: OUT }, { transform: 'scale(1.045,.92)', offset: .34, easing: IN }, { transform: 'translateY(-14px) scale(.98,1.035)', offset: .62, easing: IO }, { transform: 'none' }], 430 / speed);
    setTimeout(() => el.setAttribute('style', `--pose:${p / 3 * 100}%`), 146 / speed);
  }, step * (i + 1) / speed));
}
async function hostTalk(text, title, ms, pose, lines = []) { // title je už hotové HTML
  tight(`<div class="host"><div class="jar">${spicy() && mode === 'game' ? PROP.madam() : clay() ? `<div class="nalev" style="--pose:${pose / 3 * 100}%"><i></i></div>` : hostArt()}</div><div class="bubble">${title ? `<small>${title}</small>` : ''}${esc(text)}</div></div>`);
  unfold(panel.querySelector('.bubble'));
  Sfx.play('pop'); hopIn(panel.querySelector('.jar'));
  const act = $('#act'), before = act.textContent; act.textContent = T('skip'); act.classList.add('aside'); hurried = false;
  try {
    const spoken = await sayLine(...(spicy() && mode === 'game' ? lines.filter(x => /diva|spicy/.test(x)) : lines)); // Nálevove nahrávky by z úst Madam Šľahačky nesedeli
    const lips = panel.querySelector('.m3'); if (lips) { lips.classList.add('lipsync'); setTimeout(() => lips.classList.remove('lipsync'), (spoken || Math.min(4500, text.length * 60)) / speed); }
    const long = spoken ? Math.max(1500, spoken + 250) : ms || 1700 + text.length * 43; gestures(panel.querySelector('.nalev'), pose, long);
    setClock(long, false); await run(() => hurried);
  } finally { hurried = null; Sfx.hush(); act.classList.remove('aside'); if (act.textContent === T('skip')) act.textContent = before; }
}

// Hlášky k surovinám (content/quips.json): in = príchod, ok = najrýchlejšia správna, bad = zlá odpoveď, win a last = koniec.
// Meno hráča je len v nadpise bubliny, nikdy v samotnej hláške.
let QUIPS = {};
const saidQuips = new Set();
const foodName = p => ((QUIPS[cfg.lang] || {})[p.look] || {}).name || '', fullName = p => `${foodName(p)} ${p.name}`.trim();
function quip(p, kind) {
  const list = ((QUIPS[cfg.lang] || {})[p.look] || {})[kind] || [], key = i => [p.look, kind, i].join();
  let free = list.map((_, i) => i).filter(i => !saidQuips.has(key(i)));
  if (!free.length) { free = list.map((_, i) => i); free.forEach(i => saidQuips.delete(key(i))); }
  const i = shuffle(free)[0]; if (i === undefined) return '';
  saidQuips.add(key(i)); quip.line = `${p.look}-${kind}${i}`; return list[i]; // quip.line = názov nahrávky
}
// Pokyny nahlas: scan = naskenujte kód, start = začíname, intro = úvod. Vráti dĺžku nahrávky v ms, bez nahrávky 0
const sayLine = async (...keys) => cfg.voice && (keys = spicy() && mode === 'game' ? keys.filter(x => /diva|spicy/.test(x)) : keys).length ? await Sfx.say(...keys.map(k => `${cfg.lang}-${k}`)) * 1000 : 0;
// Kým nikto nie je pripojený, Nálev v menu vyzve na naskenovanie kódu, najviac trikrát
let invites = 0, invited = 0;
function invite() {
  if (!['menu', 'topics'].includes(mode)) { invites = 0; invited = 0; return; }
  if (mode !== 'menu' || !url || all().length || document.hidden || stage.classList.contains('swing') || invites > 2 || Date.now() - invited < 45000) return;
  invites++; invited = Date.now(); sayLine('scan');
}
setInterval(invite, 1500);
let hello = null; // privítanie v menu
function greet(p) {
  const text = quip(p, 'in'); if (!text) return;
  hello = { p, text }; clearTimeout(greet.timer); sayLine(p.look, quip.line);
  greet.timer = setTimeout(() => { hello = null; if (mode === 'menu') home(); }, 7000);
}
// Po otázke okomentuje jedného hráča: najrýchlejšieho správneho alebo niekoho so zlou odpoveďou, spravodlivo dookola
async function comment() {
  const good = p => rules.last ? p.hit : p.gain > 0, right = live().filter(good).sort((a, b) => b.time - a.time)[0], pool = live().filter(p => p.pick !== null && !good(p)).map(p => [p, 'bad']);
  if (right) pool.push([right, 'ok']);
  const [p, kind] = shuffle(pool).sort((a, b) => a[0].teased - b[0].teased)[0] || [], text = p && quip(p, kind);
  if (!text) return;
  p.teased++; each(() => wait('w_tv', '')); drawCast(); act(p, kind === 'ok' ? 'hop' : 'shake');
  await hostTalk(text, `${mini(p)} ${esc(fullName(p))}`, 1100 + text.length * 34, kind === 'ok' ? 2 : 3, [p.look, quip.line]);
}

/* ---------- Úvodná animácia ---------- */
// Jeden súvislý pohyb: hodiny sa rozplynú do svetla, postavy a názov pristanú a dvere sa zavrú priamo pred nimi.
// Postavy aj názov sú postavené ešte v tme, počas pohybu sa už nič nevytvára. Upratuje endIntro(), keď sú dvere zavreté.
let afterIntro = null;
// Chôdza Náleva v úvode. Chodidlo na zemi ide dozadu presne tak rýchlo, ako ide telo dopredu; koleno sa dopočíta z dĺžky nohy
const WALK = { way: 1330, steps: 12, ms: 3000 };
const WALKER = '<div class="walk"><i class="ruka"></i><i class="palec"></i>' + [143, 184].map((x, k) => `<b class="noha${k ? '' : ' daleka'}" style="left:${x}px;top:391px"><b style="left:3px;top:49px"><i class="bota"></i></b></b>`).join('') + '<div class="telo"><i class="trup"></i><i class="vieko"></i></div></div>';
function stride(jar) {
  const L = 49, half = WALK.way / WALK.steps / 2, cycle = WALK.ms / WALK.steps * 2, N = 32, deg = 180 / Math.PI, run = { duration: cycle, iterations: WALK.steps / 2 + 1 }, wave = Math.PI * 2;
  const drop = f => 7 + 8 * Math.cos(f * wave * 2 ); // telo je najnižšie, keď sú nohy najďalej od seba
  const roll = (el, fn) => { if (el) el.animate([...Array(N + 1)].map((_, i) => ({ transform: fn(i / N) })), run); };
  jar.querySelectorAll('.noha').forEach((leg, k) => {
    const pose = f => {
      const p = (f + k / 2) % 1, s = p < .5 ? 0 : (p - .5) * 2, e = s * s * (3 - 2 * s), x = p < .5 ? half * (1 - 4 * p) : half * (2 * e - 1), up = Math.sin(s * Math.PI);
      const y = 95 - drop(f) - 26 * up, base = Math.atan2(-x, y), bend = Math.acos(Math.min(1, Math.hypot(x, y) / (2 * L)));
      return { y: drop(f), a: (base - bend) * deg, b: 2 * bend * deg, foot: (s < .5 ? 34 * Math.sin(s * wave) : -16 * Math.sin((s - .5) * wave)) - (base + bend) * deg };
    };
    roll(leg, f => { const q = pose(f); return `translateY(${q.y.toFixed(2)}px) rotate(${q.a.toFixed(2)}deg)`; });
    roll(leg.firstChild, f => `rotate(${pose(f).b.toFixed(2)}deg)`); roll(leg.querySelector('.bota'), f => `rotate(${pose(f).foot.toFixed(2)}deg)`);
  });
  // Telo sa pri dopade stlačí, pri odraze natiahne a kolíše sa nad nohou, ktorá stojí. Ruky idú proti nohám a držia sa pliec, aj keď sa telo nakloní
  const lean = f => 3.2 + 3.4 * Math.sin(f * wave) , flat = f => 1 - .032 * Math.cos(f * wave * 2 - .5);
  const at = (f, x, y) => { const a = lean(f) / deg, sy = flat(f), dx = (x - 171) * (2 - sy), dy = (y - 391) * sy; return [171 + dx * Math.cos(a) - dy * Math.sin(a) - x, 391 + dx * Math.sin(a) + dy * Math.cos(a) - y + drop(f)]; };
  const arm = (x, y, fn) => f => { const [dx, dy] = at(f, x, y); return `translate(${dx.toFixed(2)}px,${dy.toFixed(2)}px) rotate(${(lean(f) + fn(f)).toFixed(2)}deg)`; };
  const body = jar.querySelector('.telo'); body.style.transformOrigin = '171px 391px'; body.style.position = 'absolute';
  roll(body, f => `translateY(${drop(f).toFixed(2)}px) rotate(${lean(f).toFixed(2)}deg) scale(${(2 - flat(f)).toFixed(4)},${flat(f).toFixed(4)})`);
  roll(jar.querySelector('.ruka'), arm(89, 231, f => 4 - 27 * Math.cos(f * wave - .35))); roll(jar.querySelector('.palec'), arm(262, 279, f => 19 * Math.cos(f * wave - .35) - 6));
}
function endIntro() { if (afterIntro) { afterIntro(); afterIntro = null; } }
function clockFace(digits, text) {
  // Hodiny: číslice zo siedmich dielikov ako na digitálnych hodinkách, zhasnuté dieliky slabo presvitajú
  // V 3D má každý dielik bok, prednú stenu s prechodom a odlesk, v 2D je plochý
  const solid = clay(), seg = (d, shine) => solid ? `<g class="s"><path class="edge" d="${d}" transform="translate(5 7)"/><path class="front" d="${d}"/><path class="shine" d="${shine}"/></g>` : `<path class="s" d="${d}"/>`;
  const bar = (x, y) => seg(`M${x} ${y}l10-10h56l10 10l-10 10h-56z`, `M${x + 13} ${y - 5}h50`), post = (x, y) => seg(`M${x} ${y}l10 10v56l-10 10l-10-10v-56z`, `M${x - 5} ${y + 13}v50`);
  const segments = `<svg viewBox="-16 0 132 184"><g transform="translate(16) skewX(-7)">${bar(12, 12)}${post(90, 14)}${post(90, 94)}${bar(12, 172)}${post(10, 94)}${post(10, 14)}${bar(12, 92)}</g></svg>`;
  const LIT = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
  const turn = now => [...now].forEach((c, i) => { if (c !== ':') digits.querySelectorAll('svg[viewBox]')[i].querySelectorAll('.s').forEach((el, k) => el.classList.toggle('lit', LIT[c].includes('abcdefg'[k]))); });
  digits.classList.add('digits'); digits.classList.toggle('solid', solid); digits.innerHTML = (solid ? '<svg width="0" height="0" style="position:absolute;height:0"><linearGradient id="mint" x1="0" y1="0" x2="0" y2="184" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#c9ffe4"/><stop offset=".5" stop-color="#8ff0c2"/><stop offset="1" stop-color="#4fbf90"/></linearGradient></svg>' : '') + [...text].map(c => c === ':' ? '<svg class="colon" viewBox="0 0 50 184">' + seg('M17 50h20v20h-20zM10 114h20v20h-20z', 'M20 55h13M13 119h13').replace('class="s"', 'class="s lit"') + '</svg>' : segments).join(''); turn(text); return turn;
}
// Zvonenie: celý budík sa rozkmitá okolo nožičiek a doznie
const ring3 = (el, ms = 1100) => el.animate([0, -2.6, 2.6, -2.4, 2.2, -1.9, 1.6, -1.2, .8, -.4, 0].map((a, i) => ({ transform: `translateY(${i % 2 ? -9 * (1 - i / 10) : 0}px) rotate(${a}deg)` })), { duration: ms / speed });
async function intro() {
  if (params.has('nointro')) return;
  let skipped = false;
  const nap = ms => new Promise(r => { if (skipped) return r(); const t = setTimeout(r, ms); skip = () => { skipped = true; clearTimeout(t); r(); }; });
  const at = (ms, fn) => setTimeout(() => { if (!skipped && mode === 'intro') fn(); }, ms); // zvuk alebo zmena tváre v presnom okamihu
  const box = $('#intro'), digits = $('#intro .digits'), logo = $('#logo');
  dark.style.opacity = 1; box.classList.add('on'); $('#skip').textContent = T('skipintro'); $('#skip').classList.add('on');
  // Hodiny v tme. V 3D sú to číslice v plastelínovom budíku (clay/gala.webp), ten istý budík odbije ráno pri vypnutí hry
  const turn = clockFace(digits, '23:59:56');
  digits.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: IO });
  // Scéna v tme: postavy čakajú nad obrazom, názov je takmer neviditeľný, aby ho mala TV vykreslený vopred
  const three = clay(), face = (i, m) => (three ? clayFood : food)(FOOD_IDS[i], m);
  const extras = FOOD_IDS.map((id, i) => {
    const el = document.createElement('div'); el.className = 'actor extra'; el.style.transform = `translate(${204 + i * 216 - 88}px,${FEET}px)`;
    el.innerHTML = `<div class="bob"><div class="art" style="transform:translateY(-1300px)">${face(i)}</div></div>`; cast.append(el); return el;
  }), arts = extras.map(el => el.querySelector('.art'));
  const words = T('title').split(' '), lines = [words[0], words.slice(1).join(' ')], size = Math.min(206, 1720 / (Math.max(...lines.map(l => l.length)) * .5));
  logo.innerHTML = (three ? `<h1 aria-label="${esc(T('title'))}" style="font-size:${size}px">${lines.map(l => `<span class="line">${[...l].map((c, i) => `<span class="letter" style="--r:${[-4, 3, -2, 5, -3][i % 5]}deg;--d:${-i * .17}s">${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join('')}</span>`).join('')}</h1>` : `<h1>${esc(T('title'))}</h1>`)
    + `<p>${esc(T('tagline'))}</p>${three ? `<div class="walker"><div class="nalev" style="--pose:33.333%"></div>${WALKER}</div>` : `<div class="hopsa">${hostArt()}</div>`}`;
  logo.style.display = 'block'; logo.style.zIndex = '';
  const title = logo.firstChild, stamp = logo.querySelector('p'), jar = logo.querySelector('.walker'), hop = logo.querySelector('.hopsa'); if (hop) hop.style.transform = 'translateX(-1500px)'; title.style.opacity = stamp.style.opacity = .0015;
  // Cesta sa ráta zo skutočnej mierky (mení ju veľkosť obrazu v nastaveniach), aby Nálev vždy začínal až za rámom chladničky
  let f = 1;
  if (jar) {
    jar.style.transform = 'none'; f = jar.getBoundingClientRect().width / jar.offsetWidth / (stage.getBoundingClientRect().width / 1920) || 1;
    WALK.steps = Math.max(10, Math.round(1150 / f / 111 / 2) * 2); WALK.way = 1150 / f; WALK.ms = WALK.steps * 235;
    jar.style.transform = `translateX(${-WALK.way}px)`;
  }
  afterIntro = () => { for (const el of [logo, dark, box, digits]) el.getAnimations().forEach(a => a.cancel()); logo.style.display = 'none'; logo.innerHTML = ''; dark.style.opacity = 0; box.classList.remove('on', 'glow'); extras.forEach(el => el.remove()); stage.classList.remove('outro', 'roh'); };

  await nap(1100);
  // Číslice sa prekreslia naraz a pohyb začne až o dve snímky neskôr, aby TV pri zväčšovaní a zvonení už nič nekreslila
  for (let s = 57; s < 60 && !skipped; s++) { Sfx.play('tick'); turn('23:59:' + s); if (clay()) at(40, () => digits.animate([{ transform: 'none' }, { transform: `scale(${1.012 + (s - 56) * .008})`, offset: .12, easing: IO }, { transform: 'none', offset: .5 }, { transform: 'none' }], 900)); await nap(1000); }
  if (!skipped) { Sfx.play('gong'); turn('00:00:00'); box.classList.add('glow'); if (clay()) at(40, () => ring3(digits)); }
  await nap(2100);

  // Svetlo sa jemne rozkmitá a rozsvieti, hodiny sa do neho rozplynú
  if (!skipped) {
    Sfx.play('neon'); box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1000, easing: IO, fill: 'forwards' });
    dark.animate([[0, 1], [.2, .6], [.34, .82], [.55, .4], [.67, .52], [1, 0]].map(([offset, opacity]) => ({ offset, opacity, easing: IO })), { duration: 2100, fill: 'forwards' });
    if (three) $('#claybg').animate([{ transform: 'scale(1.1)' }, { transform: 'none' }], { duration: 4200, easing: 'ease-out' });
  }
  await nap(1150);

  // Postavy padajú zo stredu do strán; celý pád je naplánovaný naraz
  const order = [3, 4, 2, 5, 1, 6, 0, 7];
  if (!skipped) order.forEach((k, n) => { move(arts[k], 'drop', { delay: n * 130, fill: 'both' }); at(n * 130 + 525, () => { Sfx.play('thud'); if (three) FX.burst('good', 204 + k * 216, 870, 5); }); });
  await nap(1500);

  // Názov
  if (!skipped) {
    title.style.opacity = 1;
    if (three) [...title.querySelectorAll('.letter')].forEach((el, i) => { el.animate([key(0, pos(-1150, 1, 1, 26), IN), key(.5, pos(0), OUT), key(.62, pos(0, 1.14, .8), OUT), key(.79, pos(-30, .97, 1.05), IN), key(1, pos(0))], { duration: 950, delay: i * 70, fill: 'both' }); at(i * 70 + 475, () => Sfx.play('thud')); });
    else { title.animate([{ transform: 'scale(.84)', opacity: 0 }, { opacity: 1, offset: .5 }, { transform: 'scale(1)', opacity: 1 }], { duration: 900, easing: OUT }); at(120, () => Sfx.play('slam')); }
  }
  await nap(three ? words.join(' ').length * 70 + 1000 : 850);

  // V 3D prikráča Nálev
  if (three && !skipped) {
    // Rám chladničky je teraz pred ním: najprv spoza ľavého rohu vykukne, stiahne sa a až potom vojde
    stage.classList.add('roh'); at(350, () => Sfx.play('pop'));
    const lean = (x, deg, offset, easing) => ({ transform: `translateX(${x}px) rotate(${deg}deg)`, offset, easing });
    jar.animate([lean(-1150 / f, 0, 0, OUT), lean(-922 / f, 19, .3, IO), lean(-930 / f, 15, .5, IO), lean(-922 / f, 19, .7, IO), lean(-1150 / f, 0, 1)], 1700);
    await nap(1750);
  }
  if (three && !skipped) {
    jar.animate([{ transform: `translateX(${-WALK.way}px)` }, { transform: 'none' }], { duration: WALK.ms, fill: 'forwards' }); stride(jar); 
    // Postavičky ostanú, ako sú; každá len mierne nadskočí, keď okolo nej Nálev prejde
    arts.forEach((el, i) => { const t = (204 + i * 216 - 960 + 1150) / 1150 * WALK.ms; if (t > 0 && t < WALK.ms) at(t, () => move(el, 'crowned')); });
    for (let i = 1; i <= WALK.steps; i += 2) at(i * WALK.ms / WALK.steps, () => Sfx.play('thud'));
    await nap(WALK.ms); jar.classList.add('there');
    // Zabrzdí: telo ešte dobehne dopredu, vráti sa a usadí
    if (!skipped) jar.animate([{ transform: 'rotate(4deg) scale(1.02,.98)' }, { transform: 'rotate(9deg) scale(.98,1.02)', offset: .22, easing: IO }, { transform: 'rotate(-5deg) scale(1.03,.96)', offset: .52, easing: IO }, { transform: 'rotate(2deg) scale(.995,1.01)', offset: .78, easing: IO }, { transform: 'none' }], 760);
    await nap(700);
  }

  // V 2D doskáče: každý skok je prikrčenie, oblúk a dopad, na konci sa zakníše
  if (hop && !skipped) {
    const jumps = 6, way = 1500, one = 330, frames = [];
    for (let i = 0; i < jumps; i++) {
      const x = -way + way * i / jumps, o = i / jumps, s = 1 / jumps;
      frames.push({ transform: `translate(${x}px,0) rotate(0deg) scale(1.07,.9)`, offset: o, easing: OUT }, { transform: `translate(${x + way * .5 / jumps}px,-92px) rotate(${i % 2 ? 5 : -4}deg) scale(.96,1.05)`, offset: o + s * .5, easing: IN });
    }
    frames.push({ transform: 'translate(0,0) rotate(0deg) scale(1.07,.9)', offset: 1 });
    hop.animate(frames, { duration: jumps * one, fill: 'forwards' });
    arts.forEach((el, i) => { const t = (204 + i * 216 - 960 + way) / way * jumps * one; if (t > 0 && t < jumps * one) at(t, () => move(el, 'crowned')); });
    for (let i = 1; i <= jumps; i++) at(i * one, () => Sfx.play('thud'));
    await nap(jumps * one);
    if (!skipped) hop.animate([{ transform: 'scale(1.07,.9)' }, { transform: 'rotate(5deg) scale(.97,1.04)', offset: .3, easing: IO }, { transform: 'rotate(-3deg)', offset: .65, easing: IO }, { transform: 'none' }], { duration: 560, fill: 'forwards' });
    await nap(520);
  }

  // Pečiatka s podtitulom dosadne jedným ťahom, potom sa postavy jedna po druhej zasmejú a poskočia
  if (!skipped) {
    stamp.style.opacity = 1; at(300, () => Sfx.play('slam'));
    stamp.animate([{ transform: 'scale(1.5) rotate(4deg)', opacity: 0, easing: IN }, { transform: 'scale(.97) rotate(0deg)', opacity: 1, offset: .55, easing: OUT }, { transform: 'scale(1) rotate(0deg)', opacity: 1 }], 620);
    if (jar) { // prikrčí sa, vyskočí a hore rozhodí ruky
      jar.animate([{ transform: 'none', easing: OUT }, { transform: 'scale(1.07,.88)', offset: .2, easing: OUT }, { transform: 'translateY(-74px) scale(.96,1.06)', offset: .48, easing: IN }, { transform: 'scale(1.08,.88)', offset: .72, easing: OUT }, { transform: 'translateY(-10px) scale(.99,1.02)', offset: .87, easing: IN }, { transform: 'none' }], { duration: 900, delay: 180 });
      at(390, () => { jar.firstChild.style.setProperty('--pose', '66.667%'); }); at(828, () => Sfx.play('thud'));
    }
    arts.forEach((el, i) => at(620 + i * 80, () => { move(el, 'cheer'); at(110, () => { extras[i].dataset.mood = 'ok'; el.innerHTML = face(i, 'ok'); }); }));
  }
  await nap(three ? 4000 : 2700);

  // Koniec: nič nezmizne, dvere sa zavrú pred scénou. Pri preskočení sa tma a hodiny rýchlo rozplynú
  $('#skip').classList.remove('on'); logo.style.zIndex = 4; stage.classList.add('outro'); skip = null;
  if (skipped) for (const el of [dark, box]) { const now = getComputedStyle(el).opacity; el.getAnimations().forEach(a => a.cancel()); el.animate([{ opacity: now }, { opacity: 0 }], { duration: 420, easing: IO, fill: 'forwards' }); }
}

/* ---------- Domov a nastavenia ---------- */
function lobbyChanged() {
  if (mode !== 'intro') { drawCast(); if (mode === 'menu') home(); }
  const taken = all().map(p => p.look);
  setClock(0, false);
  each(p => ({ v: 'lobby', host: p === host(), taken }));
}
function keepFocus(fallback) {
  const id = keepFocus.id, el = id && document.getElementById(id);
  (el || $(fallback)).focus();
}
// Úvodná obrazovka má len štart, sezónu a tri skupiny. Samotné voľby sú na stránkach skupín (settings).
let page = '';
const button = (id, html, fn, cls = '') => { button.on[id] = fn; return `<button id="${id}" class="${cls}">${html}</button>`; };
// Dvere chladničky: menu je na nich ako magnetky. Dvere aj panel sa točia spolu okolo pravého okraja.
function swing(open) {
  // Divák stojí oproti stredu obrazovky, nie oproti pántom (S = vzdialenosť pántov od stredu). Rám tak stojí a otvárajú sa len dvierka
  const S = clay() ? 938 : 930, turn = a => ({ transform: `translateX(${-S}px) perspective(5200px) translateX(${S}px) rotateY(${a}deg)` }), ms = (open ? 1500 : 1300) / speed;
  const frames = open ? [turn(0), turn(90)] : [turn(90), turn(0)]; // jeden plynulý ťah bez zastávok
  clearTimeout(swing.timer); if (open) { endIntro(); unfreeze(); } stage.classList.add('door', 'swing');
  const both = [$('#door'), panel], go = () => {
    Sfx.play(open ? 'door' : 'shut');
    for (const el of both) { el.getAnimations().forEach(a => a.cancel()); el.animate(frames, { duration: ms, easing: open ? 'cubic-bezier(.45,0,.75,.75)' : 'cubic-bezier(.3,.25,.3,1)', fill: 'forwards' }); }
    if (!open) swing.timer = setTimeout(shutDone, ms);
  };
  if (open) return go();
  // Pred zavretím sa dvere s menu najprv neviditeľne vykreslia, až potom sa pohnú. Inak na TV prvé snímky vypadnú
  for (const el of both) { el.getAnimations().forEach(a => a.cancel()); el.animate([{ opacity: .003 }, { opacity: .003 }], { duration: 1000, fill: 'forwards' }); }
  // Dva snímky navyše: slabšia TV skladá menu aj pol sekundy, dvere sa pohnú až keď je naozaj hotové
  swing.timer = setTimeout(() => { const mine = swing.timer, ready = () => { if (mine === swing.timer) go(); }; document.hidden ? ready() : requestAnimationFrame(() => requestAnimationFrame(ready)); }, 300 / speed);
}
function shutDone() { endIntro(); unfreeze(); clearTimeout(swing.timer); for (const el of [$('#door'), panel]) el.getAnimations().forEach(a => a.cancel()); stage.classList.remove('swing'); }
function leaveDoor() { panel.innerHTML = ''; shutDone(); stage.classList.remove('door'); shuffle([...all()]).forEach((p, i) => setTimeout(() => { if (p.el && !p.dead) act(p, 'hop'); }, i * 110 / speed)); }
// Prepíše len to, čo sa v menu naozaj zmenilo. Keby sa zakaždým postavilo celé odznova, na TV by trhal sneh aj QR kód
function morph(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) return a.replaceWith(b);
  if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; }
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  const old = [...a.childNodes], next = [...b.childNodes];
  next.forEach((n, i) => old[i] ? morph(old[i], n) : a.append(n)); old.slice(next.length).forEach(n => n.remove());
}
function draw3(html, fallback) { // vykreslí tlačidlá do panela a zapojí ich
  stage.classList.add('door');
  keepFocus.id = document.activeElement && document.activeElement.id;
  const kind = mode + page + html.slice(0, 16), now = panel.firstElementChild;
  if (now && now.className === 'page' && draw3.kind === kind) { const fresh = document.createElement('template'); fresh.innerHTML = `<div class="page">${html}</div>`; morph(now, fresh.content.firstChild); }
  else panel.innerHTML = `<div class="page">${html}</div>`;
  draw3.kind = kind;
  for (const [id, fn] of Object.entries(button.on)) { const el = document.getElementById(id); if (el) el.onclick = e => { const r = el.getBoundingClientRect(); draw3.left = e.detail > 0 && e.clientX < r.left + r.width * .15; el.focus(); if (id !== 'start' || all().length) Sfx.play('move'); fn(); }; }
  button.on = {}; keepFocus(fallback);
}
button.on = {};
function home(hint = '') {
  const back = page; page = '';
  mode = 'menu'; input = null; stage.dataset.act = ''; stage.classList.remove('climb'); $('#top').classList.add('hidden');
  const art = (three, two) => clay() ? thing(three) : `<i class="emoji">${two}</i>`;
  const tile = (id, icon, a, b, fn = () => settings(id)) => button('g_' + id, `${icon}<b>${esc(T('m_' + id))}</b><small>${esc(a)}<br>${esc(b)}</small>`, fn, 'tile');
  const s = quizzing() ? season : null, until = s && new Date(2000, s.to.slice(0, 2) - 1, s.to.slice(3)).toLocaleDateString(cfg.lang, { day: 'numeric', month: 'long' });
  const words = T('title').split(' '), slots = Array.from({ length: MAX_PLAYERS }, (_, i) => {
    const p = all()[i]; if (!p) return '<div class="slot"></div>';
    const fresh = !p.pinned; p.pinned = true;
    return `<div class="slot on ${fresh ? 'fresh' : ''} ${p.online ? '' : 'gone'}" style="--c:${FOODS[p.look].color}">${look(p.look, p.mood)}<b style="font-size:${fitName(p.name, 108, 30)}px">${esc(p.name)}</b></div>`;
  });
  // Nadpis drží na dverách ako magnetické písmenká, každé trochu inak nakrivo
  const letters = w => [...w].map((c, i) => c === ' ' ? ' ' : `<i style="transform:rotate(${[-3, 2, -1, 3, -2, 1, 2, -3, 1][(i + w.length) % 9]}deg) translateY(${[0, 3, -2, 1, -3, 2][i % 6]}px)">${esc(c)}</i>`).join('');
  draw3(`<div class="home"><h1 class="abc" aria-label="${esc(T('title'))}">${letters(words[0])}<br>${letters(words.slice(1).join(' '))}</h1>
    <div class="lead">${button('start', esc(T('start')), start, s ? '' : 'wide')}${s ? button('season', `<span><small>${esc(T('season', { x: until }))}</small>${esc(L(s.name)).replace(/ (a|and|і|та|й) /, ' $1<br>').replace(/ (?=[^<]*$)/g, '&nbsp;')}<br><em>${esc(T('s_' + seasonMode()))}</em></span>${clay() && s.image ? thing(s.id) : `<i class="emoji">${s.icon}</i>`}`, () => { cfg.seasons = { ...cfg.seasons, [s.id]: after(['mix', 'only', 'off'], seasonMode()) }; saveCfg(); home(); }, 'season ' + seasonMode()) : ''}</div>
    <div class="tiles">${tile('game', rules.draw || rules.soul ? `<i class="emoji">${emo(rules.draw ? '🎨' : '🛋️')}</i>` : art('crown', '👑'), L(rules.name), rules.battle ? T('b_goal') : rules.solo ? T('sam_night') : T('len' + cfg.len))}${rules.battle ? tile('arena', `<i class="emoji spar">${look('redkovka', 'ready')}${look('vajce', 'bad')}</i>`, T(cfg.barena === 'mix' ? 'b_mix' : 'b_arena' + cfg.barena), bots() ? T('b_nbots', { n: bots() }) : '') : rules.soul ? tile('soul', `<i class="emoji">${clay() ? PROP.chilli() : '🌶️'}${spicy() ? '<s class="s18">18+</s>' : ''}</i>`, rules.duo ? T('pmood' + cfg.pmood) : T('mood' + cfg.smood), '') : rules.draw ? tile('words', `<i class="emoji">${emo('✏️')}</i>`, T('d_secs', { n: cfg.dtime }), rules.draw === 'guess' ? T('lvl' + cfg.level) : '') : tile('questions', art('svet', '🌍'), rules.hints || rules.liar ? L(rules.name) : seasonMode() === 'only' ? L(s.name) : `${T('c_' + country())} · ${allTopics() ? T('all') : T('some', { n: chosen().length, m: topics().length })}`, rules.hints || rules.liar ? T('ownq') : T('lvl' + cfg.level))}${tile('look', art('dark', '💡'), T('_name'), `${T('gfx_' + cfg.gfx)} · ${T(cfg.sound ? 'on' : 'off')}`)}</div>
    ${!hint && hello && all().includes(hello.p) ? `<p class="hello"><b>${esc(fullName(hello.p))}</b>${esc(hello.text)}</p>` : `<p>${esc(hint || (news ? T('newhint', { n: news.version }) : all().length ? L(rules.desc) : T('samewifi')))}</p>`}
    <div class="qr">${url ? `<img src="${qrImage()}" alt="${esc(T('scan'))}" decoding="sync">` : ''}${esc(T('scan'))}<span>${esc(url.replace('http://', ''))}</span></div><div class="slots">${slots.join('')}</div></div>`, back && back !== 'bye' ? '#g_' + back : '#start');
}
// Ukončenie krokom Späť v menu: otázka, potom svetlo zabliká a zhasne. Appku zavrie Späť (režim 'closed'), OK hru znova otvorí
let asleep = false;
function askExit() {
  mode = 'topics'; page = 'bye'; Sfx.play('pop');
  const crew = (all().length ? all().map(p => p.look) : FOOD_IDS).slice(0, 5);
  draw3(`<div class="ask leave"><h2>${esc(T('bye_ask'))}</h2><p>${esc(T('bye_text'))}</p><div class="crew">${crew.map(id => `<i>${look(id, 'bad')}</i>`).join('')}</div><div>${button('stay', esc(T('bye_no')), () => home())}${button('leave', esc(T('bye_yes')), farewell)}</div></div>`, '#stay');
}
// Párová terapia: Spicy sa zapne až po potvrdení a s ním aj kabaretná hudba
const spicy = () => !!(rules.duo && cfg.pmood === 2);
const musicStyle = () => rules && spicy() ? 'kabaret' : '';
function tune() { const ready = spicy() ? loadKab() : redress(), was = stage.classList.contains('spicy'); Sfx.tune(musicStyle()); stage.classList.toggle('spicy', spicy()); if (theme && was !== spicy()) { wearTheme(); drawCast(); if (mode !== 'game') lobbyChanged(); } fridge(); return ready; }
// Opona pri zapnutí a vypnutí Pikantného: zatiahne sa, chladnička sa za ňou prezlečie a až potom sa rozhrnie.
// Hýbu sa len dva hotové obrázky. OK alebo ťuknutie ju preskočí, ostatné klávesy počkajú
let veil = null;
// Uhorka na mobile v Pikantnom: opona zakryje hru a spýta sa, druhé ťuknutie vedie rovno do menu. TV neprezradí, kto ťukol
function pickling() { return mode === 'game' && !ending && !!rules.duo && cfg.pmood === 2; }
async function pickled() {
  if (pickle) { if (performance.now() - pickle.at > 900) pickle.sure(true); return; }
  if (veil || !pickling()) return;
  const was = paused, sleep = ms => new Promise(r => setTimeout(r, ms)); let end = false;
  pickle = { at: performance.now() }; const answer = new Promise(r => { pickle.sure = r; });
  stage.classList.add('pickled'); setPaused(true);
  await curtain(async el => {
    const q = document.createElement('div'); q.innerHTML = `<h2>${esc(T('pickle_ask'))}</h2><p>${esc(T('pickle_ask2'))}</p>`; el.append(q);
    end = await Promise.race([answer, sleep(10000).then(() => false)]); q.remove();
    if (end) { aborted = true; for (let i = 0; i < 25 && mode === 'game'; i++) await sleep(100); }
  }, 14000);
  pickle = null; stage.classList.remove('pickled');
  if (!end) { setPaused(was); alone(); }
}
async function curtain(change, most = 2500) {
  if (veil) return;
  const el = veil = document.createElement('div'), sleep = ms => new Promise(r => setTimeout(r, ms)); el.id = 'opona'; el.innerHTML = '<i></i><i class="r"></i>';
  let hurry = false, moves = [], changed = false;
  const skip = e => { e.preventDefault(); e.stopImmediatePropagation(); if (e.type === 'keydown' && (e.repeat || !['Enter', ' '].includes(e.key))) return; hurry = true; moves.forEach(a => a.finish()); };
  const slide = async (from, to, ms, easing) => {
    moves = [...el.children].map((x, i) => x.animate([from, to].map(k => ({ transform: `translateX(${i ? k : -k}%)` })), { duration: hurry ? 1 : ms / speed, easing, fill: 'both' }));
    await Promise.race([Promise.all(moves.map(a => a.finished)), sleep(ms / speed + 400)]); moves.forEach(a => a.finish()); // keby obraz zaváhal, opona aj tak najprv dôjde na miesto
  };
  try {
    for (const t of ['keydown', 'click']) addEventListener(t, skip, true);
    if (clay()) { const i = new Image(); i.src = 'clay/opona.webp'; loadClay.keep.push(i); await Promise.race([i.decode().catch(() => {}), sleep(800)]); }
    stage.append(el); Sfx.play('whoosh');
    await slide(104, 0, 560, 'cubic-bezier(.3,0,.25,1)');
    changed = true; await Promise.race([change(el), sleep(most)]); await sleep(hurry ? 60 : 180);
    Sfx.play('whoosh'); await slide(0, 104, 680, 'cubic-bezier(.5,0,.3,1)');
  } finally {
    for (const t of ['keydown', 'click']) removeEventListener(t, skip, true);
    el.remove(); veil = null; if (!changed) change();
  }
}

// Pravidlá vybranej hry v štyroch krokoch. Kuchynská bitka má vlastné okno, lebo ukazuje aj veci, čo padajú z police
let howto = false;
function showHow() {
  if (rules.battle) return showHelp();
  const all4 = L(spicy() ? cfg.tempo === 3 ? rules.how_shy : rules.how_spicy : rules.how); Sfx.play('pop');
  draw3(`<div class="howto"><h2>${esc(T('how_to'))}: ${esc(L(rules.name))}</h2><ol>${all4.map((x, i) => { const [head, text] = x.split('|'); return `<li><i>${i + 1}</i><div><b>${esc(head)}</b><p>${esc(text)}</p></div></li>`; }).join('')}</ol>${button('howok', esc(T('b_close')), closeHow)}</div>`, '#howok');
  howto = true;
}
function closeHow() { howto = false; settings(page); $('#c_bhow').focus(); }
function askSpicy() {
  mode = 'topics'; page = 'soul'; Sfx.play('pop');
  draw3(`<div class="ask leave"><h2>${esc(T('spicy_ask'))}</h2><p>${esc(T('spicy_text'))}</p><div class="crew"><i>${look('vajce', 'think')}</i><i>${look('vajce', 'ok')}</i><i>${PROP.cucumber()}</i><i>${look('mrkva', 'bad')}</i><i>${look('baklazan', 'think')}</i></div><div>${button('spicyno', esc(T('spicy_no')), () => settings('soul'))}${button('leave', esc(T('spicy_yes')), () => curtain(() => { cfg.pmood = 2; const r = tune(); settings('soul'); return r; }))}</div></div>`, '#spicyno');
}
async function farewell() {
  if (canClose()) setTimeout(closeWindow, 11000); // poistka: hra sa vypne, aj keby sa animácia zasekla
  mode = 'closed'; each(() => wait('bye_night', '')); Sfx.hush(); Sfx.play('neon'); fridge(); document.activeElement.blur();
  const box = $('#intro'), go = (el, frames, ms, more = {}) => el.animate(frames, { duration: ms / speed, easing: IO, fill: 'forwards', ...more }).finished;
  await go(dark, [[0, 0], [.12, .7], [.2, .15], [.42, .3], [.5, .85], [.58, .4], [.75, .55], [1, 1]].map(([offset, opacity]) => ({ offset, opacity })), 1700);
  panel.innerHTML = ''; Sfx.play('shut');
  // Dva spiace obrysy očí v tme a rozlúčka
  box.innerHTML = `<div class="night"><div class="eyes">${(clay() ? '<i><u></u><b></b></i>' : '<i></i>').repeat(4)}</div><h2>${esc(T('bye_night'))}</h2><p>${esc(T(canClose() ? 'bye_off' : oldApp() ? 'bye_old' : 'bye_keys'))}</p></div><div class="dawn"></div>${clay() ? '<div class="sun"></div><div class="alarm"><div></div></div>' : ''}`; box.classList.add('on');
  const [eyes, title, keys] = box.firstChild.children; title.style.opacity = keys.style.opacity = 0;
  await go(box, [{ opacity: 0 }, { opacity: 1 }], 500);
  // V 3D klesne na oko biele viečko s čiarkou (farbu z oci.webp uberá filter), v 2D sa kreslené oko zúži
  const shut = [[-84, 0], [0, .16], [-70, .36], [-70, .62], [2, 1]].map(([y, offset]) => ({ transform: `translateY(${y}%)`, offset }));
  for (const [i, el] of [...eyes.children].entries()) if (clay()) go(el.lastChild, shut, 1900, { delay: (i > 1 ? 260 : 0) / speed }); else go(el, [{ transform: 'scaleY(1)' }, { transform: 'scaleY(.08)', offset: .2 }, { transform: 'scaleY(1)', offset: .4 }, { transform: 'scaleY(1)', offset: .75 }, { transform: 'scaleY(.08)' }], 1500, { delay: i * 220 / speed });
  // Zavreté oči v tme úplne zmiznú, čiarky po nich neostanú
  for (const [i, el] of [...eyes.children].entries()) go(el, [{ opacity: 1 }, { opacity: 0 }], 260, { delay: (clay() ? 1900 + (i > 1 ? 260 : 0) : 1500 + i * 220) / speed });
  const later = ms => new Promise(r => setTimeout(r, ms / speed));
  await later(clay() ? 2350 : 1700);
  if (clay()) {
    // Ten istý budík ako v úvode odbije šesť ráno a spoza okraja vyjde slnko
    const alarm = box.querySelector('.alarm'), tick = clockFace(alarm.firstChild, '05:59:59');
    go(alarm, [{ opacity: 0 }, { opacity: 1 }], 350); await later(1000);
    tick('06:00:00'); Sfx.play('gong'); await later(40); ring3(alarm.firstChild);
    go(box.querySelector('.sun'), [{ transform: 'translateY(430px) rotate(-14deg)' }, { transform: 'translateY(-16px) rotate(2deg)', offset: .8 }, { transform: 'none' }], 1900);
  }
  go(box.querySelector('.dawn'), [{ opacity: 0, transform: 'translateY(260px)' }, { opacity: 1, transform: 'none' }], 1700); // noc sa končí, zdola svitá
  go(title, [{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'none' }], 900); await go(keys, [{ opacity: 0 }, { opacity: 0, offset: .3 }, { opacity: .75 }], 800);
  asleep = true; // až teraz, inak by podržané OK hru hneď znova otvorilo
  if (canClose()) setTimeout(closeWindow, 900);
}
const pick = {};
function settings(which, hint = '') {
  mode = 'topics'; page = which;
  // Jeden riadok = jedno nastavenie: šípky vľavo a vpravo (alebo OK) menia hodnotu
  const chips = (label, key, list, now, name, set) => {
    const id = 'c_' + key, k = list.indexOf(now), step = d => { set(list[k < 0 ? 0 : (k + d + list.length) % list.length]); saveCfg(); settings(which); };
    pick[id] = step;
    return `<b>${esc(T(label))}</b>${button(id, `<i>‹</i><span>${esc(name(now))}</span>${key === 'pmood' && now === 2 ? '<s class="s18">18+</s>' : ''}<i>›</i>`, () => step(draw3.left ? -1 : 1), 'pick')}`; // myšou na šípku vľavo sa ide späť
  };
  // Zmena, ktorá vypne Pikantné, sa skryje za oponu; inak sa urobí hneď
  const swapTo = fn => { if (!spicy()) { fn(); tune(); return; } setTimeout(() => curtain(() => { fn(); const r = tune(); saveCfg(); settings(which); return r; }), 0); };
  const action = (label, key, text, fn, hot = '') => { delete pick['c_' + key]; return `<b>${esc(T(label))}</b>${button('c_' + key, `<span>${esc(text)}</span>`, fn, 'pick ' + hot)}`; };
  // Výber hry šípkami a vedľa neho otáznik, ktorý ukáže pravidlá práve vybranej hry
  const modeRow = () => {
    const list = modesNow().map(m => m.id);
    const row = chips(rules.battle ? 'b_duel' : 'mode', 'mode', list, rules.id, id => L(MODES.find(m => m.id === id).name), id => { if (list.length > 1) swapTo(() => { cfg[modeKey()] = id; cfg.pmood = 1; pickRules(); }); else setTimeout(() => { settings(which, T('b_more')); $('#c_mode').focus(); }, 0); }), cut = row.indexOf('</b>') + 4;
    return `${row.slice(0, cut)}<div class="how">${row.slice(cut)}${button('c_bhow', `<span aria-label="${esc(T('how_to'))}">?</span>`, showHow, 'quest')}</div>`;
  };
  const check = (key, then, label = key) => button('k_' + key, `<i></i>${esc(T(label))}`, () => { cfg[key] = !cfg[key]; if (then) then(cfg[key]); saveCfg(); settings(which); }, 'toggle check ' + (cfg[key] ? 'on' : 'off'));
  let rows = '', shelf = '', note = hint;
  if (which === 'questions') {
    if ((rules.hints || rules.liar) && !hint) note = T('ownq_note');
    const every = allTopics();
    rows = chips('country', 'country', ['svet', 'sk', 'ua'], country(), x => T('c_' + x), x => { cfg.country = x; cfg.topics = []; })
      + chips('level', 'level', [0, 1, 2, 3], cfg.level, x => T('lvl' + x), x => { cfg.level = x; })
      + `<b>${esc(T('topics'))}</b><div class="chips five">${button('t_all', esc(T('all')), () => { cfg.topics = []; saveCfg(); settings(which); }, 'toggle ' + (every ? 'on' : 'off'))}${topics().map(p => button('t_' + p.id, `${topicIcon(p.id)} ${esc(L(p.name))}${noisy(p.id) ? LOUD : ''}`, () => {
        const now = every ? [] : chosen(), next = now.includes(p.id) ? now.filter(x => x !== p.id) : [...now, p.id];
        cfg.topics = next.length === topics().length ? [] : next; saveCfg(); settings(which);
      }, 'toggle ' + (!every && chosen().includes(p.id) ? 'on' : 'off'))).join('')}</div>`;
  } else if (which === 'game') {
    if (!hint) { const rec = rules.solo && samRecord(); note = L(rules.desc) + (rec ? ' ' + T('sam_rec', { t: samTime(rec.t), n: rec.r }) + '.' : ''); }
    const turn = x => swapTo(() => { cfg.game = x; cfg.pmood = 1; pickRules(); });
    // Hry sú magnetky z dovolenky. OK hru vyberie a prejde na riadok s režimom
    shelf = `<div class="magnets">${['quiz', 'draw', 'soul', 'bitka'].map(id => {
      const on = id === cfg.game;
      return button('w_' + id, souvenir(id, T('game_' + id)), () => { if (!on) turn(id); saveCfg(); settings(which); $('#c_mode').focus(); }, 'ware' + (on ? ' on' : ''));
    }).join('')}${button('w_band', souvenir('band', T('game_band')) + `<s class="soon">${esc(T('soon'))}</s>`, () => { settings(which, T('band_soon')); $('#w_band').focus(); }, 'ware later')}</div>`; // Kapela sa ešte len chystá
    rows = modeRow() + (rules.battle ? battleRows(chips) : rules.solo ? '' : chips('length', 'len', [5, 8, 12], cfg.len, x => T('len' + x) + (rules.draw || rules.soul || rules.last || rules.potato || rules.liar ? '' : ` (${x})`), x => { cfg.len = x; }));
  } else if (which === 'arena') {
    note = L(rules.desc); rows = battleRows(chips); // minihra aj otáznik s pravidlami sú vo Výbere hry
  } else if (which === 'soul') {
    note = L(rules.desc);
    rows = rules.duo ? chips('soul_mood', 'pmood', [1, 2], cfg.pmood, x => T('pmood' + x), x => { if (x === 2) setTimeout(askSpicy, 0); else swapTo(() => { cfg.pmood = 1; }); }) + (spicy() ? chips('tempo', 'tempo', [3, 1, 2], cfg.tempo === 2 || cfg.tempo === 3 ? cfg.tempo : 1, x => T('tempo' + x), x => { cfg.tempo = x; }) : '') : chips('soul_mood', 'smood', [0, 1, 2, 3], cfg.smood, x => T('mood' + x), x => { cfg.smood = x; });
  } else if (which === 'words') {
    note = L(rules.desc);
    rows = (rules.draw === 'guess' ? chips('d_level', 'level', [0, 1, 2, 3], cfg.level, x => T('lvl' + x), x => { cfg.level = x; }) : '')
      + chips('d_time', 'dtime', [45, 70, 100], cfg.dtime, x => T('d_secs', { n: x }), x => { cfg.dtime = x; });
  } else {
    rows = chips('language', 'lang', Object.keys(LANG), cfg.lang, l => LANG[l]._name, l => { cfg.lang = l; applyLang(); })
      + chips('gfx', 'gfx', ['draw', 'clay'], cfg.gfx, x => T('gfx_' + x), x => { cfg.gfx = x; loadClay(); })
      + (clay() && FRIDGES.length > 1 ? chips('fridge', 'fridge', FRIDGES, fridgeNow(), x => T('fr_' + x), x => { cfg.fridge = x; redress(); }) : '')
      + (clay() || spicy() ? '' : chips('look', 'theme', [...plainThemes(), ...(festive ? [festive] : [])].map(x => x.id), theme.id, id => L(THEMES.find(x => x.id === id).name), id => changeTheme(THEMES.find(x => x.id === id))))
      + `<b>${esc(T('switches'))}</b><div class="chips">${check('sound', on => { Sfx.on = on; })}${check('voice', on => { if (!on) Sfx.hush(); })}${button('k_story', `<i></i>${esc(T('story'))}`, () => { setHelped(!helped()); settings(which); }, 'toggle check ' + (helped() ? 'off' : 'on'))}${food.hat ? check('snow', on => stage.classList.toggle('nosnow', !on), food.hat === 'usi' ? 'petals' : 'snow') : ''}</div>`
      + action('screen', 'fit', T('screen_set', { n: cfg.zoom || ZOOM }), () => calibrate().then(() => settings(which)))
      + (window.ONLINE ? '' : action('updates', 'update', ['uptodate', 'checkfail', 'updatefail'].some(k => T(k) === hint) ? hint : news ? T('update_to', { n: news.version }) : T('checknow'), () => { const b = document.getElementById('c_update'); if (b) b.style.opacity = .5; checkUpdate().then(ok => { if (mode !== 'topics' || page !== which) return; if (news) return askUpdate(); settings(which, T(ok ? 'uptodate' : 'checkfail')); const c = document.getElementById('c_update'); if (c) c.focus(); }); }, news ? 'hot' : ''));
  }
  draw3(`<div class="bar"><h2>${esc(T('m_' + which))}</h2>${which === 'look' ? `<small class="ver">${esc(T('version', { n: VERSION }))}</small>` : ''}<p>${esc(note)}</p>${button('done', esc(T('done')), () => home())}</div>${shelf}<div class="rows">${rows}</div>`, shelf ? '#w_' + cfg.game : '#done');
}
// Sviatočný vzhľad (téma s rovnakým id ako sezóna) sa zapne aj vypne sám podľa dátumu. cfg.theme drží bežnú tému,
// ku ktorej sa hra po sviatkoch vráti. Kto si cez sviatky vyberie inú, má pokoj do ďalšieho roka (cfg.nofest).
let festive = null, festYear = '';
const plainThemes = () => THEMES.filter(t => !SEASONS.some(s => s.id === t.id));
function todaysTheme() {
  const s = pickSeason(), d = new Date(); festive = s && THEMES.find(t => t.id === s.id) || null;
  festYear = s ? s.id + (d.getFullYear() - (s.from > s.to && d.getMonth() + 1 <= Number(s.to.slice(0, 2)) ? 1 : 0)) : '';
  const plain = plainThemes().find(t => t.id === cfg.theme) || THEMES[0]; cfg.theme = plain.id;
  return festive && cfg.nofest !== festYear ? festive : plain;
}
const chooseTheme = t => { if (t === festive) cfg.nofest = ''; else { cfg.theme = t.id; if (festive) cfg.nofest = festYear; } };
function setTheme(t) {
  theme = t; saveCfg(); wearTheme();
}
function wearTheme() {
  const feast = rules && spicy() ? '' : { vianoce: 'santa', velkanoc: 'usi' }[theme.id] || ''; food.hat = clay() ? '' : feast; stage.classList.toggle('xmas', food.hat === 'santa'); /* vianočné ozdoby sú len v 2D */ stage.classList.toggle('easter', feast === 'usi'); stage.classList.toggle('nosnow', !cfg.snow);
  for (const [k, c] of Object.entries(colors())) document.documentElement.style.setProperty('--' + k, c);
}
// Zmena vzhľadu prekreslí celú obrazovku a na TV to chvíľu trvá, preto prebehne pod krátkym stmavnutím
function changeTheme(t) {
  const veil = $('#veil'); theme = t; chooseTheme(t); veil.style.opacity = 1; clearTimeout(changeTheme.timer);
  changeTheme.timer = setTimeout(() => {
    setTheme(t); if (mode !== 'game') lobbyChanged();
    setTimeout(() => { veil.style.opacity = 0; }, 80);
  }, 200);
}
// QR kód sa nakreslí raz ako obrázok
function qrImage() {
  if (qrImage.url !== url) {
    const m = qrMatrix(url), n = m.length + 8, k = 12, c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = c.height = n * k; g.fillStyle = '#fff'; g.fillRect(0, 0, n * k, n * k); g.fillStyle = '#000';
    m.forEach((row, y) => row.forEach((on, x) => { if (on) g.fillRect((x + 4) * k, (y + 4) * k, k, k); })); qrImage.src = c.toDataURL(); qrImage.url = url;
  }
  return qrImage.src;
}
function applyLang() {
  $('#good').textContent = T('fresh'); $('#bin b').textContent = T('bin');
  document.documentElement.lang = cfg.lang; document.title = T('title') + ' – TV';
  $('#m1').textContent = T('paused'); $('#resume').textContent = T('resume'); $('#quit').textContent = T('quit');
}

/* ---------- Otázky ---------- */
function maths(level) {
  const r = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), kind = level === 2 ? r(0, 4) : r(5, 7) + (level === 3 ? 3 : 0);
  let text, n;
  if (kind === 5) { const a = r(3, 9), b = r(3, 9); text = `${a} × ${b} = ?`; n = a * b; }
  else if (kind === 6) { const a = r(12, 49), b = r(8, 39); text = `${a} + ${b} = ?`; n = a + b; }
  else if (kind === 7) { const a = r(40, 99), b = r(6, 29); text = `${a} − ${b} = ?`; n = a - b; }
  else if (kind === 8) { const a = r(13, 29), b = r(12, 19); text = `${a} × ${b} = ?`; n = a * b; }
  else if (kind === 9) { const a = r(11, 25), b = r(3, 12); text = `${a}² − ${b}² = ?`; n = a * a - b * b; }
  else if (kind === 10) { const x = r(6, 30), a = r(5, 9), c = r(2, 4), b = r(3, 40); text = `${a}x − ${b} = ${c}x + ${(a - c) * x - b},  x = ?`; n = x; }
  else if (kind === 0) { const a = r(6, 19), b = r(4, 12); text = `${a} × ${b} = ?`; n = a * b; }
  else if (kind === 1) { const a = r(24, 89), b = r(15, 78), c = r(5, 20); text = `${a} + ${b} − ${c} = ?`; n = a + b - c; }
  else if (kind === 2) { const p = [10, 15, 20, 25, 30, 40, 75][r(0, 6)], b = r(2, 12) * 20; text = `${p} % × ${b} = ?`; n = p * b / 100; }
  else if (kind === 3) { const x = r(4, 25), a = r(2, 6), b = r(3, 30); text = `${a}x + ${b} = ${a * x + b},  x = ?`; n = x; }
  else { const a = r(4, 12), b = r(6, 15); text = `${a * b} ÷ ${a} = ?`; n = b; }
  const wrong = shuffle([...new Set([n + 1, n - 1, n + 2, n - 2, n + 10, n - 10, n + 5].filter(x => x !== n && x > 0))]).slice(0, 3);
  return { pack: 'matika', level, fact: () => '', text: () => text, answers: () => [n, ...wrong].map(String) };
}
// Obrázok k otázke: vlajky a logá sú spolu v content/img/male.json (menej súborov), fotky každá zvlášť. Autori: obrazky.html
let SMALL = {};
const pic = img => SMALL[img] || `content/img/${img}.webp`;
// Najprv nepoužité otázky žiadanej zložitosti, potom najbližšej inej. Opakuje sa až po minutí celej témy.
// heard = kolo vie zahrať melódiu; inde a bez zvuku sa hudobné ukážky vynechajú
let MELODIES = {}, tuneNow = null;
function draw(pack, level, heard) {
  if (pack === 'matika') return maths(level);
  const levels = Q[pack].levels, off = i => Math.abs(levels[i] - level);
  // skip = pre ktorú krajinu je otázka príliš ľahká; text bez prekladu sa ukáže v náhradnom jazyku
  const tunes = Q[pack].tune || [], sound = heard && tunes.length && Sfx.live;
  const fits = [...levels.keys()].filter(i => (Q[pack].skip || [])[i] !== country() && (!tunes[i] || (sound && MELODIES[tunes[i]]))), row = (l, i) => (Q[pack][l] || Q[pack].en)[i];
  let ids = fits.filter(i => !used.has(`${pack}:${i}`));
  if (!ids.length) { ids = fits; ids.forEach(i => used.delete(`${pack}:${i}`)); }
  if (sound && Math.random() < .65 && ids.some(i => tunes[i])) ids = ids.filter(i => tunes[i]); // ukážky chodia častejšie než bežné otázky
  const i = shuffle(ids).sort((a, b) => off(a) - off(b))[0];
  used.add(`${pack}:${i}`); localStorage.setItem('used2', JSON.stringify([...used]));
  return { pack, key: `${pack}:${i}`, tune: MELODIES[tunes[i]], img: (Q[pack].img || [])[i] || '', level: levels[i], text: l => row(l, i)[0], answers: l => row(l, i).slice(1, 5), fact: l => row(l, i)[5] || '' };
}
const packOf = id => PACKS.find(p => p.id === id) || SEASONS.find(s => s.id === id);
// Sezóna platí od–do (MM-DD, môže prejsť cez Nový rok). V seasons.json ju "on": true zapne natrvalo a "on": false vypne.
// Veľká noc sa každý rok posúva, preto má "easter": [od, do] v dňoch okolo nedele. Ukrajina slávi podľa juliánskeho kalendára.
function easterSunday(y, julian) {
  if (julian) { const d = (19 * (y % 19) + 15) % 30, e = (2 * (y % 4) + 4 * (y % 7) - d + 34) % 7, n = d + e + 114; return new Date(y, Math.floor(n / 31) - 1, n % 31 + 1 + 13); }
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - c % 4) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return new Date(y, Math.floor(n / 31) - 1, n % 31 + 1);
}
const monthDay = d => `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function pickSeason() {
  for (const s of SEASONS) if (s.easter) { const day = easterSunday(new Date().getFullYear(), country() === 'ua'), move = n => monthDay(new Date(day.getFullYear(), day.getMonth(), day.getDate() + n)); s.from = move(s.easter[0]); s.to = move(s.easter[1]); }
  const d = new Date(), today = params.get('datum') || monthDay(d);
  const now = s => s.from <= s.to ? today >= s.from && today <= s.to : today >= s.from || today <= s.to;
  return SEASONS.find(s => s.on === true || (s.on !== false && now(s))) || null;
}
const seasonMode = () => season ? (cfg.seasons || {})[season.id] || 'mix' : 'off';
// Krajina určuje, ktoré témy sú v ponuke: spoločné má každý, domáce ("for") len svoja krajina. Prázdne cfg.topics = všetko.
const country = () => cfg.country || { sk: 'sk', uk: 'ua' }[cfg.lang] || 'svet';
const topics = () => PACKS.filter(p => !p.for || p.for === country());
const chosen = () => { const t = topics().map(p => p.id), c = cfg.topics.filter(x => t.includes(x)); return c.length ? c : t; };
const allTopics = () => chosen().length === topics().length;
const packsNow = () => seasonMode() === 'only' ? [season.id] : chosen();
const packName = (id, l) => { const p = packOf(id); return `${p.icon} ${L(p.name, l)}`; };

/* ---------- Kuchynská bitka: vlastná stránka bitka.html v ráme pred policami. Tu sú len dvere, hráči a spojenie s mobilmi ---------- */
let ring = null, helping = false;
const battle = () => ring && ring.contentWindow && ring.contentWindow.Bitka, bots = () => Math.min(cfg.bots || 0, MAX_PLAYERS - all().length);
function openRing(help, ready) {
  closeRing(); const el = ring = document.createElement('iframe'), late = setTimeout(() => { if (ring === el) window.BITKA.fail(); }, 20000);
  window.BITKA = { T: (k, v) => T(k, v), lang: cfg.lang, sound: !!cfg.sound, dub: !!cfg.voice, gfx: clay(), arena: cfg.barena === 'mix' ? 'mix' : +cfg.barena, bots: bots(), help, players: help ? [] : all().filter(p => p.online).map(p => ({ id: p.id, name: p.name, look: p.look })),
    post: (id, b) => { const p = players.get(id); if (mode === 'bitka' && p && p.online) raw(id, { v: 'bk', b, gfx: clay() ? '3d' : '2d', snd: !!cfg.sound }); },
    ready: () => { clearTimeout(late); if (ring === el) { mousePick(el.contentWindow); if (onPc) hideMouse(el.contentWindow); ready(); } }, fail: () => { closeRing(); if (mode === 'bitka') { mode = 'menu'; page = ''; lobbyChanged(); } home(T('loadfail')); }, quit: leaveBattle, shut: closeHelp };
  el.id = 'ring'; el.src = 'bitka.html'; el.onerror = window.BITKA.fail; stage.append(el);
}
function closeRing() { helping = false; if (ring) ring.remove(); ring = null; stage.classList.remove('battle'); }
function showHelp() { openRing(true, () => { helping = true; ring.className = 'on'; ring.contentWindow.focus(); }); }
function closeHelp() { closeRing(); window.focus(); settings(page); const b = $('#c_bhow'); if (b) b.focus(); }
function startBattle() {
  if (all().length + bots() < 2) { home(T('b_need')); Sfx.play('locked'); return; }
  mode = 'bitka'; aborted = false; resetModes(); Sfx.hush(); fridge(); each(() => wait('w_tv', ''));
  openRing(false, () => { const el = ring; swing(true); setTimeout(() => { if (ring !== el || mode !== 'bitka') return; shutDone(); panel.innerHTML = ''; stage.classList.remove('door'); stage.classList.add('battle'); el.className = 'on'; el.contentWindow.focus(); battle().begin(); }, 1500 / speed); });
}
// Hráč, ktorý príde uprostred hry, naskočí od ďalšieho kola
function battleMessage(id, m, p) {
  if (m.t === 'join') {
    const name = String(m.name || '').trim().slice(0, 12), lang = LANG[m.lang] ? m.lang : cfg.lang;
    if (!p) { if (!name) return; if (players.size >= MAX_PLAYERS) return raw(id, { ...wait('w_full', 'w_full2'), lang, retry: true }); const taken = all().map(x => x.look); p = { id, name, look: shuffle(FOOD_IDS.filter(f => !taken.includes(f)))[0], score: 0, step: 0, fx: [], mood: 'idle' }; players.set(id, p); }
    p.online = true; p.lang = lang; if (battle()) battle().receive(id, { t: 'join', name: p.name, look: p.look }); return;
  }
  if (!p) return; if (m.t === 'leave') p.online = false; if (battle() && (m.t === 'leave' || m.t === 'bk')) battle().receive(id, m.t === 'bk' ? m.b || {} : m);
}
function leaveBattle() {
  if (mode !== 'bitka') return; const el = ring; for (const p of all()) if (!p.online) players.delete(p.id);
  window.focus(); stage.classList.remove('battle'); el.className = ''; page = ''; mode = 'menu'; lobbyChanged(); swing(false); setTimeout(() => { if (ring === el) closeRing(); }, 2200 / speed);
}
const battleRows = chips => chips('b_arena', 'barena', ['mix', 0, 1, 2], cfg.barena, x => T(x === 'mix' ? 'b_mix' : 'b_arena' + x), x => { cfg.barena = x; }) + chips('b_bots', 'bots', [0, 1, 2, 3, 4, 5, 6, 7], cfg.bots, x => x ? String(x) : T('b_none'), x => { cfg.bots = x; });

/* ---------- Priebeh noci ---------- */
function start() {
  if (mode !== 'menu' && mode !== 'topics') return;
  if (!all().length) { // dvere sa nedajú otvoriť: buchnú a zatrasú sa
    home(T('needplayer')); Sfx.play('locked');
    for (const el of [$('#door'), panel]) el.animate([0, 9, -6, 4, -2, 0].map(x => ({ transform: `translateX(${x}px)` })), 340);
    return;
  }
  if (rules.battle) return startBattle();
  if (rules.duo && all().length > 2) { home(T('duo_only')); Sfx.play('locked'); return; }
  if (rules.solo && all().length > 1) { home(T('sam_only')); Sfx.play('locked'); return; }
  if (all().length < atLeast()) { home(T('need' + atLeast())); Sfx.play('locked'); return; }
  mode = 'game'; aborted = ending = false; resetModes();
  for (const p of all()) Object.assign(p, { score: 0, step: 0, place: undefined, fx: [], mood: 'idle', foiled: false, dead: false, eaten: false, lasted: 0, teased: 0, stats: { art: 0, time: 0, right: 0, evil: 0, hit: 0 } });
  night().catch(e => { hurried = null; tuneNow = null; Sfx.melody(null); if (e.message !== 'abort') console.error(e); }).then(async choice => {
    if (mode === 'closed') return;
    await freeze(); if (mode === 'closed') return;
    resetModes();
    for (const p of all()) { if (!p.online) players.delete(p.id); p.fx = []; p.mood = 'idle'; p.step = 0; p.dead = false; if (p.el) p.el.classList.remove('star', 'spot', 'out'); }
    setPaused(false); Sfx.music(false); bar.style.transform = 'scaleX(0)'; $('#fly').innerHTML = ''; panel.style.opacity = 1;
    $('#dawn').style.transition = $('#dawn i').style.transition = 'none'; stage.classList.remove('morning', 'gala', 'soon');
    page = ''; mode = 'menu'; lobbyChanged(); swing(false);
    if (choice === 'again') setTimeout(start, 1850 / speed); // dvere sa zabuchnú a noc začne odznova
  });
}
function setNight(actNo, progress) {
  stage.dataset.act = actNo; $('#act').textContent = T('act' + actNo);
  setHour(Math.round(progress * 350));
}
// Koniec hry: texty sa stratia a scéna aj s víťazom ostane stáť, kým sa pred ňou nezavrú dvere chladničky. Potom ju shutDone() uprace
async function freeze() {
  unfreeze(); const old = ['#top', '#tags'].map($).concat(panel).map(el => el.animate([{ opacity: getComputedStyle(el).opacity }, { opacity: 0 }], { duration: 240 / speed, easing: 'ease-in', fill: 'forwards' }));
  await new Promise(r => setTimeout(r, 250 / speed));
  const still = cast.cloneNode(true), real = cast.querySelectorAll('.size, .bob, .art, .art > *'), copy = still.querySelectorAll('.size, .bob, .art, .art > *'), pose = getComputedStyle(cast);
  copy.forEach((el, i) => { const c = getComputedStyle(real[i]); el.style.animation = el.style.transition = 'none'; el.style.setProperty('transform', c.transform, 'important'); el.style.opacity = c.opacity; });
  still.removeAttribute('id'); still.className = 'still'; still.style.transform = pose.transform; still.style.scale = pose.scale; still.style.transformOrigin = pose.transformOrigin;
  cast.after(still); if (stage.classList.contains('gala')) stage.classList.add('afterglow'); stage.classList.add('frozen'); panel.innerHTML = ''; old.forEach(a => a.cancel());
}
function unfreeze() { stage.classList.remove('frozen', 'afterglow'); for (const el of stage.querySelectorAll('.still')) el.remove(); }
async function night() {
  const n = cfg.len, tricks = rules.powers.length > 0 && all().length > 1;
  $('#top').classList.remove('hidden'); setNight(0, 0); if (rules.solo) setHour(samAt(0), false); drawCast();
  each(() => wait('w_tv', '')); swing(true); sayLine('start');
  try { await rest(1500); } finally { leaveDoor(); }
  Sfx.music(true);
  if (spicy()) await sign18();
  // Môže prísť otázka s ukážkou: Nálev vopred poprosí o zvuk, alebo povie, že je v nastaveniach vypnutý
  known = helped();
  if (!known && !rules.draw && !rules.soul && !rules.potato && !rules.liar && !rules.hints && packsNow().some(noisy)) { const k = Sfx.live ? 'host_sound' : 'host_mute'; await hostTalk(T(k), LOUD, 0, 0, [k]); }
  const heard = !known && await story(helpId()); if (!known) setHelped(true);
  if (rules.draw || rules.soul) { await (rules.draw ? drawNight() : soulNight()); return shy() ? shyDawn() : dawn(); }
  if (rules.solo) return soloNight();
  if (rules.last) { await lastFresh(); return dawn(); }
  if (rules.teams) return teamsNight();
  if (rules.potato || rules.liar) { await (rules.potato ? potatoNight() : liarNight()); return dawn(); }
  if (!heard || rules.id !== 'noc') await hostSays('host_intro'); // v príbehu Divokej noci sa už Nálev predstavil
  explained.clear();
  let act = -1, sly = -1; // sly = v ktorej časti Nálev naposledy ohlásil triky
  for (let i = 0; i < n; i++) {
    const now = Math.floor(i / n * 3);
    setNight(now, i / n);
    if (now !== act) {
      act = now;
      if (act === 0) await hostSays(rules.hints ? 'host_hints' : tricks ? 'host_act0_tricks' : 'host_act0', T('act0'));
      else {
        if (rules.specials) await (act === 1 ? estimate() : sorting());
        if (tricks || act === 1) { each(() => wait('w_tv', '')); await hostSays('host_act' + act, T('act' + act)); }
      }
    }
    if (rules.hints) await hintRound(T('question', { a: i + 1, b: n }));
    else {
    const pack = await vote(i, n);
    const odd = i % 3 === 1; // každá tretia otázka je iného typu, triky sa pri nej nerozdávajú
    if (tricks && i > 0 && !odd) { if (sly !== act) { sly = act; calm(); await react('tricks', null, 3); } await sabotage(); }
    const label = T('question', { a: i + 1, b: n }), level = cfg.level || now + 1;
    if (!odd || !await twist(pack, label, level)) await question(pack, label, rules.answerSeconds * 1000, level);
    }
    if (i % 3 === 2 || i === n - 1) await standings(); else if (i % 3 === 0) await comment(); // poradie po každej tretej otázke, medzitým jedna hláška
  }
  if (rules.finale) await finale();
  return dawn();
}
function calm() { for (const p of all()) { p.fx = p.dead ? ['sale'] : []; p.mood = p.dead ? 'bad' : 'idle'; } drawCast(); }

async function vote(i, n) {
  const pool = shuffle(packsNow()), ours = pool.find(id => packOf(id).for); // domáca téma je v každom hlasovaní
  let options = shuffle([...new Set(ours ? [ours, ...pool] : pool)].slice(0, 3));
  if (seasonMode() === 'mix' && i % 2 === 0) options = shuffle([season.id, ...options.slice(0, 2)]); // sezónna téma je v každom druhom hlasovaní
  if (options.length === 1) return options[0];
  calm();
  for (const p of all()) p.pick = null;
  const paint = (win, text) => {
    tight(`<h2>${esc(T('vote'))}</h2><div class="options">${options.map((c, k) => `<div class="option ${win == null ? '' : win === k ? 'win' : 'lose'}"><i>${topicIcon(c)}</i>${noisy(c) ? LOUD : ''}${esc(L(packOf(c).name))}<div class="votes">${all().filter(p => p.pick === k).map(mini).join('')}</div></div>`).join('')}</div>${text ? `<p class="say">${esc(text)}</p>` : ''}`);
  };
  setClock(10000); paint();
  each(p => ({ v: 'vote', options: options.map(o => clay() && has3d(o) ? L(packOf(o).name, p.lang) : packName(o, p.lang)), icons: clay() ? options.map(o => has3d(o) ? look3d(o) : null) : null }));
  input = (p, m) => { if (m.t === 'vote' && p.pick === null && options[m.i]) { p.pick = m.i; p.view.chosen = m.i; Sfx.play('pop'); act(p, 'hop'); paint(); } };
  await run(() => everyone(p => p.pick !== null));
  const counts = options.map((_, k) => all().filter(p => p.pick === k).length), best = Math.max(...counts);
  const win = shuffle(options.map((_, k) => k).filter(k => counts[k] === best))[0];
  const kind = !best ? 'vote_none' : counts.filter(c => c === best).length > 1 ? 'vote_tie' : best === all().length && best > 1 ? 'vote_all' : 'vote', r = remark(kind);
  paint(win, r && r.text); Sfx.play('good');
  if (r) sayLine(r.line);
  each(p => wait('w_vote', 'w_tv', { x: packName(options[win], p.lang) }));
  await rest(r ? (cfg.voice ? 1500 : 1000) + r.text.length * 32 : 1300);
  return options[win];
}

/* ---------- Triky ---------- */
const POWER_COLOR = { ice: '#8fd0ea', ketchup: '#f0857a', mould: '#a9c8ae', slam: '#f3b04a', dark: '#5b7186', flip: '#c6a2ea', foil: '#c3ced6', double: '#ffd21f' };
const sign = id => clay() ? thing(id) : POWER_ICON[id];
async function sabotage() {
  calm();
  const order = ranking();
  for (const p of all()) {
    p.attack = null; mood(p, 'think');
    const place = order.indexOf(p), size = place === 0 ? 2 : place === order.length - 1 ? 4 : 3;
    const hits = shuffle(rules.powers.filter(x => POWERS[x])), self = shuffle(rules.powers.filter(x => x in POWERS && !POWERS[x] && !(x === 'foil' && p.foiled)));
    p.offer = p.dead ? hits.slice(0, 2) : [...hits.slice(0, self.length ? size - 1 : size), ...self.slice(0, 1)]; // z koša sa dá už len škodiť
  }
  const paint = () => { panel.innerHTML = `<div class="big"><h2 style="font-size:88px">${esc(T('tricks'))}</h2><p>${esc(T('trickshint'))}</p><div class="deck">${rules.powers.filter(x => x in POWERS).map(x => `<div class="tcard" style="--t:${POWER_COLOR[x]}"><i>${sign(x)}</i><b>${esc(T('p_' + x))}</b></div>`).join('')}</div></div>`; };
  setClock(15000); paint(); drawCast();
  each(p => ({ v: 'power', powers: p.offer.map(id => ({ id, self: !POWERS[id] })), targets: live().filter(x => x !== p && (!tug || x.team !== p.team)).map(x => ({ id: x.id, name: x.name, look: x.look })) }));
  input = (p, m) => {
    if (m.t !== 'power' || p.attack || !p.offer.includes(m.power)) return;
    const target = POWERS[m.power] ? players.get(m.target) : p;
    if (!target || (POWERS[m.power] && (target === p || target.dead || (tug && target.team === p.team)))) return;
    p.attack = { power: m.power, from: p, target }; p.view.chosen = true; mood(p, 'ready'); drawCast(); act(p, 'hop'); Sfx.play('pop');
  };
  await run(() => everyone(p => p.attack));

  const list = all().map(p => p.attack).filter(Boolean), attacks = shuffle(list.filter(a => POWERS[a.power]));
  for (const p of all()) mood(p, p.dead ? 'bad' : 'idle');
  each(p => attacks.some(a => a.target === p) ? wait('w_hit', 'w_hit2') : wait('w_safe', 'w_tv'));
  // Kartička triku: vľavo obrázok, vpravo kto komu a čo sa stane
  const say = (power, title, text, from, to) => { panel.innerHTML = `<div class="trick" style="--t:${POWER_COLOR[power]}"><i>${sign(power)}</i><div>${from ? `<div class="pair">${mini(from)}<span>${esc(from.name)}</span><em>➜</em>${mini(to)}<span>${esc(to.name)}</span></div>` : ''}<h2>${esc(title)}</h2>${text ? `<small>${esc(text)}</small>` : ''}</div></div>`; };
  for (const a of list.filter(x => !POWERS[x.power])) {
    a.from.fx = [...a.from.fx, a.power]; if (a.power === 'foil') a.from.foiled = true;
    Sfx.play(a.power); FX.burst('foil', a.from.x, 760, 14); act(a.from, 'hop');
  }
  drawCast();
  if (!attacks.length) { say('foil', T('notricks')); return rest(1800); }
  for (const a of attacks) {
    say(a.power, T('p_' + a.power), T('d_' + a.power), a.from, a.target);
    let { from, target } = a;
    act(from, 'throw'); await fly(a.power, from, target);
    if (target.fx.includes('foil')) {
      say('foil', T('p_foil'), T('bounced'), target, from); Sfx.play('foil'); FX.burst('foil', target.x, 750);
      [from, target] = [target, from]; await fly(a.power, from, target);
      if (target.fx.includes('foil')) { FX.burst('foil', target.x, 750); Sfx.play('foil'); await rest(400); continue; }
    }
    if (target.fx.filter(f => POWERS[f]).length >= 2 || target.fx.includes(a.power)) {
      if (!rules.last && !tug) a.from.score += 100;
      drawTags(); say(a.power, T('p_' + a.power), T(rules.last || tug ? 'full_last' : 'full', { name: target.name })); await rest(1300); continue;
    }
    target.fx = [...target.fx, a.power]; mood(target, 'hit'); from.stats.evil++; target.stats.hit++;
    Sfx.play(a.power); FX.burst(a.power, target.x, 740); if (a.power === 'slam') quake();
    drawCast(); act(target, 'shake');
    await rest(attacks.length > 4 ? 900 : 1200); // čas prečítať kartičku, pri veľa trikoch kratšie
  }
  await rest(500);
}
async function fly(power, from, to) {
  const el = document.createElement('div'); el.innerHTML = clay() ? thing(power) : POWER_ICON[power]; $('#fly').append(el); Sfx.play('whoosh');
  const x = t => from.x + (to.x - from.x) * t - 60, y = t => 680 - Math.sin(t * Math.PI) * 190, frames = [];
  for (let i = 0; i <= 12; i++) frames.push({ transform: `translate(${x(i / 12)}px,${y(i / 12)}px) rotate(${i * 60}deg)` });
  el.animate(frames, { duration: 620 / speed, fill: 'forwards' });
  try { await rest(620); } finally { el.remove(); }
}

/* ---------- Bežná otázka ---------- */
async function question(pack, label, ms, level, final = false) {
  const q = draw(pack, level, true), order = shuffle([0, 1, 2, 3]), right = order.indexOf(0), text = q.text(cfg.lang);
  const answers = l => { const a = q.answers(l); return order.map(i => a[i]); };
  for (const p of all()) { p.pick = null; p.gain = 0; p.time = 0; p.hit = false; mood(p, p.dead ? 'bad' : p.fx.some(f => POWERS[f]) ? 'hit' : 'think'); }
  let card = `<div class="label ${q.img ? 'has' : ''} ${SMALL[q.img] ? 'flat' : ''}"><header><span>${topicIcon(pack)} ${esc(L(packOf(pack).name))}</span><span>${esc(T('lvl' + q.level))} · ${esc(label)}</span></header><div class="q ${text.length > 56 ? 'long' : ''}">${esc(text)}</div>${q.tune ? `<div class="eq">${'<i></i>'.repeat(9)}</div>` : ''}${q.img ? `<img class="pic" src="${pic(q.img)}" alt="">` : ''}</div>`;
  if (q.img) { const im = new Image(); im.src = pic(q.img); await im.decode().catch(() => 0); } // fotka sa ukáže naraz s otázkou
  card = await bigText(card, 335); panel.innerHTML = card; drawCast();
  arrive(panel.firstChild);
  each(p => p.dead ? wait('w_bin', 'w_bin2') : wait('w_read', 'w_soon')); if (packOf(pack).sound) Sfx.play(packOf(pack).sound);
  tuneNow = q.tune || null; const long = q.tune ? Sfx.melody(q.tune) * 1000 : 0; // hrá aj počas odpovedania: kto skôr spozná, má viac bodov
  await rest(1300 + text.length * 32 + (q.img ? 1000 : 0));

  setClock(ms + (q.tune ? 5000 : 0)); panel.innerHTML = card.replace('</span><span>', `</span><b>📱 ${esc(T(final ? 'finalhint' : 'onphone'))}</b><span>`); Sfx.play('pop');
  each(p => p.dead ? wait('w_bin', 'w_bin2') : { v: 'question', img: q.img, q: q.text(p.lang), answers: answers(p.lang), fx: p.fx.filter(f => POWERS[f]) });
  input = (p, m) => {
    if (m.t !== 'answer' || p.dead || p.pick !== null || !(m.i >= 0 && m.i < 4)) return;
    p.pick = m.i; p.time = clock.left / clock.total; p.view.chosen = m.i; p.view.fx = [];
    p.fx = p.fx.filter(f => !POWERS[f]); mood(p, 'ready'); drawCast(); act(p, 'hop'); Sfx.play('pop');
  };
  await run(() => everyone(p => p.dead || p.pick !== null));

  // Napätie pred odhalením
  if (q.tune) { tuneNow = null; Sfx.melody(null); }
  Sfx.play('drum'); await rest(900);
  const good = live().filter(p => p.pick === right).sort((a, b) => b.time - a.time);
  for (const p of live()) {
    const ok = p.pick === right, twice = p.fx.includes('double');
    if (ok) { p.stats.right++; p.stats.time += p.time; }
    p.hit = ok;
    if (rules.last) { p.gain = -Math.min(p.score, !ok ? rules.last.loss : rules.last.slow && good.length > 1 && p === good[good.length - 1] ? 10 : 0); p.score += p.gain; }
    else if (final) { p.gain = ok ? (p === good[0] ? 2 : 1) : 0; p.step += p.gain; }
    else {
      p.gain = ok ? (rules.speedBonus ? 500 + Math.round(p.time * 50) * 10 : 1000) * (twice ? 2 : 1) : twice ? -Math.min(300, p.score) : 0;
      p.score += p.gain;
    }
    p.fx = []; mood(p, ok ? 'ok' : 'bad');
  }
  const list = answers(cfg.lang), fact = q.fact(cfg.lang);
  tight(`${solved(card)}<div class="answers">${list.map((a, i) => `<div class="answer ${i === right ? 'yes' : 'no'}"><span>${esc(a)}</span><span>${all().filter(p => p.pick === i).map(mini).join('')}</span></div>`).join('')}</div>${fact ? `<p class="fact">${esc(fact)}</p>` : ''}`);
  drawCast(); Sfx.play(good.length ? 'good' : 'bad');
  for (const p of live()) { act(p, p.pick === right ? 'cheer' : 'shake'); if (p.pick === right) FX.burst('good', p.x, 680, 12); if (rules.last && p.gain) lossNote(p); }
  each(p => p.dead ? wait('w_bin', 'w_bin2') : { v: 'result', next: 1, ok: p.pick === right, title: p.pick === right ? 'ok' : p.pick === null ? 'late' : 'bad',
    text: rules.last ? (p.gain ? 'f_loss' : 'f_keep') : p.gain > 0 ? (final ? 'climb' : 'gain') : p.gain < 0 ? 'loss' : 'correctis', vars: { n: Math.abs(p.gain), x: answers(p.lang)[right], s: p.score }, fact: q.fact(p.lang) });
  if (q.tune) { await rest(1100); tuneNow = q.tune; Sfx.melody(q.tune, true); } // po odhalení zaznie ešte raz
  await digest(Math.max(final ? 2400 : 3400, Math.min(9000, long) - fact.length * 40), fact.length * 40);
  if (q.tune) { tuneNow = null; Sfx.melody(null); }
}

/* ---------- Posledný v chladničke ---------- */
// Každý má 100 % čerstvosti (p.score). Zlá odpoveď alebo ticho z nej uberie, na nule letí postava do koša. Hrá sa, kým neostane jedna.
// loss = koľko práve stojí chyba, slow = či už stráca aj najpomalšia správna odpoveď. Dĺžka hry určuje, koľko chýb sa znesie
function lossNote(p) {
  const n = document.createElement('div'); n.className = 'note down'; n.textContent = `−${Math.abs(p.gain)} %`; n.style.fontSize = '44px'; p.el.append(n); setTimeout(() => n.remove(), 2600 / speed);
}
async function lastFresh() {
  const base = { 5: 34, 8: 25, 12: 20 }[cfg.len] || 25, many = all().length > 1; let n = 0, two = false;
  rules.last.slow = false;
  for (const p of all()) p.score = 100;
  drawTags(); setNight(0, 0); await hostSays('host_last', L(rules.name));
  while (many ? live().length > 1 : live().length) {
    n++; setNight(Math.min(2, Math.floor((n - 1) / 4)), Math.min(.95, (n - 1) * .07));
    rules.last.loss = base + Math.floor((n - 1) / 4) * 5;
    if (n === 6 && many && !rules.last.slow) { rules.last.slow = true; calm(); each(() => wait('w_tv', '')); await hostSays('host_last2', L(rules.name)); }
    const pack = await vote(n - 1, n);
    if (many && n % 2 === 0 && rules.powers.length) await sabotage();
    await question(pack, T('lastq', { a: n, b: live().length }), rules.answerSeconds * 1000, cfg.level || Math.min(3, 1 + Math.floor((n - 1) / 3)));
    const out = live().filter(p => p.score <= 0).sort((a, b) => a.stats.right - b.stats.right || a.stats.time - b.stats.time);
    if (many && out.length && out.length === live().length) {
      if (n < 30) { rules.last.slow = true; for (const p of out) p.score = 5; calm(); await react('last_tie', null, 3); continue; } // pokazili sa všetci naraz
      out.pop().score = 5; // poistka, aby hra vždy skončila
    }
    for (const [i, p] of out.entries()) {
      p.dead = true; p.lasted = n + i / 10; calm(); act(p, 'slip'); Sfx.play('bad'); FX.burst('mould', p.x, 740);
      if (many) await react('last_out', p, 3); else await rest(1500);
    }
    if (many && !two && live().length === 2 && all().length > 2) { two = true; await react('last_two', null, 3); }
    else if (!out.length && n % 2) await comment();
  }
  for (const p of live()) p.lasted = n + 1;
  for (const p of all()) p.dead = false;
}

/* ---------- Mód s nápovedami ---------- */
// Nastavenie je v modes.json: seconds = po koľkých sekundách príde ďalšia nápoveda, points = body za správnu odpoveď
// bez nápovedy, po 1., 2. a 3., wrong = aká časť z nich sa stratí pri zlej odpovedi, bet = stávka na súpera
async function hintRound(label) {
  const { seconds, points, wrong, bet } = rules.hints, total = L(HINTS).length;
  let free = [...Array(total).keys()].filter(i => !used.has('h:' + i));
  if (!free.length) { free = [...Array(total).keys()]; free.forEach(i => used.delete('h:' + i)); }
  const k = shuffle(free)[0]; used.add('h:' + k); localStorage.setItem('used2', JSON.stringify([...used]));
  const row = l => L(HINTS, l)[k], order = shuffle([0, 1, 2, 3]), right = order.indexOf(0), answers = l => order.map(i => row(l)[4 + i]);
  const [text, ...rest3] = row(cfg.lang), hints = rest3.slice(0, 3), loss = n => Math.round(points[n] * wrong), key = 'h' + Math.random();
  let card = `<div class="label"><header><span>${esc(L(rules.name))}</span><span>${esc(label)}</span></header><div class="q ${text.length > 44 ? 'long' : ''}">${esc(text)}</div></div>`;
  for (const p of all()) { p.pick = null; p.gain = 0; p.time = 0; p.bet = null; p.fx = []; mood(p, 'think'); }
  card = await bigText(card, 335); panel.innerHTML = card; drawCast(); each(() => wait('w_read', 'w_soon')); Sfx.play('pop');
  arrive(panel.firstChild);
  await rest(1200 + text.length * 32);

  if (all().length > 1) {
    setClock(15000); panel.innerHTML = `${card}<p>${esc(T('bet_tv', { n: bet }))}</p>`;
    each(p => ({ v: 'bet', q: row(p.lang)[0], n: bet, targets: all().filter(x => x !== p && x.online).map(x => ({ id: x.id, name: x.name, look: x.look })) }));
    input = (p, m) => {
      if (m.t !== 'bet' || p.bet) return;
      const target = players.get(m.target); if (m.target && (!target || target === p)) return;
      p.bet = { target: target || null, yes: !!m.yes }; p.view = wait('w_ready', 'w_others'); mood(p, 'ready'); drawCast(); act(p, 'hop'); Sfx.play('pop');
    };
    await run(() => everyone(p => p.bet));
    for (const p of all()) mood(p, 'think');
  }

  // Nápovedy majú na obrazovke miesto od začiatku, preto pri odhalení nič neposkočí
  let stageNo = -1;
  const reveal = n => {
    stageNo = n;
    if (n === 0) tight(`${card.replace('class="q ', 'class="q done ')}<div class="hints">${hints.map((h, i) => `<div class="hint"><b>${i + 1}</b><span>${esc(h)}</span></div>`).join('')}</div><p class="worth"><b class="plus">+0</b></p>`, 392);
    else { const el = panel.querySelectorAll('.hint')[n - 1]; el.classList.add('on'); el.animate([{ transform: 'scale(.92)', opacity: .3 }, { transform: 'scale(1)', opacity: 1 }], { duration: 420, easing: OUT }); Sfx.play('hint'); }
    panel.querySelector('.worth').innerHTML = `<b class="plus">+${points[n]}</b><b class="minus">−${loss(n)}</b><span>${esc(T('onphone'))}</span>`;
    for (const p of all()) if (p.pick === null) show(p, { ...p.view, stage: n, hints: row(p.lang).slice(1, 1 + n), plus: points[n], minus: loss(n) });
  };
  setClock(seconds * points.length * 1000); drawCast();
  for (const p of all()) p.view = { v: 'hint', key, q: row(p.lang)[0], answers: answers(p.lang), total: clock.total };
  reveal(0);
  input = (p, m) => {
    if (m.t !== 'answer' || p.pick !== null || !(m.i >= 0 && m.i < 4)) return;
    p.pick = m.i; p.stage = stageNo; p.time = clock.left / clock.total; p.view.chosen = m.i;
    mood(p, 'ready'); drawCast(); act(p, 'hop'); Sfx.play('pop');
  };
  await run(() => {
    const n = Math.min(points.length - 1, Math.floor((1 - clock.left / clock.total) * points.length));
    if (n > stageNo) reveal(n);
    return everyone(p => p.pick !== null);
  });

  Sfx.play('drum'); await rest(900);
  for (const p of all()) {
    const ok = p.pick === right; p.gain = p.pick === null ? 0 : ok ? points[p.stage] : -loss(p.stage);
    p.score += p.gain; if (ok) { p.stats.right++; p.stats.time += p.time; } mood(p, ok ? 'ok' : 'bad');
  }
  const fact = row(cfg.lang)[8];
  tight(`${solved(card)}<div class="answers">${answers(cfg.lang).map((a, i) => `<div class="answer ${i === right ? 'yes' : 'no'}"><span>${esc(a)}</span><span>${all().filter(p => p.pick === i).map(p => `<em>${p.gain > 0 ? '+' : '−'}${Math.abs(p.gain)}</em>${mini(p)}`).join('')}</span></div>`).join('')}</div><p class="fact">${esc(fact)}</p>`);
  drawCast(); Sfx.play(all().some(p => p.pick === right) ? 'good' : 'bad');
  for (const p of all()) { act(p, p.pick === right ? 'cheer' : 'shake'); if (p.pick === right) FX.burst('good', p.x, 680, 12); }
  each(p => ({ v: 'result', next: 1, ok: p.pick === right, title: p.pick === right ? 'ok' : p.pick === null ? 'late' : 'bad',
    text: p.gain > 0 ? 'gain' : p.gain < 0 ? 'loss' : 'correctis', vars: { n: Math.abs(p.gain), x: answers(p.lang)[right] }, fact: row(p.lang)[8] }));
  await digest(3600, fact.length * 40);

  const bets = all().filter(p => p.bet && p.bet.target && players.has(p.bet.target.id));
  if (!bets.length) return;
  for (const p of bets) { p.won = (p.bet.target.pick === right) === p.bet.yes; p.score += p.won ? bet : -bet; }
  for (const p of all()) mood(p, !bets.includes(p) ? 'idle' : p.won ? 'ok' : 'bad');
  tight(`<h2>${esc(T('bets'))}</h2><div class="bets">${bets.map(p => `<div class="${p.won ? 'won' : ''}">${mini(p)}<span>${esc(p.name)}: ${esc(p.bet.target.name)} ${esc(T(p.bet.yes ? 'bet_knows' : 'bet_not'))}</span><b>${p.won ? '+' : '−'}${bet}</b></div>`).join('')}</div>`);
  drawCast(); Sfx.play(bets.some(p => p.won) ? 'good' : 'bad');
  each(p => bets.includes(p) ? { v: 'result', next: 1, ok: p.won, title: p.won ? 'bet_won' : 'bet_lost', text: p.won ? 'gain' : 'loss', vars: { n: bet } } : wait('w_tv', ''));
  await digest(2200, bets.length * 400);
}

/* ---------- Špeciálne kolá ---------- */
let lastEstimate = -1, lastSort = -1;
async function estimate() {
  calm(); each(() => wait('w_tv', '')); await hostSays('host_estimate', T('estimate'));
  let k; do { k = Math.floor(Math.random() * ESTIMATES.length); } while (k === lastEstimate && ESTIMATES.length > 1); lastEstimate = k;
  const e = ESTIMATES[k], unit = e.unit ? ' ' + e.unit : '', year = e.min >= 1500 && !e.unit;
  const num = n => (year ? String(n) : String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0')) + unit;
  const card = `<div class="label"><header><span>${esc(T('estimate'))}</span></header><div class="q">${esc(L(e.text))}</div></div>`;
  const ask = await bigText(card, 290);
  for (const p of all()) { p.pick = null; p.gain = 0; mood(p, 'think'); }
  setClock(25000); panel.innerHTML = `${ask}<p style="font-size:54px;font-weight:700">${esc(num(e.min))} – ${esc(num(e.max))}</p>`; drawCast();
  each(p => ({ v: 'estimate', q: L(e.text, p.lang), min: e.min, max: e.max, step: e.step, unit, year }));
  input = (p, m) => {
    if (m.t !== 'estimate' || p.pick !== null || !Number.isFinite(m.n)) return;
    p.pick = Math.max(e.min, Math.min(e.max, m.n)); p.view = wait('w_ready', 'w_others'); mood(p, 'ready'); drawCast(); act(p, 'hop'); Sfx.play('pop');
  };
  await run(() => everyone(p => p.pick !== null));
  Sfx.play('drum'); await rest(900);
  const off = p => p.pick === null ? Infinity : Math.abs(p.pick - e.answer) / (e.max - e.min), best = Math.min(...all().map(off));
  for (const p of all()) {
    p.gain = off(p) === Infinity ? 0 : Math.round(Math.max(0, 1 - off(p) * 4) * 80) * 10 + (off(p) === best ? 200 : 0);
    p.score += p.gain; mood(p, off(p) === best && best < 1 ? 'ok' : p.gain > 400 ? 'idle' : 'bad');
  }
  const pos = n => (n - e.min) / (e.max - e.min) * 100;
  tight(`${card}<div class="scale">${all().filter(p => p.pick !== null).map(p => `<div class="pin" style="left:${pos(p.pick)}%">${look(p.look, p.mood)}</div>`).join('')}<div class="pin right" style="left:${pos(e.answer)}%"><b>${esc(num(e.answer))}</b></div></div>`);
  drawCast(); Sfx.play('good'); all().filter(p => p.mood === 'ok').forEach(p => { FX.burst('good', p.x, 680, 16); act(p, 'cheer'); });
  each(p => ({ v: 'result', next: 1, ok: p.gain > 400, title: 'correctis', text: 'gain', vars: { x: num(e.answer), n: p.gain } }));
  await digest(4400);
  const top = all().filter(p => p.pick !== null).sort((a, b) => off(a) - off(b))[0];
  if (top) { calm(); await react(best === 0 ? 'est_hit' : best < .12 ? 'est_near' : 'est_far', top, best < .12 ? 2 : 1); }
}
async function sorting() {
  calm(); each(() => wait('w_tv', '')); await hostSays('host_sort', T('sort'));
  let k; do { k = Math.floor(Math.random() * SORTS.length); } while (k === lastSort && SORTS.length > 1); lastSort = k;
  const s = SORTS[k], items = shuffle(s.items);
  for (const p of all()) { p.sorted = []; p.gain = 0; p.time = 0; mood(p, 'think'); }
  const piles = open => `<h2>${esc(T('sort'))}</h2><div class="piles">${[s.left, s.right].map((h, side) => `<div class="pile"><h3>${side ? '→' : '←'} ${esc(L(h))}</h3>${open ? items.filter(x => x.side === side).map(x => esc(L(x.text))).join('<br>') : ''}</div>`).join('')}</div>`;
  setClock(20000); panel.innerHTML = piles(false); drawCast();
  each(p => ({ v: 'sort', left_: L(s.left, p.lang), right_: L(s.right, p.lang), items: items.map(x => L(x.text, p.lang)), done: 0 }));
  input = (p, m) => {
    if (m.t !== 'sort' || m.i !== p.sorted.length || m.i >= items.length) return;
    p.sorted.push(m.side === 1 ? 1 : 0); p.view.done = p.sorted.length; act(p, 'hop');
    if (p.sorted.length === items.length) { p.time = clock.left / clock.total; mood(p, 'ready'); drawCast(); Sfx.play('pop'); }
  };
  await run(() => everyone(p => p.sorted.length === items.length));
  Sfx.play('drum'); await rest(900);
  for (const p of all()) {
    p.hits = p.sorted.filter((x, i) => x === items[i].side).length;
    p.gain = p.hits * 100 + (p.hits === items.length && rules.speedBonus ? Math.round(p.time * 40) * 10 : 0);
    p.score += p.gain; mood(p, p.hits >= 6 ? 'ok' : 'bad');
  }
  tight(piles(true)); drawCast(); Sfx.play('good');
  each(p => ({ v: 'result', next: 1, ok: p.hits >= 6, title: '', head: `${p.hits} / ${items.length}`, text: 'gain', vars: { n: p.gain } }));
  await digest(4400);
  const top = all().sort((a, b) => b.gain - a.gain)[0];
  if (top) { calm(); await react(top.hits === items.length ? 'sort_all' : top.hits >= 6 ? 'sort_best' : 'sort_bad', top, top.hits >= 6 ? 2 : 1); }
}

// Priebežné poradie: každý vylezie na policu podľa bodov. Horné štyri police ostávajú na finále.
const HALF = 4;
async function standings() {
  const list = ranking();
  for (const p of all()) { const step = Math.max(0, Math.min(HALF, Math.floor(p.score / (rules.draw ? drawTop : rules.soul ? soulTop : cfg.len * 1000) * (HALF + 1)))); p.gain = step - p.step; p.step = step; p.fx = []; }
  list.forEach((p, i) => show(p, wait('w_place', 'w_score', { n: 0, place: i + 1, score: p.score })));
  await climb(Math.round(3300 * crowd()), 'mid');
  await climbDown();
  // Najzaujímavejšia zmena poradia: výmena na čele, veľký pád, veľký skok, tesný súboj, inak vedúci hráč
  if (list.length > 1 && list[0].score) {
    const moved = list.map((p, i) => [p, (p.place === undefined || p.place === null ? i : p.place) - i]), up = moved.reduce((a, b) => b[1] > a[1] ? b : a), down = moved.reduce((a, b) => b[1] < a[1] ? b : a);
    const [kind, p, pose] = moved[0][1] > 0 ? ['lead_new', list[0], 2] : down[1] < -1 ? ['fall', down[0], 3] : up[1] > 1 ? ['rise', up[0], 2] : list[0].score - list[1].score <= 200 ? ['tight', null, 3] : ['lead_same', list[0], 1];
    await react(kind, p, pose);
  }
  list.forEach((p, i) => { p.place = i; });
}

/* ---------- Finále: lezenie na hornú policu ---------- */
// Správna odpoveď postavu osvieži a vyskočí, pri zlej sa pošmykne a ostane, kde bola
// kind: mid = priebežné poradie, first = začiatok finále, final = po otázke vo finále
async function climb(ms, kind = 'final') {
  const list = ranking(), lift = p => kind === 'first' || p.gain > 0, slip = p => kind === 'final' ? !p.gain : kind === 'mid' && p.gain < 0;
  panel.innerHTML = ''; stage.classList.add('climb');
  for (const p of all()) mood(p, slip(p) ? 'bad' : kind !== 'first' && p.gain > 0 ? 'ok' : 'idle');
  drawCast(); Sfx.play(all().some(lift) ? 'whoosh' : 'bad');
  for (const p of all()) {
    if (lift(p)) act(p, 'hop'); else if (slip(p)) act(p, 'slip');
    if (p.gain > 0 && kind !== 'first') setTimeout(() => FX.burst('good', p.x, p.y + 200, 12), 600 / speed);
    const note = document.createElement('div'); note.className = 'note ' + (slip(p) ? 'down' : lift(p) ? 'up' : 'same');
    note.textContent = kind === 'first' ? T('shelf', { n: p.step, m: TOP }) : kind === 'mid' ? T('w_place', { n: list.indexOf(p) + 1 }) : p.gain ? '+' + p.gain : T('slip');
    note.style.fontSize = Math.min(38, slotW() / 5) + 'px'; p.el.append(note); setTimeout(() => note.remove(), ms / speed);
  }
  await rest(ms); for (const p of all()) mood(p, 'idle');
}
// Postavy najprv zídu z políc, až potom sa ukáže ďalší text, inak by ho zakryli
async function climbDown() { stage.classList.remove('climb'); panel.innerHTML = ''; calm(); drawCast(); await rest(800); }
async function finale() {
  calm(); setNight(3, .94); Sfx.music(true, true);
  each(() => wait('w_tv', '')); await hostSays('host_finale', T('act3'));
  for (const p of all()) p.gain = 0;
  await climb(3300, 'first');
  for (let n = 1; n <= 10 && !all().some(p => p.step >= TOP); n++) {
    await climbDown(); setNight(3, Math.min(1, .94 + n * .006));
    await question(shuffle(packsNow())[0], T('finaleq', { a: n }), Math.min(12000, rules.answerSeconds * 1000), cfg.level || 2 + n % 2, true);
    calm(); await climb(2000);
  }
}
// Otvoria sa dvere a dnu vojde ráno
async function sunrise() {
  Sfx.music(false); panel.innerHTML = ''; setHour(360, false); Sfx.play('door'); quake();
  const light = $('#dawn'); light.style.transition = light.firstChild.style.transition = `transform ${1.6 / speed}s ease-in`; stage.classList.add('morning', 'soon'); // víťazné pozadie sa neviditeľne vykreslí vopred
  for (const p of all()) p.fx = [];
  each(() => wait('w_tv', ''));
  await rest(1700);
  stage.classList.remove('climb'); calm();
}
// Víťaz je čo najväčší, ale korunka musí ostať celá pod lištou s poradím. Každá postavička má hlavu inde
function fitStar() {
  const star = all().find(p => p.el && p.el.classList.contains('star')), bar = panel.querySelector('.awards.end'); if (!star || !bar) return;
  const low = (bar.getBoundingClientRect().bottom - stage.getBoundingClientRect().top) / (stage.getBoundingClientRect().height / 1080), tall = clay() ? 236 - crownTop(star.look) : 268;
  star.el.style.setProperty('--star', Math.max(1, Math.min(1.45, (880 - low - 26) / tall)).toFixed(3));
}
const finalHtml = (title, praise, middle) => `<div class="big fin"><h2 style="font-size:104px">${esc(title)}</h2><p class="say">${esc(praise)}</p></div><div class="awards end"><button id="again">${esc(T('again'))}</button>${middle}<button id="tomenu">${esc(T('tomenu'))}</button></div>`;
// Tlačidlá na konci: hrať znova alebo do menu. line = nahrávka oslavnej vety
async function again(win, ...lines) {
  ending = true;
  let choice = ''; await rest(700);
  for (const id of ['again', 'tomenu']) $('#' + id).onclick = () => { Sfx.hush(); Sfx.play('pop'); choice = id; };
  $('#again').focus(); if (lines.length) { setClock(1050, false); await run(() => choice); if (choice) return choice; } // hlas počká, kým dohrá fanfára
  // Po oslave tri sekundy ticha a až potom pokyn, čo ďalej
  const spoken = await sayLine(...lines); setClock(Math.max(2800, spoken + 3000), false); await run(() => choice);
  if (!choice) { if (!win.eaten) FX.rain(); act(win, win.el && win.el.classList.contains('star') ? 'crowned' : 'hop'); const say = $('.say'); say.textContent = T('host_end'); say.classList.add('next'); fitStar(); say.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], 500); sayLine('host_end'); }
  setClock(60000, false); await run(() => choice); return choice; // bez voľby sa po minúte vráti menu
}
// Vyhodnotenie: ocenenia po jednom, miesta od posledného po tretie, súboj posledných dvoch, víťaz
async function dawn() {
  const order = all().sort((a, b) => rules.last ? b.lasted - a.lasted : rules.finale ? b.step - a.step || b.score - a.score : b.score - a.score), win = order[0], last = order[order.length - 1], many = order.length > 1;
  const result = p => rules.last ? T('lasted', { q: Math.floor(p.lasted) }) : rules.finale ? T('shelf', { n: Math.min(TOP, p.step), m: TOP }) : T('w_score', { n: p.score });
  const spot = p => { for (const x of all()) x.el.classList.toggle('spot', x === p); };
  const card = (p, head, text, say = '') => {
    panel.innerHTML = `<div class="reveal" style="--c:${FOODS[p.look].color}"><div class="who">${look(p.look, p.mood)}</div><div><h2>${esc(head)}</h2><b>${esc(p.name)}</b><p>${esc(text)}</p>${say ? `<p class="say">${esc(say)}</p>` : ''}</div></div>`;
    unfold(panel.firstChild, .7);
  };
  await sunrise();

  // OK na ovládači preskočí vyhodnotenie rovno na víťaza
  hurried = false; const nap = async ms => { if (hurried) return; setClock(ms, false); await run(() => hurried); };
  if (many) $('#act').textContent = T('skip');
  const awards = [];
  const give = (key, value) => { const p = all().sort((a, b) => value(b) - value(a))[0]; if (many && value(p) > 0) awards.push([key, p]); };
  give('aw_art', p => p.stats.art); give('aw_fast', p => p.stats.right ? p.stats.time / p.stats.right : 0); give('aw_evil', p => p.stats.evil); give('aw_hit', p => p.stats.hit);
  stage.classList.add('gala'); stage.classList.remove('soon'); $('#gala').animate([{ opacity: .003 }, { opacity: 1 }], { duration: 700 / speed, easing: 'ease-in-out' });
  if (many) { panel.innerHTML = `<div class="big"><h2 style="font-size:130px">${esc(T('final'))}</h2></div>`; Sfx.play('drum'); await nap(1800); }
  for (const [key, p] of awards) {
    if (hurried) break;
    mood(p, key === 'aw_hit' ? 'bad' : 'ok'); drawCast(); spot(p); card(p, T(key), ''); act(p, 'hop'); Sfx.play('good'); FX.burst('good', p.x, 680, 16);
    await nap(2100); mood(p, 'idle');
  }
  for (let i = order.length - 1; i >= 2 && !hurried; i--) {
    const p = order[i]; mood(p, p === last ? 'bad' : i === 2 ? 'ok' : 'idle'); if (p === last) p.fx = ['sale'];
    drawCast(); spot(p); card(p, T('w_place', { n: i + 1 }), result(p) + (p === last ? ' · ' + T('binned') : ''), p === last ? quip(p, 'last') : ''); act(p, p === last ? 'shake' : 'hop'); Sfx.play(p === last ? 'bad' : i === 2 ? 'good' : 'thud');
    show(p, wait('w_place', rules.last ? 'lasted' : 'w_score', { n: 0, place: i + 1, score: p.score, q: Math.floor(p.lasted) }));
    const spoken = p === last ? await sayLine(p.look, quip.line) : 0;
    await nap(Math.max(p === last ? 4200 : i === 2 ? 2400 : 1600, spoken + 450)); if (hurried) Sfx.hush(); p.el.classList.add('out');
  }
  spot(null);
  if (many && !hurried) {
    const duo = [order[0], order[1]].sort((a, b) => a.x - b.x);
    for (const p of duo) mood(p, 'think'); drawCast();
    panel.innerHTML = `<div class="duel">${duo.map(p => `<div class="who">${look(p.look, 'think')}<b>${esc(p.name)}</b></div>`).join(`<h2>${esc(T('final2'))}</h2>`)}</div>`;
    for (let k = 0; k < 3 && !hurried; k++) { Sfx.play('drum'); for (const p of duo) act(p, 'shake'); await nap(1000); }
    panel.innerHTML = ''; await nap(450);
  }
  hurried = null; $('#act').textContent = T('act3');
  for (const p of order.slice(2)) { p.el.classList.add('out'); if (p === last) { p.fx = ['sale']; mood(p, 'bad'); } else mood(p, 'idle'); }
  const second = order[1];
  if (many) { mood(second, second === last ? 'bad' : 'ok'); if (second === last) second.fx = ['sale']; }
  mood(win, 'ok'); win.fx = ['crown']; win.el.classList.remove('out'); win.el.classList.add('star'); drawCast(); act(win, 'crowned'); quake(); FX.rain(); Sfx.play('win');
  // Oslavná veta sa pri každej hre strieda: jedna patrí potravine, osem je spoločných (cheer1 až cheer8)
  const turn = (+(localStorage.getItem('cheer') || Math.floor(Math.random() * 9)) + 1) % 9; localStorage.setItem('cheer', turn);
  const praise = turn ? T('cheer' + turn) : quip(win, 'win'), praiseLine = turn ? 'cheer' + turn : quip.line;
  const last3 = () => { panel.innerHTML = finalHtml(T('winner', { name: win.name }), praise, many ? order.slice(0, 3).map((p, i) => `<div>${mini(p)}<span>${esc(T('w_place', { n: i + 1 }))}<br>${esc(p.name)}</span></div>`).join('') : '');
  fitStar(); unfold(panel.firstChild, .7, 620); };
  const tell = () => each(p => ({ v: 'result', ok: p === win, title: p === win ? 'youwin' : 'w_place', text: p === win ? 'youwin2' : 'whowon', vars: { name: win.name, place: order.indexOf(p) + 1 } }));
  last3(); tell();
  if (rules.soul && rules.duo) {
    // Párová terapia: najprv víťaz s oslavou, až potom koleso šťastia a na konci znova víťaz s tlačidlami
    for (const b of panel.querySelectorAll('button')) b.style.visibility = 'hidden';
    await rest(1750); const spoken = await sayLine(win.look, praiseLine); await rest(Math.max(4200, spoken + 700));
    win.el.classList.remove('star'); calm(); await verdict();
    for (const p of order) mood(p, p === win ? 'ok' : 'idle'); win.fx = ['crown']; win.el.classList.add('star'); drawCast(); act(win, 'crowned'); last3(); tell();
    return again(win);
  }
  return again(win, win.look, praiseLine);
}

/* ---------- Pauza a diaľkový ovládač ---------- */
// Odpojili sa všetky mobily: hra sa zastaví a po návrate prvého pokračuje sama. Krátky výpadok (1,5 s) nevadí, na konci hry sa už nezastavuje
function alone() { if (mode !== 'game' || paused || ending || all().some(p => p.online)) return; setPaused(true); lonely = true; $('#m1').textContent = T('lonely'); $('#m2').textContent = T('lonely2'); }
function setPaused(on) {
  if (mode === 'bitka') { if (on && battle()) battle().pause(); return; }
  if (on && mode !== 'game') return;
  paused = on; lonely = false; $('#m1').textContent = T('paused'); $('#m2').textContent = ''; if (on) Sfx.hush(); if (tuneNow) Sfx.melody(on ? null : tuneNow); menu.classList.toggle('on', on); stage.classList.toggle('paused', on); Sfx.music(!on && mode === 'game');
  if (mode === 'game') for (const p of all()) if (p.view) show(p, p.view);
  if (on) $('#resume').focus();
}
$('#resume').onclick = () => setPaused(false);
$('#quit').onclick = () => { aborted = true; };
addEventListener('pointerdown', () => { if (asleep) location.reload(); if (skip) skip(); else if (hurried === false && !paused) hurried = true; });
// Kam skočí šípka. Hore a dole: najbližší riadok a v ňom tlačidlo pod sebou alebo nad sebou, široké patrí ku všetkým stĺpcom.
// Vľavo a vpravo: len v tom istom riadku. Stĺpec sa pamätá, takže cez široké tlačidlo sa ide rovno ďalej.
let column = { el: null, x: 0 };
function nextButton(buttons, from, [dx, dy]) {
  const box = el => { const r = el.getBoundingClientRect(); return dy ? { a: r.left, b: r.right, near: r.top, far: r.bottom } : { a: r.top, b: r.bottom, near: r.left, far: r.right }; };
  const d = dx || dy, f = box(from), mid = (f.near + f.far) / 2, aim = dy && column.el === from ? column.x : (f.a + f.b) / 2;
  const list = buttons.filter(b => b !== from && b.offsetWidth).map(el => { const r = box(el); return { el, r, ahead: ((r.near + r.far) / 2 - mid) * d, gap: Math.max(0, d > 0 ? r.near - f.far : f.near - r.far), off: Math.max(0, r.a - f.b, f.a - r.b), side: Math.max(0, r.a - aim, aim - r.b), mid: Math.abs((r.a + r.b) / 2 - aim) }; })
    .filter(x => x.ahead > 5 && (dy ? x.ahead > Math.min(f.far - f.near, x.r.far - x.r.near) * .4 : x.off === 0));
  if (!list.length) return null;
  const close = list.reduce((m, x) => x.gap < m.gap || (x.gap === m.gap && x.ahead < m.ahead) ? x : m), row = dy ? list.filter(x => x.gap <= close.gap + (close.r.far - close.r.near) * .4) : list;
  row.sort((p, q) => dy ? p.side - q.side || p.mid - q.mid : p.gap - q.gap || p.mid - q.mid);
  if (dy) column = { el: row[0].el, x: aim }; return row[0].el;
}
addEventListener('keydown', e => {
  if (calib) return calib(e);
  if (asleep) { if (!e.repeat && !['Escape', 'Backspace', 'GoBack'].includes(e.key)) location.reload(); else closeWindow(); return e.preventDefault(); }
  if (skip) { e.preventDefault(); return skip(); }
  if (helping || mode === 'bitka') { if (battle() && battle().key(e.key, true)) e.preventDefault(); return; }
  if (e.repeat && mode === 'menu' && ['Enter', ' '].includes(e.key)) return e.preventDefault(); // podržané OK z úvodu nespustí hru
  if (hurried === false && !paused && !['Escape', 'Backspace', 'GoBack'].includes(e.key)) { e.preventDefault(); if (!e.repeat) hurried = true; return; } // Späť ostáva na pauzu
  if (['Escape', 'Backspace', 'GoBack'].includes(e.key)) { e.preventDefault(); if (howto) closeHow(); else if (mode === 'topics') home(); else if (mode === 'menu') askExit(); else setPaused(!paused); return; }
  const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
  if (!dir) return;
  e.preventDefault();
  const buttons = [...(paused ? menu : panel).querySelectorAll('button')], from = document.activeElement;
  if (!buttons.length) return;
  if (!buttons.includes(from)) return buttons[0].focus();
  if (dir[0] && mode === 'topics' && !paused && pick[from.id]) { Sfx.play('move'); return pick[from.id](dir[0]); }
  // Vpravo a vľavo sa mení hra, preto sa na otáznik vedľa nej ide šípkou dole a späť hore alebo vľavo
  const quest = $('#c_bhow'), best = quest && from.id === 'c_mode' && dir[1] > 0 ? quest : from === quest && (dir[1] < 0 || dir[0] < 0) ? $('#c_mode') : nextButton(buttons, from, dir);
  if (best) { best.focus(); Sfx.play('move'); }
});
// innerWidth na TV zahŕňa aj to, čo prečnieva z okna, preto sa meria clientWidth
// Pozadie vždy vyplní celú obrazovku. Nastavená veľkosť (--z) zmenší texty a kartičky, postavy ostanú stáť na polici
function fit() { const d = document.documentElement; stage.style.transform = `scale(${Math.min(d.clientWidth / 1920, d.clientHeight / 1080)})`; stage.style.setProperty('--z', zoomNow()); }
addEventListener('resize', fit); addEventListener('load', fit); fit();
// Nastavenie obrazu: pri prvom spustení a potom v nastaveniach. Niektoré TV orezávajú okraje, preto sa dá obraz zmenšiť.
let calib = null;
function calibrate() {
  return new Promise(done => {
    const box = $('#calib'); cfg.zoom = cfg.zoom || ZOOM;
    box.innerHTML = `<i></i><i></i><i></i><i></i><div><h2>${esc(T('fit_title'))}</h2><p>${esc(T('fit_text'))}</p><output></output><button>−</button><button>+</button><button>${esc(T('done'))} (OK)</button></div>`;
    const set = by => { cfg.zoom = Math.max(ZOOM_MIN, Math.min(100, cfg.zoom + by)); box.querySelector('output').textContent = cfg.zoom + ' %'; fit(); };
    const end = () => { calib = null; saveCfg(); box.classList.remove('on'); box.innerHTML = ''; done(); };
    const [less, more, ok] = box.querySelectorAll('button'); less.onclick = () => set(-1); more.onclick = () => set(1); ok.onclick = end;
    calib = e => {
      e.preventDefault();
      if (['ArrowDown', 'ArrowLeft'].includes(e.key)) set(-1); else if (['ArrowUp', 'ArrowRight'].includes(e.key)) set(1);
      else if (!e.repeat && ['Enter', ' ', 'Escape', 'Backspace', 'GoBack'].includes(e.key)) end();
    };
    box.classList.add('on'); set(0);
  });
}

/* ---------- Aktualizácie a štart ---------- */
async function checkUpdate() {
  try {
    const r = await fetch('/update/check'), u = await r.json();
    if (r.ok && u.available && !u.needsApp) { const same = news && news.version === u.version; news = u; if (mode === 'menu' && !same) home(); }
    return r.ok;
  } catch { return false; /* bez internetu sa hrá ďalej */ }
}
// Pred aktualizáciou ukáže, čo sa zmení. Každá veta v "notes" je jeden riadok
function askUpdate() {
  mode = 'topics'; page = 'look';
  const list = String(news.notes || '').replace(/([.!?])\s+/g, '$1|').split('|').map(x => x.trim()).filter(Boolean);
  draw3(`<div class="ask"><h2>${esc(T('newtitle', { n: news.version }))}</h2>${list.length ? `<b>${esc(T('whatsnew'))}</b><ul>${list.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}<div>${button('upyes', esc(T('update')), installUpdate)}${button('uplater', esc(T('later')), () => settings('look'))}</div></div>`, '#upyes');
}
async function installUpdate() {
  mode = 'update'; draw3.kind = ''; panel.innerHTML = `<div class="page mid"><div class="notice"><h2>${esc(T('downloading'))}</h2><p>${esc(T('dontturnoff'))}</p><div><i></i></div></div></div>`;
  try {
    if (!(await fetch('/update/install', { method: 'POST' })).ok) throw 0;
    location.reload();
  } catch { settings('look', T('updatefail')); }
}
function measure() { // slabšia TV: menej častíc a bez pohupovania, silnejšia: častice v plnom rozlíšení
  // Rozhoduje stredná hodnota, takže jedno zaseknutie nič nevypne. Najprv prestane pokojové dýchanie, až potom všetko pohupovanie.
  // Keď je hra znova plynulá, pohyb sa po stupňoch vracia; po každom ďalšom spomalení čaká dvakrát dlhšie, aby sa nezapínal a nevypínal dokola
  // Medzera nad štvrť sekundy nie je pomalý televízor, ale zakryté okno alebo načítavanie, preto sa neráta
  if (measure.busy) return; measure.busy = true;
  const gaps = []; let last = 0; const f = t => {
    if (document.hidden) { measure.busy = false; return; } if (last && t - last < 250) gaps.push(t - last); last = t; if (gaps.length < 90) return requestAnimationFrame(f);
    measure.busy = false; const ms = gaps.sort((a, b) => a - b)[45], was = measure.grade;
    if (ms > 28) { measure.good = 0; if (was < 2) { if (measure.back) measure.need = Math.min(32, measure.need * 2); measure.grade = ms > 45 ? 2 : was + 1; } }
    else if (was && ++measure.good >= measure.need) { measure.good = 0; measure.back = true; measure.grade = was - 1; }
    FX.low = measure.grade > 0; stage.classList.toggle('lite', FX.low); stage.classList.toggle('low', measure.grade > 1); FX.sharp(!FX.low && ms < 19);
  };
  requestAnimationFrame(f);
}
measure.grade = measure.good = 0; measure.need = 2;
setInterval(() => { if (mode === 'game' && !paused) measure(); }, 15000);
// V menu ticho bzučí chladnička, počas hry a pri vypnutom zvuku nie
// Bar a Pikantné majú v menu namiesto bzukotu hudbu
let jukebox = false;
function fridge() {
  const on = Sfx.on && !document.hidden && ['menu', 'topics'].includes(mode), song = on && !!musicStyle(); Sfx.hum(on && !song);
  if (song !== jukebox) { jukebox = song; if (song || !['game', 'bitka'].includes(mode)) Sfx.music(song); }
}
setInterval(fridge, 1000); addEventListener('visibilitychange', fridge);
// Vianočný vzhľad: girlanda so svetielkami a padajúci sneh
// Svetielka sú dve vrstvy, ktoré sa striedajú: bliká celá vrstva, nie 30 samostatných svetiel
{
  const bulbs = odd => Array.from({ length: 30 }, (_, i) => { const x = 32 + i * 64, u = (x % 320) / 320; return i % 2 === odd ? `<ellipse cx="${x}" cy="${20 + 124 * u * (1 - u)}" rx="10" ry="14" fill="${['#ff4d4d', '#ffd166', '#5ec8ff', '#7ddf64'][(i >> 1) % 4]}"/>` : ''; }).join('');
  const wire = '<path d="' + Array.from({ length: 6 }, (_, i) => `M${i * 320} 4q160 62 320 0`).join('') + '" fill="none" stroke="#0d2b22" stroke-width="6"/>';
  $('#xmas').innerHTML = [wire, bulbs(0), bulbs(1)].map(x => `<svg viewBox="0 0 1920 90">${x}</svg>`).join('');
}
$('#snow').innerHTML = Array.from({ length: 12 }, (_, i) => { const d = 22 + i * 7 % 13; return `<i style="left:${(i * 397) % 1880}px;width:${d}px;height:${d}px;animation-duration:${26 + i * 5 % 9}s;animation-delay:-${i * 11 % 31}s"></i>`; }).join('');
// Kurzor označuje tlačidlo pod sebou rovnako ako šípky. Reaguje len na skutočný pohyb: keď sa pod stojacou myšou niečo prekreslí, výber zo šípok ostane
function mousePick(w) {
  let x, y;
  w.addEventListener('mousemove', e => {
    const moved = x !== undefined && (x !== e.screenX || y !== e.screenY); x = e.screenX; y = e.screenY; if (!moved) return;
    const b = e.target.closest && e.target.closest('button');
    if (b && !b.disabled && b !== w.document.activeElement && !(w === window && paused && !menu.contains(b))) b.focus({ preventScroll: true });
  });
}
mousePick(window);
// Na počítači sa kurzor po troch sekundách pokoja skryje
function hideMouse(w) { let t; const root = w.document.documentElement, on = () => { root.style.cursor = ''; root.classList.remove('nomouse'); clearTimeout(t); t = setTimeout(() => root.classList.add('nomouse'), 3000); }; w.addEventListener('mousemove', on); on(); }
// Po „Dobré ráno“ sa hra vypne sama: na počítači zavrie okno program, v televízore appka (staršia appka to ešte nevie, tam ostáva Späť)
const canClose = () => onPc || !!window.Appka, oldApp = () => !window.Appka && /; wv\)/.test(navigator.userAgent);
const closeWindow = () => { if (window.Appka) window.Appka.zavri(); else if (onPc) fetch('/zavri', { method: 'POST' }).catch(() => {}); };
// Kým sa hra načítava a oblieka, drží pred ňou tma (#tma v tv.html), aby nebolo vidno, ako sa vzhľady striedajú
const uncover = () => { const t = $('#tma'); if (t) t.remove(); };
async function boot() {
  const get = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); });
  let info, packs;
  [LANG, packs, MODES, THEMES, ESTIMATES, SORTS, HINTS, LIES, STORIES, info] = await Promise.all([...['lang', 'packs', 'modes', 'themes', 'estimates', 'sorts', 'hints', 'lies', 'stories'].map(f => `content/${f}.json`), '/info'].map(get));
  PACKS = packs.packs; url = info.url; onPc = !!info.pc; if (onPc) { cfg.zoom = cfg.zoom || 90; fit(); hideMouse(window); }
  WORDS = await get('content/words.json'); SOUL = await get('content/therapy.json'); EXTRA = await get('content/extra.json').catch(() => ({}));
  SMALL = await get('content/img/male.json').catch(() => ({}));
  MELODIES = await get('content/melodies.json').catch(() => ({})); // bez nich ostanú len bežné otázky
  QUIPS = await get('content/quips.json').catch(() => ({})); // bez hlášok sa hrá normálne
  REMARKS = await get('content/remarks.json').catch(() => ({}));
  SEASONS = await get('content/seasons.json').catch(() => []); season = pickSeason();
  if (season) try { Q[season.id] = await get(`content/q/${season.id}.json`); } catch { season = null; }
  await Promise.all(PACKS.filter(p => p.id !== 'matika').map(async p => { Q[p.id] = await get(`content/q/${p.id}.json`); }));
  if (!LANG[cfg.lang]) cfg.lang = Object.keys(LANG)[0];
  pickRules(); Sfx.on = cfg.sound;
  setTheme(todaysTheme()); applyLang(); FX.init($('#fx'));
  $('#ledges').innerHTML = Array.from({ length: TOP }, (_, i) => `<i style="top:${880 - (i + 1) * 80}px"></i>`).join('');
  $('#props').innerHTML = PROPS;
  $('#gala').innerHTML = Array.from({ length: 25 }, (_, i) => `<i style="left:${i * 80 - 14}px;top:${28 + Math.abs(Math.sin(i / 5 * Math.PI)) * 62}px;background:${['#ffd21f', '#e2382d', '#4fb3d9', '#7ac65a'][i % 4]};animation-delay:${-(i % 4) * .4}s"></i>`).join('');
  await loadClay(); connect(); measure(); tvReady(); zmurkanie('.actor,.who,.slot,.lying,.doodle,.tale,.host,#story'); pohlady();
  if (cfg.sound || cfg.voice) Sfx.wake(); // príprava zvuku chvíľu trvá, preto ešte pod tmou
  if (!cfg.zoom && !params.has('nointro')) { const c = calibrate(); uncover(); await c; }
  const show = intro(); if (!params.has('nointro')) uncover(); await show; // úvod má hneď vlastnú tmu
  mode = 'menu'; lobbyChanged(); uncover(); if (afterIntro) swing(false); checkUpdate();
  setInterval(() => { if (mode === 'menu') checkUpdate(); }, 300000);
}
HRA = 1; boot().catch(e => { console.error(e); uncover(); if (HRA < 2) return tvFail(e); panel.innerHTML = `<h2>${esc(LANG ? T('loadfail') : 'Hru sa nepodarilo načítať. / The game could not load.')}</h2>`; });
