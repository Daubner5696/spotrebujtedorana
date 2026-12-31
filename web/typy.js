'use strict';
// Iné typy otázok do kvízu: Pravda či lož, Zoraď to a Spoj dvojice. Obsah je v content/extra.json podľa tém.
// "Čo sem nepatrí" je medzi bežnými otázkami, lebo má štyri možnosti ako ony.
let EXTRA = {}, twistKind = 0;
const TWISTS = ['tf', 'order', 'pairs'], TWIST_MS = { tf: 15000, order: 35000, pairs: 45000 }, explained = new Set();
function twistPick(pack, kind, level) {
  const rows = (EXTRA[pack] || {})[kind]; if (!rows || !rows.length) return null;
  const name = i => `x${kind}:${pack}:${i}`; let ids = rows.map((_, i) => i).filter(i => !used.has(name(i)));
  if (!ids.length) { ids = rows.map((_, i) => i); ids.forEach(i => used.delete(name(i))); }
  const i = shuffle(ids).sort((a, b) => Math.abs(rows[a][0] - level) - Math.abs(rows[b][0] - level))[0]; used.add(name(i)); localStorage.setItem('used2', JSON.stringify([...used]));
  const texts = rows[i].slice(-3), part = l => texts[Math.max(0, LETTERS.indexOf(l))].split('|');
  return { level: rows[i][0], truth: rows[i][1], q: l => part(l)[0], mid: l => part(l).slice(1, -1), fact: l => { const x = part(l); return x[x.length - 1]; } };
}
// Vráti false, keď téma taký typ nemá (napríklad matika). Potom príde bežná otázka
async function twist(pack, label, level) {
  const kind = TWISTS[twistKind % 3], x = twistPick(pack, kind, level); if (!x) return false; twistKind++;
  if (!explained.has(kind)) { explained.add(kind); calm(); each(() => wait('w_tv', '')); await hostSays('host_x' + kind, T('x_' + kind)); }
  const text = x.q(cfg.lang), card = await bigText(`<div class="label"><header><span>${topicIcon(pack)} ${esc(L(packOf(pack).name))}</span><b>${esc(T('x_' + kind))}</b><span>${esc(T('lvl' + x.level))} · ${esc(label)}</span></header><div class="q ${text.length > 56 ? 'long' : ''}">${esc(text)}</div></div>`, kind === 'tf' ? 260 : 150);
  const four = shuffle([0, 1, 2, 3]), other = shuffle([0, 1, 2, 3]), sides = l => x.mid(l).map(p => p.split('=')), yesno = l => [T('x_true', {}, l), T('x_false', {}, l)];
  for (const p of all()) { p.pick = null; p.sortd = null; p.gain = 0; p.time = 0; p.hits = 0; p.fx = []; mood(p, 'think'); }
  const mine = () => sides(cfg.lang), body = kind === 'tf' ? optGrid(yesno(cfg.lang).map(esc), 'duo2') : kind === 'order' ? optGrid(four.map(i => esc(x.mid(cfg.lang)[i]))) : optGrid(four.map(i => esc(mine()[i][0]))) + optGrid(other.map(i => esc(mine()[i][1])), 'second');
  tight(card + `<div class="twist">${body}</div>`); drawCast(); unfold(panel.firstChild, .92); Sfx.play('whoosh'); each(() => wait('w_read', 'w_soon')); await rest(1300 + text.length * 32);
  setClock(TWIST_MS[kind]); const key = 'x' + Math.random(), full = v => Array.isArray(v) && v.length === 4 && [0, 1, 2, 3].every(i => v.includes(i));
  each(p => kind === 'tf' ? { v: 'soul', head: T('x_tf', {}, p.lang), q: x.q(p.lang), options: yesno(p.lang) } : kind === 'order' ? { v: 'sorter', key: key + p.id, head: T('x_order', {}, p.lang), q: x.q(p.lang), items: four.map(i => [i, x.mid(p.lang)[i]]) }
    : { v: 'pairs', key: key + p.id, head: T('x_pairs', {}, p.lang), q: x.q(p.lang), a: four.map(i => [i, sides(p.lang)[i][0]]), b: other.map(i => [i, sides(p.lang)[i][1]]) });
  input = (p, m) => {
    if (p.pick !== null) return;
    if (kind === 'tf') { if (m.t !== 'vote' || (m.i !== 0 && m.i !== 1)) return; p.pick = m.i; } else { if (m.t !== (kind === 'order' ? 'order' : 'pairs') || !full(m.v)) return; p.sortd = m.v; p.pick = 0; }
    p.time = clock.left / clock.total; show(p, wait('w_ready', 'w_others')); mood(p, 'ready'); drawCast(); act(p, 'hop'); Sfx.play('pop');
  };
  await run(() => everyone(p => p.pick !== null)); Sfx.play('drum'); await rest(900);
  // Pri zoraďovaní je v sortd poradie, pri dvojiciach ku každému vľavo číslo toho vpravo. Správne je v oboch 0, 1, 2, 3
  const right = x.truth ? 0 : 1, most = kind === 'tf' ? 1 : 4;
  for (const p of all()) {
    p.hits = kind === 'tf' ? +(p.pick === right) : p.sortd ? p.sortd.filter((v, i) => v === i).length : 0; p.hit = p.hits === most;
    p.gain = kind === 'tf' ? (p.hit ? rules.speedBonus ? 300 + Math.round(p.time * 20) * 10 : 500 : 0) : p.hits * 200 + (p.hit ? 200 : 0);
    if (p.hit) { p.stats.right++; p.stats.time += p.time; } p.score += p.gain; mood(p, p.hits > most / 2 ? 'ok' : p.hits ? 'idle' : 'bad');
  }
  const names = (test) => all().filter(test).map(mini).join(''), line = (t, i, no) => `<p class="tale">${no ? `<b>${i + 1}.</b>` : ''}<span>${t}</span><u>${names(p => p.sortd && p.sortd[i] === i)}</u></p>`, fact = x.fact(cfg.lang);
  const done = kind === 'tf' ? optGrid(yesno(cfg.lang).map(esc), 'duo2') : `<div class="ladder two2">${kind === 'order' ? x.mid(cfg.lang).map((t, i) => line(esc(t), i, true)).join('') : mine().map((s, i) => line(`${esc(s[0])} <em>=</em> ${esc(s[1])}`, i)).join('')}</div>`;
  tight(`${solved(card)}<div class="twist">${done}</div><p class="fact">${esc(fact)}</p>`);
  if (kind === 'tf') panel.querySelectorAll('.opt').forEach((el, i) => { el.classList.add(i === right ? 'yes' : 'no'); el.querySelector('.tips').innerHTML = names(p => p.pick === i); });
  drawCast(); Sfx.play(all().some(p => p.hit) ? 'good' : 'bad');
  for (const p of all()) { act(p, p.hit ? 'cheer' : p.hits ? 'hop' : 'shake'); if (p.hit) FX.burst('good', p.x, 680, 12); if (p.gain) noteOn(p, '+' + p.gain); }
  each(p => ({ v: 'result', next: 1, ok: p.hits > most / 2, title: kind === 'tf' ? p.hit ? 'ok' : p.pick === null ? 'late' : 'bad' : '', head: kind === 'tf' ? '' : `${p.hits} / 4`, text: p.gain ? 'gain' : 'correctis', vars: { n: p.gain, x: kind === 'tf' ? yesno(p.lang)[right] : x.mid(p.lang).join(kind === 'order' ? ' › ' : ', '), s: p.score }, fact: x.fact(p.lang) }));
  await digest(kind === 'tf' ? 3400 : 4600, fact.length * 40); return true;
}
