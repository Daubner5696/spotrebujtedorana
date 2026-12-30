// Staršie televízory. Tento súbor sa načíta prvý a je schválne písaný starým zápisom (ES5), aby mu rozumel aj starý prehliadač.
// 1. Keď sa hra nespustí, ukáže namiesto čiernej obrazovky, čo treba aktualizovať.
// 2. Doplní funkcie, ktoré prehliadač ešte nepozná. Na novších televízoroch neurobí nič.
var HRA = 0; // 1 = skripty sa načítali, 2 = hra beží
(function () {
  var TEXTS = {
    sk: { title: 'Hra sa na tomto televízore nespustila', loading: 'Hra sa stále načítava. Na pomalšom televízore to môže chvíľu trvať.',
      old: 'Televízor má starú verziu súčasti Android System WebView, ktorá hru zobrazuje{v}. Treba ju aktualizovať:',
      steps: ['Na televízore otvor Obchod Play a vyhľadaj „Android System WebView“.', 'Vyber Aktualizovať. Ak tam táto možnosť nie je, aktualizuj Google Chrome alebo celý systém v Nastaveniach televízora.', 'Televízor vypni a zapni a hru otvor znova.'],
      other: 'Zavri hru a otvor ju znova. Ak to nepomôže, reštartuj televízor.', again: 'Skúsiť znova', ver: ' (verzia {n})' },
    uk: { title: 'Гра не запустилася на цьому телевізорі', loading: 'Гра ще завантажується. На повільнішому телевізорі це може тривати довше.',
      old: 'На телевізорі стара версія компонента Android System WebView, який показує гру{v}. Його потрібно оновити:',
      steps: ['На телевізорі відкрий Google Play і знайди «Android System WebView».', 'Вибери «Оновити». Якщо такої кнопки немає, онови Google Chrome або всю систему в налаштуваннях телевізора.', 'Вимкни й увімкни телевізор і відкрий гру знову.'],
      other: 'Закрий гру й відкрий її знову. Якщо не допоможе, перезапусти телевізор.', again: 'Спробувати ще раз', ver: ' (версія {n})' },
    en: { title: 'The game did not start on this TV', loading: 'The game is still loading. This can take a while on a slower TV.',
      old: 'This TV has an old version of Android System WebView, the part that displays the game{v}. Please update it:',
      steps: ['On the TV, open the Play Store and search for “Android System WebView”.', 'Choose Update. If there is no such button, update Google Chrome or the whole system in the TV settings.', 'Turn the TV off and on and open the game again.'],
      other: 'Close the game and open it again. If that does not help, restart the TV.', again: 'Try again', ver: ' (version {n})' }
  };
  var version = +(/Chrome\/(\d+)/.exec(navigator.userAgent) || [0, 0])[1], box = null, first = '';
  function language() {
    var l = '';
    try { l = JSON.parse(localStorage.getItem('cfg')).lang; } catch (e) { /* prvé spustenie */ }
    l = l || (navigator.language || 'en').slice(0, 2); if (l === 'cs') l = 'sk';
    return TEXTS[l] || TEXTS.en;
  }
  function add(tag, text, css) { var e = document.createElement(tag); e.textContent = text; e.style.cssText = css; box.appendChild(e); return e; }
  function remove() { if (box) { box.parentNode.removeChild(box); box = null; } }
  function show(kind, detail) {
    var t = language(), u = Math.max(12, Math.min(innerWidth / 100, innerHeight / 56)), i, b;
    remove(); box = document.createElement('div'); box.id = 'tvfail';
    box.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:99;overflow:auto;background:#17303d;color:#fff;font:' + 2 * u + 'px/1.4 sans-serif;padding:' + 5 * u + 'px ' + 9 * u + 'px;';
    if (kind === 'loading') { add('p', t.loading, 'margin:' + 18 * u + 'px 0 0;text-align:center;'); document.body.appendChild(box); return; }
    add('h1', t.title, 'color:#ffd21f;font:bold ' + 3.6 * u + 'px/1.2 sans-serif;letter-spacing:0;text-transform:none;margin:0 0 ' + 2.4 * u + 'px;');
    if (kind === 'old') {
      add('p', t.old.replace('{v}', version ? t.ver.replace('{n}', version) : ''), 'font-size:' + 2 * u + 'px;margin:0 0 ' + 1.4 * u + 'px;');
      for (i = 0; i < t.steps.length; i++) add('p', (i + 1) + '. ' + t.steps[i], 'font-size:' + 2 * u + 'px;margin:0 0 ' + u + 'px ' + 2 * u + 'px;');
    } else add('p', t.other, 'font-size:' + 2 * u + 'px;margin:0;');
    b = add('button', t.again, 'display:block;width:auto;font:bold ' + 2 * u + 'px sans-serif;margin:' + 2.4 * u + 'px 0;padding:' + 1.1 * u + 'px ' + 3 * u + 'px;border:0;border-radius:' + u + 'px;background:#ffd21f;color:#17303d;');
    b.onclick = function () { location.reload(); };
    add('p', 'WebView ' + (version || '?') + (detail ? ' · ' + String(detail).slice(0, 160) : ''), 'font-size:' + 1.3 * u + 'px;opacity:.6;margin:0;');
    document.body.appendChild(box); b.focus();
  }
  // Starý = nepozná základy, bez ktorých sa hra nedá zobraziť
  function old() { return version > 0 && version < 80; }
  window.tvFail = function (e) { show(old() ? 'old' : 'other', first || (e && e.message) || e); };
  window.tvReady = function () { HRA = 2; remove(); };
  addEventListener('error', function (e) { if (HRA < 1 && e.message && !first) first = e.message; });
  addEventListener('load', function () {
    if (HRA < 1) return window.tvFail();
    setTimeout(function () { if (HRA < 2 && !box) show('loading'); }, 20000);
  });

  // ---- doplnené funkcie ----
  function give(proto, name, fn) { if (!proto[name]) Object.defineProperty(proto, name, { value: fn, configurable: true, writable: true }); }
  give(Array.prototype, 'at', function (i) { return this[i < 0 ? this.length + i : i]; });
  give(Array.prototype, 'flatMap', function (fn) { return Array.prototype.concat.apply([], this.map(fn)); });
  give(Element.prototype, 'replaceChildren', function () { this.textContent = ''; for (var i = 0; i < arguments.length; i++) this.appendChild(arguments[i]); });
  if (!Element.prototype.getAnimations && Element.prototype.animate) {
    var animate = Element.prototype.animate, NEUTRAL = { transform: 'none', opacity: 1 };
    // Staré prehliadače chcú v prvej aj poslednej snímke všetky vlastnosti, inak animáciu odmietnu
    var whole = function (el, frames) {
      var i, k, seen = {}, out = [], last = frames.length - 1;
      for (i = 0; i <= last; i++) { out[i] = {}; for (k in frames[i]) { out[i][k] = frames[i][k]; if (k !== 'offset' && k !== 'easing' && k !== 'composite') seen[k] = 1; } }
      for (k in seen) { if (!(k in out[0])) out[0][k] = k in NEUTRAL ? NEUTRAL[k] : getComputedStyle(el)[k]; if (!(k in out[last])) out[last][k] = k in NEUTRAL ? NEUTRAL[k] : getComputedStyle(el)[k]; }
      return out;
    };
    Element.prototype.animate = function (frames, options) {
      var el = this, a = animate.call(el, Array.isArray(frames) && frames.length > 1 ? whole(el, frames) : frames, options), fill = options && options.fill;
      a._stays = fill === 'forwards' || fill === 'both';
      el._played = (el._played || []).filter(playing); el._played.push(a);
      return a;
    };
    var playing = function (a) { return a.playState !== 'idle' && (a.playState !== 'finished' || a._stays); };
    give(Element.prototype, 'getAnimations', function () { return (this._played || []).filter(playing); });
  }
  if (window.Animation && !('finished' in Animation.prototype)) Object.defineProperty(Animation.prototype, 'finished', { configurable: true, get: function () {
    var a = this;
    return a._done || (a._done = new Promise(function (ok) { if (a.playState === 'finished') ok(a); else { a.addEventListener('finish', function () { ok(a); }); a.addEventListener('cancel', function () { ok(a); }); } }));
  } });

  // Medzery (gap) vo flexe: starý prehliadač ich nepozná, vtedy pomôžu okraje v tv.html (.nogap)
  var probe = document.createElement('div'); probe.style.cssText = 'display:flex;flex-direction:column;gap:1px;position:absolute;visibility:hidden';
  probe.appendChild(document.createElement('i')); probe.appendChild(document.createElement('i')); document.body.appendChild(probe);
  if (probe.scrollHeight !== 1) document.documentElement.className += ' nogap';
  document.body.removeChild(probe);
})();