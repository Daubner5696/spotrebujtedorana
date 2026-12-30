'use strict';
// Papier na kreslenie, spoločný pre TV aj mobil. Kresba má vždy 1000 × 750 bodov, nech je plátno akokoľvek veľké.
const INKS = ['#26221f', '#e2382d', '#f28a1e', '#ffd21f', '#3f9d5a', '#3a7bd5', '#9a55b8', '#8a5a2b'], RUBBER = 'x', PENS = [8, 18, 38];
// box = výrez, ktorý plátno ukazuje: [x, y, šírka, výška]. Mobil tak pri skladačke vidí okraj susedovej časti
function Paper(canvas, box) {
  const x = canvas.getContext('2d'), [bx, by, bw, bh] = box || [0, 0, 1000, 750]; let S = [], wiped = null;
  const mid = (p, i) => [(p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2];
  function part(s, from) {
    const p = s.p, n = p.length;
    x.globalCompositeOperation = s.c === RUBBER ? 'destination-out' : 'source-over';
    x.strokeStyle = x.fillStyle = s.c === RUBBER ? '#000' : s.c; x.lineWidth = s.w; x.lineCap = x.lineJoin = 'round';
    if (n === 2) { x.beginPath(); x.arc(p[0], p[1], s.w / 2, 0, 7); x.fill(); return; }
    x.beginPath();
    for (let i = Math.max(0, from - 4); i + 3 < n; i += 2) {
      const a = i ? mid(p, i - 2) : [p[0], p[1]], b = i + 4 < n ? mid(p, i) : [p[n - 2], p[n - 1]];
      x.moveTo(a[0], a[1]); x.quadraticCurveTo(p[i], p[i + 1], b[0], b[1]);
    }
    x.stroke();
  }
  const all = () => {
    const k = canvas.width / bw, q = canvas.height / bh;
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, canvas.width, canvas.height); x.setTransform(k, 0, 0, q, -bx * k, -by * q); S.forEach(s => part(s, 0));
  };
  return {
    canvas, get strokes() { return S; },
    size(w) { canvas.width = Math.round(w); canvas.height = Math.round(w * bh / bw); all(); },
    set(list) { S = list; wiped = null; all(); },
    begin(c, w, p) { wiped = null; S.push({ c, w, p: p.slice() }); part(S[S.length - 1], 0); },
    move(p) { const s = S[S.length - 1]; if (!s) return; const n = s.p.length; for (const v of p) s.p.push(v); part(s, n); },
    // Krok späť vráti aj omylom zmazaný papier
    undo() { if (!S.length && wiped) { S = wiped; wiped = null; } else S.pop(); all(); },
    clear() { if (S.length) wiped = S; S = []; all(); },
  };
}
