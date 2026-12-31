'use strict';
// Všetky kresby hry ako SVG. Používa ich TV aj mobil, preto nič nesťahujú.
const INK = '#22313a';
const FOODS = {
  avokado: { color: '#7fa83a', face: 55, body: `<path d="M60 12c17 0 24 17 27 35 3 16 17 25 17 44 0 24-19 37-44 37S16 115 16 91c0-19 14-28 17-44 3-18 10-35 27-35z" fill="#3f6b2b"/><path d="M60 21c12 0 18 14 20 30 2 17 15 24 15 41 0 18-15 28-35 28s-35-10-35-28c0-17 13-24 15-41 2-16 8-30 20-30z" fill="#d3e27c"/><circle cx="60" cy="96" r="17" fill="#8a4f28"/><circle cx="54" cy="90" r="5" fill="#b87a4a"/>` },
  syr: { color: '#f2b21b', face: 88, body: `<path d="M10 66 88 18q22 14 22 44v60q0 6-6 6H16q-6 0-6-6z" fill="#f7c22e"/><path d="M10 66 88 18q22 14 22 44l-4 4z" fill="#ffe07a"/><circle cx="30" cy="112" r="8" fill="#d99a10"/><circle cx="96" cy="112" r="6" fill="#d99a10"/><circle cx="100" cy="80" r="4" fill="#d99a10"/><circle cx="20" cy="78" r="4" fill="#d99a10"/>` },
  vajce: { color: '#e9d3b4', face: 76, body: `<path d="M60 14c24 0 42 38 42 68 0 28-18 46-42 46S18 110 18 82c0-30 18-68 42-68z" fill="#fbead2"/><path d="M60 128c24 0 42-18 42-46-10 26-60 34-82 14 5 20 20 32 40 32z" fill="#e6caa3"/><ellipse cx="42" cy="42" rx="7" ry="12" fill="#fff" transform="rotate(24 42 42)"/>` },
  redkovka: { color: '#e23a72', face: 80, body: `<path d="M58 40C40 34 26 18 32 4c14 2 24 14 28 32C62 18 72 6 88 6c4 16-10 30-28 34z" fill="#4c9a3f"/><path d="M60 34c28 0 44 18 44 42 0 28-26 44-44 54-18-10-44-26-44-54 0-24 16-42 44-42z" fill="#e23a72"/><path d="M60 130c-10-5-22-12-31-22 18 8 44 8 62 0-9 10-21 17-31 22z" fill="#fff"/><ellipse cx="34" cy="60" rx="6" ry="11" fill="#ff86aa" transform="rotate(28 34 60)"/>` },
  mlieko: { color: '#3b7fd9', face: 78, body: `<path d="M42 8h36v12H42z" fill="#dfe9ef"/><path d="M42 20h36l24 28H18z" fill="#c4d6e2"/><path d="M18 48h84v80H18z" fill="#fff"/><path d="M18 104h84v24H18z" fill="#3b7fd9"/><path d="M18 104q14-9 28 0t28 0 28 0v7H18z" fill="#3b7fd9"/><path d="M88 48h14v80H88z" fill="#17303d" opacity=".1"/>` },
  baklazan: { color: '#7a3fa0', face: 82, body: `<path d="M60 26c16 0 22 14 28 34 5 16 14 22 14 38 0 20-18 31-42 31S18 118 18 98c0-16 9-22 14-38 6-20 12-34 28-34z" fill="#6b3391"/><path d="M34 74c-5 9-9 14-9 24" stroke="#a877cc" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M56 6h9l2 16c12 2 20 9 23 20l-14-4-8 10-8-10-8 10-8-10-14 4c3-11 11-18 24-20z" fill="#4c9a3f"/>` },
  mrkva: { color: '#f0802a', face: 66, body: `<path d="M56 32C44 24 38 12 42 2c10 4 15 14 17 26C60 14 64 4 74 0c5 12 0 24-10 32z" fill="#4c9a3f"/><path d="M60 28c26 0 38 10 36 28-3 28-22 62-36 76-14-14-33-48-36-76-2-18 10-28 36-28z" fill="#f0802a"/><g stroke="#c95f14" stroke-width="4" stroke-linecap="round"><path d="M36 96h14M72 104h11M56 116h9M26 46h9"/></g>` },
  klobasa: { color: '#b8432f', face: 74, body: `<path d="M60 4l9 14H51zM60 142l9-14H51z" fill="#e8c9a0"/><rect x="26" y="14" width="68" height="118" rx="34" fill="#b8432f"/><path d="M40 40v64" stroke="#de7a5f" stroke-width="8" stroke-linecap="round"/><g stroke="#8d2c1c" stroke-width="4" stroke-linecap="round"><path d="M70 32l12 6M72 108l12 6M36 116l10 5"/></g>` },
};
const FOOD_IDS = Object.keys(FOODS);

function face(mood, y) {
  const late = -(Math.random() * 5).toFixed(2), eye = (x, dx, dy) => `<g class="oko" style="--z:${late}s"><circle cx="${x}" cy="${y}" r="10" fill="#fff" stroke="${INK}" stroke-width="2.5"/><circle cx="${x + dx}" cy="${y + dy}" r="4.6" fill="${INK}"/></g><g class="zav" opacity="0" style="--z:${late}s"><circle cx="${x}" cy="${y}" r="10" fill="#fff" stroke="${INK}" stroke-width="2.5"/><path d="M${x - 5.5} ${y}q5.5 5 11 0" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/></g>`;
  const line = d => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
  const L = 46, R = 74, m = y + 20;
  switch (mood) {
    case 'think': return eye(L, 3, -4) + eye(R, 3, -4) + line(`M52 ${m + 2}h14`);
    case 'ready': return eye(L, 0, 2) + eye(R, 0, 2) + `<path d="M34 ${y - 11}h24v9H34zM62 ${y - 11}h24v9H62z" fill="${INK}"/>` + line(`M50 ${m}q12 8 20-3`);
    case 'ok': return line(`M37 ${y + 3}q9-13 18 0M65 ${y + 3}q9-13 18 0`) + `<path d="M46 ${m - 4}h28q-1 17-14 17T46 ${m - 4}z" fill="${INK}"/><path d="M53 ${m + 8}q7-5 14 0-3 5-7 5t-7-5z" fill="#ff7d7d"/>`;
    case 'bad': return eye(L, -1, 4) + eye(R, 1, 4) + line(`M36 ${y - 12}l16-5M84 ${y - 12}l-16-5M50 ${m + 6}q10-10 20 0`);
    case 'hit': return line(`M39 ${y - 6}l12 12M51 ${y - 6}l-12 12M69 ${y - 6}l12 12M81 ${y - 6}l-12 12M46 ${m + 3}q5-7 9 0t9 0 9 0`);
    default: return eye(L, 1, 1) + eye(R, -1, 1) + line(`M50 ${m}q10 8 20 0`);
  }
}

const OVERLAY = {
  ice: `<path d="M10 10 104 4l12 20-4 120-98 4L4 40z" fill="#aee4f7" opacity=".68"/><path d="M10 10 104 4l12 20-4 120-98 4L4 40z" fill="none" stroke="#fff" stroke-width="4"/><path d="M22 26 40 24 24 70zM92 92l8-1-6 34z" fill="#fff" opacity=".85"/>`,
  ketchup: `<path d="M14 34q-4-22 20-22 8-14 26-8 20-10 28 8 22 0 18 24 6 12-4 18-4 4-4 20 0 9-6 9t-6-9V62q-8 4-14 0v32q0 9-7 9t-7-9V60q-8 4-14 0v14q0 8-6 8t-6-8V60q-14-4-18-26z" fill="#d42a1e"/><path d="M28 24q8-7 18-4" stroke="#ff8d80" stroke-width="5" stroke-linecap="round" fill="none"/>`,
  mould: `<g fill="#8fb39a"><circle cx="28" cy="36" r="17"/><circle cx="46" cy="24" r="12"/><circle cx="92" cy="104" r="18"/><circle cx="76" cy="118" r="12"/><circle cx="22" cy="96" r="10"/></g><g fill="none" stroke="#e6f3e4" stroke-width="5" stroke-dasharray="2 5"><circle cx="28" cy="36" r="17"/><circle cx="46" cy="24" r="12"/><circle cx="92" cy="104" r="18"/><circle cx="76" cy="118" r="12"/><circle cx="22" cy="96" r="10"/></g><g fill="#4f7560"><circle cx="24" cy="34" r="4"/><circle cx="34" cy="40" r="3"/><circle cx="94" cy="100" r="4"/><circle cx="86" cy="110" r="3"/></g>`,
  slam: `<g fill="#ffd21f" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"><path d="M22 0l4 9 10 1-8 6 3 10-9-6-9 6 3-10-8-6 10-1z"/><path d="M60-10l4 9 10 1-8 6 3 10-9-6-9 6 3-10-8-6 10-1z"/><path d="M98 0l4 9 10 1-8 6 3 10-9-6-9 6 3-10-8-6 10-1z"/></g>`,
  foil: `<path d="M8 84 22 92l12-10 14 10 12-10 12 10 14-10 12 10 14-8-6 48-14 6H28l-14-6z" fill="#c9d3d8" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><path d="M22 92l10 24-8 18M48 92l-4 20 10 24M72 92l8 22-8 22M98 92l-8 20 6 20" stroke="#8d9ba3" stroke-width="3" fill="none"/>`,
  double: `<g transform="rotate(14 96 26)"><circle cx="96" cy="26" r="22" fill="#ffd21f" stroke="${INK}" stroke-width="3"/><text x="96" y="35" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="24" fill="${INK}">×2</text></g>`,
  sale: `<g transform="rotate(-10 60 116)"><rect x="12" y="98" width="96" height="36" rx="5" fill="#ffd21f" stroke="#e2382d" stroke-width="4"/><text x="60" y="126" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="27" fill="#e2382d">−50 %</text></g>`,
  crown: `<path d="M36 10 30-14l16 10L60-20 74-4l16-10-6 24z" fill="#ffd21f" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`,
};

// Sviatočná ozdoba hlavy: [x, y, veľkosť, natočenie] stredu bieleho lemu čiapky. food.hat: 'santa' = Vianoce, 'usi' = Veľká noc
const HATS = { avokado: [60, 25, .82, -4], syr: [80, 29, .8, -24], vajce: [60, 27, .98, -4], redkovka: [60, 42, .98, -4], mlieko: [60, 20, .92, 0], baklazan: [60, 26, .9, -4], mrkva: [60, 35, .95, -4], klobasa: [60, 25, .95, -4] };
const santa = (x, y, k, rot) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k})" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"><path d="M-24-3C-20-30-6-46 12-46 30-46 42-32 45-14 36-24 28-27 22-25L25-3z" fill="#d3262b"/><path d="M-12-14Q-6-32 8-37" fill="none" stroke="#f0686a" stroke-width="4" stroke-linecap="round"/><rect x="-30" y="-8" width="60" height="15" rx="7.5" fill="#fff"/><circle cx="45" cy="-10" r="8.5" fill="#fff"/></g>`;
const ears = (x, y, k, rot) => `<g transform="translate(${x} ${y - 2}) rotate(${rot}) scale(${k})" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"><path d="M-17 2C-32-22-30-50-19-50S-3-24-3 1z" fill="#fff"/><path d="M-14-6C-23-24-22-40-18.500-40S-9-22-8-6z" fill="#f7a9bd" stroke="none"/><path d="M3 1C4-22 10-46 22-47 34-48 46-34 43-25 38-31 31-30 27-22 23-12 20-6 17 2z" fill="#fff"/><path d="M9-6C11-22 16-37 23-38 29-39 34-36 36-33 27-34 20-24 14-6z" fill="#f7a9bd" stroke="none"/></g>`;
const topping = (...at) => food.hat === 'usi' ? ears(...at) : santa(...at);
function food(id, mood = 'idle', effects = []) {
  const f = FOODS[id] || FOODS.vajce, dark = effects.includes('dark');
  const arms = mood === 'ok' ? 'M20 84Q2 70 4 48M100 84q18-14 16-36' : mood === 'think' ? 'M20 86Q4 96 10 108M100 90q14 2 4-14' : 'M20 86Q6 96 8 112M100 86q14 10 12 26';
  let inner = `<path d="M46 122v22h-9M74 122v22h9${arms}" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>${f.body}${face(mood, f.face)}${food.hat && !effects.includes('crown') && !effects.includes('bare') ? topping(...HATS[FOODS[id] ? id : 'vajce']) : ''}`;
  if (dark) inner = `<g opacity=".16">${inner}</g><path d="M34 ${f.face}a11 11 0 0 1 22 0zM64 ${f.face}a11 11 0 0 1 22 0z" fill="#ffe98a"/>`;
  if (effects.includes('flip')) inner = `<g transform="rotate(180 60 74)">${inner}</g>`;
  return `<svg viewBox="0 0 120 150" overflow="visible" aria-hidden="true">${inner}${effects.map(e => id === 'syr' && e === 'crown' ? `<g transform="translate(19 20) rotate(-6 58 0)">${OVERLAY.crown}</g>` : OVERLAY[e] || '').join('')}</svg>`;
}

function hostArt() {
  const pickle = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-13" y="-40" width="26" height="80" rx="13" fill="#6f9a35"/><g fill="#a9c962"><circle cx="-4" cy="-22" r="3"/><circle cx="5" cy="-4" r="3"/><circle cx="-5" cy="14" r="3"/></g></g>`;
  return `<svg viewBox="0 0 220 270" overflow="visible" aria-hidden="true"><path d="M76 238v26H58M144 238v26h18" stroke="${INK}" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M28 62q0-16 16-16h132q16 0 16 16v164q0 18-18 18H46q-18 0-18-18z" fill="#dbe99a"/>${pickle(58, 100, 8)}${pickle(96, 94, -6)}${pickle(134, 98, 10)}${pickle(166, 104, -9)}
  <path d="M28 62q0-16 16-16h132q16 0 16 16v164q0 18-18 18H46q-18 0-18-18z" fill="#e9f7ef" opacity=".32" stroke="#fff" stroke-width="5"/>
  <rect x="24" y="14" width="172" height="34" rx="8" fill="#d5452b"/><path d="M40 16v30M62 16v30M84 16v30M106 16v30M128 16v30M150 16v30M172 16v30" stroke="#a83220" stroke-width="5"/>
  <circle cx="82" cy="104" r="23" fill="#fff" stroke="${INK}" stroke-width="5"/><circle cx="138" cy="104" r="23" fill="#fff" stroke="${INK}" stroke-width="5"/><path d="M105 102h10" stroke="${INK}" stroke-width="5"/><g class="pupils"><circle cx="85" cy="106" r="8" fill="${INK}"/><circle cx="135" cy="106" r="8" fill="${INK}"/></g><g class="klip" opacity="0"><circle cx="82" cy="104" r="20.5" fill="#fff"/><circle cx="138" cy="104" r="20.5" fill="#fff"/><path d="M71 105q11 10 22 0M127 105q11 10 22 0" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/></g>
  <path d="M110 134c-8-8-22-6-30 4-6 8-16 8-22 2 4 16 26 20 38 12 6-4 10-8 14-8s8 4 14 8c12 8 34 4 38-12-6 6-16 6-22-2-8-10-22-12-30-4z" fill="#f3efe4" stroke="${INK}" stroke-width="4"/>
  <rect x="44" y="172" width="132" height="50" rx="4" fill="#fffdf6"/><text x="110" y="210" text-anchor="middle" font-family="monospace" font-weight="700" font-size="38" fill="#d5452b">1987</text><path d="M44 62v80" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".8"/>${food.hat ? topping(158, 14, 1.25, 8) : ''}</svg>`;
}

// Zabudnuté veci v pozadí police
const PROPS = `<g fill="currentColor"><path d="M64 322V150q0-28 22-46V30h40v74q22 18 22 46v172zM92 8h28v16H92z"/><path d="M176 322V196h130v126zM168 170h146v20H168z"/><path d="M334 322v-60q0-10 10-10h96q10 0 10 10v60zM350 246q42-34 84 0z"/>
<path d="M1470 322v-70h150v70zM1478 246q8-30 34-30 26 0 34 28 8-28 34-28t34 30z"/><path d="M1650 322V120q0-20 20-20h62q20 0 20 20v202zM1662 92V74h78v18z"/><path d="M1780 322V206q0-44 30-64V84h28v58q30 20 30 64v116zM1806 58h36v20h-36z"/></g>`;

const icon = body => `<svg viewBox="0 0 64 64" aria-hidden="true"><g stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;
const POWER_ICON = {
  ice: icon(`<path d="M32 5 56 18v28L32 59 8 46V18z" fill="#aee4f7"/><path d="M8 18l24 13 24-13M32 31v28" fill="none"/>`),
  ketchup: icon(`<path d="M27 4h10l2 14H25z" fill="#fff"/><path d="M20 26q0-8 8-8h8q8 0 8 8v28q0 6-6 6H26q-6 0-6-6z" fill="#d42a1e"/><path d="M20 34h24v14H20z" fill="#fffdf6"/>`),
  mould: icon(`<circle cx="26" cy="28" r="17" fill="#8fb39a"/><circle cx="43" cy="42" r="14" fill="#a9c8ae"/><circle cx="22" cy="24" r="3" fill="#4f7560"/><circle cx="32" cy="34" r="3" fill="#4f7560"/><circle cx="46" cy="43" r="3" fill="#4f7560"/>`),
  slam: icon(`<path d="M14 6h26v52H14z" fill="#e9f3f6"/><path d="M14 24h26M34 13v6M34 30v10" fill="none"/><path d="M48 18l9-5M49 32h11M48 46l9 5" fill="none" stroke="#e2382d" stroke-width="4"/>`),
  dark: icon(`<path d="M32 6a18 18 0 0 1 11 32v8H21v-8A18 18 0 0 1 32 6z" fill="#4a5a66"/><path d="M23 52h18M27 58h10M10 10l44 44" fill="none"/>`),
  flip: icon(`<path d="M8 32h48" fill="none"/><path d="M20 26V10m0 0-7 8m7-8 7 8M44 38v16m0 0-7-8m7 8 7-8" fill="none" stroke="#7a3fa0" stroke-width="5"/>`),
  foil: icon(`<path d="M32 5l22 8v18c0 14-10 23-22 28C20 54 10 45 10 31V13z" fill="#c9d3d8"/><path d="M32 5v54M10 28l44 8M14 44l36-26" fill="none" stroke="#fff"/>`),
  double: icon(`<circle cx="32" cy="32" r="26" fill="#ffd21f"/><text x="32" y="42" text-anchor="middle" stroke="none" font-family="Arial,sans-serif" font-weight="900" font-size="27" fill="${INK}">×2</text>`),
};

// Pasce režimu Sám v chladničke. Mraznička má ikonu triku ice
const SAM_ICON = {
  butter: icon(`<path d="M6 40 18 22h40L48 40z" fill="#fff3a8"/><path d="M6 40h42v14H6z" fill="#ffd95a"/><path d="M48 40 58 22v14L48 54z" fill="#e8b93a"/><path d="M20 40v14M34 40v14" fill="none"/>`),
  swap: icon(`<path d="M10 24h34l-8-9M54 40H20l8 9" fill="none" stroke="#2457b8" stroke-width="7"/>`),
};

// Zemiak a kôš pre režimy Horúci zemiak a Polica proti polici (rovnaké v 2D aj 3D)
const POTATO = `<svg viewBox="0 0 160 160" aria-hidden="true"><defs><radialGradient id="pg1" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="#f3d08c"/><stop offset=".5" stop-color="#cf9446"/><stop offset="1" stop-color="#7d4a1c"/></radialGradient></defs><g class="steam" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".85"><path d="M56 34q-10-10 0-18t0-14"/><path d="M82 28q-10-10 0-18t0-12"/><path d="M108 34q-10-10 0-18t0-14"/></g><path d="M80 40c34-6 62 18 62 54 0 34-26 56-62 56s-64-20-62-56c1-32 28-49 62-54z" fill="url(#pg1)" stroke="#5a3413" stroke-width="4"/><g fill="#8a5524"><circle cx="40" cy="76" r="4"/><circle cx="122" cy="118" r="4.5"/><circle cx="46" cy="122" r="3.5"/><circle cx="108" cy="62" r="3.5"/></g><g fill="#fff" stroke="#22313a" stroke-width="3"><circle cx="62" cy="90" r="13"/><circle cx="98" cy="90" r="13"/></g><g fill="#22313a"><circle cx="64" cy="92" r="5.5"/><circle cx="96" cy="92" r="5.5"/></g><path d="M46 72l22 8M114 72l-22 8" stroke="#22313a" stroke-width="6" stroke-linecap="round"/><path d="M60 122q20-16 40 0z" fill="#fff" stroke="#22313a" stroke-width="4" stroke-linejoin="round"/></svg>`;
const BIN = `<svg viewBox="0 0 180 180" aria-hidden="true"><defs><linearGradient id="bn1"><stop offset="0" stop-color="#4b5f69"/><stop offset=".3" stop-color="#c8d8de"/><stop offset=".6" stop-color="#8ea4ae"/><stop offset="1" stop-color="#3f525b"/></linearGradient></defs><ellipse cx="90" cy="168" rx="66" ry="9" fill="#0b1318" opacity=".35"/><path d="M28 46h124l-14 112q-1 8-10 8H52q-9 0-10-8z" fill="url(#bn1)" stroke="#22313a" stroke-width="4" stroke-linejoin="round"/><path d="M62 66l6 84M90 66v84M118 66l-6 84" stroke="#22313a" stroke-width="5" stroke-linecap="round" opacity=".45"/><ellipse cx="90" cy="46" rx="66" ry="17" fill="#1a262d" stroke="#22313a" stroke-width="4"/><path d="M26 46a64 15 0 0 0 128 0" fill="none" stroke="#dfeaee" stroke-width="5"/></svg>`;

/* ---------- 3D verzia: obrázky z web/clay/, používa ich TV aj mobil ---------- */
// potraviny.webp má 8 stĺpcov (potraviny) a 4 riadky (nálady), veci.webp 8 × 4 vecí v tomto poradí
const CLAY_ROW = { idle: 0, ready: 0, think: 1, ok: 2, bad: 3, hit: 3 };
const THINGS = ['ice', 'ketchup', 'mould', 'slam', 'dark', 'flip', 'foil', 'double', 'splat', 'spores', 'bowl', 'crown', 'crystals', 'stars', 'tag', 'paper', 'svet', 'slovensko', 'cesko', 'dejepis', 'matika', 'veda', 'priroda', 'kultura', 'sport', 'jedlo', 'swap'];
const HEAD = { avokado: -25, syr: -25, vajce: -9, redkovka: -43, mlieko: -25, baklazan: -41, mrkva: -43, klobasa: -36 }; // kde má postavička vrch hlavy
// Korunka víťaza: stred, spodný okraj, veľkosť a náklon. Merané vo víťaznej póze, listy a stopka trčia z korunky von
const CROWN = { avokado: [87, 2, 100, 0], syr: [87, 6, 84, 0], vajce: [89, 14, 104, 0], redkovka: [88, 52, 92, 0], mlieko: [84, -15, 104, 0], baklazan: [89, 8, 96, 0], mrkva: [88, 28, 88, 0], klobasa: [82, -7, 84, -9] };
const crownTop = id => Math.min(CROWN[id][1] - CROWN[id][2] * .8, HEAD[id] - 8);
const thing = (id, style = '', text = '') => { const n = THINGS.indexOf(id); return `<i class="thing" style="${n < 0 ? `background:url(clay/${id}.webp) center/contain no-repeat` : `background-position:${n % 8 / 7 * 100}% ${Math.floor(n / 8) / 3 * 100}%`};${style}">${text && `<b>${text}</b>`}</i>`; };
// Sám v chladničke: ikony pascí. Vidlička a tanier ležia v 3D na voľnom mieste hárku veci.webp za políčkom swap
const samPic = (id, d3) => d3 ? thing(id === 'butter' ? 'p-butter' : id) : id === 'ice' ? POWER_ICON.ice : SAM_ICON[id];
const strip = (w, h, x, y) => `<div style="width:100%;height:100%;background:url(clay/veci.webp) ${x / (2112 - w) * 100}% ${y / (1056 - h) * 100}%/${211200 / w}% ${105600 / h}% no-repeat"></div>`;
// Emoji majú v 3D vlastné plastelínové ikony z clay/ikony.webp, v 2D ostávajú znaky
const ICONS = ['🛋️', '🎨', '✏️', '👀', '🧲', '⚖️', '🙋', '💬', '🌡️', '🔢', '👯', '📜', '💞', '🤫', '🎟️', '💋'], SAME = { '✍️': '✏️', '📋': '📜', '💌': '💞', '🤝': '💞', '🎰': '🎟️' };
const emo = e => { if (!clay()) return e; if (e === '🦠') return thing('mould'); if (e === '🥔') return `<i class="ico">${PROP.potato().replace('blink', '')}</i>`; if (e === '🥒') return `<i class="ico">${PROP.cucumber()}</i>`; const n = ICONS.indexOf(SAME[e] || e); return n < 0 ? e : `<i class="ico sheet3" style="background-position:${n % 8 / 7 * 100}% ${Math.floor(n / 8) * 50}%"></i>`; };
// Viečka na žmurkanie v 3D: pre riadky 0 pokoj, 1 premýšľa, 3 smutný: ľavé oko x, y, pravé x, y, polomer (v % obrázka, merané z potraviny.webp). Veselá tvár má oči privreté od smiechu
const LIDS = {
  avokado: { 0: [42.8, 38.5, 57.5, 38.5, 5.4], 1: [40.1, 37.8, 55, 37.6, 5.4], 3: [42.8, 41, 58.1, 41, 5.8] },
  syr: { 0: [43, 48.9, 58.1, 48.7, 5.4], 1: [41, 46.8, 56.2, 46.7, 5.3], 3: [43, 50.1, 58.1, 50.1, 5.7] },
  vajce: { 0: [41.7, 49.2, 58.5, 49.2, 6.1], 1: [41.4, 44.4, 58.3, 45.8, 6], 3: [42, 52.8, 58.5, 52.6, 5.9] },
  redkovka: { 0: [41.6, 53.7, 57.5, 53.7, 5.4], 1: [41.2, 52.5, 57.1, 52.6, 5.6], 3: [42.4, 56.4, 58.3, 56.4, 5.6] },
  mlieko: { 0: [43.2, 49.1, 59.8, 49.1, 6.1], 1: [42.2, 48.4, 58.9, 48.2, 6.4], 3: [42.8, 49, 59, 49.2, 6.1] },
  baklazan: { 0: [43, 48.5, 58.3, 48.5, 5.4], 1: [40.7, 45, 55.4, 45, 5.4], 3: [43.4, 49, 58.1, 49, 5.7] },
  mrkva: { 0: [43.2, 44.3, 56.8, 44.3, 4.9], 1: [41.8, 43.8, 56, 44.1, 5.2], 3: [43.4, 46, 56.9, 46, 5.3] },
  klobasa: { 0: [47.1, 36.1, 58.9, 35.4, 4.6], 1: [50.7, 38.3, 62.4, 38.3, 4.9], 3: [47.8, 38.8, 59.5, 38.6, 4.9] },
};
function lids(id, row) {
  const e = LIDS[id][row]; if (!e) return '';
  const r = e[4] * .95, K = 1.1333, two = f => f(e[0], e[1] * K) + f(e[2], e[3] * K), n = v => v.toFixed(2);
  const lash = (x, y, d) => `<path d="M${n(x - r * .66)} ${n(y + d * .1)}Q${n(x)} ${n(y + d * 1.75)} ${n(x + r * .66)} ${n(y + d * .25)}" fill="none" stroke="#2a1a14" stroke-width="1.15" stroke-linecap="round"/>`;
  // Zatvorené oko ostáva biele ako pri smiechu, zmizne len zrenička a pribudne čiarka
  return `<svg class="lids" viewBox="0 0 100 113.33" preserveAspectRatio="none" style="--z:-${(Math.random() * 5).toFixed(2)}s">${row ? '' : gaze(e, r, two, n)}<g class="pol" opacity="0">${two((x, y) => `<path d="M${n(x - r)} ${n(y)}A${n(r)} ${n(r)} 0 0 1 ${n(x + r)} ${n(y)}Q${n(x)} ${n(y + r * .35)} ${n(x - r)} ${n(y)}z" fill="#f1eee8"/>` + lash(x, y, r * .1))}</g><g class="cel" opacity="0">${two((x, y) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="#e4e0d8"/><circle cx="${n(x - r * .06)}" cy="${n(y - r * .1)}" r="${n(r * .88)}" fill="#f4f1eb"/>` + lash(x, y, r * .5))}</g></svg>`;
}
// Pohľad inam: na oko si sadne rovnaká biela guľa a zrenička sa po nej posunie. Vidno ju len počas pohľadu
const gaze = (e, r, two, n) => `<g class="gul" opacity="0">${two((x, y) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="#e2ddd4"/><circle cx="${n(x - r * .06)}" cy="${n(y - r * .1)}" r="${n(r * .9)}" fill="#f6f3ee"/>`)}<g class="zre" style="--r:${n(r)}px">${two((x, y) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * .47)}" fill="#15110f"/><circle cx="${n(x - r * .16)}" cy="${n(y - r * .18)}" r="${n(r * .12)}" fill="#fff"/>`)}</g></g>`;
// Kto pokojne stojí, raz za čas pozrie hore na otázku alebo na suseda. Beží len počas samotného pohľadu
function pohlady() {
  setInterval(() => {
    if (document.hidden || document.querySelector('#stage.low,#stage.paused,#stage.door')) return;
    const list = [...document.querySelectorAll('#cast .actor .art .lids')].filter(s => s.querySelector('.gul') && !s.classList.contains('poz'));
    if (!list.length || Math.random() < .35) return;
    const s = list[Math.floor(Math.random() * list.length)], me = s.getBoundingClientRect().left, near = [...document.querySelectorAll('#cast .actor .art .sprite')].map(x => x.getBoundingClientRect().left - me).filter(d => Math.abs(d) > 9);
    const side = near.length && Math.random() < .55 ? Math.sign(near.sort((a, b) => Math.abs(a) - Math.abs(b))[Math.random() < .6 ? 0 : Math.floor(Math.random() * near.length)]) : 0;
    s.classList.add('poz'); const eye = s.querySelector('.zre'); eye.getBoundingClientRect(); eye.style.transform = side ? `translate(calc(var(--r)*${side * .42}),calc(var(--r)*.02))` : 'translate(0,calc(var(--r)*-.42))';
    setTimeout(() => { eye.style.transform = ''; setTimeout(() => s.classList.remove('poz'), 220); }, 1000 + Math.random() * 1100);
  }, 1500);
}
function clayFood(id, mood = 'idle', effects = []) {
  const h = HEAD[id], put = (what, size, x, y, text) => thing(what, `position:absolute;width:${size}px;height:${size}px;left:${x}px;top:${y}px`, text);
  const top = { ketchup: () => put('splat', 176, 0, h + 14), mould: () => put('spores', 172, 2, 22), foil: () => put('bowl', 196, -10, 76), ice: () => put('crystals', 190, -7, 62), slam: () => put('stars', 138, 19, h - 66),
    crown: () => { const [x, y, size, tilt] = CROWN[id]; return thing('crown', `position:absolute;width:${size}px;height:${size}px;left:${x - size / 2}px;top:${(y - size * .865).toFixed(1)}px;transform:rotate(${tilt}deg);transform-origin:50% 86%`); }, sale: () => put('tag', 152, 12, 88, '−50 %'), double: () => put('double', 84, 124, h - 4, '×2') };
  const cls = ['dark', 'flip', 'ice'].filter(e => effects.includes(e)).map(e => 'is-' + e).join(' ');
  return `<div class="sprite ${cls}" style="background-position:${FOOD_IDS.indexOf(id) / 7 * 100}% ${CLAY_ROW[mood] / 3 * 100}%">${LIDS[id] ? lids(id, CLAY_ROW[mood]) : ''}</div>${effects.map(e => top[e] ? top[e]() : '').join('')}`;
}
// Žmurkanie postavičiek na miestach zo zoznamu: raz za čas dostane kresba triedu zh (privreté) a zc (zavreté).
// Nekonečná animácia očí by nútila televízor počítať každú snímku, toto pracuje len pri samom žmurknutí
function zmurkanie(where) {
  const eyes = where.split(',').map(w => `${w} .lids,${w} .oko,${w} .klip`).join(',');
  setInterval(() => {
    if (document.hidden) return;
    const list = new Set(); document.querySelectorAll(eyes).forEach(e => { if (!e.closest('.glint,.shutjar')) list.add(e.closest('svg')); });
    for (const s of list) if (Math.random() < .12) { s.classList.add('zh'); setTimeout(() => { s.classList.remove('zh'); s.classList.add('zc'); }, 60); setTimeout(() => { s.classList.remove('zc'); s.classList.add('zh'); }, 160); setTimeout(() => s.classList.remove('zh'), 220); }
  }, 600);
}
