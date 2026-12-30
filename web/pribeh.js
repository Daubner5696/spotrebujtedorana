'use strict';
// Príbeh pred hrou: krátke scény s textom z content/stories.json. Každý režim ho povie raz za zapnutie hry.
// Nahrávky: sk-story_<režim><číslo scény>.mp3. Bez nahrávky je tam len text.
let STORIES = {};
const told = new Set();

/* ---------- Predmety ---------- */
// V 2D majú obrys ako postavičky, v 3D plastelínový povrch. V 3D je z kresby obrázok, aby sa povrch počítal len raz.
const CLAY_SKIN = `<filter id="c" x="-8%" y="-8%" width="116%" height="116%"><feGaussianBlur in="SourceAlpha" stdDeviation="6" result="b"/><feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves="3" seed="7" result="n"/><feColorMatrix in="n" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .5 0 0 0 0" result="m"/><feComposite in="b" in2="m" operator="arithmetic" k2=".85" k3=".5" result="h"/><feDiffuseLighting in="h" surfaceScale="11" diffuseConstant="1.25" lighting-color="#fff6e6" result="l"><feDistantLight azimuth="238" elevation="52"/></feDiffuseLighting><feComposite in="SourceGraphic" in2="l" operator="arithmetic" k1="1" k2=".06" result="x"/><feComposite in="x" in2="SourceAlpha" operator="in"/></filter>`;
const part = (d, fill) => `<path d="${d}" fill="${fill}" ${clay() ? 'filter="url(#c)"' : `stroke="${INK}" stroke-width="6" stroke-linejoin="round"`}/>`;
const mark = (d, color, w = 6) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const box = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${2 * r - w}q${-r} 0 ${-r} ${-r}v${2 * r - h}q0 ${-r} ${r} ${-r}z`;
const oval = (x, y, a, b = a) => `M${x - a} ${y}a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0z`;
function prop(w, h, body) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${clay() ? `<defs>${CLAY_SKIN}</defs>` : ''}${body}</svg>`;
  return clay() ? `<img alt="" src="data:image/svg+xml,${encodeURIComponent(svg)}">` : svg;
}
const PROP = {
  note: () => prop(260, 260, part('M18 26 240 14l8 220-214 14z', '#ffe27a') + mark('M50 74l150-9M54 104l110-6', '#8a6a1c', 9) + part('M88 138h84l-9 78h-66z', '#93a7b0') + mark('M78 134h104M118 122h24M116 156l4 42M144 156l-4 42', '#4a5d67', 9) + part(oval(130, 22, 17), '#e2382d')),
  clock: () => prop(260, 260, part(oval(130, 130, 118), '#c4322a') + part(oval(130, 130, 98), '#fffdf6') + mark('M130 46v14M130 200v14M46 130h14M200 130h14', '#6d7f88', 9) + part('M122 130 126 76h8l4 54z', '#2b3a43')),
  hand: () => prop(260, 260, part('M123 138 127 50h6l4 88z', '#e2382d') + part(oval(130, 130, 13), '#2b3a43')),
  mustard: () => prop(190, 300, part('M56 12h78l8 54H48z', '#fffdf6') + part(box(20, 60, 150, 226, 34), '#e9b11c') + part(box(20, 128, 150, 92, 6), '#fffdf6') + mark('M48 160h94M48 188h62', '#b9861a', 9)),
  bin: () => prop(260, 280, part('M30 58h200l-22 194q-2 16-18 16H70q-16 0-18-16z', '#93a7b0') + mark('M88 96l10 140M130 96v140M172 96l-10 140', '#5c717b', 12) + part(oval(130, 54, 112, 28), '#b9c9cf') + `<ellipse cx="130" cy="54" rx="92" ry="17" fill="#17242b"/>`),
  rope: (w = 1100) => prop(w, 70, part(box(8, 14, w - 16, 42, 20), '#c8924c') + mark(Array.from({ length: Math.floor((w - 60) / 38) }, (_, i) => `M${30 + i * 38} 50l18-32`).join(''), '#8a5724', 7)),
  // Sporák: v linke je zasunutá rúra, hore rozpálená platňa. Hrniec alebo kanvica stoja na nej
  stove: () => prop(660, 460, part(box(150, 2, 360, 24, 10), '#ff5a24') + part(box(176, 6, 308, 9, 4), '#ffc25e') + part(box(4, 20, 652, 38, 10), '#2b3a43') + part(box(14, 56, 632, 440, 10), '#e4ebec') + part(box(34, 72, 592, 66, 14), '#aebdc3') + [90, 200, 460, 570].map((x, i) => part(oval(x, 105, 24), i === 1 ? '#e2382d' : '#2b3a43') + mark(`M${x} 105v-15`, '#fff', 6)).join('') + part(box(286, 86, 88, 38, 8), '#17242b') + part(box(60, 158, 540, 26, 12), '#7d8f97') + part(box(44, 200, 572, 280, 16), '#3b4a53') + `<path d="${box(90, 232, 480, 230, 12)}" fill="#1a262c"/>`),
  oven: () => prop(520, 520, part(box(12, 12, 496, 496, 30), '#5d6e78') + part(oval(90, 74, 26), '#e6eef1') + part(oval(170, 74, 26), '#e6eef1') + part(oval(430, 74, 26), '#e2382d') + mark('M90 74V56M170 74l12-12', INK, 7) + `<path d="${box(50, 130, 420, 330, 22)}" fill="#2a1408"/><path d="${box(70, 150, 380, 296, 16)}" fill="#ff8a1f"/><path d="${box(104, 184, 312, 232, 12)}" fill="#ffc85a"/>` + mark('M74 330h372M74 392h372', '#7a3a10', 8)),
  ovenDoor: lit => prop(420, 330, part(box(8, 8, 404, 314, 22), '#3b4a53') + `<path d="${box(44, 74, 332, 214, 14)}" fill="${lit ? '#ff9a2e' : '#1a262c'}"/>` + (lit ? `<path d="${box(74, 100, 272, 162, 10)}" fill="#ffd36b"/>` : mark('M80 230 180 110M122 250l70-84', '#33464f', 13)) + part(box(60, 26, 300, 24, 11), '#cfdadf')),
  potato: () => { const eye = x => part(oval(x, 152, 29), '#ffffff') + `<circle cx="${x + (150 - x) * .16}" cy="158" r="12" fill="#17242b"/><circle cx="${x + (150 - x) * .16 + 4}" cy="153" r="4" fill="#fff"/>`;
    return prop(300, 300, part('M150 30c74-12 134 40 134 124 0 78-56 128-134 128S12 232 16 152C20 82 76 42 150 30z', '#c98d40') + `<g fill="#8a5524"><circle cx="58" cy="206" r="9"/><circle cx="246" cy="118" r="9"/><circle cx="100" cy="76" r="8"/><circle cx="212" cy="246" r="7"/></g>` + mark('M50 112l22 26-8 22M238 200l-18 18 6 20M196 54l14 18', '#ff6a1a', 11) + eye(112) + eye(190) + part('M70 98l66 30-7 15-64-28z', '#5a3312') + part('M232 98l-66 30 7 15 64-28z', '#5a3312') + `<path d="M106 226q45-42 90 0z" fill="#4a1410" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M120 218q31-20 62 0z" fill="#fff"/>`); },
  jar: fill => prop(220, 300, part(box(18, 50, 184, 238, 40), fill) + part(box(26, 12, 168, 50, 12), '#d5452b') + part('M26 124l168-10 4 100-170 8z', '#fffdf6')),
  honey: () => { const hex = (x, y) => part(`M${x} ${y - 24}l21 12v24l-21 12-21-12v-24z`, '#f7b21c'); return prop(220, 300, part(box(18, 50, 184, 238, 40), '#e58a14') + mark('M44 92q-8 80 0 160', '#ffc765', 13) + part(box(26, 12, 168, 50, 12), '#7a4a22') + part(box(44, 112, 132, 124, 16), '#fff3cf') + hex(89, 156) + hex(133, 156) + hex(111, 194)); },
  sticker: text => prop(250, 130, part('M8 20 238 8l6 104L14 122z', '#fffdf6') + `<text x="125" y="86" text-anchor="middle" font-family="Arial Black,Roboto,Arial,sans-serif" font-weight="900" font-size="${text.length > 6 ? 40 : 54}" ${text.length > 5 ? 'textLength="200" lengthAdjust="spacingAndGlyphs"' : ''} fill="#c22d22">${esc(text)}</text>` + part('M2 6l44-6 4 22-44 8z', '#9fd0d8') + part('M202 104l44-8 4 24-44 6z', '#9fd0d8')),
  bubble: (kind, flip) => { const star = (x, y, k) => part(`M${x} ${y - 30 * k}q${5 * k} ${25 * k} ${30 * k} ${30 * k}q${-25 * k} ${5 * k} ${-30 * k} ${30 * k}q${-5 * k} ${-25 * k} ${-30 * k} ${-30 * k}q${25 * k} ${-5 * k} ${30 * k} ${-30 * k}z`, '#37b6d6');
    const num = (c, k = 0) => `<text x="${130 - k}" y="${kind === '?' ? 128 - k : 121 - k}" text-anchor="middle" font-family="Arial Black,Roboto,Arial,sans-serif" font-weight="900" font-size="${kind === '?' ? 104 : 66}" fill="${c}">${kind === '?' ? '?' : 1}</text>`;
    return prop(260, 220, part(flip ? 'M46 12h168q34 0 34 34v90q0 34-34 34h-16l-8 40-50-40H46q-34 0-34-34V46q0-34 34-34z' : 'M46 12h168q34 0 34 34v90q0 34-34 34H120L70 210l8-40H46q-34 0-34-34V46q0-34 34-34z', '#fffdf6') + (kind === '1' ? part(oval(130, 92, 52), '#f5b921') + num('#8f5a08') : kind === '?' ? num('#c22d22') : star(104, 98, 1.5) + star(184, 66, .8) + star(178, 128, .65))); },
  board: () => prop(320, 130, part(box(8, 78, 304, 44, 18), '#b9793f') + part('M40 60 214 40q14 34-22 38H44z', '#d5dfe3') + part(box(206, 38, 100, 30, 13), '#2b3a43')),
  salt: () => prop(150, 250, part('M30 84h90l18 140q2 18-18 18H30q-20 0-18-18z', '#f4f8f8') + part('M28 84q0-70 47-70t47 70z', '#9fb1b9') + `<g fill="#2b3a43"><circle cx="58" cy="46" r="5"/><circle cx="78" cy="36" r="5"/><circle cx="94" cy="52" r="5"/></g>` + part(box(42, 126, 66, 66, 12), '#37a0b8')),
  lens: () => prop(260, 340, part('M150 196l30-14 64 122q6 20-14 28t-28-10z', '#8a4f26') + `<path fill-rule="evenodd" d="${oval(116, 116, 106)}${oval(116, 116, 82)}" fill="#e0a526" ${clay() ? 'filter="url(#c)"' : `stroke="${INK}" stroke-width="6"`}/><path d="${oval(116, 116, 82)}" fill="#d6f2fa" opacity=".38"/>` + mark('M70 96q10-34 44-40', 'rgba(255,255,255,.9)', 11)),
  mug: () => prop(280, 240, part(oval(124, 212, 118, 23), '#f3efe2') + part(oval(124, 207, 78, 12), '#d8d0bb') + `<path fill-rule="evenodd" d="${oval(216, 122, 46, 46)}${oval(216, 122, 25, 25)}" fill="#d5452b" ${clay() ? 'filter="url(#c)"' : `stroke="${INK}" stroke-width="6"`}/>` + part('M36 62q2 126 44 144 44 12 88 0 42-18 44-144z', '#d5452b') + part('M39 112q85 30 170 0l-5 32q-80 28-160 0z', '#fff3cf') + part(oval(124, 62, 88, 27), '#e9644a') + `<ellipse cx="124" cy="64" rx="73" ry="19" fill="#4a1a10"/><ellipse cx="124" cy="69" rx="66" ry="14" fill="#7a431b"/><path d="M84 70q40-13 80 0-40 9-80 0z" fill="#c98d52"/>`),
  coil: () => prop(170, 110, [84, 62, 40].map((y, i) => part(`M${14 + i * 5} ${y}a${71 - i * 5} 22 0 1 0 ${142 - i * 10} 0a${71 - i * 5} 22 0 1 0 ${i * 10 - 142} 0z`, '#c8924c') + mark(`M${46} ${y + 14}l10-10M${80} ${y + 18}l10-10M${112} ${y + 14}l10-10`, '#8a5724', 6)).join('') + `<ellipse cx="85" cy="38" rx="30" ry="8" fill="#5a3718"/>`),
  // Hrnček do ruky, uško je na strane postavy. Kreslí sa zrkadlovo, lebo otočený obrázok by mal v 3D zlé svetlo
  toast: flip => { const h = flip ? 184 : 56, c = flip ? 92 : 148; return prop(240, 200, `<path fill-rule="evenodd" d="${oval(h, 104, 42, 44)}${oval(h, 104, 22, 24)}" fill="${flip ? '#2f8f9d' : '#d5452b'}" ${clay() ? 'filter="url(#c)"' : `stroke="${INK}" stroke-width="6"`}/>` + part(`M${c - 76} 44q2 120 32 138 44 14 88 0 30-18 32-138z`, flip ? '#2f8f9d' : '#d5452b') + part(`M${c - 73} 88q73 28 146 0l-5 32q-68 26-136 0z`, '#fff3cf') + part(oval(c, 44, 76, 24), flip ? '#4fb0bd' : '#e9644a') + `<ellipse cx="${c}" cy="46" rx="62" ry="16" fill="#4a1a10"/><ellipse cx="${c}" cy="50" rx="55" ry="11" fill="#7a431b"/>`); },
  // Recept rozdelený na štyri kúsky. Kým sa kúsok neodkryje, je pod masťou
  card: () => prop(560, 520, part('M20 26l250-12 270 8 6 476-254 10-268-8z', '#f0dfb4') + mark('M280 40v440M44 262h476', '#cbb27c', 5)),
  clue: n => prop(220, 190, [
    () => part('M66 40q60-22 88 8L104 176q-10 10-18-2z', '#f08a24') + mark('M84 74l28 8M86 112l22 6', '#b85a10', 7) + part('M96 42Q66 24 74 4q22 4 28 22 6-22 28-24 4 26-20 42z', '#5fa03a'),
    () => part('M110 20c50 26 74 54 74 88 0 40-34 66-74 66s-74-26-74-66c0-34 24-62 74-88z', '#c987b4') + mark('M110 34q-44 60-20 128M110 34q44 60 20 128', '#8d4f7c', 7) + mark('M110 22V4', '#7a6a3a', 9),
    () => part('M66 66h88l14 98q2 14-14 14H66q-16 0-14-14z', '#f4f8f8') + part('M64 66q0-54 46-54t46 54z', '#9fb1b9') + '<g fill="#2b3a43"><circle cx="94" cy="42" r="5"/><circle cx="112" cy="32" r="5"/><circle cx="128" cy="44" r="5"/></g>',
    () => part('M22 84h176q-4 86-60 92H82q-56-6-60-92z', '#d5452b') + part(oval(110, 84, 88, 20), '#eec05a') + mark('M78 50q-14-20 0-38M110 50q-14-20 0-38M142 50q-14-20 0-38', '#9a8049', 8)][n]()),
  grease: () => prop(260, 230, part('M40 30q50-26 96-10 64-18 92 24 26 46 4 92-6 62-62 66-48 26-88 2-58 2-66-50-20-70 24-124z', '#b98a35') + mark('M70 66q30-24 62-14', '#dcb768', 12)),
  badge: n => prop(300, 300, part(Array.from({ length: 24 }, (_, i) => { const a = Math.PI * i / 12, q = i % 2 ? 118 : 142; return `${i ? 'L' : 'M'}${(150 + q * Math.cos(a)).toFixed(1)} ${(150 + q * Math.sin(a)).toFixed(1)}`; }).join('') + 'z', '#e2382d') + part(oval(150, 150, 98), '#ffd34d') + `<text x="150" y="${n > 999 ? 176 : 180}" text-anchor="middle" font-family="Arial Black,Roboto,Arial,sans-serif" font-weight="900" font-size="${n > 999 ? 66 : 82}" fill="#7a1f14">${n}</text>`),
  sign: n => prop(260, 260, part(box(10, 10, 240, 240, 46), n > 3 ? '#fffdf6' : '#ffd9cf') + `<text x="130" y="194" text-anchor="middle" font-family="Arial Black,Roboto,Arial,sans-serif" font-weight="900" font-size="182" fill="${n > 3 ? '#17353f' : '#d5301f'}">${n}</text>`),
  // Studená polievka: námraza na okraji téglika a cencúle
  frost: () => prop(420, 230, part('M26 62q14-52 184-52t184 52q6 26-14 34l-12 62-20-52-20 14-16 84-24-88-26 6-18 58-22-62-28 4-16 96-24-94-24-6-16 56-20-66-26-2q-18-20-8-44z', '#d3f0fb') + mark('M80 44q60-18 130-18', '#ffffff', 12)),
  crown: () => prop(220, 150, part('M24 136 10 40l52 38L110 12l48 66 52-38-14 96z', '#ffc928') + part(box(20, 112, 180, 28, 12), '#e9a51c') + part(oval(110, 92, 13), '#e2382d') + part(oval(62, 98, 9), '#37b6d6') + part(oval(158, 98, 9), '#37b6d6')),
  tile: () => prop(240, 240, part(box(5, 5, 230, 230, 16), '#3d7f88')),
  cabinet: () => prop(480, 420, part(box(-40, 0, 560, 46, 8), '#c98a4c') + `<path d="M0 52h480v368H0z" fill="#3f2616"/>` + part(box(10, 62, 460, 120, 12), '#96602f') + part(box(10, 194, 460, 250, 12), '#96602f') + part(oval(240, 122, 17), '#e0b04a')),
  recipe: () => prop(440, 520, part('M24 30l190-14 200 10 8 458-196 18-196-12z', '#f0dfb4') + mark('M74 92h210M74 150h280M74 200h250M74 250h290M74 300h180M74 350h270M74 400h220', '#9a8049', 11) + `<g fill="#b98a35" opacity=".55"><path d="${oval(300, 170, 74, 56)}"/><path d="${oval(150, 320, 92, 62)}"/><path d="${oval(330, 400, 50, 42)}"/></g><path d="${oval(300, 170, 50, 37)}" fill="#d9b566" opacity=".6"/>`),
  pot: () => prop(520, 360, part(box(6, 130, 90, 44, 18), '#4a5a63') + part(box(424, 130, 90, 44, 18), '#4a5a63') + part(box(62, 74, 396, 272, 50), '#d5452b') + part(oval(260, 82, 210, 40), '#eec05a') + `<g fill="#fff3c8" opacity=".8"><circle cx="190" cy="80" r="13"/><circle cx="286" cy="92" r="17"/><circle cx="352" cy="74" r="10"/></g>`),
  hat: () => prop(260, 220, part('M56 132C-6 118 14 34 82 50 96 0 170 2 184 48c68-12 84 74 22 88z', '#fffdf6') + part(box(54, 126, 154, 74, 14), '#eef2f0')),
  kettle: () => prop(480, 368, mark('M122 128C130 26 310 26 322 128', clay() ? '#33434c' : INK, 26) + part('M352 220q52-4 70-84l44 8q-10 130-114 150z', '#c4322a') + part('M78 150q144-62 288 0l24 190q-168 44-336 0z', '#e2483a') + part(oval(222, 128, 74, 18), '#8f1f19') + part(oval(222, 100, 20), '#33434c') + mark('M112 190q-10 60-6 110', '#ff9d8e', 14)),
  cup: () => prop(420, 420, part('M46 70h328l-44 322q-4 16-20 16H110q-16 0-20-16z', '#ffd21f') + part('M66 186h288l-14 100H80z', '#e2382d') + mark('M112 246q22-34 46 0t46 0 46 0 46 0', '#ffe9a8', 13) + part(oval(210, 70, 172, 40), '#f3c667') + mark('M96 72q24-22 48 0t48 0 48 0 48 0 40-4', '#b9791f', 9)),
  spoon: () => prop(110, 420, part(box(42, 100, 26, 306, 12), '#b9c9cf') + part(oval(55, 66, 42, 56), '#cfdde2')),
  butter: () => prop(460, 260, part(oval(230, 206, 222, 44), '#dfeef0') + part(oval(230, 196, 184, 29), '#bcd6db') + part(oval(236, 200, 158, 20), '#ffe27a') + part('M330 104l44-36v90l-44 40z', '#dfa92c') + part('M118 104h212v94H118z', '#ffd34d') + part('M118 104l44-36h212l-44 36z', '#fff1ad') + part('M112 104h222v14q-6 30-22 6-12-12-22 4-14 44-32 4-14-18-28-2-16 26-30 0-12-14-26 2-16 34-34 2-20-10-28-16z', '#ffe98a') + part('M84 116l40-34v78l-22 40H84z', '#dfa92c') + part('M58 116h28v84H58z', '#ffd34d') + part('M58 116l40-34h28l-40 34z', '#fff1ad') + mark('M190 84h110', '#fffbe4', 8)),
  smell: () => `<svg viewBox="0 0 120 200">${mark('M30 190q-26-44 0-88t0-92M84 190q-26-44 0-88t0-92', '#9fce6a', 13)}</svg>`,
  steam: () => `<svg viewBox="0 0 200 200">${mark('M50 190q-26-44 0-88t0-92M100 190q-26-44 0-88t0-92M150 190q-26-44 0-88t0-92', 'rgba(255,255,255,.85)', 14)}</svg>`,
  sun: () => `<svg viewBox="0 0 300 300"><g fill="#ffd21f" opacity=".9"><circle cx="150" cy="150" r="72"/>${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M138 50l12-46 12 46z" transform="rotate(${a} 150 150)"/>`).join('')}</g></svg>`,
};

/* ---------- Scény ---------- */
// x = stred, y = spodok (podlaha je 700), w × h = veľkosť, how = pohyb zo štýlov #story, wait = oneskorenie v sekundách
const FLOOR = 700;
const put = (html, x, w, h, how = '', { y = FLOOR, wait = 0, z = 1, air } = {}) => `<div class="it${air ? ' air' : ''}" style="left:${x - w / 2}px;top:${y - h}px;width:${w}px;height:${h}px;z-index:${z}"><div class="mv ${how}" style="--at:${wait}s;animation-delay:calc(${wait}s*var(--slow,1))">${html}</div></div>`;
// Kreslené postavy vypĺňajú celý obrázok, 3D majú okolo seba voľné miesto, preto sú v 2D menšie
const wide = w => clay() ? w : w * .74;
const figure = (html, x, how, more = {}) => { const w = wide(more.w || 190); return put(html, x, w, w * (clay() ? 1.13 : 1.25), how, more); };
const who = (id, m, x, how, more = {}, fx = []) => figure(look(id, m, fx), x, how, more);
// Zmena nálady: z a do b v čase wait × dĺžka nahrávky + plus sekúnd
// Pleseň sedí priamo na krabici od mlieka a nezakrýva tvár. Súradnice sú v % postavy, zvlášť pre 2D a 3D
const mouldy = html => {
  const blob = (x, y, k) => { const d = `M${x - 11 * k} ${y}q${-2 * k} ${-8 * k} ${6 * k} ${-9 * k}q${7 * k} ${-5 * k} ${12 * k} ${k}q${8 * k} ${2 * k} ${5 * k} ${9 * k}q${k} ${9 * k} ${-8 * k} ${8 * k}q${-8 * k} ${4 * k} ${-11 * k} ${-k}q${-6 * k} ${-k} ${-4 * k} ${-8 * k}z`;
    return `<path d="${d}" fill="url(#mould)" ${clay() ? '' : `stroke="${INK}" stroke-width="1.6"`}/><path d="${d}" fill="none" stroke="#dfeed3" stroke-width="${2.2 * k}" stroke-linecap="round" stroke-dasharray=".1 ${3.4 * k}"/><g fill="#47694c"><circle cx="${x - 3 * k}" cy="${y - k}" r="${2.4 * k}"/><circle cx="${x + 5 * k}" cy="${y + 3 * k}" r="${1.8 * k}"/><circle cx="${x + 4 * k}" cy="${y - 5 * k}" r="${1.3 * k}"/></g>`; };
  return `${html}<svg class="mould3" viewBox="0 0 100 ${clay() ? 113 : 125}"><defs><radialGradient id="mould" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#b9d3a4"/><stop offset=".55" stop-color="#7fa37b"/><stop offset="1" stop-color="#486a50"/></radialGradient></defs>${clay() ? blob(60, 33, .6) + blob(42, 80, .7) + blob(61, 86, .45) : blob(67, 95, .62) + blob(33, 97, .45) + blob(29, 47, .42)}</svg>`; };
// Kde má postava vrch hlavy, v % jej obrázka. Bublina visí na nej, takže špička mieri na hlavu aj vtedy, keď sa postava nakloní
const headOf = id => { if (clay()) return [id === 'klobasa' ? 51 : 50, (HEAD[id] + 71) / 2.99 - 1]; const [x, y, k, rot] = HATS[id], a = rot * Math.PI / 180; return food.hat ? [(x + k * (12 * Math.cos(a) + 46 * Math.sin(a))) / 1.2, (y + k * (12 * Math.sin(a) - 46 * Math.cos(a))) / 1.5 - 1] : [x / 1.2, y / 1.5 - 3]; };
const talkBubble = (id, kind, flip, how, w, wait) => { const [x, y] = headOf(id); return `<div class="says ${how}" style="--at:${wait}s;width:${w}%;left:${x - w * (flip ? .73 : .27)}%;bottom:${100 - y}%;transform-origin:${flip ? 73 : 27}% 96%">${PROP.bubble(kind, flip)}</div>`; };
const swap = (id, a, b, wait, plus = 0, fx = []) => `<div class="swap" style="--at:${wait}s;--plus:${plus}s"><div>${look(id, a, fx)}</div><div>${look(id, b, fx)}</div></div>`;
// Zvuk v danom čase príbehu, n-krát za sebou
const cue = (name, wait, { plus = 0, n = 1, every = .5 } = {}) => Array.from({ length: n }, (_, i) => `<i class="cue" data-s="${name}" style="animation-delay:calc(${wait}s*var(--slow,1) + ${(plus + i * every).toFixed(2)}s)"></i>`).join('');
const puffs = (n, how, x, w, h, opt) => put('<i></i>'.repeat(n), x, w, h, how, { air: 1, ...opt });
// Kuchyňa: obkladačky a linka so zásuvkami. V 3D majú rovnaký plastelínový povrch ako predmety
const bg = html => clay() ? html.slice(html.indexOf('data:'), -2) : 'data:image/svg+xml,' + encodeURIComponent(html);
const kitchen = () => `<div class="wall3" style="background-image:url('${bg(PROP.tile())}')"></div><div class="lamp"></div><div class="cabinet" style="background-image:url('${bg(PROP.cabinet())}')"></div>`;
const clockAt = (x, w, y, how, wait = 0) => put(PROP.clock(), x, w, w, '', { y, z: 1, air: 1 }) + put(PROP.hand(), x, w, w, how, { y, z: 2, air: 1, wait });
// Každá postava má oči inde a v každej nálade trochu inak. Čísla sú zmerané z web/clay/potraviny.webp:
// ľavé oko x, y, pravé oko x, y v % obrázka. Po výmene obrázkov ich treba zmerať znova.
const EYES = {
  avokado: { idle: [43.6, 38.4, 56.1, 38.5], bad: [43.6, 42.7, 56.9, 42.7] },
  syr: { idle: [43.8, 48.9, 56.5, 48.8], bad: [44, 52.1, 56.7, 52.2] },
  vajce: { idle: [42.2, 49.2, 57.8, 49.2], bad: [43.1, 54.7, 57.6, 54.7] },
  redkovka: { idle: [42.4, 53.8, 56, 53.8], bad: [43.2, 58.3, 57, 58.2] },
  mlieko: { idle: [44.4, 48.9, 59.1, 48.9], bad: [44.2, 50.9, 58.4, 50.8] },
  baklazan: { idle: [43.6, 48.6, 57.1, 48.5], bad: [43.7, 51, 56.6, 51] },
  mrkva: { idle: [43.8, 44.2, 55.8, 44.2], bad: [44, 47.4, 55.9, 47.5] },
  klobasa: { idle: [47.6, 36.1, 57.6, 35.5], bad: [48.4, 40.4, 58.5, 40.3] },
};
const eyesOf = (id, m) => { if (clay()) return EYES[id][m] || EYES[id].idle; const y = FOODS[id].face / 1.5; return [38.3, y, 61.7, y]; }; // 2D: podľa face() v art.js
// Postava sa prebudí v tme: najprv svietia a žmurknú len jej vlastné oči (výrez z toho istého obrázka), potom sa okolo nich vynorí celá. next = nálada, do ktorej sa potom prepne.
function rouse(id, m, x, w, wait, { how = '', next, z = 1 } = {}) {
  w = wide(w);
  const [a, b, c, d] = eyesOf(id, m), k = clay() ? 1.13 : 1.25, r = clay() ? (c - a) * .5 : 9.8, hole = (x, y) => `radial-gradient(ellipse ${r}% ${r / k}% at ${x}% ${y}%,#000 ${clay() ? 82 : 97}%,transparent)`, mask = `${hole(a, b)},${hole(c, d)}`;
  const eyes = `<div class="glint" style="-webkit-mask-image:${mask};mask-image:${mask};transform-origin:50% ${b}%;--for:${clay() ? .8 : 1.15}s">${look(id, m)}</div>`;
  return put(next ? `<div class="turn"><div>${look(id, m)}</div><div>${look(id, next)}</div></div>` : look(id, m), x, w, w * k, 'wake ' + how, { wait: clay() ? wait : wait + .35, z }) + (clay() ? '' : put(`<div class="shade">${look(id, m)}</div>`, x, w, w * k, '', { wait: wait - .25, z: z - 1 })) + put(eyes, x, w, w * k, '', { wait: wait - .8, z: z + 1 });
}
const jarman = (pose, x, w, how = 'talk') => put(clay() ? `<div class="nalev" style="--pose:${pose / 3 * 100}%"></div>` : hostArt(), x, w, w * 1.23, how);
// 3D cenovka: plastelínový štítok s dierkou a vytlačeným nápisom
const saleTag = () => clay() ? prop(230, 150, part('M58 14h146q18 0 18 18v86q0 18-18 18H58L10 88q-8-13 0-26z', '#d8352a') + part('M64 27h134q11 0 11 11v74q0 11-11 11H64L24 84q-5-9 0-18z', '#ffc928') + part(oval(44, 75, 11), '#5a2a16') + ['#fff3b0', '#a81f16'].map((c, n) => `<text x="${135 - n}" y="${96 - n * 2.5}" text-anchor="middle" font-family="Arial Black,Roboto,Arial,sans-serif" font-weight="900" font-size="54" textLength="138" lengthAdjust="spacingAndGlyphs" fill="${c}">−50%</text>`).join('')) : `<svg viewBox="0 0 130 130"><g transform="rotate(-10 65 65)"><rect x="6" y="38" width="118" height="54" rx="7" fill="#ffd21f" stroke="#e2382d" stroke-width="6"/><text x="65" y="77" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="35" fill="#e2382d">−50 %</text></g></svg>`;
// Čo padá do koša (stred x, šírka, výška), je vidno len nad jeho predným okrajom. Nižšie je to odrezané, takže nič nevytŕča bokom ani popod dno
const into = (x, w, h, html) => { const y = FLOOR - h * .807, rim = Array.from({ length: 13 }, (_, i) => { const a = Math.PI * i / 12; return `${(x + w * .354 * Math.cos(a)).toFixed(1)}px ${(y + h * .061 * Math.sin(a)).toFixed(1)}px`; }); return `<div class="into" style="clip-path:polygon(-900px -900px,2800px -900px,2800px ${y}px,${rim.join(',')},-900px ${y}px)">${html}</div>`; };
const shelf = (x, w, y = FLOOR) => `<i class="ledge" style="left:${x - w / 2}px;top:${y}px;width:${w}px"></i>`;
const tagText = (text, x, y, w, r) => `<b class="lbl" style="left:${x - w / 2}px;top:${y}px;width:${w}px;transform:rotate(${r}deg);font-size:${fitName(text, w - 24, 44)}px">${esc(text)}</b>`;
// Časové pásmo ako v štýloch: sekundy príbehu × dĺžka nahrávky
const moving = (cls, at, html, more = '') => `<div class="fill ${cls}" style="--at:${at}s;${more}">${html}</div>`;
// n obrázkov po sebe na tom istom mieste, každý vidno len chvíľu. Posledný ostane
const inTurn = (list, from, each) => list.map((h, i) => `<div class="step${i === list.length - 1 ? ' last' : ''}" style="--at:${(from + i * each).toFixed(2)}s;--for:${each}s">${h}</div>`).join('');
const SCENES = {
  noc: [
    // Otvorená chladnička, zhasne sa a zavrú sa tie isté dvere, aké sú v menu
    () => ['', clay() ? '' : put(PROP.jar('#9db84a'), 620, 150, 205) + put(PROP.mustard(), 800, 130, 205) + put(PROP.butter(), 1120, 260, 149), '<div class="doorway"><i></i><i></i></div><div class="nightfall"></div>'],
    // Najprv svietia len oči, potom sa postava vynorí z tmy
    () => ['dusk', put(clay() ? thing('ketchup') : PROP.mustard(), 1010, clay() ? 370 : 165, clay() ? 370 : 260, clay() ? 'wob yellow' : 'wob', { wait: .3, z: 2 }) + rouse('syr', 'idle', 500, 350, 3.4) + rouse('mrkva', 'idle', 1430, 340, 5, { how: 'long', next: 'ok' }) + rouse('vajce', 'bad', 780, 270, 6.9, { how: 'shiver', z: 0 })],
    // Najprv veselí, a keď príde reč na zajtrajšok, dostanú zľavovú nálepku a posmutnejú
    () => ['', ['redkovka', 'mlieko', 'avokado', 'klobasa', 'baklazan'].map((f, i) => { const x = 400 + i * 280, w = clay() ? 330 : 220;
      return put(`<div class="turn"><div>${look(f, 'ok')}</div><div>${look(f, 'bad')}</div></div>`, x, w, w * (clay() ? 1.13 : 1.25), 'plain', { wait: 4.6 + i * .25 }) + (clay() ? put(saleTag(), x + 74, 172, 112, 'stamp tilt', { wait: 4.6 + i * .25, y: FLOOR - 8, z: 3 }) : put(saleTag(), x + 40, 130, 130, 'stamp', { wait: 4.6 + i * .25, y: FLOOR + 6, z: 3 })); }).join('')],
    () => ['morning', shelf(690, 1000, 350) + who('avokado', 'ok', 320, 'cheer', { y: 350, w: 230, wait: .1 }) + who('vajce', 'ok', 560, 'cheer', { y: 350, w: 225, wait: .3 }) + who('mrkva', 'ok', 800, 'cheer', { y: 350, w: 225, wait: .2 }) + who('mlieko', 'bad', 690, 'shiver', { w: 250 })
      // Klobása sa zošmykne z police do koša. Kôš má zadnú a prednú časť, padá sa medzi ne, preto z neho nič netrčí
      + put(PROP.bin(), 1420, 290, 312, 'thud', { wait: 4.4 }) + into(1420, 290, 312, who('klobasa', 'bad', 1060, 'slip', { y: 350, w: 225, wait: 4.4, z: 2 })) + put(`<div class="lip">${PROP.bin()}</div>`, 1420, 290, 312, 'thud', { wait: 4.4, z: 3 }) + put('<i></i>'.repeat(7), 1420, 230, 90, 'dust', { y: 470, wait: 4.4, z: 4 })],
    () => ['', jarman(2, 960, 460) + who('redkovka', 'ok', 340, 'cheer', { w: 280, wait: .3 }) + who('syr', 'ok', 620, 'cheer', { w: 300 }) + who('mrkva', 'ok', 1300, 'cheer', { w: 300, wait: .15 }) + who('baklazan', 'ok', 1580, 'cheer', { w: 280, wait: .45 })],
  ],
  posledny: [
    // Zatvorené dvere chladničky, prilepí sa na ne lístok a ručička sa blíži k polnoci
    () => ['', '', '<div class="doorway still"><i></i><i></i></div><div class="gloom"></div><div class="in">' + put(PROP.note(), 760, 400, 400, 'slap', { y: 610, wait: .5, air: 1, z: 2 }) + cue('thud', .5, { plus: .3 }) + clockAt(1330, 360, 590, 'late', 2.6) + cue('tick', 2.6, { n: 14, every: 1 }) + '</div>'],
    // Jeden po druhom sa nakloní k susedovi, privonia a zosmutnie
    () => ['', ['syr', 'mlieko', 'klobasa', 'vajce', 'redkovka'].map((f, i) => { const at = .4 + i * .85, x = 400 + i * 280;
      return i === 4 ? figure(swap(f, 'idle', 'bad', at - .3, .3), x, 'shiver', { w: 300, wait: at }) : figure(i === 1 ? mouldy(swap(f, 'idle', 'bad', at, .75)) : swap(f, 'idle', 'bad', at, .75), x, 'sniff', { w: 300, wait: at }) + puffs(4, 'whiff', x + 280, 160, 120, { y: 400, wait: at, z: 3 }); }).join('')],
    // Kôš prejde popod postavy, jedna po druhej doň skočí. Posledná ostane a dostane korunu
    () => { const land = x => (x + 450) / 470;
      return ['', put(moving('sway', 0, PROP.bin()), 1290, 290, 312, 'sweep') + ['syr', 'mlieko', 'klobasa', 'vajce'].map((f, i) => { const x = 340 + i * 260, at = +(land(x) - .7).toFixed(2); return figure(i === 1 ? mouldy(look(f, 'bad')) : look(f, 'bad'), x, 'hopin', { w: 290, wait: at, z: 2 }) + cue('toss', at) + cue('thump', at + .66); }).join('') + put(moving('sway', 0, `<div class="lip">${PROP.bin()}</div>`), 1290, 290, 312, 'sweep', { z: 3 })
        + figure(swap('redkovka', 'bad', 'ok', 3.9, 0, ['bare']) + `<div class="hat king" style="--at:3.7s">${PROP.crown()}</div>`, 1620, 'cheer', { w: 310, wait: 4 }) + cue('good', 3.9)]; },
  ],
  police: [
    // Kto práve hovorí, ten sa nakláňa a chváli, druhá polica sa mračí. Potom sa vymenia
    () => { const side = (ids, x, d, wait, kind) => shelf(x, 660, 440) + ids.map((f, i) => figure(`<div class="proud"><div>${look(f, 'bad')}</div><div>${look(f, 'ok')}</div></div>${i === (d > 0 ? 2 : 0) ? talkBubble(f, kind, d < 0, 'speak', clay() ? 84 : 112, wait) : ''}`, x + (i - 1) * 215, 'argue', { y: 440, w: 235, wait: wait + i * .06 })).join('').split('style="--at').join(`style="--d:${d};--at`);
      return ['', side(['mrkva', 'syr', 'klobasa'], 470, 1, .2, '1') + side(['mlieko', 'avokado', 'baklazan'], 1450, -1, 2.4, 'x')]; },
    // Zhora spadne lano, chytia ho a dolu pod ním pristane kôš
    () => ['', shelf(470, 660, 440) + shelf(1450, 660, 440) + [['klobasa', 350], ['mrkva', 585], ['avokado', 1335], ['baklazan', 1570]].map(([f, x], i) => figure(`<div class="fill tugger ${i > 1 ? 'right' : ''}" style="--at:1.3s">${look(f, 'ready')}</div>`, x, '', { y: 440, w: 235 })).join('') + put(`<div class="fill tug" style="--at:1.3s">${PROP.rope(1615)}</div>`, 960, 1400, 61, 'ropein', { y: clay() ? 412 : 426, z: 2, wait: .2, air: 1 }) + cue('thud', .2, { plus: .45 }) + put(PROP.bin(), 960, 270, 290, 'place', { wait: 2.4, z: 3 }) + cue('thump', 2.4, { plus: .4 })],
    // Ľavá strana trhne, lano prejde k nej a pravá strana letí do koša
    () => { const y = clay() ? 412 : 426;
      return ['', shelf(470, 660, 440) + shelf(1450, 660, 440) + put(PROP.coil(), 195, 130, 84, 'coil', { y: 440, wait: 1.3, air: 1 })
        + `<div class="reel">${put(PROP.rope(1615), 960, 1400, 61, 'yank', { y, z: 3, wait: 1.2, air: 1 })}</div>`
        + [['klobasa', 350], ['mrkva', 585]].map(([f, x], i) => figure(moving('heave', 0, `<div class="swap" style="--at:2.5s"><div>${look(f, 'ready')}</div><div>${look(f, 'ok')}</div></div>`), x, 'cheer', { y: 440, w: 235, wait: 2.6 + i * .15 })).join('')
        + put(PROP.bin(), 960, 270, 290, 'gulp', { wait: 2.15 }) + into(960, 270, 290, [['avokado', 1335, 1.3], ['baklazan', 1570, 1.5]].map(([f, x, at]) => figure(moving('heave right', 0, swap(f, 'ready', 'bad', at)), x, 'dragged', { y: 440, w: 235, wait: at, z: 2 }).replace('style="--at', `style="--go:${960 - x}px;--at`) + cue('thump', at + .95)).join('')) + put(`<div class="lip">${PROP.bin()}</div>`, 960, 270, 290, 'gulp', { wait: 2.15, z: 3 }) + cue('whoosh', 1.25) + cue('good', 2.6)]; },
  ],
  zemiak: [
    // Polnoc, cinknutie, v rúre sa samo rozsvieti
    () => ['kit midnight', kitchen() + clockAt(430, 270, 420, 'late soon', .1) + put(PROP.oven(), 1000, 580, 580, 'ding', { wait: 1.6 }) + put(`<div class="swap" style="--at:1.6s"><div>${PROP.ovenDoor()}</div><div>${PROP.ovenDoor(1)}</div></div>`, 1000, 468, 368, 'ding', { y: 633, wait: 1.6, z: 2, air: 1 }) + put('<i class="heat"></i>', 1000, 1200, 860, 'lit', { y: 850, z: 0, wait: 1.6, air: 1 }) + cue('bell', 1.6) + figure(swap('vajce', 'idle', 'bad', 1.6, .15), 1550, 'startle', { w: 290, wait: 1.6 })],
    // Dvierka sa sklopia a zemiak vyskočí, dokotúľa sa a začne tikať
    () => ['kit midnight', kitchen() + put(PROP.oven(), 600, 580, 580) + put(PROP.ovenDoor(1), 600, 468, 368, 'flap', { y: 633, wait: .4, z: 2, air: 1 }) + cue('slam', .4, { plus: .5 }) + put('<i class="heat"></i>', 600, 1200, 860, 'glow', { y: 850, z: 0, air: 1 }) + put(`<div class="fill tumble"><div class="fill tickhot">${PROP.potato()}</div></div>`, 1210, 330, 330, 'rollout', { z: 4, wait: 1.5 }) + cue('boing', 1.5) + cue('tick', 1.5, { plus: 1.9, n: 20 }) + puffs(4, 'vapour', 1210, 260, 120, { y: 400, wait: 3.4, z: 3 }) + figure(swap('avokado', 'idle', 'bad', 1.9), 1640, 'startle', { w: 290, wait: 1.9 })],
    // Zemiak letí z hlavy na hlavu, pri poslednom nafúkne a buchne
    () => ['kit midnight', kitchen() + [['klobasa', 360], ['syr', 760], ['redkovka', 1160]].map(([f, x], i) => figure(swap(f, 'ok', 'bad', 3.75), x, 'cheer', { w: 300, wait: i * .2 })).join('') + figure(`<div class="swap" style="--at:3.75s"><div>${look('avokado', 'ok')}</div><div class="soot">${look('avokado', 'bad')}</div></div>`, 1560, 'cheer', { w: 300, wait: .1 })
      + put(moving('lob', .2, moving('spin', .2, PROP.potato())), 360, 170, 170, 'relay', { y: clay() ? 420 : 410, z: 4, wait: .2, air: 1 }) + [.2, .95, 1.55, 2.05, 2.55].map(at => cue('toss', at)).join('') + cue('tick', .2, { n: 12, every: .3 })
      + put('<i></i>', 1560, 620, 620, 'blast', { y: 650, z: 5, wait: 3.62, air: 1 }) + put('<i></i>'.repeat(8), 1560, 60, 60, 'bits', { y: 365, z: 5, wait: 3.7, air: 1 }) + puffs(5, 'vapour smoke', 1560, 240, 120, { y: 400, z: 4, wait: 3.9 }) + cue('boom', 3.7)],
  ],
  klamar: [
    // Na horčicu sa prilepí MED, na med sa prilepí LEPIDLO
    s => ['', put(clay() ? thing('ketchup') : PROP.mustard(), 760, clay() ? 450 : 265, clay() ? 450 : 420, clay() ? 'yellow' : '') + put(PROP.sticker(s.labels[0]), 760, 250, 130, 'stamp', { y: clay() ? 600 : 575, wait: 2.3, z: 2, air: 1 }) + cue('thud', 2.3, { plus: .3 }) + put(PROP.honey(), 1160, 300, 409) + put(PROP.sticker(s.labels[1]), 1160, 290, 151, 'stamp', { y: 618, wait: 4.6, z: 2, air: 1 }) + cue('thud', 4.6, { plus: .3 }) + figure(swap('avokado', 'idle', 'think', 2.3, .5), 400, 'lean', { w: 300 }) + figure(swap('mrkva', 'idle', 'think', 4.6, .5), 1520, 'lean back', { w: 300 })],
    () => ['', jarman(0, 960, 450, 'laugh') + [['syr', 620, .5], ['mlieko', 340, 1.2], ['klobasa', 1300, .9], ['vajce', 1580, 1.6]].map(([f, x, at], i) => figure(swap(f, 'idle', 'think', at) + talkBubble(f, '?', i > 1, 'popin', clay() ? 48 : 66, at), x, i < 2 ? 'lean' : 'lean back', { w: 280 }) + cue('pop', at)).join('')],
    // Každý si prilepí falošnú etiketu a mrkva im to uverí
    s => ['', [['syr', 380, .5], ['klobasa', 780, 1.4], ['vajce', 1180, 2.3]].map(([f, x, at], i) => figure(swap(f, 'idle', 'ready', at, .4) + `<div class="glued" style="--at:${at}s">${PROP.sticker(s.labels[i + 2])}</div>`, x, i % 2 ? 'lean back' : 'lean', { w: 350 }) + cue('thud', at, { plus: .3 })).join('') + figure(swap('mrkva', 'think', 'ok', 3.6), 1590, 'cheer', { w: 330, wait: 3.6 }) + cue('lie', 3.6)],
  ],
  napovedy: [
    // Recept sa vysunie spoza linky a lupa po ňom chodí kúsok po kúsku
    () => ['kit', kitchen() + `<div class="behind">${put(PROP.recipe(), 960, 440, 520, 'peek', { y: 712, wait: .4, air: 1 })}</div>` + cue('whoosh', .4) + put(PROP.lens(), 960, 200, 262, 'scan', { y: 560, wait: 3, z: 3, air: 1 }) + figure(swap('redkovka', 'idle', 'ok', .4, .8), 470, 'lean', { w: 300 }) + figure(swap('baklazan', 'idle', 'think', 3), 1450, 'lean back', { w: 300 })],
    // Kto uhádne, tomu padne na hlavu kuchárska čiapka
    () => ['kit', kitchen() + put(PROP.stove(), 900, 660, 460, '', { y: 1130, air: 1 }) + put('<i class="heat"></i>', 900, 560, 150, 'glow', { y: 745, air: 1 }) + put(PROP.pot(), 900, 500, 346, 'simmer', { y: 684, air: 1 }) + puffs(5, 'vapour', 900, 340, 120, { y: 365, z: 2 }) + who('syr', 'think', 330, 'lean', { w: 290 }) + who('mrkva', 'think', 1590, 'lean back', { w: 290 }) + figure(swap('vajce', 'idle', 'ok', 1.9, 0, ['bare']) + `<div class="hat" style="--at:2.5s">${PROP.hat()}</div>`, 1310, 'cheer', { w: 310, wait: 3.2, z: 3 }) + cue('pop', 2.5, { plus: .45 }) + cue('good', 2.5, { plus: .6 })],
    // Kúsky receptu sa odkrývajú po jednom a s každým klesá počet bodov
    () => { const pts = ((MODES.find(m => m.id === 'napovedy') || {}).hints || {}).points || [1000, 750, 500, 250], at = i => +(.5 + i * 1.15).toFixed(2), q = [[-132, 382], [138, 382], [-132, 632], [138, 632]];
      return ['kit', kitchen() + put(PROP.card(), 830, 600, 557, '', { y: 712, air: 1 }) + q.map(([x, y], i) => put(PROP.clue(i), 830 + x, 205, 177, '', { y, z: 2, air: 1 }) + put(PROP.grease(), 830 + x, 262, 232, 'wipe', { y: y + 24, z: 3, wait: at(i), air: 1 }) + cue('pop', at(i))).join('')
        + put(inTurn(pts.map(PROP.badge), at(0), 1.15), 1360, 330, 330, '', { y: 470, z: 2, air: 1 }) + figure(swap('vajce', 'think', 'ok', 1.2), 340, 'cheer', { w: 310, wait: 1.2 }) + who('baklazan', 'think', 1640, 'lean back', { w: 310 })]; },
  ],
  blesk: [
    // Kanvica píska, doska s nožom aj soľnička odletia
    () => ['kit', kitchen() + put(PROP.stove(), 940, 660, 460, '', { y: 1130, air: 1 }) + put('<i class="heat"></i>', 940, 560, 150, 'glow', { y: 745, air: 1 }) + put(PROP.kettle(), 940, 500, 383, 'boil', { y: 678, air: 1 }) + puffs(5, 'jet', 1155, 90, 90, { y: 490, z: 2 }) + cue('whistle', .1) + put(PROP.board(), 540, 270, 110, 'fling', { wait: 1.7, z: 0 }).replace('--at', '--d:-1;--at') + cue('whoosh', 1.7) + figure(swap('klobasa', 'bad', 'ok', 1.7, .3), 270, 'cheer', { w: 300, wait: 2 }) + put(PROP.salt(), 1370, 130, 217, 'fling', { wait: 3.4, z: 0 }).replace('--at', '--d:1;--at') + cue('whoosh', 3.4) + figure(swap('avokado', 'bad', 'ok', 3.4, .3), 1630, 'cheer', { w: 300, wait: 3.7 })],
    // Zaliať, zamiešať, odpovedať
    () => ['kit', kitchen() + put('<i></i>', 890, 26, 175, 'stream', { y: 438, z: 2, wait: .1, air: 1 }) + put(PROP.kettle(), 759, 320, 245, 'pour', { y: 419, z: 3, wait: .1, air: 1 }) + cue('water', .1, { plus: 1.1 }) + put(PROP.cup(), 960, 350, 350, '') + `<div class="behind" style="--cut:424px">${put(`<div class="fill stir">${PROP.spoon()}</div>`, 990, 90, 344, 'dip', { y: 520, wait: 1.9, air: 1 })}</div>` + cue('clink', 1.9, { plus: .8, n: 5, every: .6 }) + puffs(4, 'vapour', 930, 240, 120, { y: 390, z: 1, wait: 1.6 }) + who('mrkva', 'ready', 380, 'dash', { w: 300, wait: 2.8 }) + who('vajce', 'ready', 1540, 'dash', { w: 290, wait: 3 })],
    // Osem sekúnd zrýchlene, potom je polievka studená
    () => ['kit', kitchen() + put(PROP.cup(), 960, 330, 330, '') + `<div class="cooling">${puffs(4, 'vapour', 960, 240, 120, { y: 400, z: 1 })}</div>` + put(PROP.frost(), 960, 336, 184, 'freeze', { y: 545, z: 3, wait: 4.2, air: 1 }) + cue('ice', 4.2)
      + put(inTurn([8, 7, 6, 5, 4, 3, 2, 1, 0].map(PROP.sign), .2, .5), 1330, 230, 230, '', { y: 330, z: 2, air: 1 }) + cue('tick', .2, { n: 8, every: .5 }) + figure(swap('klobasa', 'ready', 'bad', 4.2), 430, 'dash', { w: 310 }) + figure(swap('syr', 'ready', 'bad', 4.2), 1560, 'dash', { w: 310, wait: .2 })],
  ],
  pohoda: [
    () => [clay() ? 'morning' : 'warm', put(PROP.butter(), 560, 480, 271, 'melt', { z: 2 }) + who('syr', 'ok', 1080, 'calm', { w: 350 }) + puffs(3, 'vapour gold', 1080, 170, 100, { y: 340, z: 2, wait: 3.4 }) + who('mlieko', 'ok', 1480, 'calm', { w: 310, wait: .8 })],
    () => [clay() ? 'morning' : 'warm', clockAt(960, 300, 420, 'lazy') + put(PROP.mug(), 975, 250, 214) + puffs(3, 'vapour', 950, 130, 90, { y: 510, z: 2 }) + [['avokado', 350], ['vajce', 640], ['redkovka', 1290], ['baklazan', 1580]].map(([f, x], i) => who(f, 'ok', x, 'calm', { w: 300, wait: i * .5 })).join('')],
    // Dvaja si štrngnú hrnčekmi, ostatní sa pohupujú
    () => { const mate = (f, x, flip) => figure(look(f, 'ok') + `<div class="held${flip ? ' flip' : ''}" style="--hx:${clay() ? 76 : 88}%;--hy:${clay() ? 41 : 51}%">${PROP.toast(flip)}</div>`, x, 'toast', { w: 400, z: 2 }).replace('style="--at', `style="--d:${flip ? -1 : 1};--at`);
      return [clay() ? 'morning' : 'warm', mate('avokado', clay() ? 682 : 705, false) + mate('vajce', clay() ? 1238 : 1215, true) + cue('clink', .95) + cue('clink', 3.35) + put('<i></i>'.repeat(6), 960, 60, 60, 'drops', { y: 560, z: 4, wait: .95, air: 1 }) + who('mrkva', 'ok', 290, 'calm', { w: 310 }) + who('redkovka', 'ok', 1630, 'calm', { w: 310, wait: .6 })]; },
  ],
};

// Tieň na zemi nemajú veci, ktoré letia, padajú alebo ležia v niečom inom, ani postavy, ktoré v tme ešte nevidno
const noShade = page => { const what = '.nalev, .glint, .place, .fling, .rollout, .cue, .sweep, .hopin, .dragged, .stamp, .lip, .shade, .dust, .slip' + (page.classList.contains('dusk') ? ', .wake' : ''); for (const x of page.querySelectorAll('.it')) if (x.querySelector(what)) x.classList.add('noshade'); };

// Vráti true, keď príbeh naozaj zaznel. Ľubovoľné tlačidlo alebo klik preskočí celý príbeh, Späť je pauza.
async function story(id) {
  const all3 = L(STORIES) || {}, lines = all3[id], scenes = SCENES[id];
  if (!lines || !scenes || told.has(id)) return false;
  told.add(id); each(() => wait('w_tv', ''));
  const el = $('#story'); hurried = false; $('#skip').textContent = T('skipintro');
  try {
    for (let i = 0; i < lines.length; i++) {
      const [cls, html, over = ''] = scenes[i](all3), page = document.createElement('div'); page.className = 'scene ' + cls;
      page.innerHTML = `<div class="in">${html}</div>${over}<p>${esc(lines[i])}</p>`; noShade(page);
      await Promise.all([...page.querySelectorAll('img')].map(x => x.decode().catch(() => 0)));
      page.addEventListener('animationstart', e => { if (e.target.dataset.s && !hurried) Sfx.play(e.target.dataset.s); if (e.target.matches('.lip, .thud') && e.target.firstElementChild.matches('.lip')) Sfx.play('thump'); if (e.animationName === 'closing') setTimeout(() => { if (page.isConnected && !hurried) Sfx.play('shut'); }, 1150 / speed); });
      const old = el.lastElementChild; el.append(page); el.classList.add('on'); $('#skip').classList.add('on');
      // Tie isté postavy na inom mieste by sa pri prelínaní zdvojili, preto staré najprv zmiznú. Lano v Policiach nadväzuje presne, tam sa len prelína
      const clean = old && id !== 'noc' && !(id === 'police' && i === 2);
      if (clean) for (const x of old.querySelectorAll('.it')) x.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260 / speed, easing: 'ease-in-out', fill: 'forwards' });
      const fade = page.animate([{ opacity: 0 }, { opacity: 1 }], { duration: (clean ? 420 : 600) / speed, delay: clean ? 200 / speed : 0, easing: 'ease-in-out', fill: 'backwards' });
      if (old) fade.onfinish = () => old.remove();
      const spoken = await sayLine(`story_${id}${i}`);
      const read = Math.max(i ? 5600 : 0, 1800 + lines[i].length * 55); // najkratšie vety nechajú scéne čas dohrať
      if (spoken) page.style.setProperty('--slow', Math.max(1, spoken / read).toFixed(2)); // pohyby idú podľa dĺžky nahrávky, pri krátkej vete sa nezrýchlia
      setClock(Math.max(read, spoken ? spoken + 500 : 0), false); await run(() => hurried);
      if (hurried) break;
    }
  } finally { hurried = null; Sfx.hush(); $('#skip').classList.remove('on'); closeStory(); }
  return true;
}
function closeStory() {
  const el = $('#story'); if (!el.classList.contains('on')) return;
  el.classList.remove('on'); el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450 / speed, easing: 'ease-in-out' }).onfinish = () => { if (!el.classList.contains('on')) el.innerHTML = ''; };
}
