'use strict';
/* Kuchynská bitka, prvá minihra Šťuchanica. Poradie v súbore: nápisy a hlasy, 2D pozadia, 3D vzhľad, hra. */
const $ = s => document.querySelector(s), stage = $('#stage'), HOME = parent.BITKA, T = HOME.T;
// Nápisy na obaloch v pozadí
const LABELS = { en: { 'DŽEM': 'JAM', 'MLIEKO': 'MILK', 'KEČUP': 'KETCHUP', 'MED': 'HONEY', 'PAPRIKA': 'PAPRIKA', 'KORENIE': 'PEPPER', 'KURKUMA': 'CURRY', 'OLEJ': 'OIL', 'HRÁŠOK': 'PEAS', 'JAHODA': 'BERRY', 'RYBIE': 'FISH', 'PRSTY': 'STICKS' }, uk: { 'DŽEM': 'ДЖЕМ', 'MLIEKO': 'МОЛОКО', 'KEČUP': 'КЕТЧУП', 'MED': 'МЕД', 'PAPRIKA': 'ПАПРИКА', 'KORENIE': 'ПЕРЕЦЬ', 'KURKUMA': 'КАРІ', 'OLEJ': 'ОЛІЯ', 'HRÁŠOK': 'ГОРОХ', 'JAHODA': 'ЯГОДА', 'RYBIE': 'РИБНІ', 'PRSTY': 'ПАЛИЧКИ' } };
const word_ = w => (LABELS[HOME.lang] || {})[w] || w;
// Kde je v súbore voice/bitka.mp3 ktorý jazyk (bajty) a v ňom ktorá veta (začiatok a dĺžka v sekundách)
const VOICES = {
  sk: { from: 0, to: 682463, map: {"fall0":[0.27,2.74],"fall1":[3.24,3.46],"fall2":[6.93,3.93],"fall3":[11.09,4.21],"fall4":[15.53,3.04],"fall5":[18.8,3.39],"badfrost":[22.42,3.95],"badraisin":[26.6,3.21],"bad0":[30.04,3.79],"frost":[34.06,3.33],"blizzard":[37.62,2.97],"pepper":[40.82,2.39],"shrink":[43.44,3.37],"sway":[47.04,3.29],"chili":[50.56,3.67],"start0":[54.46,4.41],"start1":[59.1,3.21],"start2":[62.54,3.23],"late":[66.0,3.35],"win0":[69.58,3.87],"win1":[73.68,2.69],"champ0":[76.6,4.57],"champ1":[81.4,3.94]} },
  en: { from: 682463, to: 1342046, map: {"fall0":[0.27,2.98],"fall1":[3.5,3.61],"fall2":[7.36,3.71],"fall3":[11.32,2.83],"fall4":[14.4,3.71],"fall5":[18.36,3.63],"badfrost":[22.24,3.77],"badraisin":[26.26,3.99],"bad0":[30.5,3.19],"frost":[33.94,3.23],"blizzard":[37.42,2.63],"pepper":[40.3,2.05],"shrink":[42.6,3.21],"sway":[46.06,3.17],"chili":[49.48,2.51],"start0":[52.24,4.09],"start1":[56.58,2.71],"start2":[59.54,3.41],"late":[63.2,3.73],"win0":[67.18,3.83],"win1":[71.26,2.59],"champ0":[74.1,4.37],"champ1":[78.72,3.62]} },
  uk: { from: 1342046, to: 1974797, map: {"fall0":[0.27,2.58],"fall1":[3.1,3.41],"fall2":[6.76,2.99],"fall3":[10.0,3.05],"fall4":[13.3,2.53],"fall5":[16.08,2.83],"badfrost":[19.16,3.19],"badraisin":[22.6,3.27],"bad0":[26.12,3.71],"frost":[30.08,4.51],"blizzard":[34.84,2.25],"pepper":[37.34,3.03],"shrink":[40.62,2.99],"sway":[43.86,3.61],"chili":[47.72,2.83],"start0":[50.8,3.99],"start1":[55.04,3.47],"start2":[58.76,2.55],"late":[61.56,3.09],"win0":[64.9,3.29],"win1":[68.44,2.77],"champ0":[71.46,3.85],"champ1":[75.56,3.43]} } };

/* Prostredie Šťuchanice: tri arény. Každá má pozadie, podstavec, tácku a prednú časť, za ktorú sa padá. */
const CX = 960, CY = 645, RX = 690, RY = 256;
const lin = (id, stops, x2, y2) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2 === undefined ? 0 : x2}" y2="${y2 === undefined ? 1 : y2}">${stops.map(s => `<stop offset="${s[0]}" stop-color="${s[1]}"${s[2] === undefined ? '' : ` stop-opacity="${s[2]}"`}/>`).join('')}</linearGradient>`;
const rad = (id, stops) => `<radialGradient id="${id}">${stops.map(s => `<stop offset="${s[0]}" stop-color="${s[1]}"${s[2] === undefined ? '' : ` stop-opacity="${s[2]}"`}/>`).join('')}</radialGradient>`;
const SHADE = lin('sh', [[0, '#fff', .45], [.28, '#fff', .05], [.62, '#000', 0], [1, '#0b2230', .38]], 1, 0);
// Vec na polici: tvar, naň lesk a tieň, aby vyzeral okrúhlo. x = stred, spodok stojí na polici
const vec = (x, y, d, color, more) => `<g transform="translate(${x} ${y})"><ellipse cx="6" cy="0" rx="70" ry="9" fill="#0b2230" opacity=".2"/><path d="${d}" fill="${color}"/>${more || ''}<path d="${d}" fill="url(#sh)"/></g>`;
const jar = (x, y, w, h, c, lid, more) => vec(x, y, `M${-w} -${h - 26}q0-20 20-20h${2 * w - 40}q20 0 20 20V-14q0 14-14 14H${-w + 14}q-14 0-14-14z`, c, `<rect x="${-w + 6}" y="${-h - 6}" width="${2 * w - 12}" height="34" rx="7" fill="${lid}"/><rect x="${-w + 6}" y="${-h + 14}" width="${2 * w - 12}" height="8" fill="#0b2230" opacity=".22"/>${more || ''}`);
const label = (w, y, h, t, c) => `<rect x="${-w}" y="${y}" width="${2 * w}" height="${h}" fill="#fffdf6"/><text x="0" y="${y + h * .7}" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="${h * .55}" fill="${c}">${t}</text>`;
const bottle = (x, y, c, cap, more) => vec(x, y, 'M-20-236h40v50q0 16 18 30 14 12 14 34V-14q0 14-14 14h-76q-14 0-14-14v-108q0-22 14-34 18-14 18-30z', c, `<rect x="-25" y="-250" width="50" height="30" rx="6" fill="${cap}"/>${more || ''}`);
const box = (x, y, w, h, c, more) => vec(x, y, `M${-w} -${h}h${2 * w}V0H${-w}z`, c, `<path d="M${-w} -${h}l16-18h${2 * w}l-16 18z" fill="#fff" opacity=".45"/>${more || ''}`);

const fridgeBack = () => `<defs>${SHADE}${lin('w', [[0, '#f3fafb'], [.55, '#c6dee6'], [1, '#8fb3c1']])}${lin('sL', [[0, '#7fa5b4'], [1, '#c3dce4']], 1, 0)}${lin('sR', [[0, '#c3dce4'], [1, '#7fa5b4']], 1, 0)}${rad('l', [[0, '#fffdf0'], [.35, '#fff6cf', .75], [1, '#fff6cf', 0]])}${lin('gl', [[0, '#ffffff', .95], [1, '#bfe0ea', .7]])}</defs>
  <rect width="1920" height="1080" fill="url(#w)"/><path d="M0 0h150v880L0 1080z" fill="url(#sL)"/><path d="M1920 0h-150v880l150 200z" fill="url(#sR)"/><g stroke="#fff" stroke-opacity=".5" stroke-width="4">${[0, 1, 2, 3, 4, 5, 6].map(i => `<path d="M${270 + i * 230} 0v900"/>`).join('')}</g><g stroke="#5d8697" stroke-opacity=".18" stroke-width="4">${[0, 1, 2, 3, 4, 5, 6].map(i => `<path d="M${275 + i * 230} 0v900"/>`).join('')}</g>
  <g>${jar(255, 392, 62, 190, '#c8324a', '#f1e6d2', label(56, -120, 60, word_('DŽEM'), '#c8324a').replace(/font-size="[\d.]+"/, 'font-size="31"'))}${bottle(405, 392, '#fdfdfb', '#3b7fd9', label(52, -96, 54, word_('MLIEKO'), '#3b7fd9').replace(/font-size="[\d.]+"/, 'font-size="22"'))}${vec(560, 392, 'M-84-10V-66L70-136q26 24 26 66v60z', '#f7c22e', '<circle cx="-36" cy="-36" r="13" fill="#d99a10"/><circle cx="30" cy="-52" r="17" fill="#d99a10"/><circle cx="62" cy="-22" r="9" fill="#d99a10"/>')}${vec(790, 392, 'M-128-54h256l-16 54h-224z', '#b9a98e', [-96, -48, 0, 48, 96].map(e => `<ellipse cx="${e}" cy="-62" rx="24" ry="30" fill="${e % 96 ? '#fbead2' : '#e8c49c'}"/>`).join('') + '<path d="M-128-54h256l-6 20h-244z" fill="#a08f73"/>')}${bottle(1005, 392, '#d42a1e', '#fff', label(52, -100, 56, word_('KEČUP'), '#d42a1e').replace(/font-size="[\d.]+"/, 'font-size="22"'))}${vec(1175, 392, 'M-96-20q-14-92 96-98 110 6 96 98-8 20-30 20H-66q-22 0-30-20z', '#86b94a', '<path d="M0-118q-40 40-34 116M0-118q44 40 38 116M-88-40q50-10 88-70M88-40q-50-10-88-70" stroke="#d3e8a0" stroke-width="6" fill="none"/>')}${jar(1345, 392, 56, 170, '#e2a21e', '#7a3f1d', label(46, -108, 54, word_('MED'), '#a8640c'))}</g>
  <path d="M110 392h1700l70 34H40z" fill="url(#gl)"/><path d="M40 426h1840v12H40z" fill="#f8feff"/><path d="M40 438h1840v9H40z" fill="#3f6b7c" opacity=".35"/>
  <rect width="1920" height="1080" fill="#dcecf1" opacity=".2"/><ellipse cx="960" cy="20" rx="760" ry="420" fill="url(#l)" opacity=".85"/><rect x="760" y="-30" width="400" height="52" rx="22" fill="#fffef6"/>
  <path d="M0 905h1920v175H0z" fill="#6d95a4"/><g>${[90, 260, 430, 600, 1320, 1500, 1680, 1840].map((x, i) => `<path d="M${x - 110} 1000q-10-80 50-84 10-44 60-34 50-16 70 30 60 0 50 88z" fill="${['#7fb548', '#95c85c', '#6aa038'][i % 3]}"/><path d="M${x} 990q-6-50 10-96" stroke="#d3e8a0" stroke-width="6" fill="none"/>`).join('')}</g>`;
const freezeBack = () => `<defs>${SHADE}${lin('w', [[0, '#e4f5ff'], [.5, '#8cc4ec'], [1, '#3f7fb8']])}${lin('sL', [[0, '#3f7fb8'], [1, '#9ed0f2']], 1, 0)}${lin('sR', [[0, '#9ed0f2'], [1, '#3f7fb8']], 1, 0)}${rad('l', [[0, '#fff'], [.4, '#e6f7ff', .6], [1, '#e6f7ff', 0]])}${lin('ic', [[0, '#ffffff'], [1, '#8fd0f0', .55]])}</defs>
  <rect width="1920" height="1080" fill="url(#w)"/><path d="M0 0h150v880L0 1080z" fill="url(#sL)"/><path d="M1920 0h-150v880l150 200z" fill="url(#sR)"/><g stroke="#fff" stroke-opacity=".5" stroke-width="9" stroke-linecap="round">${[70, 130, 190, 250].map(y => `<path d="M190 ${y}h1540"/>`).join('')}</g>
  <g>${vec(270, 392, 'M-86-8q-14-90 0-172 40 12 86 0 46 12 86 0 14 82 0 172-86 14-172 0z', '#3f9a4a', '<rect x="-60" y="-128" width="120" height="62" rx="8" fill="#fff"/><text x="0" y="-84" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="34" fill="#2c7a38">' + word_('HRÁŠOK') + '</text>'.replace('font-size="34"', 'font-size="21"') + '<g fill="#9bd35c"><circle cx="-34" cy="-36" r="15"/><circle cx="0" cy="-28" r="15"/><circle cx="34" cy="-38" r="15"/></g>')}${vec(520, 392, 'M-104-112h208L84 0H-84z', '#f6a5b8', '<path d="M-114-140h228v34h-228z" fill="#fff"/><text x="0" y="-42" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="38" fill="#b02c56">' + word_('JAHODA') + '</text>')}${box(790, 392, 116, 128, '#2f6fc4', '<text x="0" y="-76" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="34" fill="#fff">' + word_('RYBIE') + '</text><text x="0" y="-36" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="34" fill="#ffd21f">' + word_('PRSTY') + '</text>')}${[1010, 1090, 1170].map((x, i) => vec(x, 392, 'M-26-40v-110q0-30 26-30t26 30v110z', ['#e2382d', '#ffb21f', '#7a3fa0'][i], '<rect x="-7" y="-42" width="14" height="42" rx="5" fill="#d9b98a"/>')).join('')}${vec(1350, 392, 'M-92-6 -60-104 20-130 92-70 78-4z', '#c4ecfc', '<path d="M-60-104 0-50 20-130M0-50 78-4M0-50-92-6" stroke="#fff" stroke-width="5" fill="none"/>')}</g>
  <path d="M110 392h1700l70 34H40z" fill="#f4fcff"/><path d="M40 426h1840v14H40z" fill="#c5e9fa"/><path d="M60 392q80-36 170-6 90-24 160 2 110-30 210 4 100-26 190-4 120-22 200 6 110-30 210-2 100-26 200 0 110-28 200 2 90-22 260 0v34H60z" fill="#fff"/><path d="M40 438h1840v12H40z" fill="#1f5d92" opacity=".3"/>
  <rect width="1920" height="1080" fill="#d3ecfa" opacity=".28"/><ellipse cx="960" cy="0" rx="800" ry="400" fill="url(#l)" opacity=".7"/><g fill="url(#ic)">${[40, 110, 170, 250, 330, 420, 520, 610, 700, 1190, 1290, 1370, 1460, 1540, 1630, 1720, 1800, 1870].map((x, i) => `<path d="M${x - 30} 0h60L${x + 4} ${70 + i * 53 % 110}z"/>`).join('')}</g>
  <path d="M0 905h1920v175H0z" fill="#4c8cc0"/><path d="M0 1000q120-110 280-60 120-70 270-10 130-50 230 20h380q120-70 240-20 130-60 250 10 140-60 270 0v140H0z" fill="#dff3ff"/>`;
const panBack = () => `<defs>${SHADE}${lin('w', [[0, '#fbeedb'], [.55, '#eac9a0'], [1, '#b9834e']])}${rad('l', [[0, '#fff6dc'], [.4, '#ffe9b8', .6], [1, '#ffe9b8', 0]])}${lin('wd', [[0, '#a9683a'], [1, '#7a4422']])}${rad('fi', [[0, '#ffdf6b', .9], [.5, '#ff9a2b', .45], [1, '#ff7a1a', 0]])}</defs>
  <rect width="1920" height="1080" fill="url(#w)"/><g>${[0, 1, 2, 3, 4, 5].map(r => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(c => `<rect x="${c * 200 - (r % 2) * 100 + 5}" y="${r * 150 - 40}" width="190" height="140" rx="9" fill="${(r * 7 + c * 3) % 5 === 0 ? '#f0b98a' : '#fff4e2'}" opacity=".5"/>`).join('')).join('')}</g>
  <path d="M180 70h1180v12H180z" fill="#6b7a80"/><g>${[250, 1290].map(x => `<path d="M${x} 80v150" stroke="#b67a45" stroke-width="18" stroke-linecap="round"/><ellipse cx="${x}" cy="262" rx="36" ry="48" fill="#c78a52"/>`).join('')}<path d="M390 80v110" stroke="#707e84" stroke-width="12"/><path d="M340 190h100l-8 100h-84z" fill="#97a5ab"/><path d="M362 206v70M390 206v70M418 206v70" stroke="#54636a" stroke-width="9"/></g>
  <g>${jar(560, 392, 46, 150, '#c93d22', '#33444c', label(40, -96, 46, word_('PAPRIKA'), '#c93d22').replace(/font-size="[\d.]+"/, 'font-size="15"'))}${jar(690, 392, 46, 150, '#4a4038', '#33444c', label(40, -96, 46, word_('KORENIE'), '#4a4038').replace(/font-size="[\d.]+"/, 'font-size="15"'))}${jar(820, 392, 46, 150, '#e8b72a', '#33444c', label(40, -96, 46, word_('KURKUMA'), '#9a6d05').replace(/font-size="[\d.]+"/, 'font-size="13.5"'))}${bottle(970, 392, '#b9c23a', '#5b4127', label(52, -100, 54, word_('OLEJ'), '#6b7410'))}${vec(1150, 392, 'M-60-10q-16-76 40-86l8-34h24l8 34q56 10 40 86-6 10-20 10h-80q-14 0-20-10z', '#f4ead9', '<path d="M0-120q-26 60-20 116M12-120q26 60 20 116" stroke="#d6bf9d" stroke-width="5" fill="none"/>')}</g>
  <path d="M130 392h1650v26H130z" fill="url(#wd)"/><path d="M130 418h1650v10H130z" fill="#4a2510" opacity=".4"/>
  <rect width="1920" height="860" fill="#f6e2c6" opacity=".3"/><ellipse cx="960" cy="10" rx="800" ry="380" fill="url(#l)" opacity=".7"/><path d="M0 860h1920v220H0z" fill="#59666d"/><path d="M0 860h1920v14H0z" fill="#a9b6bc"/><ellipse cx="960" cy="905" rx="860" ry="140" fill="url(#fi)"/>`;

const BASE = [
  `<svg viewBox="0 840 1920 140"><defs>${lin('b0', [[0, '#8d5a1c'], [.3, '#ffd98a'], [.6, '#e2a233'], [1, '#7a4a12']], 1, 0)}</defs><ellipse cx="960" cy="966" rx="330" ry="16" fill="#0b2230" opacity=".35"/><path d="M700 850h520l54 88q6 26-40 28H686q-46-2-40-28z" fill="url(#b0)"/><path d="M700 850h520l12 22H688z" fill="#6e3d10"/></svg>`,
  `<svg viewBox="0 840 1920 140"><defs>${lin('b1', [[0, '#4d9ccc'], [.3, '#f2fcff'], [.6, '#a5dbf4'], [1, '#3b86b8']], 1, 0)}</defs><ellipse cx="960" cy="966" rx="340" ry="16" fill="#0b2230" opacity=".3"/><path d="M700 846h520l40 60-26 62H690l-34-64z" fill="url(#b1)"/><path d="M760 850l60 60-30 56M1000 850l-30 66 50 50M1180 850l-40 116" stroke="#fff" stroke-width="5" fill="none" opacity=".8"/></svg>`,
  `<svg viewBox="0 840 1920 140"><ellipse cx="960" cy="945" rx="430" ry="28" fill="#20292e"/><ellipse cx="960" cy="938" rx="390" ry="20" fill="#3c4a51"/></svg>${[0, 1].map(k => `<div class="fire"><svg viewBox="0 840 1920 140">${[-330, -260, -190, -120, -50, 20, 90, 160, 230, 300].filter((x, i) => i % 2 === k).map((x, i) => { const h = 70 + i % 3 * 8; return `<path fill="#ff8a1f" d="M${960 + x} 940q-14-34 14-${h} 30 ${h / 2} 16 ${h}z"/><path fill="#ffe27a" d="M${970 + x} 940q-8-18 6-40 16 20 8 40z"/>`; }).join('')}</svg></div>`).join('')}`];
const FRONT = [
  `<svg viewBox="0 920 1920 160"><defs>${lin('f0', [[0, '#e9f7fb', .82], [.25, '#a9cedb', .9], [1, '#6f9fb1', .97]])}</defs><path d="M0 940h1920v140H0z" fill="url(#f0)"/><path d="M0 932h1920v18H0z" fill="#fff"/><path d="M0 950h1920v6H0z" fill="#2b5768" opacity=".25"/></svg>`,
  `<svg viewBox="0 920 1920 160"><defs>${lin('f1', [[0, '#ffffff'], [1, '#a4d4f0']])}</defs><path d="M0 958q140-44 290-14 160-36 320 4 170-34 330 0 160-34 330 2 160-38 320-4 170-30 330 10v124H0z" fill="url(#f1)"/></svg>`,
  `<svg viewBox="0 920 1920 160"><defs>${lin('f2', [[0, '#dfe7ea'], [.12, '#9dabb1'], [1, '#55636a']])}</defs><path d="M0 934h1920v146H0z" fill="url(#f2)"/><path d="M0 934h1920v7H0z" fill="#fff" opacity=".8"/></svg>`];

const plateSvg = n => {
  const T = [{ rim: [[0, '#6f8793'], [.22, '#f7fcfe'], [.5, '#a9bcc5'], [.78, '#ffffff'], [1, '#5f7884']], top: [[0, '#f4fafc'], [.5, '#cddbe1'], [1, '#a5bac4']], side: [[0, '#435963'], [.3, '#a9bec8'], [.65, '#6d8591'], [1, '#33474f']], ink: '#8ea6b1' },
    { rim: [[0, '#6bb6dd'], [.22, '#ffffff'], [.5, '#a6dcf4'], [.78, '#ffffff'], [1, '#5aa4cf']], top: [[0, '#ffffff'], [.5, '#cdeefb'], [1, '#90cfee']], side: [[0, '#2f78a8'], [.3, '#a7dcf5'], [.65, '#5fabd6'], [1, '#23648f']], ink: '#6bb8de' },
    { rim: [[0, '#14191c'], [.22, '#76848b'], [.5, '#2b3439'], [.78, '#86949b'], [1, '#111618']], top: [[0, '#69767c'], [.5, '#424d53'], [1, '#2a3338']], side: [[0, '#07090a'], [.3, '#4c585e'], [.65, '#20282c'], [1, '#050708']], ink: '#59666c' }][n];
  return `<svg viewBox="0 360 1920 560"><defs>${lin('r', T.rim, 1, 0)}${lin('t', T.top)}${lin('s', T.side, 1, 0)}${lin('h', [[0, '#2c373d'], [.4, '#0d1214'], [1, '#000']])}<radialGradient id="v"><stop offset=".72" stop-color="#0b2230" stop-opacity="0"/><stop offset="1" stop-color="#0b2230" stop-opacity=".3"/></radialGradient><clipPath id="c"><ellipse cx="${CX}" cy="${CY + 6}" rx="${RX - 44}" ry="${RY - 16}"/></clipPath></defs>
  ${n === 2 ? `<path d="M${CX + RX - 70} ${CY - 30}h345q30 4 30 34t-30 34h-345z" fill="url(#h)"/><path d="M${CX + RX} ${CY - 20}h260" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".25"/>` : [-1, 1].map(s => `<path d="M${CX + s * (RX - 34)} ${CY - 66}q${s * 126} 0 ${s * 126} 66t${s * -126} 66" fill="none" stroke="${T.side[3][1]}" stroke-width="36"/><path d="M${CX + s * (RX - 34)} ${CY - 70}q${s * 122} 0 ${s * 122} 66t${s * -122} 62" fill="none" stroke="${T.side[1][1]}" stroke-width="16"/>`).join('')}
  <path d="M${CX - RX} ${CY}v34a${RX} ${RY} 0 0 0 ${RX * 2} 0v-34z" fill="url(#s)"/><ellipse cx="${CX}" cy="${CY}" rx="${RX}" ry="${RY}" fill="url(#r)"/><ellipse cx="${CX}" cy="${CY + 5}" rx="${RX - 28}" ry="${RY - 9}" fill="${T.side[2][1]}"/><ellipse cx="${CX}" cy="${CY + 9}" rx="${RX - 40}" ry="${RY - 15}" fill="url(#t)"/><ellipse cx="${CX}" cy="${CY + 9}" rx="${RX - 40}" ry="${RY - 15}" fill="url(#v)"/>
  <g clip-path="url(#c)"><path d="M420 900 760 380h150L590 900zM660 900 980 380h46L706 900z" fill="#fff" opacity="${n === 2 ? .08 : .38}"/>
  ${n === 1 ? '<g stroke="#fff" stroke-width="7" fill="none" stroke-linejoin="round"><path d="M660 530l80 44 24 70 90 30M1190 760l-56-56 34-56-50-44M1370 580l-90 14-26 50"/></g><g stroke="#62b3dc" stroke-width="3" fill="none"><path d="M664 535l80 44 24 70 90 30M1194 765l-56-56 34-56-50-44M1374 585l-90 14-26 50"/></g>' : n === 2 ? '<g fill="none" stroke="#fff" stroke-opacity=".07" stroke-width="6"><ellipse cx="960" cy="646" rx="520" ry="172"/><ellipse cx="960" cy="646" rx="380" ry="126"/><ellipse cx="960" cy="646" rx="230" ry="76"/></g><g fill="#eab52e" opacity=".7"><ellipse cx="740" cy="735" rx="130" ry="32"/><ellipse cx="1240" cy="560" rx="96" ry="23"/><ellipse cx="1020" cy="790" rx="44" ry="12"/></g><g fill="#fff3b8" opacity=".7"><ellipse cx="705" cy="724" rx="44" ry="8"/><ellipse cx="1215" cy="553" rx="30" ry="5"/></g>' : `<ellipse cx="960" cy="649" rx="350" ry="116" fill="none" stroke="${T.ink}" stroke-width="5"/><ellipse cx="960" cy="649" rx="326" ry="107" fill="none" stroke="#fff" stroke-width="3"/>${Array.from({ length: 16 }, (_, i) => { const a = i / 16 * 6.283, x = 960 + Math.cos(a) * 480, y = 649 + Math.sin(a) * 160; return `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="26" ry="9" fill="none" stroke="${T.ink}" stroke-width="4"/>`; }).join('')}`}</g></svg>`;
};
const ringSvg = `<svg viewBox="0 360 1920 560"><ellipse cx="${CX}" cy="${CY + 3}" rx="${RX - 14}" ry="${RY - 6}" fill="none" stroke="#e2382d" stroke-width="30"/></svg>`;
const frostSvg = `<svg viewBox="0 360 1920 560"><defs>${rad('fr', [[0, '#e8f9ff', .82], [.75, '#c2ecfd', .82], [1, '#ffffff', .95]])}</defs><ellipse cx="${CX}" cy="${CY + 9}" rx="${RX - 32}" ry="${RY - 12}" fill="url(#fr)"/><g stroke="#fff" stroke-width="8" stroke-linecap="round" fill="none">${[[620, 600], [860, 740], [1120, 560], [1330, 690], [940, 520]].map(p => `<path d="M${p[0] - 34} ${p[1]}h68M${p[0] - 18} ${p[1] - 15}l36 30M${p[0] + 18} ${p[1] - 15}l-36 30"/>`).join('')}</g></svg>`;
const honeySvg = `<svg viewBox="0 0 300 110"><path d="M20 56C10 24 70 30 96 14s76-10 104 4 82 8 80 40-54 24-84 38-74 12-102-2S28 84 20 56z" fill="#c97a0a"/><path d="M30 50C24 26 76 30 100 18s70-8 96 4 76 8 74 32-52 20-80 32-68 10-94-2-60-10-66-34z" fill="#f5ae26"/><path d="M72 40q26-16 62-14" stroke="#ffe9a6" stroke-width="9" stroke-linecap="round" fill="none"/></svg>`;

/* 3D vzhľad Šťuchanice. Pravidlá aj pohyb sú spoločné s 2D, tu sa vymieňajú len obrázky z priečinka clay.
   Vlastné obrázky bitky sú spolu v clay/bitka.json, aby hra nemala veľa súborov. Potraviny majú na hárku po jednom postoji, kroky sa skladajú z ich vlastných nôh, ktoré sa otáčajú v bedre. */
const G3 = (() => {
  const W = 360, H = 408, S = 200 / W, EX = 40, OY = 22 + EX, STEPS = 12, ROW = { idle: 0, bad: 3, hit: 3, king: 2, ace: 2, kingace: 2, ok: 2 }, sheet = new Image(), things = new Image(), pot = new Image(), cells = {};
  const DISCS = ['butter', 'chili', 'lid', 'frost', 'raisin', 'blizzard', 'pepper', 'ice', 'honey', 'shrink', 'sway', 'badfrost', 'badraisin', 'small'];
  // Kam v bunke hárku dosadne okraj hrnca (stred x, y) a ako je naklonený
  const RIM = { avokado: [180, 128, -5], syr: [178, 152, -7], vajce: [180, 146, -5], redkovka: [178, 160, -4], mlieko: [178, 122, -3], baklazan: [180, 132, -5], mrkva: [180, 126, -4], klobasa: [186, 104, -6] };
  // Viečka na žmurknutie: ľavé oko x, y, pravé x, y, polomer v % bunky
  const LIDS = { avokado: { 0: [42.8, 38.5, 57.5, 38.5, 5.4], 3: [42.8, 41, 58.1, 41, 5.8] }, syr: { 0: [43, 48.9, 58.1, 48.7, 5.4], 3: [43, 50.1, 58.1, 50.1, 5.7] }, vajce: { 0: [41.7, 49.2, 58.5, 49.2, 6.1], 3: [42, 52.8, 58.5, 52.6, 5.9] }, redkovka: { 0: [41.6, 53.7, 57.5, 53.7, 5.4], 3: [42.4, 56.4, 58.3, 56.4, 5.6] }, mlieko: { 0: [43.2, 49.1, 59.8, 49.1, 6.1], 3: [42.8, 49, 59, 49.2, 6.1] }, baklazan: { 0: [43, 48.5, 58.3, 48.5, 5.4], 3: [43.4, 49, 58.1, 49, 5.7] }, mrkva: { 0: [43.2, 44.3, 56.8, 44.3, 4.9], 3: [43.4, 46, 56.9, 46, 5.3] }, klobasa: { 0: [47.1, 36.1, 58.9, 35.4, 4.6], 3: [47.8, 38.8, 59.5, 38.6, 4.9] } };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const ready = (img, src) => new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = URLS[src] || 'clay/' + src; }), URLS = {};
  let loading = null, crownBox = null;
  const FILES = ['zad0', 'zad1', 'zad2', 'tacka0', 'tacka1', 'tacka2', 'spod0', 'spod1', 'spod2', 'pred0', 'pred1', 'pred2', 'power', 'lad', 'kruh', 'med', 'ohen', 'sipka', 'kocka', 'pas', 'cip'].concat(LABELS[HOME.lang] ? [0, 1, 2].map(i => `nap${i}-${HOME.lang}`) : []), kept = []; // nap = polica s nápismi v inom jazyku
  // Obrázky z balíka dostanú vlastnú adresu a štýly ich nájdu ako premenné --b-názov
  function unpack(all) { for (const n in all) { const s = atob(all[n]), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); const u = URL.createObjectURL(new Blob([a], { type: 'image/webp' })); URLS[`b-${n}.webp`] = u; document.documentElement.style.setProperty('--b-' + n, `url(${u})`); } }
  function load() { if (!loading) { const keep = n => { const i = new Image(); kept.push(i); return ready(i, n); }; loading = fetch('clay/bitka.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(unpack).then(() => Promise.all([ready(sheet, 'potraviny.webp'), ready(things, 'veci.webp'), ready(pot, 'b-hrniec.webp'), keep('nalev.webp')].concat(FILES.map(n => keep(`b-${n}.webp`))))); loading.catch(() => { loading = null; }); } return loading; }
  // Rozdelí postavičku na telo a dve nohy
  function cell(look, row) { const key = look + row; if (cells[key]) return cells[key]; const c = canvas(W, H), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(sheet, FOOD_IDS.indexOf(look) * sheet.width / 8, row * sheet.height / 4, sheet.width / 8, sheet.height / 4, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data, on = (X, Y) => d[(Y * W + X) * 4 + 3] > 60;
    let top = 0; const line = y => { for (let i = 110; i < 250; i++) if (on(i, y)) return true; return false; }; while (top < H && !line(top)) top++;
    const legs = [[124, 164], [193, 233]].map(([a, b]) => { let y = 290; const thin = q => { let n = 0; for (let i = a; i <= b; i++) if (on(i, q)) n++; return n > 3 && n < 15 && !on(a, q) && !on(b, q); }; while (y < 380 && !(thin(y) && thin(y + 3) && thin(y + 6))) y++; let m = 0, n = 0; for (let i = a; i <= b; i++) if (on(i, y)) { m += i; n++; } const p = canvas(b - a + 1, H - y); p.getContext('2d').drawImage(c, a, y, b - a + 1, H - y, 0, 0, b - a + 1, H - y); return { a, y, hip: n ? m / n : (a + b) / 2, p }; });
    const whole = canvas(W, H); whole.getContext('2d').drawImage(c, 0, 0); for (const l of legs) x.clearRect(l.a, l.y, l.p.width, l.p.height); return cells[key] = { whole, body: c, legs, top }; }
  function crown(x, cx, base, w) { if (!crownBox) { const c = canvas(264, 264), q = c.getContext('2d'); q.drawImage(things, 3 * 264, 264, 264, 264, 0, 0, 264, 264); const d = q.getImageData(0, 0, 264, 264).data; let a = 264, b = 0, t = 264, e = 0; for (let i = 0; i < 264 * 264; i++) if (d[i * 4 + 3] > 60) { const X = i % 264, Y = (i / 264) | 0; a = Math.min(a, X); b = Math.max(b, X); t = Math.min(t, Y); e = Math.max(e, Y); } crownBox = [a, t, b - a + 1, e - t + 1]; } const [a, t, bw, bh] = crownBox, h = w * bh / bw; x.drawImage(things, 3 * 264 + a, 264 + t, bw, bh, cx - w / 2, base - h, w, h); }
  function sprite(look, m, f) { const row = ROW[m], q = cell(look, row), o = canvas(200, 256 + EX), x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.setTransform(S, 0, 0, S, 0, OY);
    if (f < 0) x.drawImage(q.whole, 0, 0); else { const a = f / STEPS * 6.2832; q.legs.forEach((l, i) => { const k = i ? -1 : 1, s = Math.sin(a) * k, up = Math.max(0, Math.cos(a) * k); x.save(); x.translate(l.hip, l.y + 1); x.rotate(-.42 * s); x.scale(1, 1 - .34 * up); x.drawImage(l.p, l.a - l.hip, -1); x.restore(); }); x.drawImage(q.body, 0, 0); }
    if (m === 'ace' || m === 'kingace') { const [hx, hy, r] = RIM[look], d = x.getImageData(0, Math.round(hy * S + OY), 200, 1).data; let a = Math.round(hx * S), b = a; while (a > 45 && d[a * 4 + 3] > 60) a--; while (b < 155 && d[b * 4 + 3] > 60) b++; const w = clamp((b - a) * 1.2, 84, 128), k = w / 184; x.clearRect(84, -OY / S, 192, OY / S + hy - 6); x.save(); x.setTransform(1, 0, 0, 1, (a + b) / 2, hy * S + OY); x.rotate(r / 57.3); x.drawImage(pot, -130 * k, -146 * k, 260 * k, 180 * k); if (m === 'kingace') crown(x, 0, -118 * k, 74); x.restore(); }
    else if (m === 'king') { x.setTransform(1, 0, 0, 1, 0, 0); crown(x, 100, q.top * S + OY + 9, 92); }
    // Mäkké svetlo okolo postavičky, aby tmavé nohy nezanikli na panvici
    const g = canvas(200, 256 + EX), y = g.getContext('2d'); y.shadowColor = 'rgba(255,250,235,.9)'; y.shadowBlur = 5; y.drawImage(o, 0, 0); y.shadowBlur = 0; y.shadowColor = 'transparent'; y.drawImage(o, 0, 0); return g; }
  function blink(x, look, m) { const e = (LIDS[look] || {})[ROW[m]]; if (!e) return; const r = e[4] * 2 * .97; for (const i of [0, 2]) { const X = e[i] * 2, Y = e[i + 1] / 100 * H * S + OY; x.beginPath(); x.arc(X, Y, r, 0, 6.284); x.fillStyle = '#efebe3'; x.fill(); x.beginPath(); x.moveTo(X - r * .66, Y + 1); x.quadraticCurveTo(X, Y + r * .85, X + r * .66, Y + 1); x.strokeStyle = '#2a1a14'; x.lineWidth = 2.4; x.lineCap = 'round'; x.stroke(); } }
  // Tvár do menovky a do oznamu o páde: malý hotový obrázok, aby TV pri každom páde nerozbaľoval celý veľký hárok
  const faces = {}, face = (look, m) => { const r = ROW[m || 'idle'], k = look + r; if (!faces[k]) { const c = canvas(132, 150), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(sheet, FOOD_IDS.indexOf(look) * sheet.width / 8, r * sheet.height / 4, sheet.width / 8, sheet.height / 4, 0, 0, 132, 150); faces[k] = c.toDataURL(); } return `<img class="s3" src="${faces[k]}" alt="">`; };
  const disc = k => `<div class="d3c" style="background-position:${DISCS.indexOf(k) / 13 * 100}% 0"></div>`, arrow = n => `<div class="sip" style="background-position:${n / 8 * 100}% 0"></div>`;
  const pic = (n, w, h, more) => `<div style="position:absolute;left:0;top:0;width:${w}px;height:${h}px;background:var(--b-${n}) 0 0/100% 100%;${more || ''}"></div>`;
  // Nálev má zreničky zvlášť, aby sa mohol obzerať, a text 1987 na štítku
  const E = 1 / .3182, ball = X => `<circle cx="${X * E}" cy="${34.2 * E}" r="${4.5 * E}" fill="#e2d8c9"/>`, pupil = X => `<circle cx="${X * E}" cy="${34.4 * E}" r="${1.9 * E}" fill="#120d0b"/><circle cx="${(X - .6) * E}" cy="${33.7 * E}" r="${.55 * E}" fill="#fff"/>`, lid = X => `<circle cx="${X * E}" cy="${34.2 * E}" r="${5.1 * E}" fill="#dbd0c0"/><path d="M${(X - 3.6) * E} ${34.2 * E}q${3.6 * E} ${4.6 * E} ${7.2 * E} 0" fill="none" stroke="#2a1a14" stroke-width="${1.1 * E}" stroke-linecap="round"/>`;
  const host = `<div class="n1"></div><div class="n0"></div><div class="nu"></div><svg viewBox="0 0 100 123.2"><g transform="scale(.3182)">${ball(42.5)}${ball(56.6)}<g class="pupils">${pupil(43.3)}${pupil(55.9)}</g><g class="klip" opacity="0">${lid(42.5)}${lid(56.6)}</g></g><text x="50.4" y="78.2" text-anchor="middle" textLength="21.5" lengthAdjust="spacingAndGlyphs" font-family="Courier New,monospace" font-weight="700" font-size="11.5" fill="#9c2f20" stroke="#9c2f20" stroke-width=".4">1987</text></svg>`;
  return { EX, STEPS, load, sprite, blink, face, disc, arrow, host, bg: a => pic('zad' + a, 1920, 1080) + (LABELS[HOME.lang] ? pic(`nap${a}-${HOME.lang}`, 1400, 290, 'left:150px;top:110px') : ''), plate: a => pic('tacka' + a, 2240, 620, 'left:-160px'), front: a => pic('pred' + a, 1920, 160), base: a => pic('spod' + a, 1920, 140) + (a === 2 ? [0, 1].map(i => `<div class="fire" style="background:var(--b-ohen) 0 ${i * 100}%/100% 200%"></div>`).join('') : ''), ring: pic('kruh', 1920, 620), frost: pic('lad', 1920, 620, 'opacity:.8'), honey: pic('med', 300, 110) };
})();

/* ---------- Hra ---------- */
// TV počíta celú hru, mobily posielajú len páčku a tlačidlo. Stránka beží v ráme nad hlavnou hrou (tv.js),
// tá jej cez parent.BITKA dáva hráčov, texty a spojenie s mobilmi. Písané tak, aby to zvládol aj starý prehliadač v TV (bez ?. a ??).
// Všetci majú rovnaký hitbox (krúžok pri nohách), obrázky rôzne širokých potravín sú k nemu dorovnané
const FIT = { syr: [.94, .94], mrkva: [1.2, 1.08], klobasa: [1.25, 1.05] }, SIZE = .1, STEP = 1 / 60, WINS = 3, LONG = 30, FULL = .9; // FULL = za koľko sekúnd držania je šťuchnutie nabité naplno
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pick = a => a[Math.floor(Math.random() * a.length)], R = Math.random, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ARENA = [{ slip: 1.9 }, { slip: .8 }, { slip: 1.5 }]; // tácka, mraznička, panvica
const ITEMS = {
  butter: { time: 4, art: icon('<path d="M6 30 40 20l18 8v18L24 56 6 48z" fill="#ffe07a"/><path d="M6 30l18 8 34-10M24 38v18" fill="none"/>') },
  ice: { time: 3, art: POWER_ICON.ice },
  chili: { time: 5, art: icon('<path d="M18 16c20-2 34 10 34 38C34 52 14 42 10 24q0-8 8-8z" fill="#e2382d"/><path d="M16 18q-2-8 4-13" fill="none" stroke="#3f7d34" stroke-width="6"/>') },
  honey: { time: 0, art: icon('<path d="M14 20h36v32q0 6-6 6H20q-6 0-6-6z" fill="#f5ae26"/><path d="M11 9h42v12H11z" fill="#a8640c"/><path d="M20 21v14q4 6 8 0V21" fill="#ffd976"/>') },
  pepper: { time: 0, art: icon('<path d="M22 24h20l6 28q0 6-6 6H22q-6 0-6-6z" fill="#e9f3f6"/><path d="M20 24q0-18 12-18t12 18z" fill="#7f929b"/><path d="M27 15h.1M32 12h.1M37 15h.1" stroke-width="5"/><path d="M19 42h26" stroke="#4a4038" stroke-width="9"/>') },
  lid: { time: 9, art: icon('<path d="M6 40q0-24 26-24t26 24z" fill="#c9d3d8"/><path d="M4 40h56v9H4z" fill="#8d9ba3"/><circle cx="32" cy="12" r="5" fill="#e2382d"/>') },
};
// Druhy podľa toho, koho zasiahnu; farba krúžku to prezradí ešte počas pádu
const KINDS = { self: ['#3fae52', ['butter', 'chili', 'lid']], one: ['#ff8a1f', ['frost', 'raisin']], all: ['#9a4fd0', ['blizzard', 'pepper']], plate: ['#2f8fe0', ['ice', 'honey', 'shrink', 'sway']], bad: ['#e2382d', ['badfrost', 'badraisin']] };
Object.assign(ITEMS, {
  frost: { art: icon('<path d="M14 14q18-6 36 0l4 38q-22 8-44 0z" fill="#3f9a4a"/><path d="M13 8h38v8H13z" fill="#fff"/><g fill="#b6e36f"><circle cx="24" cy="34" r="6"/><circle cx="39" cy="32" r="6"/><circle cx="32" cy="44" r="6"/></g>') },
  raisin: { art: icon('<path d="M14 34q-2-18 16-20 20-2 22 16 0 20-20 22-16 0-18-18z" fill="#6b3a78"/><path d="M22 28q6-6 12 0M26 40q8 6 14-2M40 24q4 4 3 9" fill="none" stroke="#d9b4e4"/>') },
  blizzard: { art: icon('<path d="M8 10h22v46H8z" fill="#e8f7ff"/><path d="M12 24h14M12 38h14" stroke="#7cc3ea"/><path d="M30 10l22 7v46l-22-7z" fill="#8fcdf0"/><path d="M46 36v8" stroke-width="5"/>') },
  shrink: { art: icon('<path d="M6 22h38v18H6z" fill="#dfeaf0"/><ellipse cx="44" cy="31" rx="7" ry="9" fill="#c79a5b"/><path d="M10 40h34q8 2 8 18H20q0-12-10-18z" fill="#bfe6f5"/><path d="M26 45l8 8M34 44l7 7" stroke="#fff"/>') },
  sway: { art: icon('<path d="M14 50q2-30 8-34 10-6 20 0 6 4 8 34z" fill="#e8395a"/><path d="M24 24q-3 10-3 18" stroke="#ffb3c2" stroke-width="5" fill="none"/><ellipse cx="32" cy="52" rx="27" ry="6" fill="#fff"/><circle cx="32" cy="10" r="5" fill="#ffd21f"/>') },
  badfrost: { art: icon('<path d="M14 14q18-6 36 0l4 38q-22 8-44 0z" fill="#3f9a4a"/><path d="M13 8h38v8H13z" fill="#fff"/><g fill="#b6e36f"><circle cx="24" cy="34" r="6"/><circle cx="39" cy="32" r="6"/><circle cx="32" cy="44" r="6"/></g><g fill="#7fa08a" stroke="#2f4a3c" stroke-width="2"><circle cx="22" cy="24" r="8"/><circle cx="42" cy="42" r="10"/><circle cx="43" cy="22" r="5"/></g><path d="M20 22h.1M25 26h.1M39 40h.1M45 44h.1M42 47h.1" stroke="#e4f0d8" stroke-width="3.5"/>') },
  badraisin: { art: icon('<path d="M14 34q-2-18 16-20 20-2 22 16 0 20-20 22-16 0-18-18z" fill="#6b3a78"/><path d="M22 28q6-6 12 0M26 40q8 6 14-2M40 24q4 4 3 9" fill="none" stroke="#d9b4e4"/><g fill="#7fa08a" stroke="#2f4a3c" stroke-width="2"><circle cx="22" cy="24" r="8"/><circle cx="42" cy="42" r="10"/><circle cx="43" cy="22" r="5"/></g><path d="M20 22h.1M25 26h.1M39 40h.1M45 44h.1M42 47h.1" stroke="#e4f0d8" stroke-width="3.5"/>') },
  small: { time: 4, art: icon('<path d="M14 34q-2-18 16-20 20-2 22 16 0 20-20 22-16 0-18-18z" fill="#6b3a78"/><path d="M22 28q6-6 12 0M26 40q8 6 14-2M40 24q4 4 3 9" fill="none" stroke="#d9b4e4"/>') },
});
for (const k in KINDS) KINDS[k][1].forEach(i => { ITEMS[i].kind = k; ITEMS[i].art = `<div class="disc" style="background-color:${KINDS[k][0]}">${ITEMS[i].art}</div>`; });
ITEMS.small.art = `<div class="disc" style="background-color:#e2382d">${ITEMS.small.art}</div>`;
// 2D alebo 3D podľa nastavenia hlavnej hry. Mení sa len vzhľad
let g3 = false; const discOf = k => g3 ? G3.disc(k) : ITEMS[k].art, faceOf = (look, m) => g3 ? G3.face(look, m) : food(look, m), FR = () => g3 ? G3.STEPS : FRAMES;
const body = p => p.has === 'chili' ? 1.3 : p.has === 'small' ? .7 : 1, weight = p => (p.has === 'chili' ? .4 : p.has === 'small' ? 1.6 : 1) * (p.frozen > 0 ? .6 : 1), force = p => p.has === 'chili' ? 1.25 : p.has === 'small' ? .7 : 1;
const nearest = p => live().filter(q => q !== p).sort((a, b) => Math.hypot(a.u - p.u, a.v - p.v) - Math.hypot(b.u - p.u, b.v - p.v))[0];
// Pokrievka jedno zmrazenie alebo zmenšenie zastaví
// Mobil ukáže, čo hráč zobral alebo čo ho zasiahlo: ikona, názov a koľko to ešte trvá
const LASTS = { ice: 3, sway: 5 }, gift = (p, kind, time, text) => { if (p.kind === 'phone') post(p.id, { v: 'got', k: kind, art: ITEMS[kind].art, ms: Math.round((time || 1.8) * 1000), text: text || '' }); };
function hex(q, what) { const [X, Y] = at(q.u, q.v); if (q.has === 'lid') { q.has = null; Snd.clang(); Fx.ring(X, Y, 200, '#fff'); return; } if (what === 'small') { q.has = 'small'; q.hasT = 4; gift(q, 'small', 4, 'b_h_small'); } else if (q.immune > 0) { Fx.ring(X, Y, 160, '#a7dcf5'); return; } else { q.frozen = what; q.hold = q.charge = 0; Snd.ice(); gift(q, 'badfrost', what, 'b_frozen'); } Fx.burst(X, Y - 60, 10, what === 'small' ? ['#6b3a78', '#d9b4e4'] : ['#fff', '#a7dcf5'], 260); buzz(q, 120); }
const BOTS = T('b_robots').split('|');

let phase = 'lobby', left = 0, time = LONG, tilt = 0, arena = 0, choice = HOME.arena, items = [], nextItem = 2, swayT = 0, clockT = 0, roundNo = 0, boss = null;
let size = 1, shrink = null, nextShrink = 11, iced = 0, icer = null, puddles = [], stop = 0, slowmo = 0, quake = 0;
const players = new Map(), all = () => Array.from(players.values()), live = () => all().filter(p => p.on);

/* ---------- Zvuk ---------- */
const soundOn = HOME.sound, dubOn = HOME.dub;
const Snd = (() => { let ac, band, noise; const quiet = !soundOn && !dubOn;
  const tone = (f, to, ms, type, vol, at) => { if (!soundOn || !ac) return; const t = ac.currentTime + (at || 0), o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + ms / 1000); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + ms / 1000); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + ms / 1000); };
  // Hudba sa skladá za behu. Každá aréna má vlastnú melódiu, nástroj aj tempo; v posledných sekundách zrýchli a pri hlase stíchne
  const hz = n => 440 * Math.pow(2, (n - 69) / 12), SONGS = [
    { beat: .2, type: 'triangle', roots: [48, 48, 53, 55, 48, 45, 50, 55], minor: [0, 0, 0, 0, 0, 1, 1, 0], tune: '72 . 76 79 . 76 72 . 76 . 79 84 . 79 76 . 77 . 81 84 . 81 77 . 79 . 83 86 . 83 79 77 76 . 72 76 . 79 84 . 81 . 76 72 . 76 81 . 77 76 74 . 77 81 . 77 79 . 77 74 71 . 67 .' },
    { beat: .235, type: 'sine', roots: [45, 41, 48, 43, 45, 41, 50, 40], minor: [1, 0, 0, 0, 1, 0, 1, 0], tune: '88 . . 84 . 81 . . 89 . . 84 . 81 . 84 88 . 91 . 88 . 84 . 86 . . 83 . 79 . . 88 . . 84 . 81 . 84 89 . 88 . 84 . 81 . 86 . 89 . 86 . 81 . 83 . 80 . 83 . 88 .' },
    { beat: .165, type: 'square', roots: [50, 50, 48, 46, 50, 55, 46, 45], minor: [1, 1, 0, 0, 1, 1, 0, 0], tune: '74 . 74 77 . 74 81 . 80 81 80 77 . 74 . . 72 . 72 76 . 72 79 . 77 . 74 70 . 74 77 . 74 . 77 81 . 86 . 81 79 82 . 79 74 . 70 . 70 74 77 . 82 . 81 77 76 . 73 . 69 . 73 76' }].map(s => Object.assign(s, { tune: s.tune.split(' ') }));
  let beat = 0, due = 0;
  const note = (n, len, vol, type, at) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = hz(n); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.001, at + len); o.connect(g); g.connect(band); o.start(at); o.stop(at + len); };
  const shake = (f, len, vol, at) => { const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; q.type = 'highpass'; q.frequency.value = f; g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.001, at + len); s.connect(q); q.connect(g); g.connect(band); s.start(at); s.stop(at + len); };
  setInterval(() => { if (!ac || quiet || ac.state !== 'running') return; const play = soundOn && phase !== 'lobby'; band.gain.setTargetAtTime(!play ? 0 : Voice.talking ? .16 : phase === 'champ' ? .3 : .5, ac.currentTime, .12); if (!play) { due = 0; beat = 0; return; }
    const S = SONGS[arena]; if (due < ac.currentTime) due = ac.currentTime + .04;
    while (due < ac.currentTime + .35) { const k = beat % 8, bar = (beat >> 3) % 8, root = S.roots[bar], m = S.tune[beat % 64], late = phase === 'play' && time < 10;
      if (k % 4 === 0) { note(root - (k ? 5 : 0), .28, .34, 'triangle', due); note(24, .12, .5, 'sine', due); } if (k % 4 === 2) { [0, 3 + (S.minor[bar] ? 0 : 1), 7].forEach(x => note(root + 12 + x, .13, .075, 'triangle', due)); shake(2500, .07, .12, due); } if (k % 2 || late) shake(7500, .03, .07, due);
      if (m !== '.') { note(+m, S.type === 'sine' ? .6 : .26, S.type === 'square' ? .045 : .15, S.type, due); if (S.type === 'sine') note(+m + 12, .25, .04, 'sine', due); } beat++; due += S.beat * (late ? .84 : 1) * (S.type === 'square' ? 1 : k % 2 ? .86 : 1.14); } }, 120);
  return { get ac() { return ac; }, wake() { if (quiet) return; if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); band = ac.createGain(); band.gain.value = 0; band.connect(ac.destination); noise = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate); const n = noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1; if (dubOn) Voice.load(); } if (ac.state === 'suspended') ac.resume(); },
    dash(q) { tone(260 - q * 90, 620 + q * 300, 110 + q * 90, 'triangle', .14 + q * .14); }, bump(k) { tone(170, 60, 150, 'sine', Math.min(.5, .2 + k * .2)); tone(900, 300, 50, 'square', .04); }, clang() { tone(1250, 1180, 380, 'triangle', .2); tone(1870, 1800, 300, 'sine', .12); },
    fall() { tone(700, 90, 620, 'triangle', .22); }, take() { tone(520, 780, 90, 'sine', .2); tone(780, 1200, 120, 'sine', .2, .09); }, ice() { [1900, 1500, 2300].forEach((f, i) => tone(f, f * .8, 260, 'sine', .1, i * .07)); }, sneeze() { tone(500, 900, 200, 'sawtooth', .06); tone(300, 60, 300, 'sawtooth', .2, .28); }, warn() { tone(620, 610, 130, 'square', .06); tone(470, 460, 130, 'square', .06, .16); },
    tick() { tone(440, 430, 120, 'square', .08); }, go() { tone(880, 870, 320, 'square', .1); }, win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, f * .99, 260, 'triangle', .22, i * .13)); } }; })();

/* ---------- Komentátor: iba hlas, žiadny text. Ozve sa len párkrát za hru a v jednej hre nič nezopakuje ---------- */
const LINES = ['frost', 'blizzard', 'pepper', 'shrink', 'sway', 'chili'];
const Voice = (() => { let map = null, sound = null, now = null, end = 0, count = 0, last = -1e9, used = [], history = []; const GAP = 35, MOST = 4;
  return { log: [], get talking() { return !!Snd.ac && Snd.ac.currentTime < end; }, fresh() { count = 0; used = []; last = -1e9; },
    // Nahrávky troch jazykov sú za sebou v jednom súbore, rozbalí sa len ten, v ktorom sa hrá
    load() { const v = VOICES[HOME.lang]; if (!v) return; map = v.map; fetch('voice/bitka.mp3').then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => Snd.ac.decodeAudioData(b.slice(v.from, v.to), ok, no))).then(b => { sound = b; }).catch(() => { map = null; }); },
    // chance = pravdepodobnosť, sure = začiatok a koniec hry, tie zaznejú vždy
    say(keys, chance, sure) { if (!dubOn || R() > chance || !sure && (count >= MOST || clock() - last < GAP)) return; const free = keys.filter(k => used.indexOf(k) < 0).sort((a, b) => history.lastIndexOf(a) - history.lastIndexOf(b)); if (!free.length) return;
      const k = free[0]; used.push(k); history.push(k); if (history.length > 60) history.shift(); if (!sure) count++; last = clock(); this.log.push(k); const ac = Snd.ac; if (!sound || !map || !map[k] || !ac || ac.state !== 'running') return;
      try { if (now) now.stop(); } catch (e) { /* už dohovoril */ } const s = now = ac.createBufferSource(), g = ac.createGain(), at = ac.currentTime + .25; s.buffer = sound; g.gain.value = .8; s.connect(g); g.connect(ac.destination); s.start(at, map[k][0], map[k][1]); end = at + map[k][1]; } }; })();
let played = 0; const clock = () => played;

/* ---------- Častice: jedno plátno v polovičnom rozlíšení ---------- */
const Fx = (() => { const c = $('#fx'), x = c.getContext('2d'), P = []; let dirty = false, air = 0;
  // V 3D sú para, prach a sneh mäkké obláčiky, nie ploché krúžky
  const soft = {}, puff = c => { if (soft[c]) return soft[c]; const e = document.createElement('canvas'), q = e.getContext('2d'); e.width = e.height = 48; q.fillStyle = c; q.fillRect(0, 0, 48, 48); q.globalCompositeOperation = 'destination-in'; const m = q.createRadialGradient(24, 24, 4, 24, 24, 24); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(.5, 'rgba(0,0,0,.6)'); m.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = m; q.fillRect(0, 0, 48, 48); return soft[c] = e; };
  const add = (o) => { if (P.length < 170) P.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, g: 0, r: 8, grow: 0, life: .6, t: 0, c: '#fff', a: 1 }, o)); };
  return { rich: true, add, clear() { P.length = 0; },
    burst(X, Y, n, cols, pow) { for (let i = 0; i < n; i++) { const a = R() * 6.283, s = (.3 + R()) * pow; add({ x: X, y: Y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * .7 - pow * .5, g: 1500, r: 5 + R() * 8, life: .45 + R() * .4, c: pick(cols), star: i % 3 === 0 }); } },
    dust(X, Y, n, col) { for (let i = 0; i < n; i++) add({ x: X + (R() - .5) * 40, y: Y, vx: (R() - .5) * 90, vy: -20 - R() * 50, r: 9 + R() * 9, grow: 26, life: .45, c: col, a: .55 }); },
    ring(X, Y, r, col) { add({ x: X, y: Y, r: 30, grow: r / .4, life: .4, c: col, ring: true }); },
    step(d) {
      if (this.rich && phase !== 'lobby' && (air -= d) < 0) { if (arena === 1) { air = .05; add({ x: R() * 1920, y: -10, vx: -30 + R() * 60, vy: 120 + R() * 120, r: 3 + R() * 6, life: 7, c: '#fff', a: .85 }); } else if (arena === 2) { air = .11; const w = R() < .5 ? -1 : 1; add({ x: 960 + w * (300 + R() * 420), y: 880, vx: (R() - .5) * 30, vy: -110 - R() * 70, r: 14, grow: 22, life: 1.9, c: '#fff', a: .17 }); } else { air = .28; add({ x: 300 + R() * 1300, y: 60 + R() * 200, vx: (R() - .5) * 24, vy: 14 + R() * 20, r: 2 + R() * 3, life: 5, c: '#fffbe0', a: .8 }); } }
      if (!P.length) { if (dirty) { x.clearRect(0, 0, 960, 540); dirty = false; } return; } dirty = true; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 960, 540); x.setTransform(.5, 0, 0, .5, 0, 0);
      for (let i = P.length; i--;) { const p = P[i]; p.t += d; if (p.t > p.life || p.y > 1100) { P[i] = P[P.length - 1]; P.pop(); continue; } p.vy += p.g * d; p.x += p.vx * d; p.y += p.vy * d; p.r += p.grow * d; const q = p.t / p.life; x.globalAlpha = p.a * (q > .6 ? (1 - q) / .4 : 1); x.beginPath();
        if (p.ring) { x.strokeStyle = p.c; x.lineWidth = 16 * (1 - q); x.ellipse(p.x, p.y, p.r, p.r * .36, 0, 0, 6.284); x.stroke(); continue; } if (g3 && !p.star) { const s = p.r * 1.5; x.drawImage(puff(p.c), p.x - s, p.y - s, s * 2, s * 2); continue; } x.fillStyle = p.c; if (p.star) { const s = p.r * 1.5, w = s * .35; x.moveTo(p.x, p.y - s); x.lineTo(p.x + w, p.y - w); x.lineTo(p.x + s, p.y); x.lineTo(p.x + w, p.y + w); x.lineTo(p.x, p.y + s); x.lineTo(p.x - w, p.y + w); x.lineTo(p.x - s, p.y); x.lineTo(p.x - w, p.y - w); } else x.arc(p.x, p.y, p.r, 0, 6.284); x.fill(); } x.globalAlpha = 1; } }; })();

/* ---------- Postavičky: každý krok a nálada sa raz nakreslí na malé plátno, potom sa už len prepína ---------- */
const PW = 200, PH = 256, LEGS = 'M46 122v22h-9M74 122v22h9', FRAMES = 8, MOODS = { idle: ['idle', []], ready: ['ready', []], bad: ['bad', []], hit: ['hit', []], king: ['ok', ['crown']], ace: ['ok', []], kingace: ['ok', []] }, art = {};
const RUNS = { idle: 1, ready: 1, bad: 1 }; let queue = [], busy = 0, shapes = [];
function legs(f) { if (f < 0) return LEGS; const a = f / FRAMES * 6.283, s = Math.sin(a) * 13, l1 = Math.max(0, Math.cos(a)) * 11, l2 = Math.max(0, -Math.cos(a)) * 11; return `M46 122L${(46 + s).toFixed(1)} ${(144 - l1).toFixed(1)}h-9M74 122L${(74 - s).toFixed(1)} ${(144 - l2).toFixed(1)}h9`; }
function prepare(look) { for (const m in MOODS) for (let f = -1; f < (RUNS[m] ? FR() : 0); f++) { const k = (g3 ? '3' : '') + look + m + f; if (g3 && m === 'ready') continue; if (!(k in art)) { art[k] = null; (g3 ? shapes : queue).push([k, look, m, f]); } } pump(); }
// Hrniec ako helma, pri víťazovi je korunka na ňom
const POT = `<path d="M-32-10h-11q-4 0-4-4v-5q0-4 4-4h11M32-10h11q4 0 4-4v-5q0-4-4-4H32" fill="none" stroke-width="5"/><path d="M-31 3v-33q0-9 9-9h44q9 0 9 9V3z" fill="#d8472f"/><path d="M-22-28v22" stroke="#ff9a86" stroke-width="6" fill="none"/><rect x="-36" y="-1" width="72" height="10" rx="4" fill="#dfe8ec"/>`;
const helmet = (look, m) => m !== 'ace' && m !== 'kingace' ? '' : `<g transform="translate(${HATS[look][0]} ${HATS[look][1]}) rotate(${HATS[look][3]}) scale(${HATS[look][2]})" stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${POT}${m === 'kingace' ? `<g transform="translate(-42 -44) scale(.7)">${OVERLAY.crown}</g>` : ''}</g>`;
// Svetlý obrys oddelí postavičku od pozadia, hlavne tmavé nohy na panvici
function rim(c) { const o = document.createElement('canvas'), x = o.getContext('2d'); o.width = PW; o.height = PH; for (let i = 0; i < 12; i++) x.drawImage(c, Math.cos(i / 12 * 6.283) * 3.5, Math.sin(i / 12 * 6.283) * 3.5); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fffdf6'; x.fillRect(0, 0, PW, PH); x.globalCompositeOperation = 'source-over'; x.drawImage(c, 0, 0); return o; }
function pump() { while (busy < 4 && queue.length) { const [k, look, m, f] = queue.shift(), i = new Image(); busy++;
  i.onload = () => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = PW; c.height = PH; x.drawImage(i, 0, 0, PW, PH); x.globalCompositeOperation = 'source-atop'; const g = x.createRadialGradient(PW * .38, PH * .42, 10, PW * .5, PH * .58, PH * .44); g.addColorStop(0, 'rgba(255,255,255,.26)'); g.addColorStop(.45, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(20,10,50,.34)'); x.fillStyle = g; x.fillRect(0, 0, PW, PH); art[k] = rim(c); busy--; pump(); }; i.onerror = () => { busy--; pump(); };
  i.src = 'data:image/svg+xml,' + encodeURIComponent(food(look, MOODS[m][0], MOODS[m][1]).replace('<svg viewBox="0 0 120 150" overflow="visible"', `<svg xmlns="http://www.w3.org/2000/svg" width="${PW}" height="${PH}" viewBox="-20 -50 160 205"`).replace(LEGS, legs(f)).replace(/<\/svg>$/, helmet(look, m) + '</svg>')); } }
// 3D obrázky sa poskladajú ešte za zavretými dverami. Najprv chôdza a zásahy, víťazi nakoniec. Čo sa nestihne, dorobí sa pri odpočítavaní, nikdy nie počas boja
function shape(ms) { const t = performance.now(); let go = true; while (go && shapes.length) { const [k, look, m, f] = shapes.shift(); art[k] = G3.sprite(look, m, f); go = performance.now() - t < ms; } }
const FIRST = ['idle', 'hit', 'bad', 'king', 'ace', 'kingace'];
function shapeAll(done) { shapes.sort((a, b) => FIRST.indexOf(a[2]) - FIRST.indexOf(b[2])); const t = performance.now(), more = () => { shape(25); if (shapes.length && performance.now() - t < 3000) setTimeout(more, 0); else done(); }; more(); }
function wear(p, m, f) { if (g3 && m === 'ready') m = 'idle'; const b = g3 && p.blink < .13 && (m === 'idle' || m === 'bad'), k = (g3 ? '3' : '') + p.look + m + (RUNS[m] ? f : -1), id = k + (b ? 'b' : ''); if (p.worn === id) return; const c = art[k] || g3 && art['3' + p.look + 'idle' + (RUNS[m] ? f : -1)]; if (!c) return; p.worn = art[k] ? id : ''; const x = p.cv.getContext('2d'); x.clearRect(0, 0, PW, PH + G3.EX); x.drawImage(c, 0, 0); if (b) G3.blink(x, p.look, m); }

let fire = [];
function drawArena() { Fx.clear(); if (g3) { $('#bg').innerHTML = G3.bg(arena); $('#base').innerHTML = G3.base(arena); fire = Array.from(document.querySelectorAll('.fire')); $('#front').innerHTML = G3.front(arena); $('#plate').innerHTML = G3.plate(arena); return; } $('#bg').innerHTML = `<svg viewBox="0 0 1920 1080">${[fridgeBack, freezeBack, panBack][arena]()}</svg>`; $('#base').innerHTML = BASE[arena]; fire = Array.from(document.querySelectorAll('.fire')); $('#front').innerHTML = FRONT[arena]; $('#plate').innerHTML = plateSvg(arena); }

/* ---------- Hráči ---------- */
const fresh = () => ({ x: 0, y: 0, on: true, fall: 0, z: 0, cool: 0, push: 0, hold: 0, charge: 0, hurt: 0, frozen: 0, loose: 0, immune: 0, quick: 0, by: null, byT: 0, koBy: null, ace: false, still: 0, has: null, hasT: 0, sneeze: 0, stride: 0, lean: 0, think: R() * 2, want: 0, mark: 0 });
function add(id, name, kind, want) {
  let p = players.get(id);
  if (!p) { if (players.size > 7) { const b = all().filter(q => q.kind === 'bot').pop(); if (!b) return null; drop(b); }
    const free = FOOD_IDS.filter(f => f !== want && !all().some(q => q.look === f)), rob = want && all().find(q => q.look === want); if (rob) { rob.look = pick(free); dress(rob); } // robot potravinu prenechá
    p = Object.assign({ id, kind, look: want || pick(free), wins: 0, u: 0, v: 0, ax: 0, ay: 0, fx: 0, fy: 1 }, fresh(), { on: false });
    const e = p.el = document.createElement('div'); e.className = 'p'; e.innerHTML = '<div class="sh"></div><canvas></canvas><div class="has"></div><div class="pow"><i></i></div><div class="cube"></div><div class="aim"></div><div class="nm"></div>'; p.cv = e.children[1]; p.cv.width = PW; $('#field').appendChild(e); players.set(id, p); }
  p.name = String(name || '?').trim().slice(0, 12) || '?'; p.online = true; p.sent = ''; dress(p); return p;
}
function dress(p) { p.color = FOODS[p.look].color; p.el.children[0].style.borderColor = p.color; p.cv.height = PH + (g3 ? G3.EX : 0); p.el.children[5].innerHTML = g3 ? G3.arrow(FOOD_IDS.indexOf(p.look)) : `<svg viewBox="0 0 60 50"><path d="M6 6 54 25 6 44 16 25z" fill="${p.color}" stroke="#17303d" stroke-width="5" stroke-linejoin="round"/></svg>`; p.hasShown = null; p.el.children[6].textContent = p.name; p.el.children[6].style.borderColor = p.color; p.worn = ''; if (g3) ['idle', 'hit', 'ok'].forEach(m => G3.face(p.look, m)); prepare(p.look); }
function drop(p) { p.el.remove(); players.delete(p.id); }

/* ---------- Spojenie s mobilmi ---------- */
const post = (id, data) => HOME.post(id, data);
const buzz = (p, ms) => { if (p.kind === 'phone') post(p.id, { v: 'buzz', ms }); };
// Všetky mobily sa odpojili: hra sa zastaví a po návrate prvého pokračuje sama
const nobody = () => { const P = all(); return P.some(p => p.kind === 'phone') && !P.some(p => p.kind !== 'bot' && p.online); };
function receive(id, m) {
  let p = players.get(id);
  if (m.t === 'join') { const late = !p; p = add(id, m.name, 'phone', m.look); if (!p) return; if (late && phase === 'count') Object.assign(p, fresh(), { u: R() * .4 - .2, v: R() * .4 - .2, z: .5 }); Snd.take(); tags(); if (paused && $('#ptext').style.display === 'block') pause(false); return tell(p); }
  if (!p) return;
  if (m.t === 'leave') { p.online = false; p.ax = p.ay = p.hold = p.charge = 0; if (nobody()) { pause(true); $('#pause b').textContent = T('lonely'); $('#ptext').style.display = 'block'; } return; }
  if (m.t === 'j') { let x = +m.x / 100 || 0, y = +m.y / 100 || 0; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } p.ax = x; p.ay = y; if (l > .25) { p.fx = x / Math.min(1, l) || 0; p.fy = y / Math.min(1, l) || 0; const k = Math.hypot(p.fx, p.fy) || 1; p.fx /= k; p.fy /= k; } }
  else if (m.t === 'c') press(p); else if (m.t === 'd') release(p);
  else if (m.t === 'start') { if (paused) pause(false); else begin(); } else if (m.t === 'menu') { if (paused || phase === 'champ') leave(); else pause(true); }
}
// Mobil dostane správu, len keď sa preň niečo zmenilo
function tell(p) { if (p.kind !== 'phone') return;
  const s = { v: 's', phase, paused, name: p.name, look: p.look, color: p.color, on: p.on, wins: p.wins, has: p.has, iced: iced > 0 && icer !== p, small: !!shrink, stuck: !!p.stuck, frozen: p.frozen > 0, edge: p.on && Math.hypot(p.u, p.v) > size - .18, by: !p.on && p.koBy ? p.koBy.name : '', ace: p.ace ? p.ko : 0, boss: boss ? boss.name : '', me: boss === p, arena }, k = JSON.stringify(s);
  if (k !== p.sent) { p.sent = k; post(p.id, s); } }

/* ---------- Pravidlá ---------- */
let paused = false;
function pause(on) { if (on && (phase === 'lobby' || phase === 'champ')) return; paused = on; all().forEach(p => { p.hold = p.charge = p.ax = p.ay = 0; }); $('#pause').style.display = on ? 'flex' : 'none'; $('#pause b').textContent = T('paused'); $('#ptext').style.display = 'none'; if (on) $('#goon').focus(); else if (document.activeElement) document.activeElement.blur(); }
function begin() { const again = phase === 'champ'; if (!again && phase !== 'lobby') return; Snd.wake(); all().forEach(p => { p.wins = p.ko = 0; }); roundNo = 0; Voice.fresh(); round(again); }
const lose = q => { q.el.remove(); q.sh.remove(); items.splice(items.indexOf(q), 1); };
function fallItem() { const t = R() * 6.28, r = (.1 + R() * .6) * (shrink ? .6 : 1), kind = pick(KINDS[pick(['self', 'self', 'one', 'all', 'plate', 'plate', 'bad'])][1]), q = { h: 1.3, jump: 0, kind, u: Math.cos(t) * r, v: Math.sin(t) * r, el: document.createElement('div'), sh: document.createElement('div'), t: 9 };
  q.el.className = 'item'; q.sh.className = 'itemsh'; q.el.innerHTML = discOf(kind); $('#field').appendChild(q.sh); $('#field').appendChild(q.el); items.push(q); }
function clean() { kos.forEach(k => k.el.remove()); kos = []; aces = []; aceT = 0; all().forEach(p => { p.ace = false; p.el.children[6].textContent = p.name; }); $('#big').className = ''; items.slice().forEach(lose); shrink = null; size = 1; iced = 0; icer = null; puddles.forEach(q => q.el.remove()); puddles = []; tilt = 0; swayT = 0; stop = slowmo = quake = 0; boss = null; }
function round(again) {
  all().filter(p => !p.online).forEach(drop); if (all().length < 2) return leave();
  const next = choice === 'mix' ? roundNo % 3 : choice; const scene = next !== arena || roundNo === 0 && again !== true; if (next !== arena || !$('#plate').firstChild) { arena = next; drawArena(); } roundNo++; clean(); const P = all(), turn = R() * 6.28;
  P.forEach((p, i) => { const a = turn + i / P.length * 6.283; Object.assign(p, fresh(), { u: Math.cos(a) * .6, v: Math.sin(a) * .6, fx: -Math.cos(a), fy: -Math.sin(a), z: .5 + i * .07 }); });
  phase = 'count'; left = 3.005; clockT = 4; time = LONG; nextItem = 1; nextShrink = 10 + R() * 5; $('#big').textContent = ''; if (scene) Voice.say(['start' + arena], 1, true); hud(); tags();
}
// Späť do menu hlavnej hry
let left_ = false; function leave() { if (left_) return; left_ = paused = true; HOME.quit(); }
// Ťuknutie = slabé a rýchlo pripravené, dlhé držanie = silné, ale dlho sa obnovuje. Pri nabíjaní sa ide pomalšie
// Kým sa šťuchnutie obnovuje, tlačidlo je mŕtve: treba ho stlačiť znova, keď je pripravené
function press(p) { p.hold = p.cool <= 0 && p.frozen <= 0 ? 1 : 0; }
const unload = p => { if (p.charge > 0 && p.kind === 'phone') post(p.id, { v: 'zero' }); p.charge = 0; };
// Veľmi jemná pomoc s mierením: ak je súper skoro v smere, šťuchnutie sa k nemu stočí najviac o 7 stupňov
function help7(p) { let best = .35; const me = Math.atan2(p.fy, p.fx); let turn = 0; for (const q of live()) { if (q === p) continue; const x = q.u - p.u, y = q.v - p.v; if (Math.hypot(x, y) > .6) continue; let a = Math.atan2(y, x) - me; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) < best) { best = Math.abs(a); turn = clamp(a * .4, -.12, .12); } } p.fx = Math.cos(me + turn); p.fy = Math.sin(me + turn); }
function release(p) { const q = Math.min(1, p.charge / FULL), was = p.hold; p.hold = 0; p.charge = 0; if (!was || phase !== 'play' || !p.on || p.cool > 0 || p.frozen > 0) return;
  help7(p); const k = (.8 + q * .95) * force(p); p.x += p.fx * k; p.y += p.fy * k; p.push = .22 + q * .16; p.loose = p.push; p.cool = .55 + q * 1.65; Snd.dash(q); const [X, Y] = at(p.u, p.v); Fx.dust(X, Y, 4 + Math.round(q * 6), '#fff'); if (p.kind === 'phone') post(p.id, { v: 'cool', ms: Math.round(p.cool * 1000) }); }
function finish(w) { phase = 'won'; left = 3.4; boss = w; w.wins++; w.hold = w.charge = 0; w.has = null; items.slice().forEach(lose); slowmo = .7; const end = w.wins >= WINS; if (end) { phase = 'champ'; aceT = 1.2; left = 60; } $('#big').className = 'top'; $('#big').textContent = T(end ? 'b_champ' : 'b_point', { x: w.name }); if (end) Voice.say(['champ0', 'champ1'], 1, true); else Voice.say(['win0', 'win1'], .35); Snd.win(); tags(); hud(); }
// Kto koho zhodil: ráta sa šťuchnutie alebo kýchnutie z posledných 2,5 sekundy
let kos = [], aces = [], aceT = 0;
function credit(p) { const k = p.by; if (!k || clockT - p.byT > 2.5 || !players.has(k.id)) return; k.ko = (k.ko || 0) + 1; p.koBy = k; const el = document.createElement('div'), [X, Y] = at(p.u, p.v); el.className = 'ko'; el.innerHTML = `${faceOf(k.look, 'ok')}${g3 ? G3.arrow(8) : `<svg viewBox="0 0 40 40"><path d="M4 14h16V5l17 15-17 15v-9H4z" fill="#e2382d" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/></svg>`}${faceOf(p.look, 'hit')}`; $('#field').appendChild(el); kos.push({ el, t: 0, x: clamp(X, 190, 1730), y: clamp(Y - 190, 330, 700) }); }
// Na konci hry: kto zhodil najviac, dostane na hlavu hrniec a postaví sa k víťazovi
function award() { const top = Math.max.apply(null, all().map(p => p.ko || 0)); aces = top ? all().filter(p => p.ko === top).slice(0, 3) : []; let side = 0; aces.forEach(p => { p.ace = true; p.el.children[6].textContent = T('b_ace', { n: top }); if (p === boss) return; p.fall = p.x = p.y = p.frozen = p.hurt = 0; p.has = null; p.u = [.4, -.4, .4][side]; p.v = [.25, .25, -.25][side++]; const [X, Y] = at(p.u, p.v); Fx.burst(X, Y - 80, 14, ['#ffd21f', '#fff'], 300); }); if (aces.length) Snd.clang(); }
function out(p) { credit(p); p.on = false; p.fall = .001; p.has = null; p.hold = p.charge = 0; Snd.fall(); if (live().length > 1) Voice.say(['fall0', 'fall1', 'fall2', 'fall3', 'fall4', 'fall5'], .4); buzz(p, 350); tags(); }
function take(p, kind) {
  const I = ITEMS[kind], [X, Y] = at(p.u, p.v); if (I.kind === 'bad') Voice.say([kind, 'bad0'], .8); else if (LINES.indexOf(kind) >= 0) Voice.say([kind], .25); Snd.take(); Fx.burst(X, Y - 60, 10, ['#ffd21f', '#fff'], 260); buzz(p, 40); p.mark = .8; p.markArt = kind; gift(p, kind, I.time || LASTS[kind]);
  if (kind === 'ice') { iced = I.time; icer = p; Snd.ice(); return; }
  if (kind === 'honey') { if (puddles.length > 1) puddles.shift().el.remove(); const el = document.createElement('div'); el.className = 'honey'; el.innerHTML = g3 ? G3.honey : honeySvg; $('#field').appendChild(el); puddles.push({ u: p.u, v: p.v, t: 9, own: p, free: 1.5, el }); return; }
  if (kind === 'pepper') { p.sneeze = .55; return; } if (kind === 'shrink') { p.quick = 3; if (!shrink) shrink = { t: 0, to: .66, hold: 5 }; Fx.ring(CX, CY, 700, '#dff5ff'); return; } if (kind === 'sway') { swayT = 5; quake = .3; Fx.burst(X, Y - 60, 18, ['#e8395a', '#ffb3c2'], 420); return; }
  if (kind === 'blizzard') { for (let i = 0; i < 46; i++) Fx.add({ x: -40 - R() * 500, y: 380 + R() * 470, vx: 1900 + R() * 900, vy: (R() - .5) * 90, r: 6 + R() * 16, life: 1.2, c: i % 3 ? '#fff' : '#bfe8fb', a: .85 }); live().forEach(q => { if (q !== p) hex(q, 1.5); }); return; } if (kind === 'badfrost') return hex(p, 1.8); if (kind === 'badraisin') return hex(p, 'small');
  if (kind === 'frost' || kind === 'raisin') { const q = nearest(p); if (q) { const [x, y] = at(q.u, q.v); for (let i = 0; i < 14; i++) Fx.add({ x: X, y: Y - 70, vx: (x - X) * 2.4 + (R() - .5) * 220, vy: (y - Y) * 2.4 - 260 + (R() - .5) * 160, g: 1250, r: 7 + R() * 4, life: .6, c: kind === 'frost' ? '#8fd14f' : '#6b3a78' }); hex(q, kind === 'frost' ? 1.8 : 'small'); } return; }
  p.has = kind; p.hasT = I.time;
}
function sneeze(p) { const [X, Y] = at(p.u, p.v); Fx.ring(X, Y, 430, '#fff'); Fx.burst(X, Y - 60, 16, ['#4a4038', '#8b7a6a', '#fff'], 420); Snd.sneeze(); quake = .3;
  for (const q of live()) if (q !== p) { const x = q.u - p.u, y = q.v - p.v, l = Math.hypot(x, y) || .01; if (l < .7) { const k = 1.25 * (1 - l / .95); q.x += x / l * k; q.y += y / l * k; q.hurt = .35; q.loose = .5; unload(q); q.by = p; q.byT = clockT; buzz(q, 90); } } }
function ai(p, d) {
  const o = live().filter(q => q !== p), r = Math.hypot(p.u, p.v), M = shrink ? Math.min(size, shrink.to) : size; if (!o.length) { p.ax = p.ay = 0; return; } let f = o[0]; for (const q of o) if (Math.hypot(q.u - p.u, q.v - p.v) < Math.hypot(f.u - p.u, f.v - p.v)) f = q;
  let x = f.u - p.u, y = f.v - p.v; const far = Math.hypot(x, y); const item = items.filter(q => ITEMS[q.kind].kind !== 'bad').sort((a, b) => Math.hypot(a.u - p.u, a.v - p.v) - Math.hypot(b.u - p.u, b.v - p.v))[0]; if (item && Math.hypot(item.u - p.u, item.v - p.v) < far * 1.4 && !p.has) { x = item.u - p.u; y = item.v - p.v; }
  const l = Math.hypot(x, y) || 1, w = Math.sin(clockT * 1.4 + p.name.charCodeAt(5)) * .7; x /= l; y /= l; [x, y] = [x - y * w, y + x * w];
  if (r > M * .55) { x -= p.u / r * (r - M * .45) * 5; y -= p.v / r * (r - M * .45) * 5; } x -= tilt * .05 + p.x * .5; y -= p.y * .5; const k = Math.hypot(x, y) || 1; p.ax = x / k * .9; p.ay = y / k * .9; if (far < .7) { p.fx = (f.u - p.u) / far; p.fy = (f.v - p.v) / far; } else { p.fx = x / k; p.fy = y / k; } p.think -= d;
  if (p.hold) { if (p.charge >= p.want && far < .5 || p.charge > 1.6) { release(p); p.think = 1 + R() * 1.8; } } else if (p.think < 0 && p.cool <= 0 && far < .7 && r < M * .8) { p.hold = 1; p.want = R() * R() * FULL; }
}
function step(d) {
  clockT += d; played += d;
  if (phase === 'count') { const n = Math.ceil(left); left -= d; const m = Math.ceil(left); for (const p of all()) p.z = Math.max(0, p.z - d); if (m !== n && m > 0) { $('#big').textContent = m; Snd.tick(); } if (left <= 0) { phase = 'play'; $('#big').className = 'top'; $('#big').textContent = T('b_go'); left = .9; Snd.go(); } return; }
  if (phase === 'play') { if (time > 0 && time <= d) Voice.say(['late'], .5); time -= d; if (left > 0 && (left -= d) <= 0) $('#big').textContent = ''; }
  else if (phase === 'champ') { if (aceT > 0 && (aceT -= d) <= 0) award(); if ((left -= d) <= 0) return leave(); } // bez voľby sa po minúte vráti menu
  else if (phase === 'won') { left -= d; if (left <= 0) return round(); }
  // Víťaz príde dopredu do stredu, aby ho nápis nezakryl
  if (boss) { const k = Math.min(1, d * 3.5); boss.x = boss.y = boss.ax = boss.ay = 0; boss.u -= boss.u * k; boss.v += (.42 - boss.v) * k; }
  const game = phase === 'play', L = live(), late = Math.max(0, -time), slip = ARENA[arena].slip;
  // Kývanie: stále silnejšie, a kto už spadol, môže páčkou kývať táckou zdola
  let down = 0; for (const p of all()) if (!p.on && p.kind !== 'bot') down += p.ax;
  tilt += ((game ? Math.sin(clockT / 1.4) * (.8 + (LONG - Math.max(0, time)) / 9 + Math.min(4, late * .5)) + clamp(down, -1, 1) * 2.4 + (swayT > 0 ? Math.sin(clockT * 2.3) * 5 : 0) : 0) - tilt) * Math.min(1, d * 3);
  // Zmenšenie: 1,6 s varuje, potom sa tácka stiahne a po chvíli sa vráti. V nadstavenom čase ostane malá
  if (game && !shrink && (nextShrink -= d) <= 0) { shrink = { t: 0, to: .66, hold: 5 }; Snd.warn(); for (const p of L) buzz(p, 60); }
  if (shrink) { const s = shrink, was = s.t; s.t += d; if (Math.floor(was / .4) !== Math.floor(s.t / .4) && s.t < 1.6) Snd.warn(); const q = s.t < 1.6 ? 0 : s.t < 2.8 ? (s.t - 1.6) / 1.2 : s.t < 2.8 + s.hold ? 1 : 1 - (s.t - 2.8 - s.hold) / 1.4; size = 1 - (1 - s.to) * (q <= 0 ? 0 : q >= 1 ? 1 : q * q * (3 - 2 * q)); if (q < 0 && s.t > 3) { shrink = null; size = 1; nextShrink = 9 + R() * 5; } else if (late > 0 && s.t > 2.8 && s.t < 2.8 + s.hold) s.t = Math.min(s.t, 2.9); }
  if (swayT > 0) swayT -= d; if (iced > 0 && (iced -= d) <= 0) icer = null;
  for (let i = puddles.length; i--;) { const q = puddles[i]; q.free -= d; if ((q.t -= d) <= 0) { q.el.remove(); puddles.splice(i, 1); } }
  for (const p of L) {
    if (game && p.kind === 'bot') ai(p, d); p.cool = Math.max(0, p.cool - d); p.push = Math.max(0, p.push - d); p.hurt = Math.max(0, p.hurt - d); p.immune = Math.max(0, p.immune - d); p.quick = Math.max(0, p.quick - d); if (p.frozen > 0 && (p.frozen -= d) <= 0) { p.frozen = 0; p.immune = 1; } p.z = Math.max(0, p.z - d); if (p.has && (p.hasT -= d) <= 0) p.has = null; if (p.sneeze > 0 && (p.sneeze -= d) <= 0 && game) sneeze(p);
    p.stuck = puddles.some(q => (q.own !== p || q.free < -4) && Math.hypot(q.u - p.u, q.v - p.v) < .2); if (p.hold && p.cool <= 0 && game && !p.frozen) p.charge += d; else p.charge = 0;
    // Chôdza reaguje hneď (grip). Po zásahu, pri výpade a na ľade sa postavička chvíľu kĺže (loose)
    const slide = iced > 0 && icer !== p, can = game && !p.frozen, top = can ? 1.02 * (p.has === 'butter' ? 1.45 : p.quick > 0 ? 1.3 : 1) * (p.charge > .12 ? 1 - .6 * Math.min(1, p.charge / FULL) : 1) * (p.stuck ? .45 : 1) : 0, out1 = late ? Math.min(.75, .12 + late * .06) : 0; p.loose = Math.max(0, (p.loose || 0) - d);
    const tx = p.ax * top + (game ? tilt * .035 + p.u * out1 : 0), ty = p.ay * top * 1.2 + (game ? p.v * out1 : 0);
    if (game) {
      if (arena === 2 && !iced && !p.frozen) { p.still = Math.hypot(p.ax, p.ay) < .3 ? p.still + d : 0; if (p.still > 1.2) { const t = R() * 6.28; p.x += Math.cos(t) * .5; p.y += Math.sin(t) * .5; p.still = .4; p.z = .3; p.hurt = .25; p.loose = .25; const [X, Y] = at(p.u, p.v); Fx.dust(X, Y, 6, '#fff'); buzz(p, 60); } } }
    const rate = p.loose > 0 || p.frozen > 0 ? slip * .9 : slide ? 1.5 : arena === 1 && !(iced > 0) ? 3.6 : 11, f = 1 - Math.exp(-rate * d); p.x += (tx - p.x) * f; p.y += (ty - p.y) * f; p.u += p.x * d; p.v += p.y * d;
    if (game) for (const q of items) if (q.h <= 0 && Math.hypot(p.u - q.u, p.v - q.v) < .17) { lose(q); take(p, q.kind); break; }
  }
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const p = L[i], q = L[j], x = q.u - p.u, y = q.v - p.v, l = Math.hypot(x, y) || .01, over = SIZE * (body(p) + body(q)) - l; if (over <= 0) continue;
    const nx = x / l, ny = y / l, mp = weight(p), mq = weight(q), sum = mp + mq; p.u -= nx * over * mp / sum; p.v -= ny * over * mp / sum; q.u += nx * over * mq / sum; q.v += ny * over * mq / sum;
    const s = (p.x - q.x) * nx + (p.y - q.y) * ny; if (s <= 0 || !game) continue; const h = s * .95 + .12, guard = (me, foe) => me.has === 'lid' && foe.push && s > .4 ? .12 : 1, gp = guard(p, q), gq = guard(q, p), A = (p.push ? .35 : 1) * mp * gp * (gq < 1 ? 2.6 : 1), B = (q.push ? .35 : 1) * mq * gq * (gp < 1 ? 2.6 : 1); p.x -= nx * h * A; p.y -= ny * h * A; q.x += nx * h * B; q.y += ny * h * B;
    if (gp < 1) p.has = null; if (gq < 1) q.has = null;
    if (s > .4) { const [X, Y] = at((p.u + q.u) / 2, (p.v + q.v) / 2); Fx.burst(X, Y - 70, Math.min(16, Math.round(s * 9)), ['#ffd21f', '#fff', '#ff8a1f'], 240 + s * 160); if (gp < 1 || gq < 1) Snd.clang(); else Snd.bump(s); if (s > .9) { for (const f of [p, q]) if (f.frozen > .1) { f.frozen = 0; f.immune = 1; Fx.burst(X, Y - 70, 16, ['#fff', '#a7dcf5', '#d6f2ff'], 520); Snd.ice(); } stop = .055; quake = Math.min(.3, s * .16); }
      for (const [me, foe] of [[p, q], [q, p]]) if (me.push) { if (!foe.push) { foe.hurt = .3; foe.loose = Math.min(.75, .22 + s * .3); me.loose = 0; unload(foe); foe.by = me; foe.byT = clockT; } buzz(foe, 90); } } }
  if (game) {
    const off = L.filter(p => Math.hypot(p.u, p.v) > size + .01).sort((p, q) => Math.hypot(q.u, q.v) - Math.hypot(p.u, p.v)); for (const p of off) if (live().length > 1) out(p);
    for (const q of items.slice()) { q.t -= d; if (q.h > 0 && (q.h -= d) <= 0) { q.jump = .35; Snd.bump(.1); const [X, Y] = at(q.u, q.v); Fx.dust(X, Y, 7, '#fff'); } if (q.jump > 0) q.jump -= d; if (q.t < 0 || Math.hypot(q.u, q.v) > size) lose(q); }
    if ((nextItem -= d) <= 0) { if (items.length < (L.length > 4 ? 3 : 2)) fallItem(); nextItem = 1.6 + R() * 1.6; }
    if (live().length < 2) finish(live()[0]);
  }
}

/* ---------- Kreslenie: hýbu sa len hotové vrstvy ---------- */
let tc = 1, ts = 0;
function at(u, v) { const x = u * RX, y = v * RY; return [CX + x * tc - y * ts, CY + y * tc + x * ts]; }
// Menovky sa postavia raz, potom sa mení len to, čo treba
let tagKey = '';
function tags() { const P = all(), key = g3 + P.map(p => p.id + p.look + p.name).join('|'); if (key === tagKey) { P.forEach((p, i) => { const e = $('#tags').children[i], off = !(p.on || phase === 'lobby'); e.classList.toggle('off', off); e.querySelectorAll('i').forEach((o, n) => o.classList.toggle('on', n < p.wins)); }); return; } tagKey = key;
  $('#tags').innerHTML = all().map(p => `<div class="tag${players.size > 6 ? ' many' : ''}${p.on || phase === 'lobby' ? '' : ' off'}" style="border-color:${p.color}"><div class="mini">${faceOf(p.look)}</div><div>${esc(p.name)}<br>${[0, 1, 2].map(i => `<i class="${i < p.wins ? 'on' : ''}"></i>`).join('')}</div></div>`).join(''); }
function hud() { const end = phase === 'champ', box = $('#again'); if (end && box.style.display !== 'flex') { box.style.display = 'flex'; $('#more').focus(); } else if (!end) box.style.display = 'none'; $('#name').textContent = T('b_arena' + arena); $('#clock').style.visibility = end ? 'hidden' : 'visible'; }
let shownT = '';
const set = (e, k, v) => { if (e['_' + k] !== v) { e['_' + k] = v; e.style[k] = v; } };
const plate = $('#plate'), ring = $('#ring'), frost = $('#frost');
// Nálev na poličke: dýcha, žmurká, obzerá sa, občas sa nakloní, poskočí alebo natiahne. Keď niekto spadne, pozrie sa za ním
const N = { t: 0, blink: 2, act: '', at: 0, next: 4, look: 1.5, gx: 0, gy: 0, x: 0, y: 0, ko: null };
function nalev(d) { const h = $('#host'), eyes = h.querySelector('.pupils'), lid = h.querySelector('.klip'); N.t += d; N.at += d;
  if ((N.blink -= d) < 0) N.blink = R() < .2 ? .32 : 2.2 + R() * 3.5; set(lid, 'opacity', N.blink < .13 ? 1 : 0);
  const k = kos[kos.length - 1]; if (k && k !== N.ko) { N.ko = k; N.gx = clamp((k.x - 1680) / 500, -1, 1); N.gy = 1; N.look = 1.6; if (!N.act && R() < .5) { N.act = 'hop'; N.at = 0; } }
  else if ((N.look -= d) < 0) { const on = phase === 'play' && R() < .6; N.gx = on ? -.9 : phase === 'champ' ? -.8 : R() * 2 - 1; N.gy = on ? .8 : phase === 'champ' ? .7 : R() * 1.2 - .5; N.look = 1.4 + R() * 2.6; }
  const g = Math.min(1, d * 9); N.x += (N.gx * 7 - N.x) * g; N.y += (N.gy * 7 - N.y) * g; const look = `translate(${Math.round(N.x * 2) / 2} ${Math.round(N.y * 2) / 2})`; if (N.eyes !== look) { N.eyes = look; eyes.setAttribute('transform', look); }
  if (!N.act && (N.next -= d) < 0) { N.act = pick(['lean', 'lean', 'hop', 'stretch', 'shake']); N.at = 0; N.next = 5 + R() * 6; }
  let up = 0, rot = Math.sin(N.t * .9) * .8, sy = 1 + Math.sin(N.t * 2.1) * .012; const u = N.at / { lean: 1.8, hop: .7, stretch: 1.3, shake: .8, '': 1 }[N.act];
  if (N.act && u >= 1) N.act = ''; else if (N.act) { const s = Math.sin(u * Math.PI); if (N.act === 'lean') rot -= 9 * Math.min(1, s * 1.5); else if (N.act === 'hop') { up = s * 26; sy += Math.cos(u * 6.283) * -.05; } else if (N.act === 'stretch') sy += s * .1; else rot += Math.sin(u * 25) * 5 * s; }
  if (g3) { N.talk = clamp((N.talk || 0) + (Voice.talking ? d : -d) * 5, 0, 1); set(h.children[1], 'opacity', N.talk.toFixed(2)); set(h.children[0], 'opacity', Math.min(1, 2 - N.talk * 2).toFixed(2)); set(h.children[2], 'opacity', N.talk > .9 && Math.sin(N.t * 17) + Math.sin(N.t * 11) > .3 ? 1 : 0); }
  if (Voice.talking) { up += Math.abs(Math.sin(N.t * 9)) * 9; rot += Math.sin(N.t * 7) * 3; }
  N.wave = (N.wave || 0) + ((up * .9 + Math.abs(rot) * 1.5) - (N.wave || 0)) * Math.min(1, d * 7); h.querySelectorAll('.cip').forEach((c, i) => set(c, 'transform', `rotate(${((i ? 68 : 34) - N.wave * (i ? 1 : .8) + Math.sin(N.t * 2.6 + i * 1.3) * 6 + Math.sin(N.t * 5.1 + i) * 2).toFixed(1)}deg) scaleY(${(1 + Math.sin(N.t * 3.7 + i * 2) * .12).toFixed(3)})`));
  set(h, 'transform', `translateY(${(-up).toFixed(1)}px) rotate(${rot.toFixed(2)}deg) scale(${(2 - sy).toFixed(4)},${sy.toFixed(4)})`); }
function paint(d) {
  const S = all().filter(p => p.on);
  const t = tilt * Math.PI / 180; tc = Math.cos(t); ts = Math.sin(t); quake = Math.max(0, quake - d); const qx = quake ? Math.sin(clockT * 90) * quake * 40 : 0, qy = quake ? Math.cos(clockT * 77) * quake * 26 : 0;
  for (const e of [$('#field'), $('#front')]) set(e, 'transform', `translate(${qx.toFixed(1)}px,${qy.toFixed(1)}px)`); const turned = `rotate(${tilt.toFixed(3)}deg) scale(${size.toFixed(4)})`; set(plate, 'transform', turned);
  const warn = shrink && shrink.t < 2.8; if (!warn) set(ring, 'opacity', '0'); else { set(ring, 'transform', turned); set(ring, 'opacity', (.25 + .75 * Math.abs(Math.sin(shrink.t * 7))).toFixed(2)); }
  if (!(iced > 0)) set(frost, 'opacity', '0'); else { set(frost, 'transform', turned); set(frost, 'opacity', Math.min(1, (ITEMS.ice.time - iced) * 3, iced * 1.5).toFixed(2)); }
  fire.forEach((f, i) => { f.style.transform = `scaleY(${(1 + Math.sin(clockT * (9 + i * 3) + i * 2) * .16 + Math.sin(clockT * 23) * .06).toFixed(3)})`; });
  for (const q of puddles) { const [x, y] = at(q.u, q.v), k = Math.min(1, (9 - q.t) * 4, q.t * 2); q.el.style.transform = `translate(${(x - 150).toFixed(1)}px,${(y - 55).toFixed(1)}px) rotate(${tilt.toFixed(2)}deg) scale(${Math.max(.01, k).toFixed(3)})`; }
  for (const p of all()) {
    if (g3 && (p.blink = (p.blink === undefined ? R() * 4 : p.blink) - d) < 0) p.blink = R() < .15 ? .3 : 2 + R() * 3.5;
    if (phase === 'lobby' || !p.on && !p.fall && !p.ace) { set(p.el, 'display', 'none'); tell(p); continue; } // kto prišiel uprostred kola, čaká na ďalšie
    let [x, y] = at(p.u, p.v), k = 1.1 + p.v * .16, z = 1000 + Math.round(y), hide = false; p.scale = (p.scale || 1) + ((p.has === 'chili' ? 1.34 : p.has === 'small' ? .66 : 1) - (p.scale || 1)) * Math.min(1, d * 9); k *= p.scale;
    const v = Math.hypot(p.x, p.y), going = Math.hypot(p.ax, p.ay) > .15 && p.on && !p.frozen; p.lean += (clamp(p.x * 13 + (going ? p.ax * 5 : 0), -20, 20) - p.lean) * Math.min(1, d * 12); let rot = p.lean, up = 0, sx = 1, sy = 1;
    if (p.fall) { p.fall += d; p.u += p.x * d; y += 1500 * p.fall * p.fall; up = 90 * Math.sin(Math.min(1, p.fall * 3) * Math.PI) ; rot = p.fall * 300 * (p.x < 0 ? -1 : 1); z = p.v < 0 ? 100 : 2400; hide = y > 1330 || (p.v < 0 && p.fall > .4); wear(p, 'hit', -1); }
    else { if (going || v > .2) p.stride += d * (going ? 1.4 + v * 1.7 : v * .8); const c = p.charge > .12 ? Math.min(1, p.charge / FULL) : 0, m = p === boss ? (p.ace ? 'kingace' : 'king') : p.ace ? 'ace' : p.hurt || p.frozen || p.sneeze > 0 ? 'hit' : p.push || c ? 'ready' : p.on && Math.hypot(p.u, p.v) > size - .18 ? 'bad' : 'idle';
      wear(p, m, going && !c ? Math.floor(p.stride * FR()) % FR() : -1); up = (going ? Math.abs(Math.sin(p.stride * 6.283)) * 7 : 0) + (p.z > 0 ? Math.sin(Math.min(1, p.z / .5) * Math.PI) * 90 : 0); if (p === boss) { const b = Math.abs(Math.sin(clockT * 5.2)); up += b * 46; sy = .94 + b * .1; sx = 2 - sy; } else if (p.ace) up += Math.abs(Math.sin(clockT * 4 + p.u * 5)) * 24;
      if (p.push) { sx = 1.14; sy = .9; } else if (c) { sx = 1 + c * .16; sy = 1 - c * .14; x += Math.sin(clockT * 70) * c * 4; } else if (p.hurt) { sx = .92; sy = 1.08; } else if (!going) { const b = Math.sin(clockT * 4 + p.u * 9) * .018; sx = 1 - b; sy = 1 + b; } }
    set(p.el, 'display', hide ? 'none' : 'block'); if (hide) continue; set(p.el, 'zIndex', z); p.el.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${k.toFixed(3)})`;
    p.cv.style.transform = `translateY(${(-up).toFixed(2)}px) rotate(${rot.toFixed(2)}deg) scale(${(sx * (FIT[p.look] || [1])[0]).toFixed(3)},${(sy * (FIT[p.look] || [1, 1])[1]).toFixed(3)})`; set(p.el.children[0], 'visibility', p.fall ? 'hidden' : 'visible');
    // Kto stojí vpredu a zakrýva niekoho za sebou, spriehľadnie, aby každý videl, kde je
    const hides = !p.fall && S.some(q => q !== p && p.v - q.v > .02 && p.v - q.v < .6 && Math.abs(p.u - q.u) < .12); p.see = (p.see === undefined ? 1 : p.see) + ((hides ? .5 : 1) - (p.see === undefined ? 1 : p.see)) * Math.min(1, d * 10); set(p.cv, 'opacity', p.see > .98 ? '1' : p.see.toFixed(2));
    const pw = p.el.children[3], c1 = !p.fall && p.charge > .12 ? Math.min(1, p.charge / FULL) : 0; set(pw, 'display', c1 ? 'block' : 'none'); if (c1) { pw.firstChild.style.transform = `scaleX(${c1.toFixed(2)})`; set(pw.firstChild, 'backgroundColor', c1 >= 1 ? '#e2382d' : '#ffd21f'); }
    const cu = p.el.children[4], ic = p.frozen > 0 && !p.fall; set(cu, 'display', ic ? 'block' : 'none'); if (ic) set(cu, 'opacity', Math.min(1, p.frozen * 5).toFixed(2));
    // Šípka na zemi ukazuje, kam mierim; pri nabíjaní sa predlžuje. Meno je vidno len na začiatku kola
    const am = p.el.children[5], aim = !p.fall && !boss && !p.frozen && phase !== 'count' && (p.kind !== 'bot' || c1 > 0); set(am, 'display', aim ? 'block' : 'none');
    if (aim) { const far = 84 + c1 * 58, px = p.fx * far, py = p.fy * far * .42; am.style.transform = `translate(${(px - 30).toFixed(1)}px,${(py - 25).toFixed(1)}px) rotate(${(Math.atan2(p.fy * .42, p.fx) * 57.3).toFixed(1)}deg) scale(${(.9 + c1 * .5).toFixed(2)})`; }
    set(p.el.children[6], 'display', phase === 'count' && left < 3.4 || p.ace ? 'block' : 'none'); set(p.el.children[6], 'top', p.ace ? '26px' : '-262px');
    if (p.mark > 0) p.mark -= d; const h = p.fall ? '' : p.has ? p.has : icer === p ? 'ice' : p.mark > 0 ? p.markArt : ''; if (p.hasShown !== h) { p.hasShown = h; p.el.children[2].innerHTML = h ? discOf(h) : ''; }
    p.puff = (p.puff || 0) - d; if (Fx.rich && going && v > .32 && p.puff < 0) { p.puff = p.has === 'butter' || p.quick > 0 ? .06 : .2; Fx.dust(x, y, 1, p.has === 'butter' ? '#ffe07a' : '#fff'); }
    tell(p);
  }
  // Powerup padá zhora: najprv je vidno len tieň, kam dopadne
  for (const q of items) { const [x, y] = at(q.u, q.v), h = Math.max(0, q.h), up = h * h * 620 + (q.jump > 0 ? Math.sin(q.jump / .35 * Math.PI) * 40 : 0) + (h ? 0 : 5 + Math.sin(clockT * 4 + q.u * 9) * 5), g = 1 - Math.min(1, h / 1.3) * .6;
    q.el.style.transform = `translate(${(x - 52).toFixed(2)}px,${(y - 92 - up).toFixed(2)}px) rotate(${(h * 200).toFixed(1)}deg)`; set(q.el, 'zIndex', h > 0 ? 2500 : 1000 + Math.round(y)); q.sh.style.transform = `translate(${(x - 60).toFixed(2)}px,${(y - 18).toFixed(2)}px) scale(${g.toFixed(3)})`; }
  for (const k of kos.slice()) { k.t += d; if (k.t > 1.8) { k.el.remove(); kos.splice(kos.indexOf(k), 1); continue; } const g = Math.min(1, k.t * 7); k.el.style.transform = `translate(${(k.x - 135).toFixed(1)}px,${(k.y - k.t * 26).toFixed(1)}px) scale(${(g < 1 ? .5 + g * .6 : 1).toFixed(3)})`; k.el.style.opacity = k.t > 1.5 ? ((1.8 - k.t) / .3).toFixed(2) : 1; }
  const s = time > 0 ? '0:' + String(Math.ceil(time)).padStart(2, '0') : T('b_hold'); if (shownT !== s) { shownT = s; $('#clock').textContent = s; $('#clock').className = time <= 10 ? 'hot' : ''; }
  nalev(d); Fx.step(d);
}

/* ---------- Diaľkový ovládač. Klávesy chodia sem alebo do hlavnej stránky, podľa toho, čo je práve označené ---------- */
const open_ = () => helping ? $('#help') : paused ? $('#pause') : phase === 'champ' ? $('#again') : null;
function key(k, far) {
  if (/^(Escape|Backspace|GoBack)$/.test(k)) { if (helping) HOME.shut(); else if (phase === 'champ') leave(); else if (phase !== 'lobby') pause(!paused); return true; }
  const b = open_() ? Array.from(open_().querySelectorAll('button')) : [], i = b.indexOf(document.activeElement); if (!b.length) return /^Arrow/.test(k);
  if (/^Arrow/.test(k)) { b[i < 0 ? 0 : (i + (/Right|Down/.test(k) ? 1 : b.length - 1)) % b.length].focus(); return true; }
  if (far && (k === 'Enter' || k === ' ')) { b[Math.max(0, i)].click(); return true; } return false;
}
addEventListener('keydown', e => { if (key(e.key)) e.preventDefault(); });
$('#more').onclick = () => { $('#more').blur(); begin(); }; $('#home').onclick = $('#quit').onclick = leave; $('#goon').onclick = () => pause(false); $('#close').onclick = () => HOME.shut();
// Rámček „?“: o čo ide, ovládanie a všetky powerupy
let helping = false; const word = k => T('b_i_' + k).split('|');
function help() { helping = true; stage.classList.add('info'); $('#cols').innerHTML = Object.keys(KINDS).map(k => `<div class="col"><h3 style="background:${KINDS[k][0]}">${esc(T('b_k_' + k))}</h3>${KINDS[k][1].map(i => `<div class="row">${discOf(i)}<p><b>${esc(word(i)[0])}</b>${esc(word(i)[1])}</p></div>`).join('')}</div>`).join(''); $('#help').style.display = 'block'; $('#close').focus(); }
const fit = () => { const k = Math.min(innerWidth / 1920, innerHeight / 1080); stage.style.transform = `translate(${(innerWidth - 1920 * k) / 2}px,${(innerHeight - 1080 * k) / 2}px) scale(${k})`; }; addEventListener('resize', fit); fit();
// Bojový pás na viečku: čelenka s uhorkou, uzol na boku a dva konce, ktoré vejú
const BELT = on => on ? '<div class="cip"></div><div class="cip"></div><div class="pas"></div>' : `${[0, 1].map(() => `<div class="cip"><svg viewBox="0 0 52 22"><path d="M2 8Q18 2 30 7T49 4L45 11 50 19Q38 21 28 17T2 14z" fill="#fff3d6" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M38 6v13" stroke="#d5452b" stroke-width="4"/></svg></div>`).join('')}<div class="pas"><svg viewBox="0 0 152 24"><path d="M3 4q69 6 138 0v15q-69 6-138 0z" fill="#fff3d6" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><rect x="62" y="8" width="20" height="11" rx="5.5" fill="#6f9a35" stroke="${INK}" stroke-width="2"/><ellipse cx="141" cy="12" rx="8" ry="10" fill="#fff3d6" stroke="${INK}" stroke-width="3"/></svg></div>`;
// Vzhľad sa zloží až s hotovými obrázkami, potom sa ohlási hlavnej stránke
function dressAll(on) { g3 = on; stage.classList.toggle('d3', on); if (HOME.help) return help(); ring.innerHTML = on ? G3.ring : ringSvg; frost.innerHTML = on ? G3.frost : frostSvg; $('#host').innerHTML = (on ? G3.host : hostArt()) + BELT(on);
  arena = choice === 'mix' ? 0 : choice; drawArena(); HOME.players.forEach(p => add(p.id, p.name, 'phone', p.look)); for (let i = 0; i < HOME.bots && players.size < 8; i++) add('bot' + i, BOTS[i], 'bot'); hud(); tags(); requestAnimationFrame(loop); }
document.querySelectorAll('[data-t]').forEach(e => { e.textContent = T(e.dataset.t); }); document.documentElement.lang = HOME.lang;
window.Bitka = { receive, begin, key, pause: () => pause(true) };
(HOME.gfx ? G3.load().then(() => true, () => false) : Promise.resolve(false)).then(on => { dressAll(on); shapeAll(() => setTimeout(HOME.ready, 60)); });

// Čas sa rozdelí na rovnaké kúsky podľa skutočnej snímky, preto pohyb netrhá ani pri 50 alebo 60 obrázkoch za sekundu
let last = 0, even = STEP, frames = 0, since = 0, weak = 0;
function loop(n) { const raw = clamp((n - (last || n)) / 1000, 0, .1); last = n; even += (raw - even) * (Math.abs(raw - even) > .012 ? 1 : .2); let d = even;
  if (paused) d = 0; if (slowmo > 0) { slowmo -= d; d *= .35; } if (stop > 0) { stop -= d; d = 0; } const k = Math.ceil(d / STEP - .05); if (phase !== 'lobby' && !paused) for (let i = 0; i < k; i++) step(d / k); paint(d); if (shapes.length && (phase === 'count' || phase === 'won')) shape(3);
  frames++; if (n - since > 1000) { const fps = frames * 1000 / (n - since); weak = fps > 8 && fps < 45 && phase === 'play' ? weak + 1 : 0; if (weak > 3) Fx.rich = false; frames = 0; since = n; } requestAnimationFrame(loop); }
