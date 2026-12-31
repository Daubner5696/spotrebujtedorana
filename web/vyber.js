'use strict';
// Výber hry: magnetky z dovolenky. Každá hra má jeden stály obrázok, režimy sa menia len v riadku pod nimi. Kliknutie rieši settings('game') v tv.js.
const GOODS = (() => {
  const K = '#17303d', svg = s => `<svg viewBox="0 0 160 170" aria-hidden="true">${s}</svg>`;
  return {
    // Kvíz: fľaša kečupu, čo práve strelila, a kocka ľadu
    quiz: () => svg(`<path d="M98 22q18-20 36-8 20 2 14 18 10 14-8 18-10 14-22 2-18 2-20-12z" fill="#e2382d"/><circle cx="146" cy="66" r="6" fill="#e2382d"/><g transform="rotate(14 66 110)"><path d="M56 30h22l6 26H50z" fill="#fffdf6"/><path d="M46 56h42q14 14 14 34v66q0 14-14 14H46q-14 0-14-14V90q0-20 14-34z" fill="#d42f25"/><path d="M32 96h70v42H32z" fill="#fffdf6"/><circle cx="67" cy="117" r="13" fill="#e2382d"/><path d="M67 104q-2-7 5-9" fill="none" stroke="#3f8f3c" stroke-width="5" stroke-linecap="round"/><path d="M41 84q1-13 8-19" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".5"/></g><rect x="104" y="124" width="46" height="46" rx="9" fill="#a9dcf0"/><path d="M113 146v-13h13" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`),
    // Kreslenie: pastelky a štetec
    draw: () => svg(`<g transform="rotate(-12 54 80)"><path d="M46 26h20v84H46z" fill="#ffd21f"/><path d="M46 26L56 4l10 22z" fill="#f3d9b1"/><path d="M52 13l4-9 4 9z" fill="${K}"/></g><path d="M74 20h18v90H74z" fill="#4fb3d9"/><path d="M74 20L83 0l9 20z" fill="#f3d9b1"/><path d="M80 7l3-7 3 7z" fill="#1c6f93"/><g transform="rotate(14 116 80)"><path d="M108 40h13v70h-13z" fill="#a5682f"/><path d="M106 26h17v18h-17z" fill="#b9c8cf"/><path d="M106 26q-3-15 9-24 11 9 8 24z" fill="#e2382d"/></g><path d="M30 78h96v76q0 16-16 16H46q-16 0-16-16z" fill="#fffdf6"/><path d="M126 96q26-2 24 22t-24 22" fill="none" stroke="#fffdf6" stroke-width="11"/><path d="M52 132q8-28 26-16t24-10" fill="none" stroke="#e2382d" stroke-width="7" stroke-linecap="round"/>`),
    // Terapia: vajce na gauči
    soul: () => svg('<path d="M22 84q0-24 24-24h68q24 0 24 24v50H22z" fill="#8a4f9e"/><path d="M80 62v60" stroke="#6f3c82" stroke-width="5"/>') + `<i class="sit">${look('vajce', 'think')}</i>` + svg('<path d="M4 104q0-16 16-16t16 16v18h88v-18q0-16 16-16t16 16v42q0 14-14 14H18q-14 0-14-14z" fill="#a565bb"/><path d="M24 160v10M136 160v10" stroke="#5a3413" stroke-width="10" stroke-linecap="round"/>'),
    // Kapela: hrniec ako bubon, varechy ako paličky a fľaša ako píšťala
    band: () => svg(`<path d="M122 74q0-10 5-16V34h18v24q5 6 5 16v84q0 10-10 10h-8q-10 0-10-10z" fill="#2c7a5b"/><path d="M124 28h24v12h-24z" fill="#ffd21f"/><path d="M122 98h28v32h-28z" fill="#fffdf6"/><path d="M130 78v12" stroke="#7fc3a4" stroke-width="5" stroke-linecap="round"/><path d="M8 104H0m108 0h8" stroke="${K}" stroke-width="12" stroke-linecap="round"/><path d="M8 88h100v66q0 14-14 14H22q-14 0-14-14z" fill="#e2382d"/><path d="M8 112h100v12H8z" fill="#b3251c"/><ellipse cx="58" cy="88" rx="50" ry="13" fill="#fffdf6"/><ellipse cx="58" cy="88" rx="38" ry="8" fill="#d9e6ea"/><g stroke="#b9793c" stroke-width="9" stroke-linecap="round"><path d="M12 22l32 52M112 14L74 72"/></g><g fill="#d79a4b"><ellipse cx="46" cy="78" rx="10" ry="14" transform="rotate(-32 46 78)"/><ellipse cx="72" cy="76" rx="10" ry="14" transform="rotate(33 72 76)"/></g><path d="M58 44V14l22-6v28" fill="none" stroke="#ffd21f" stroke-width="6" stroke-linejoin="round"/><ellipse cx="51" cy="45" rx="9" ry="7" fill="#ffd21f"/><ellipse cx="73" cy="37" rx="9" ry="7" fill="#ffd21f"/>`),
  };
})();
// To isté v 3D: hotové obrázky z clay/, ktoré hra už má
const spot = (cls, html) => `<i class="${cls}">${html}</i>`;
const GOODS3 = {
  quiz: () => spot('back', thing('splat')) + spot('flasa', thing('ketchup')) + spot('r', thing('ice')),
  draw: () => spot('all', emo('🎨')) + spot('pen', emo('✏️')),
  soul: () => spot('all', emo('🛋️')) + spot('sit', look('vajce', 'think')),
  band: () => '', // nástroje sú už v obrázku magnetky
};
// Tvar a krajinka magnetky, 330 × 262. Biely okraj je orezaná hrana ako pri kúpenej magnetke
const PLACES = {
  // Kvíz: západ slnka za kopcami
  quiz: ['M40 14Q165-4 290 14 318 18 320 48 332 130 318 208 314 236 286 240 165 256 44 240 16 236 12 208-2 130 10 48 12 18 40 14z',
    `<path d="M0 0h330v262H0z" fill="#ffb347"/><g fill="#ffd27a">${[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map(a => `<path d="M165 150l-22-260h44z" transform="rotate(${a} 165 150)"/>`).join('')}</g><circle cx="165" cy="150" r="78" fill="#fff0b8"/><path d="M0 176q60-42 120-8t110-10 100 6v98H0z" fill="#5fae4b"/><path d="M0 206q80-26 170-4t160-6v66H0z" fill="#3f8f3c"/>`],
  // Kreslenie: more, plachetnica a dúha namaľovaná štetcom
  draw: ['M70 10Q160-6 250 12 300 6 314 50 334 110 318 170 324 228 268 240 170 256 74 242 14 244 12 186-4 120 12 70 14 14 70 10z',
    `<path d="M0 0h330v262H0z" fill="#a9dcf0"/><g fill="none" stroke-width="15"><path d="M20 190a145 145 0 01290 0" stroke="#e2382d"/><path d="M35 190a130 130 0 01260 0" stroke="#ffd21f"/><path d="M50 190a115 115 0 01230 0" stroke="#5fae4b"/></g><path d="M0 162q28-12 55 0t55 0 55 0 55 0 55 0 55 0v100H0z" fill="#2f8fb8"/><path d="M28 158h48l-9 17H37z" fill="#fffdf6"/><path d="M52 154V108l26 42zM47 154v-36l-19 34z" fill="#fffdf6"/><path d="M0 204q80-24 170-6t160-4v68H0z" fill="#f3d58f"/>`],
  // Terapia: pláž s palmou
  soul: ['M88 14Q132-6 165 16 198-6 242 14 306 6 318 66 334 130 312 192 304 240 240 242 165 256 90 242 26 240 18 192-4 130 12 66 24 6 88 14z',
    `<path d="M0 0h330v262H0z" fill="#f79a8b"/><circle cx="246" cy="96" r="40" fill="#ffe08a"/><path d="M0 132h330v60H0z" fill="#4fb3d9"/><path d="M206 146h80M222 162h48" stroke="#ffe08a" stroke-width="6" stroke-linecap="round"/><path d="M0 184q90-26 180-8t150-4v90H0z" fill="#f3d58f"/><path d="M52 198Q44 128 74 74" fill="none" stroke="#8a5524" stroke-width="13" stroke-linecap="round"/><g fill="#3f8f3c"><path d="M74 74Q40 44 14 76 46 62 74 74z"/><path d="M74 74Q62 28 26 32 58 44 74 74z"/><path d="M74 74Q92 30 128 42 94 48 74 74z"/><path d="M74 74q40-14 56 20-24-20-56-20z"/></g>`],
  // Kapela: nočné pódium na móle pri mori
  band: ['M30 18Q90 2 165 12 240 2 300 18 322 28 318 60 330 130 318 200 316 236 290 240 165 254 40 240 14 236 12 200 0 130 12 60 8 28 30 18z',
    `<path d="M0 0h330v262H0z" fill="#3a2a78"/><path d="M0 110h330v80H0z" fill="#5b3a94"/><circle cx="268" cy="58" r="24" fill="#fff0b8"/><g fill="#fff"><circle cx="40" cy="52" r="4"/><circle cx="92" cy="34" r="3"/><circle cx="222" cy="34" r="3"/><circle cx="300" cy="104" r="4"/><circle cx="24" cy="112" r="3"/></g><path d="M50 0L8 200h130zM280 0l42 200H192z" fill="#ffd27a" opacity=".32"/><path d="M0 158q28-10 55 0t55 0 55 0 55 0 55 0 55 0v60H0z" fill="#2f8fb8"/><path d="M0 194h330v68H0z" fill="#b9793c"/><path d="M0 214h330M0 236h330" stroke="#8a5524" stroke-width="4"/><g fill="#ffe27a">${[25, 65, 105, 145, 185, 225, 265, 305].map(x => `<circle cx="${x}" cy="194" r="7"/>`).join('')}</g>`],
};
const souvenir = (game, name) => { const [d, scene] = PLACES[game];
  if (clay()) return `<i class="place3" style="background-position:${Object.keys(PLACES).indexOf(game) * 100 / 3}% 0"></i><span class="good three g-${game}">${GOODS3[game]()}</span><b>${esc(name)}</b>`;
  return `<svg class="place" viewBox="-8 -10 346 272" aria-hidden="true"><defs><clipPath id="cut_${game}"><path d="${d}"/></clipPath></defs><path d="${d}" transform="translate(0 9)" fill="rgba(10,25,35,.38)" stroke="rgba(10,25,35,.38)" stroke-width="16" stroke-linejoin="round"/><path d="${d}" fill="#fffdf6" stroke="#fffdf6" stroke-width="16" stroke-linejoin="round"/><g clip-path="url(#cut_${game})">${scene}</g><path d="M34 26Q165 6 296 26" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".55"/></svg><span class="good g-${game}">${GOODS[game]()}</span><b>${esc(name)}</b>`; };
