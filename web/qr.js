// Malý generátor QR kódu (verzie 1–5, úroveň L, bajtový režim), funguje bez internetu.
function qrMatrix(text) {
  const bytes = [...new TextEncoder().encode(text)];
  const spec = [[19, 7], [34, 10], [55, 15], [80, 20], [108, 26]];
  const v = spec.findIndex(([data]) => bytes.length + 2 <= data);
  if (v < 0) throw new Error('Text je pre QR kód príliš dlhý');
  const [dataLen, eccLen] = spec[v], size = 21 + 4 * v;

  // Dáta: režim 0100, dĺžka, bajty, výplň
  let bits = '0100' + bytes.length.toString(2).padStart(8, '0') +
    bytes.map(b => b.toString(2).padStart(8, '0')).join('') + '0000';
  const data = bits.match(/.{8}/g).map(b => parseInt(b, 2));
  for (let pad = 0xec; data.length < dataLen; pad ^= 0xec ^ 0x11) data.push(pad);

  // Reedov–Solomonov zabezpečovací kód
  const mul = (a, b) => {
    let r = 0;
    for (let i = 7; i >= 0; i--) { r = (r << 1) ^ ((r >> 7) * 0x11d); r ^= ((b >> i) & 1) * a; }
    return r;
  };
  let gen = [1], root = 1;
  for (let i = 0; i < eccLen; i++) {
    const next = [...gen, 0];
    gen.forEach((g, j) => { next[j + 1] ^= mul(g, root); });
    gen = next; root = mul(root, 2);
  }
  const rem = [...data, ...Array(eccLen).fill(0)];
  for (let i = 0; i < dataLen; i++) {
    const f = rem[i];
    if (f) gen.forEach((g, j) => { rem[i + j] ^= mul(g, f); });
  }
  const stream = [...data, ...rem.slice(dataLen)];

  // Pevné vzory
  const m = Array.from({ length: size }, () => Array(size).fill(null));
  const set = (x, y, on) => { if (x >= 0 && y >= 0 && x < size && y < size) m[y][x] = !!on; };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]])
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      set(cx + dx, cy + dy, d !== 2 && d !== 4);
    }
  if (v > 0) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++)
    set(size - 7 + dx, size - 7 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  const format = 0x77c4, bit = i => (format >> i) & 1; // úroveň L, maska 0
  for (let i = 0; i <= 5; i++) set(8, i, bit(i));
  set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
  set(8, size - 8, 1);

  // Dáta cik-cak s maskou 0
  let n = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let k = 0; k < size; k++) for (let j = 0; j < 2; j++) {
      const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - k : k;
      if (m[y][x] !== null) continue;
      const b = n < stream.length * 8 ? (stream[n >> 3] >> (7 - (n & 7))) & 1 : 0;
      n++;
      m[y][x] = !!(b ^ ((x + y) % 2 === 0));
    }
  }
  return m;
}

function qrSvg(text) {
  const m = qrMatrix(text), s = m.length + 8;
  const path = m.map((row, y) => row.map((on, x) => on ? `M${x + 4} ${y + 4}h1v1h-1z` : '').join('')).join('');
  return `<svg viewBox="0 0 ${s} ${s}" shape-rendering="crispEdges" role="img" aria-label="QR kód na pripojenie"><path fill="#fff" d="M0 0h${s}v${s}H0z"/><path d="${path}"/></svg>`;
}
