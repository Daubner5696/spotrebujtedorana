'use strict';
/* ---------- Častice: jedno plátno v polovičnom rozlíšení (na silnejších zariadeniach v plnom, viď sharp()), kreslí len keď treba ---------- */
const FX = (() => {
  let ctx, tints = {}, parts = [], running = false, last = 0;
  const rnd = (a, b) => a + Math.random() * (b - a);
  // V 3D sú častice plastelínové: jeden biely obrázok sa pre každú farbu zafarbí len raz
  function tint(p) {
    const key = p.shape + p.color; if (tints[key]) return tints[key];
    const c = tints[key] = document.createElement('canvas'), x = c.getContext('2d'), n = ['dot', 'paper', 'shard'].indexOf(p.shape); c.width = c.height = 64;
    const put = () => x.drawImage(FX.skin, n * 64, 0, 64, 64, 0, 0, 64, 64);
    put(); x.globalCompositeOperation = 'multiply'; x.fillStyle = p.color; x.fillRect(0, 0, 64, 64); x.globalCompositeOperation = 'destination-in'; put(); return c;
  }
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; const Q = ctx.canvas.width / 960; ctx.setTransform(Q, 0, 0, Q, 0, 0);
    ctx.clearRect(0, 0, 960, 540);
    parts = parts.filter(p => (p.life -= dt) > 0 && p.y < 1150);
    for (const p of parts) {
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      ctx.save(); ctx.globalAlpha = Math.min(1, p.life * 3); ctx.translate((960 + (p.x - 960) * FX.zoom) / 2, (880 + (p.y - 880) * FX.zoom) / 2); if (!FX.skin || p.shape !== 'dot') ctx.rotate(p.r);
      ctx.fillStyle = p.color; const s = p.size / 2;
      if (FX.skin) { const k = s * (p.shape === 'dot' ? 1.15 : 1.25); ctx.drawImage(tint(p), -k, -k, k * 2, k * 2); ctx.restore(); continue; }
      if (p.shape === 'shard') { ctx.beginPath(); ctx.moveTo(-s, s * .6); ctx.lineTo(0, -s); ctx.lineTo(s * .7, s * .7); ctx.fill(); }
      else if (p.shape === 'paper') ctx.fillRect(-s, -s * .5, s * 2, s);
      else { ctx.beginPath(); ctx.arc(0, 0, s, 0, 7); ctx.fill(); }
      ctx.restore();
    }
    if (parts.length) requestAnimationFrame(frame); else { running = false; ctx.clearRect(0, 0, 960, 540); }
  }
  const LOOK = {
    ice: ['shard', ['#fff', '#aee4f7', '#6cc4e6']], ketchup: ['dot', ['#d42a1e', '#f0503f']], mould: ['dot', ['#8fb39a', '#dcebd9', '#4f7560']],
    slam: ['shard', ['#ffd21f', '#fff']], dark: ['dot', ['#22313a', '#4a5a66']], flip: ['paper', ['#7a3fa0', '#caa3e6']], foil: ['shard', ['#fff', '#c9d3d8']],
    good: ['dot', ['#ffd21f', '#fff']], boom: ['dot', ['#ff7a1f', '#ffd21f', '#e2382d', '#4a3a30', '#f3d08c']], confetti: ['paper', ['#e2382d', '#ffd21f', '#3b7fd9', '#4c9a3f', '#fff']],
  };
  return {
    low: false, skin: null, zoom: 1, // zoom: nastavená veľkosť obsahu, viď fit() v tv.js
    init(canvas) { ctx = canvas.getContext('2d'); },
    sharp(on) { const w = on ? 1920 : 960; if (!running && ctx.canvas.width !== w) { ctx.canvas.width = w; ctx.canvas.height = w * 9 / 16; } },
    burst(kind, x, y, n = 26) {
      if (this.low) n = Math.ceil(n / 4);
      const [shape, colors] = LOOK[kind];
      for (let i = 0; i < n && parts.length < 150; i++) {
        const a = rnd(0, 6.28), v = rnd(120, 620);
        parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 220, g: 1300, r: rnd(0, 6), vr: rnd(-9, 9), life: rnd(.6, 1.3), size: rnd(10, 30), color: colors[i % colors.length], shape });
      }
      this.go();
    },
    rain() {
      for (let i = 0; i < (this.low ? 25 : 110); i++) parts.push({ x: rnd(0, 1920), y: rnd(-900, -20), vx: rnd(-60, 60), vy: rnd(160, 320), g: 60, r: rnd(0, 6), vr: rnd(-6, 6), life: 6, size: rnd(16, 32), color: LOOK.confetti[1][i % 5], shape: 'paper' });
      this.go();
    },
    go() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } },
  };
})();

/* ---------- Zvuky: všetko sa vytvára za behu, súbory má len hlas Náleva ---------- */
const Sfx = (() => {
  let ac, out, band, noise, timer, step = 0, next = 0, tense = false, talkEnd = 0;
  const ready = () => Sfx.on && engine(); // efekty, hudba a bzukot; hlas Náleva má vlastný prepínač, preto ide priamo cez engine()
  function engine() {
    try {
      if (!ac) {
        ac = new AudioContext(); out = ac.createGain(); out.gain.value = .5; out.connect(ac.destination); band = ac.createGain(); band.connect(out);
        noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ac.state !== 'running') { ac.resume(); return false; }
      return true;
    } catch { return false; }
  }
  function tone(f, len = .15, { at = 0, vol = .25, type = 'triangle', to, bus = out } = {}) {
    if (!ready()) return;
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(g).connect(bus || out); o.start(t); o.stop(t + len);
  }
  function hiss(freq, len, { at = 0, vol = .4, type = 'lowpass', bus = out } = {}) {
    if (!ready()) return;
    const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; s.loop = true; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
    s.connect(f).connect(g).connect(bus || out); s.start(t); s.stop(t + len);
  }
  // plechový nástroj: dva mierne rozladené tóny cez filter, ktorý sa pri nábehu otvorí
  function brass(f, len, at, vol) {
    if (!ready()) return;
    const t = ac.currentTime + at, g = ac.createGain(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 1.5, t); lp.frequency.linearRampToValueAtTime(f * 5 + 700, t + .07); lp.frequency.linearRampToValueAtTime(f * 2.5 + 400, t + len);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .03); g.gain.setValueAtTime(vol, t + len * .55); g.gain.linearRampToValueAtTime(.0001, t + len);
    for (const d of [.997, 1.004]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * d; o.connect(lp); o.start(t); o.stop(t + len + .02); } lp.connect(g).connect(out);
  }
  const play = {
    crack: () => { tone(1700 + Math.random() * 900, .09, { vol: .2, type: 'sine' }); hiss(4200, .06, { vol: .3, type: 'highpass' }); }, wipe: () => hiss(900, .16, { vol: .45, type: 'bandpass' }),
    locked: () => { [0, .15].forEach((at, i) => { tone(92 - i * 14, .24, { at, to: 38, vol: .7 - i * .2, type: 'sine' }); hiss(320, .13, { at, vol: .5 - i * .15 }); }); },
    hint: () => { hiss(2400, .16, { vol: .16, type: 'bandpass' }); [784, 1175].forEach((f, i) => tone(f, .3, { at: .08 + i * .11, vol: .16, type: 'sine' })); },
    // nové režimy: ťahanie napnutého lana, hod zemiaka, výbuch, odhalené klamstvo
    push: () => { for (let i = 0; i < 9; i++) { hiss(420 + (i % 3) * 160, .16, { at: .5 + i * .1, vol: .38, type: 'bandpass' }); tone(150 + (i % 2) * 24 + i * 7, .13, { at: .5 + i * .1, vol: .12, type: 'sawtooth' }); } tone(95, .3, { at: 1.42, to: 42, vol: .6, type: 'sine' }); },
    toss: () => { tone(300, .5, { to: 980, vol: .2, type: 'sine' }); hiss(3600, .5, { vol: .22, type: 'highpass' }); tone(170, .16, { at: .52, to: 70, vol: .5, type: 'sine' }); },
    boom: () => { tone(120, .9, { to: 24, vol: .95, type: 'sine' }); hiss(650, .9, { vol: .95 }); hiss(2600, .35, { vol: .5, type: 'bandpass' }); [0, .13, .24, .4].forEach((at, i) => hiss(900 - i * 120, .14, { at: .45 + at, vol: .32, type: 'bandpass' })); },
    lie: () => { [622, 554, 494, 370].forEach((f, i) => tone(f, .19, { at: i * .13, vol: .17, type: 'square', to: f * .94 })); tone(185, .5, { at: .54, to: 120, vol: .22, type: 'sawtooth' }); },
    pop: () => tone(420, .1, { to: 760 }), ready: () => [660, 990].forEach((f, i) => tone(f, .16, { at: i * .12, vol: .22, type: 'sine' })), tick: () => tone(1100, .04, { vol: .12, type: 'square' }), move: () => tone(520, .05, { vol: .12 }),
    clink: () => [2480, 3970, 6150].forEach((f, i) => tone(f, .42 - i * .1, { vol: .16 - i * .04, type: 'sine' })), whoosh: () => hiss(1400, .35, { vol: .2, type: 'bandpass' }), thud: () => { tone(110, .3, { to: 40, vol: .6, type: 'sine' }); hiss(500, .15); },
    ice: () => [1800, 2300, 2900, 2100].forEach((f, i) => tone(f, .25, { at: i * .05, vol: .12, type: 'sine' })),
    ketchup: () => { hiss(700, .4, { vol: .5 }); tone(190, .3, { to: 70, vol: .3 }); }, mould: () => [160, 150, 170, 140].forEach((f, i) => tone(f, .12, { at: i * .08, type: 'sawtooth', vol: .15 })),
    slam: () => { tone(80, .5, { to: 30, vol: .8, type: 'sine' }); hiss(350, .4, { vol: .7 }); }, dark: () => tone(500, .6, { to: 60, vol: .25, type: 'sine' }),
    flip: () => tone(250, .4, { to: 900, vol: .2, type: 'sine' }), double: () => [659, 988, 1319, 988, 1319, 1976].forEach((f, i) => tone(f, .16, { at: i * .07, vol: .2, type: 'square' })), foil: () => hiss(5000, .35, { type: 'highpass', vol: .3 }),
    // príbehy: cinknutie rúry, pískanie kanvice, nalievanie, lyžička o pohár, výskok zemiaka
    bell: () => { [2093, 4186, 5640].forEach((f, i) => tone(f, 1.5 - i * .45, { vol: .3 / (i + 1), type: 'sine' })); },
    whistle: () => { tone(1500, 2.6, { to: 2350, vol: .09, type: 'sine' }); tone(1530, 2.6, { at: .1, to: 2400, vol: .06, type: 'sine' }); hiss(3200, 2.6, { vol: .12, type: 'highpass' }); },
    water: () => { hiss(1100, 1.1, { vol: .4, type: 'bandpass' }); tone(300, 1.1, { to: 720, vol: .1, type: 'sine' }); }, clink: () => { tone(2500, .16, { vol: .11, type: 'sine' }); tone(3900, .1, { at: .02, vol: .05, type: 'sine' }); },
    boing: () => { tone(190, .4, { to: 560, vol: .3, type: 'sine' }); tone(110, .2, { at: .72, to: 55, vol: .5, type: 'sine' }); tone(110, .16, { at: 1.15, to: 60, vol: .3, type: 'sine' }); },
    // dopad do plechového koša: tupý úder, zadunenie plechu a dozvuk
    thump: () => { tone(105, .32, { to: 38, vol: .8, type: 'sine' }); hiss(520, .16, { vol: .6 }); [312, 468, 731, 1090].forEach((f, i) => tone(f, .55 - i * .09, { at: .015, to: f * .96, vol: .13 - i * .022 })); hiss(1500, .12, { at: .22, vol: .16, type: 'bandpass' }); tone(290, .22, { at: .24, vol: .06 }); },
    // chladnička: cmuknutie tesnenia, vrznutie pántu, cinknutie fliaš; zatvorenie = buchnutie a cinknutie
    door: () => {
      tone(420, .07, { to: 160, vol: .6, type: 'square' }); hiss(1800, .06, { vol: .8, type: 'bandpass' }); // cvaknutie kľučky
      tone(130, .22, { at: .07, to: 420, vol: .8, type: 'sine' }); hiss(1300, .4, { at: .08, vol: .9, type: 'bandpass' }); // tesnenie sa odlepí
      for (let i = 0; i < 9; i++) tone(300 + i * 26 + (i % 2) * 45, .13, { at: .34 + i * .085, vol: .13, type: 'sawtooth', to: 370 + i * 28 }); // pánt vrzne
      [2100, 2650, 1900, 2380].forEach((f, i) => { tone(f, .4, { at: .72 + i * .14, vol: .2, type: 'sine' }); tone(f * 2.7, .12, { at: .72 + i * .14, vol: .06, type: 'sine' }); }); // fľaše
      hiss(700, 1.1, { at: .4, vol: .2 });
    },
    shut: () => { hiss(700, .75, { vol: .12 }); tone(85, .35, { at: .86, to: 34, vol: .8, type: 'sine' }); hiss(420, .22, { at: .86, vol: .6 }); [2300, 1850].forEach((f, i) => tone(f, .25, { at: .94 + i * .08, vol: .07, type: 'sine' })); },
    // šľahačka v spreji: krátke pššt a dlhé vysyčanie s prskaním na konci
    psst: () => { hiss(5200, .32, { vol: .4, type: 'highpass' }); hiss(2600, .3, { vol: .16, type: 'bandpass' }); },
    fizz: () => { hiss(4600, 1.5, { vol: .5, type: 'highpass' }); hiss(2300, 1.2, { vol: .2, type: 'bandpass' }); [1.15, 1.3, 1.42, 1.62].forEach((at, i) => hiss(3800 - i * 500, .09, { at, vol: .32 - i * .05, type: 'bandpass' })); },
    // štebot k veľkonočným otázkam
    birds: () => { [0, .16, .3, .75, .88, 1.3, 1.42, 1.54].forEach((at, i) => tone(2300 + i % 3 * 420, .09, { at, to: 3300 - i % 2 * 700, vol: .08, type: 'sine' })); },
    // zvončeky k vianočným otázkam (ľudová melódia Jingle Bells, 1857)
    bells: () => [[659, 0], [659, .2], [659, .4], [659, .8], [659, 1], [659, 1.2], [659, 1.6], [784, 1.8], [523, 2], [587, 2.3], [659, 2.4]].forEach(([f, at]) => { tone(f * 2, .5, { at, vol: .13, type: 'sine' }); tone(f * 5.4, .18, { at, vol: .035, type: 'sine' }); hiss(7500, .07, { at, vol: .09, type: 'highpass' }); }),
    // gong na konci času, krátky, aby neprekryl vyhodnotenie
    bell: () => { [[196, 1.6, .3], [294, 1.2, .16], [392, 1, .12], [523, .7, .07]].forEach(([f, len, vol]) => tone(f, len, { vol, type: 'sine' })); hiss(900, .12, { vol: .2 }); },
    // polnočný gong: neladné tóny s dlhým dozvukom; neónka: bzučanie a cvakanie
    gong: () => { [[82, 6, .34], [83.4, 6, .22], [123, 5, .2], [164, 4.4, .16], [211, 3.6, .12], [246, 3, .09], [331, 2.2, .07], [447, 1.4, .05]].forEach(([f, len, vol]) => tone(f, len, { vol, type: 'sine' })); hiss(420, .5, { vol: .45 }); hiss(2600, 1.6, { vol: .05, type: 'bandpass' }); [1.4, 2.6].forEach((at, i) => tone(82, 3, { at, vol: .1 / (i + 1), type: 'sine' })); },
    neon: () => { [0, .47, .84].forEach(at => { hiss(3800, .07, { at, vol: .3, type: 'highpass' }); tone(100, .2, { at, vol: .1, type: 'sawtooth' }); }); tone(100, 2, { at: 1.1, vol: .06, type: 'sawtooth' }); [392, 523, 659, 784].forEach((f, i) => tone(f, 1.2, { at: 1.2 + i * .16, vol: .09, type: 'sine' })); },
    good: () => [523, 659, 784].forEach((f, i) => tone(f, .25, { at: i * .08 })), bad: () => [220, 185].forEach((f, i) => tone(f, .3, { at: i * .16, type: 'sawtooth', vol: .15 })),
    jackpot: () => { [659, 784, 988, 1319, 988, 1319, 1568].forEach((f, i) => tone(f, .18, { at: i * .08, vol: .22 })); for (let i = 0; i < 12; i++) tone(2000 + Math.random() * 1200, .07, { at: .6 + i * .07, vol: .07, type: 'sine' }); },
    roll: () => { for (let i = 0; i < 25; i++) hiss(i % 2 ? 260 : 320, .07, { at: i * .042, vol: .12 + (i % 2) * .05 }); }, // vírenie na jednu sekundu, dá sa nadväzovať
  drum: () => { for (let i = 0; i < 16; i++) hiss(300, .06, { at: i * .07, vol: .1 + i * .015 }); }, 
    // víťazná fanfára „ta-dáá“: krátky a dlhý plechový akord, tympan a činel. Dohrá do 1,65 s, hlas začína až potom
    win: () => {
      [196, 262, 330, 392].forEach(f => brass(f, .13, 0, .15)); [131, 262, 392, 523, 659, 784].forEach((f, i) => brass(f, 1.35, .22, i ? .13 : .2));
      tone(98, .2, { to: 62, vol: .4, type: 'sine' }); tone(131, .8, { at: .22, to: 62, vol: .6, type: 'sine' }); hiss(6500, 1.2, { at: .22, vol: .2, type: 'highpass' });
      [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, .4, { at: .62 + i * .09, vol: .06, type: 'sine' }));
    },
  };
  // Zakrádavá nočná hudba: basa po špičkách a sem-tam kvapka
  const BASS = [110, 0, 131, 0, 147, 0, 131, 123, 110, 0, 98, 0, 82, 0, 98, 104];
  // Melódia nad basom: a mol, dve otázky a dve odpovede; keď Nálev hovorí, hudba sa stíši
  const TUNE = [440, 0, 0, 523, 0, 494, 440, 0, 0, 392, 0, 440, 0, 0, 0, 0, 440, 0, 0, 523, 0, 587, 659, 0, 0, 587, 523, 494, 0, 415, 0, 0, 659, 0, 0, 587, 0, 523, 587, 0, 0, 494, 0, 523, 0, 0, 0, 0, 523, 0, 494, 440, 0, 415, 494, 0, 0, 440, 0, 0, 0, 0, 0, 0];
  // Kabaret do párovej terapie: lenivý klavír, kontrabas a metličky, hojdavý rytmus
  let style = '';
  const CHORDS = [[110, 262, 330, 440], [82, 247, 294, 415], [110, 262, 330, 440], [110, 277, 330, 392], [147, 294, 349, 440], [110, 262, 330, 440], [123, 247, 311, 440], [82, 247, 294, 415]];
  const SONG = [0, 659, 622, 659, 0, 523, 440, 0, 0, 587, 554, 587, 0, 494, 415, 0, 0, 659, 622, 659, 880, 0, 784, 659, 0, 0, 554, 659, 784, 0, 659, 0, 0, 698, 659, 698, 0, 587, 440, 0, 0, 659, 0, 523, 0, 440, 523, 0, 622, 0, 659, 622, 0, 494, 440, 0, 415, 0, 494, 0, 587, 494, 415, 0];
  function show2() {
    band.gain.setTargetAtTime(ac.currentTime < talkEnd ? .35 : 1, ac.currentTime, .15);
    if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .5) {
      const at = next - ac.currentTime, c = CHORDS[(step >> 3) % 8], k = step % 8, m = SONG[step % 64], pace = tense ? .78 : 1;
      if (k === 0 || k === 4) tone(k ? c[0] * 1.5 : c[0], .34, { at, vol: .34, bus: band });
      if (k === 2 || k === 6) { for (const f of c.slice(1)) tone(f, .16, { at, vol: .07, bus: band }); hiss(5200, .13, { at, vol: .09, type: 'highpass' }); }
      if (k % 2) hiss(7000, .05, { at, vol: .04, type: 'highpass' });
      if (m) { tone(m, .34, { at, vol: .15, bus: band }); tone(m * 2, .16, { at, vol: .035, type: 'sine', bus: band }); }
      step++; next += (step % 2 ? .27 : .16) * pace;
    }
  }
  // Bar po polnoci: kráčajúci kontrabas, tiché klávesy, metličky a vibrafón. Vlastná skladba, osem taktov dookola
  const WALK = [73, 87, 110, 131, 98, 123, 147, 175, 131, 165, 196, 165, 110, 139, 165, 196, 147, 131, 110, 87, 98, 147, 123, 98, 131, 98, 82, 98, 110, 98, 82, 69];
  const KEYS = [[175, 220, 262, 330], [175, 247, 330], [165, 196, 247, 294], [196, 277, 330, 466], [175, 220, 262, 330], [175, 247, 330], [165, 196, 247, 294], [196, 277, 330]];
  const VIBES = [0, 0, 0, 440, 0, 523, 659, 0, 0, 587, 0, 0, 494, 0, 0, 0, 0, 0, 392, 0, 494, 587, 0, 659, 0, 0, 0, 0, 554, 0, 659, 784, 698, 0, 0, 659, 0, 523, 440, 0, 0, 0, 494, 0, 587, 0, 659, 0, 784, 0, 0, 659, 0, 0, 587, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  function lounge() {
    band.gain.setTargetAtTime(ac.currentTime < talkEnd ? .35 : 1, ac.currentTime, .15);
    if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .5) {
      const at = next - ac.currentTime, k = step % 8, c = KEYS[(step >> 3) % 8], m = VIBES[step % 64], pace = tense ? .8 : 1;
      if (!(k % 2)) { const f = WALK[(step >> 1) % 32]; tone(f, .5, { at, vol: .3, bus: band }); tone(f * 2, .22, { at, vol: .07, type: 'sine', bus: band }); hiss(k % 4 ? 4200 : 3000, .2, { at, vol: k % 4 ? .07 : .035, type: 'bandpass', bus: band }); }
      else if (k % 4 === 3) hiss(7500, .05, { at, vol: .035, type: 'highpass', bus: band });
      if (k === 1 || k === 6) for (const f of c) { tone(f, k === 1 ? .9 : .5, { at, vol: .045, type: 'sine', bus: band }); tone(f * 2, .25, { at, vol: .012, bus: band }); }
      if (m) { tone(m, 1.1, { at, vol: .12, type: 'sine', bus: band }); tone(m * 4, .25, { at, vol: .02, type: 'sine', bus: band }); }
      step++; next += (step % 2 ? .36 : .22) * pace;
    }
  }
  // Melódie k otázkam (content/melodies.json): noty zahrané na kuchynské nástroje. „E5:1.5“ = nota a počet dôb, „-“ = pomlčka
  let tuneBus = null, tuneTimer;
  const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, pitch = n => 440 * Math.pow(2, (STEP[n[0]] + (n[1] === '#' ? 1 : 0) + 12 * (+n[n.length - 1] + 1) - 69) / 12);
  const soft = (f, len, at, vol, bus, up) => { // tón s vlastným nábehom: fúkaná fľaša a kvapka
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine';
    o.frequency.setValueAtTime(up ? f * .65 : f, t); if (up) o.frequency.exponentialRampToValueAtTime(f, t + .03);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + (up ? .004 : .05)); if (!up) g.gain.setValueAtTime(vol, t + Math.max(.06, len - .06)); g.gain.exponentialRampToValueAtTime(.0008, t + len + (up ? 0 : .12));
    o.connect(g).connect(bus); o.start(t); o.stop(t + len + .15);
  };
  const KITCHEN = {
    pohar: (f, d, at, v, bus) => { tone(f, 1.5, { at, vol: .42 * v, type: 'sine', bus }); tone(f * 2.32, .6, { at, vol: .08 * v, type: 'sine', bus }); tone(f * 4.25, .2, { at, vol: .04 * v, type: 'sine', bus }); },
    hrniec: (f, d, at, v, bus) => { tone(f, 1.1, { at, vol: .4 * v, type: 'sine', bus }); tone(f * 2, .6, { at, vol: .12 * v, type: 'sine', bus }); tone(f * 2.76, .32, { at, vol: .12 * v, type: 'sine', bus }); tone(f * 5.4, .12, { at, vol: .06 * v, type: 'sine', bus }); },
    flasa: (f, d, at, v, bus) => { soft(f, d, at, .24 * v, bus); soft(f * 2, d, at, .045 * v, bus); hiss(f * 2, .12, { at, vol: .16 * v, type: 'bandpass', bus }); hiss(f * 2, d + .1, { at, vol: .04 * v, type: 'bandpass', bus }); },
    kvapka: (f, d, at, v, bus) => { soft(f, .5, at, .42 * v, bus, true); soft(f * 2, .3, at, .09 * v, bus, true); },
  };
  // Hrá dookola s krátkou pauzou, kým ju nevypne melody(null); hudba v pozadí zatiaľ mlčí. Vráti dĺžku v sekundách, 0 = zvuk nejde
  function melody(song, once) {
    clearInterval(tuneTimer);
    if (tuneBus) { const g = tuneBus; tuneBus = null; g.gain.setTargetAtTime(0, ac.currentTime, .12); setTimeout(() => g.disconnect(), 900); }
    if (!song || !ready()) return 0;
    const [beat, ...parts] = song, notes = []; let long = 0;
    for (const [ins, vol, text] of parts) { let t = 0; for (const w of text.split(' ')) { const [n, d] = w.split(':'), len = (d ? +d : 1) * beat; if (n !== '-') notes.push([t, ins, pitch(n), len, vol]); t += len; } long = Math.max(long, t); }
    notes.sort((a, b) => a[0] - b[0]);
    const bus = tuneBus = ac.createGain(); bus.connect(out); let from = ac.currentTime + .45, i = 0; // najprv stíchne hudba v pozadí
    const feed = () => {
      if (!ready()) return;
      if (i >= notes.length) { if (ac.currentTime < from + long + (once ? .8 : .3)) return; if (once) { clearInterval(tuneTimer); if (tuneBus === bus) tuneBus = null; return; } i = 0; from = ac.currentTime + 1; }
      while (i < notes.length && from + notes[i][0] < ac.currentTime + .7) { const [t, ins, f, len, vol] = notes[i++]; KITCHEN[ins](f, len, Math.max(0, from + t - ac.currentTime), vol, bus); }
    };
    tuneTimer = setInterval(feed, 150); feed(); return long + .45;
  }
  function music() {
    if (!ready()) return;
    if (tuneBus) { band.gain.setTargetAtTime(0, ac.currentTime, .08); next = 0; return; }
    if (style === 'kabaret') return show2();
    if (style === 'bar') return lounge();
    band.gain.setTargetAtTime(ac.currentTime < talkEnd ? .35 : 1, ac.currentTime, .15);
    const beat = tense ? .17 : .24;
    if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .4) {
      const at = next - ac.currentTime, f = BASS[step % 16];
      if (f) tone(f, .24, { at, vol: .34, bus: band });
      const m = TUNE[step % 64]; if (m) { tone(m, .5, { at, vol: .15, bus: band }); tone(m * 2, .3, { at, vol: .04, type: 'sine', bus: band }); }
      if (step % 4 === 2) hiss(6000, .04, { at, vol: .08, type: 'highpass' });
      if (step % 16 === 13) tone(1320, .12, { at, vol: .05, type: 'sine', to: 1760, bus: band });
      step++; next += beat;
    }
  }
  // Tichý bzukot kompresora v menu: nízke tóny, pár vyšších pre malé reproduktory TV, trochu šumu a pomalé kolísanie
  let humming = null;
  function hum(on) {
    if (on && !humming && ready()) {
      const g = ac.createGain(), lfo = ac.createOscillator(), depth = ac.createGain(), f = ac.createBiquadFilter(), s = ac.createBufferSource(), sg = ac.createGain(), nodes = [lfo, s];
      g.gain.setValueAtTime(.0001, ac.currentTime); g.gain.linearRampToValueAtTime(.045, ac.currentTime + 2.5);
      for (const [hz, vol] of [[100, .7], [150, .25], [200, .4], [300, .2], [400, .12]]) { const o = ac.createOscillator(), v = ac.createGain(); o.type = 'sine'; o.frequency.value = hz; v.gain.value = vol; o.connect(v).connect(g); nodes.push(o); }
      lfo.frequency.value = .23; depth.gain.value = .01; lfo.connect(depth).connect(g.gain);
      s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 260; sg.gain.value = .5; s.connect(f).connect(sg).connect(g);
      g.connect(out); nodes.forEach(n => n.start()); humming = { g, nodes };
    } else if (!on && humming) {
      const { g, nodes } = humming, t = ac.currentTime; humming = null;
      g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .25); nodes.forEach(n => n.stop(t + 1.5));
    }
  }
  // Hlas Náleva: nahrávky z voice/, každá sa načíta raz; ak chýba, ostane ticho. index.json hovorí, v ktorom spoločnom súbore a kde veta je
  const clips = {};
  let talking = [];
  const hush = () => { say.last = null; talkEnd = 0; for (const s of talking) try { s.stop(); } catch { /* už dohovoril */ } talking = []; };
  // Rozbalená nahrávka zaberá asi 5 až 11 MB, preto v pamäti ostáva len posledných päť súborov. Keď sa niektorá nerozbalí, uvoľní sa pamäť a skúsi sa ešte raz
  // Dlhšie súbory (do 95 s) zaberú viac, preto spolu smú mať najviac 240 sekúnd; dva posledné ostanú vždy
  const KEEP = 5, LONG = 240, sizes = {};
  const trim = () => { const k = Object.keys(clips); let sum = k.reduce((n, x) => n + (sizes[x] || 0), 0); while (k.length > 2 && sum > LONG) { const x = k.shift(); sum -= sizes[x] || 0; delete clips[x]; } };
  const unpack = name => fetch(`voice/${name}.mp3`).then(r => r.ok ? r.arrayBuffer().then(b => ac.decodeAudioData(b)) : null);
  const load = name => {
    const c = clips[name] || unpack(name).catch(() => { for (const k in clips) if (k !== name) delete clips[k]; return unpack(name); }).catch(() => { delete clips[name]; return null; });
    delete clips[name]; clips[name] = c; // naposledy použitá ide na koniec
    const old = Object.keys(clips); old.slice(0, Math.max(0, old.length - KEEP)).forEach(k => delete clips[k]);
    c.then(b => { if (b) { sizes[name] = b.duration; trim(); } });
    return c;
  };
  let packs;
  const clip = async name => {
    packs = packs || fetch('voice/index.json').then(r => r.ok ? r.json() : {}).catch(() => { packs = null; return {}; });
    const [file, from, long] = (await packs)[name] || [name, 0], sound = await load(file);
    return sound && { sound, from, long: long || sound.duration };
  };
  // Prehrá nahrávky za sebou (názov potraviny a potom hlášku). Vráti celkovú dĺžku v sekundách, 0 = nehrá nič
  async function say(...names) {
    if (!engine()) return 0;
    const wanted = say.last = {}, list = (await Promise.all(names.map(clip))).filter(Boolean);
    if (!list.length || say.last !== wanted || !engine()) return 0;
    // Predošlú vetu nechá dohovoriť; dlhú (nad 3 s) utne, tú už hra preskočila. Keď medzitým príde novšia veta alebo ticho, táto sa nepovie
    const left = talkEnd - ac.currentTime; if (left > 0 && left < 3) { await new Promise(r => setTimeout(r, left * 1000 + 60)); if (say.last !== wanted) return 0; }
    hush(); say.last = wanted;
    let at = 0;
    for (const c of list) {
      const g = ac.createGain(), s = ac.createBufferSource(); s.buffer = c.sound; g.gain.value = 1.7;
      s.connect(g).connect(out); s.start(ac.currentTime + at, c.from, c.long); talking.push(s); at += c.long + .1;
    }
    talkEnd = ac.currentTime + at; return at - .1;
  }
  return {
    on: true, hum, say, hush, melody, wake: engine, get live() { return ready(); }, get humming() { return !!humming; },
    play(name) { if (play[name]) play[name](); },
    tune(s) { if (style !== (s || '')) { style = s || ''; step = 0; } },
    music(on, isTense = false) { tense = isTense; clearInterval(timer); if (on) timer = setInterval(music, 150); },
  };
})();
