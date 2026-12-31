'use strict';
// Hranie cez web: namiesto servera v domácnosti sa mobil spojí priamo so stránkou, na ktorej beží hra (WebRTC).
// Súbor sa načíta pred hrou a podsunie jej náhradu za WebSocket, samotná hra o tom nevie.
// Na zoznámenie oboch strán stačí malá služba s pravidlami PeerJS, potom už správy cez ňu nejdú.
(() => {
  const { role, code } = window.ONLINE, Native = window.WebSocket, nativeFetch = window.fetch.bind(window);
  const home = new URL('./', window.ONLINE.base).href, local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const MEET = local ? `ws://${location.host}/peerjs` : 'wss://0.peerjs.com/peerjs';
  const ICE = { iceServers: local ? [] : [{ urls: 'stun:stun.l.google.com:19302' }] };
  const MAX_PHONES = 24, MAX_MESSAGE = 64 * 1024, ALIVE = 3000, SILENT = 12000;
  const random = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
  const hostId = c => 'spotrebujte-do-rana-' + c.toLowerCase();
  const parse = s => { try { const m = JSON.parse(s); return m && typeof m === 'object' ? m : null; } catch (e) { return null; } };

  // Zoznamovacia služba. Po výpadku sa pripája znova, rozohraná hra beží aj bez nej
  function meeting(id, token, on) {
    let ws, beat, again, stopped = false;
    const open = () => {
      ws = new Native(`${MEET}?key=peerjs&id=${id}&token=${token}&version=1.5.4`);
      ws.onmessage = e => { const m = parse(e.data); if (!m) return; if (m.type === 'OPEN') { clearInterval(beat); beat = setInterval(() => send({ type: 'HEARTBEAT' }), 5000); } on(m); };
      ws.onclose = () => { clearInterval(beat); if (!stopped) again = setTimeout(open, 2000); };
    };
    const send = m => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
    open();
    return { send, stop() { stopped = true; clearInterval(beat); clearTimeout(again); ws.close(); } };
  }

  // Jedno priame spojenie. Kandidáti, ktorí prídu skôr než popis druhej strany, počkajú
  function link(meet, other, cid, down) {
    const pc = new RTCPeerConnection(ICE), waiting = []; let ready = false, dead = false, seen = Date.now(), dc = null;
    const end = () => { if (dead) return; dead = true; clearInterval(watch); try { pc.close(); } catch (e) { /* už zavreté */ } down(); };
    const watch = setInterval(() => { if (!dc || dc.readyState !== 'open') return; if (Date.now() - seen > SILENT) return end(); try { dc.send('{"ping":1}'); } catch (e) { end(); } }, ALIVE);
    pc.onicecandidate = e => { if (e.candidate) meet.send({ type: 'CANDIDATE', dst: other, payload: { candidate: e.candidate, type: 'data', connectionId: cid } }); };
    pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) end(); };
    return {
      pc, end,
      describe: async sdp => { await pc.setRemoteDescription(sdp); ready = true; for (const c of waiting.splice(0)) await pc.addIceCandidate(c).catch(() => {}); },
      candidate: c => { if (!c) return; if (ready) pc.addIceCandidate(c).catch(() => {}); else if (waiting.length < 50) waiting.push(c); },
      use(channel, opened, message) {
        dc = channel; dc.onopen = () => { seen = Date.now(); opened(); }; dc.onclose = end;
        dc.onmessage = e => { seen = Date.now(); if (typeof e.data !== 'string' || e.data.length > MAX_MESSAGE) return end(); const m = parse(e.data); if (m && !m.ping) message(m); };
      },
      send(m) { if (dc && dc.readyState === 'open') dc.send(JSON.stringify(m)); },
    };
  }

  // Strana s hrou: robí to isté čo run_tv a run_phone v server.py
  function Host() {
    const me = this, phones = new Map(), links = new Map(); me.readyState = 0;
    const token = sessionStorage.getItem('miestnost-token') || random(); sessionStorage.setItem('miestnost-token', token);
    const tell = m => { if (me.onmessage) me.onmessage({ data: JSON.stringify(m) }); };
    const meet = meeting(hostId(code), token, async m => {
      if (m.type === 'OPEN' && me.readyState === 0) { me.readyState = 1; if (me.onopen) me.onopen({}); }
      if (m.type === 'ID-TAKEN') { console.error('Kód miestnosti je obsadený'); sessionStorage.removeItem('miestnost'); if (me.readyState === 0) { meet.stop(); location.reload(); } }
      if (m.type === 'CANDIDATE' && m.payload && links.has(m.payload.connectionId)) links.get(m.payload.connectionId).candidate(m.payload.candidate);
      if (m.type !== 'OFFER' || !m.payload || !m.payload.sdp || links.has(m.payload.connectionId) || links.size >= MAX_PHONES * 2) return;
      const cid = m.payload.connectionId; let pid = null;
      const l = link(meet, m.src, cid, () => { links.delete(cid); if (pid && phones.get(pid) === l) { phones.delete(pid); tell({ from: pid, data: { t: 'leave' } }); } });
      links.set(cid, l);
      setTimeout(() => { if (!pid) l.end(); }, 30000);
      l.pc.ondatachannel = e => l.use(e.channel, () => {}, x => {
        if (pid) { if (phones.get(pid) === l) tell({ from: pid, data: x }); return; }
        const id = x.id; if (typeof id !== 'string' || !id || id.length > 40) return l.end();
        if (!phones.has(id) && phones.size >= MAX_PHONES) { l.send({ close: 4001 }); return setTimeout(l.end, 500); }
        const old = phones.get(id); pid = id; phones.set(id, l); if (old) { old.send({ close: 4000 }); setTimeout(old.end, 500); }
        l.send({ v: 'hello', ver: VERSION });
      });
      try {
        await l.describe(m.payload.sdp); await l.pc.setLocalDescription(await l.pc.createAnswer());
        meet.send({ type: 'ANSWER', dst: m.src, payload: { sdp: l.pc.localDescription, type: 'data', connectionId: cid } });
      } catch (e) { console.error(e); l.end(); }
    });
    me.send = s => { const m = JSON.parse(s), l = phones.get(m.to); if (l) l.send(m.data); };
    me.close = () => { me.readyState = 3; meet.stop(); links.forEach(l => l.end()); };
    addEventListener('pagehide', () => { phones.forEach(l => l.send({ gone: 1 })); });
  }

  // Strana mobilu. Kým miestnosť neodpovie, ukazuje „Čaká sa na hru“ a skúša znova
  function Phone(address) {
    const me = this, pid = new URL(address).searchParams.get('id'), self = 'hrac-' + random(); let l = null, timer, over = false; me.readyState = 0;
    const tell = m => { if (me.onmessage && !over) me.onmessage({ data: JSON.stringify(m) }); };
    const finish = c => { if (over) return; over = true; clearTimeout(timer); me.readyState = 3; meet.stop(); if (l) l.end(); if (me.onclose) me.onclose({ code: c }); };
    const meet = meeting(self, random(), m => {
      if (m.type === 'OPEN' && !l) attempt();
      if (!l || !m.payload || m.payload.connectionId !== l.cid) return;
      if (m.type === 'ANSWER') l.describe(m.payload.sdp).catch(() => finish(1006));
      if (m.type === 'CANDIDATE') l.candidate(m.payload.candidate);
    });
    async function attempt() {
      if (over) return; const cid = 'dc_' + random();
      const mine = l = link(meet, hostId(code), cid, () => { if (l === mine && me.readyState === 1) finish(1006); }); l.cid = cid;
      l.use(l.pc.createDataChannel('hra'), () => { clearTimeout(timer); me.readyState = 1; mine.send({ id: pid }); }, m => { if (m.close) return finish(m.close); if (m.gone) return finish(1006); tell(m); });
      timer = setTimeout(() => { if (over || me.readyState === 1) return; tell({ v: 'notv' }); l = null; mine.end(); attempt(); }, 9000);
      try { await mine.pc.setLocalDescription(await mine.pc.createOffer()); if (l === mine) meet.send({ type: 'OFFER', dst: hostId(code), payload: { sdp: mine.pc.localDescription, type: 'data', connectionId: cid, label: 'hra', reliable: true, serialization: 'raw' } }); } catch (e) { finish(1006); }
    }
    me.send = s => { if (l) l.send(JSON.parse(s)); };
    me.close = () => finish(1000);
  }
  window.WebSocket = function (address) { return role === 'hra' ? new Host() : new Phone(address); };

  // Čo inak odpovedá domáci server. Aktualizovať netreba, web je vždy najnovší
  const TEXTS = {
    sk: { notv: 'Čaká sa na hru', notv2: 'Miestnosť {k} neodpovedá. Skontroluj kód a či je hra na počítači otvorená.', wifi: 'Hráči môžu byť na akejkoľvek sieti, stačí im internet. Túto stránku nechaj otvorenú.', scan: 'Naskenuj alebo zadaj kód', lim_go: 'Súhlasím', ask: 'Zadaj heslo', go: 'Pokračovať', bad: 'Nesprávne heslo. Skús to znova.' },
    en: { notv: 'Waiting for the game', notv2: 'Room {k} is not answering. Check the code and that the game is open on the computer.', wifi: 'Players can be on any network, they only need internet. Keep this page open.', scan: 'Scan or enter the code', lim_go: 'I agree', ask: 'Enter the password', go: 'Continue', bad: 'Wrong password. Try again.' },
    uk: { notv: 'Чекаємо на гру', notv2: 'Кімната {k} не відповідає. Перевір код і чи відкрита гра на комп’ютері.', wifi: 'Гравці можуть бути в будь-якій мережі, потрібен лише інтернет. Не закривай цю сторінку.', scan: 'Скануй або введи код', lim_go: 'Погоджуюся', ask: 'Введи пароль', go: 'Далі', bad: 'Неправильний пароль. Спробуй ще раз.' },
  };
  const json = o => new Response(JSON.stringify(o), { headers: { 'Content-Type': 'application/json' } });
  window.fetch = async (u, o) => {
    if (u === '/info') return json({ url: home + '?' + code, pc: true });
    if (u === '/update/check') return json({ available: false });
    if (u === '/zavri') { sessionStorage.removeItem('miestnost'); location.href = home; return json({}); }
    const r = await nativeFetch(u, o); if (u !== 'content/lang.json' || !r.ok) return r;
    const l = await r.json(); for (const k in TEXTS) if (l[k]) { l[k].notv = TEXTS[k].notv; l[k].notv2 = TEXTS[k].notv2.replace('{k}', code); l[k].samewifi = l[k].samewifi_pc = TEXTS[k].wifi; l[k].scan = TEXTS[k].scan; l[k].lim_go = TEXTS[k].lim_go; }
    return json(l);
  };

  // Na lístku s QR kódom je namiesto dlhej adresy veľký kód miestnosti
  if (role === 'hra') { const s = document.createElement('style'); s.textContent = `.qr span { font-size:0 !important; } .qr span:after { content:"${code}"; font-size:52px; letter-spacing:.12em; }`; addEventListener('DOMContentLoaded', () => document.head.append(s)); }

  // Pikantné: namiesto otázky na vek sa pýta heslo. V súbore je len jeho odtlačok, na veľkosti písmen nezáleží
  const SALT = '248887b716ce00d54844d95d57219436', PRINT = '2c55d7c48661f48d44a87ea2fcb8a6a2360d0317121c1131fecb21e9f2d6b63f';
  async function matches(word) {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(word.trim().toLowerCase()), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 300000, salt: new Uint8Array(SALT.match(/../g).map(x => parseInt(x, 16))) }, key, 256);
    return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('') === PRINT;
  }
  if (role === 'hra') addEventListener('DOMContentLoaded', () => {
    const s = document.createElement('style'); s.textContent = '.ask #heslo { display:block; width:620px; height:104px; margin:34px auto 0; border:5px solid #17242b; border-radius:16px; background:#fff; color:#17242b; font:700 52px/1 inherit; font-family:inherit; text-align:center; } .ask #heslo:focus { outline:8px solid #ffd21f; } .ask #zle { min-height:52px; margin-top:12px; color:#a01c12; font-size:38px; font-weight:700; text-align:center; }'; document.head.append(s);
    window.askSpicy = () => {
      const X = TEXTS[cfg.lang] || TEXTS.en; let busy = false; mode = 'topics'; page = 'soul'; Sfx.play('pop');
      const enter = async () => {
        const field = document.querySelector('#heslo'); if (busy || !field) return; if (!field.value.trim()) return field.focus();
        busy = true; const ok = await matches(field.value).catch(() => false); busy = false; if (!field.isConnected) return;
        if (ok) { cfg.pmood = 2; tune(); return settings('soul'); }
        document.querySelector('#zle').textContent = X.bad; field.value = ''; field.focus();
      };
      draw3(`<div class="ask leave"><h2>${esc(X.ask)}</h2><p>${esc(T('spicy_text'))}</p><input id="heslo" type="password" maxlength="60" autocomplete="off" aria-label="${esc(X.ask)}" aria-describedby="zle"><p id="zle" role="alert"></p><div>${button('spicyno', esc(T('spicy_no')), () => settings('soul'))}${button('leave', esc(X.go), enter)}</div></div>`, '#spicyno');
      const field = document.querySelector('#heslo'); field.focus();
      // Písanie nesmie ovládať menu, hore a dole sa ide na tlačidlá a Esc vráti späť
      field.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) enter(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); settings('soul'); } else if (!['ArrowDown', 'ArrowUp'].includes(e.key)) e.stopPropagation(); };
    };
  });

  // Celá obrazovka: piktogram v rohu, skryje sa spolu s kurzorom. Kde to prehliadač nevie (iPhone), nie je ani tlačidlo
  if (role === 'hra' && document.fullscreenEnabled) addEventListener('DOMContentLoaded', () => {
    const b = document.createElement('button'), s = document.createElement('style'), lang = (navigator.language || 'sk').slice(0, 2);
    const name = { en: 'Full screen', uk: 'На весь екран' }[lang] || 'Celá obrazovka';
    s.textContent = '#cela { position:fixed; right:14px; bottom:14px; z-index:60; width:48px; height:48px; padding:10px; border:0; border-radius:12px; background:rgba(10,20,26,.62); color:#fff; cursor:pointer; transition:opacity .3s; } #cela:hover { background:#0a141a; } #cela:focus-visible { outline:3px solid #ffd21f; } #cela svg { display:block; width:100%; height:100%; } .nomouse #cela { opacity:0; pointer-events:none; }';
    b.id = 'cela'; b.type = 'button'; b.title = name; b.setAttribute('aria-label', name); b.tabIndex = -1; // šípky v menu ho preskočia
    const draw = () => { b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="${document.fullscreenElement ? 'M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6' : 'M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6'}"/></svg>`; };
    b.onmousedown = e => e.preventDefault(); // nech menu nestratí vybrané tlačidlo
    b.onclick = e => { e.stopPropagation(); if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); };
    document.addEventListener('fullscreenchange', draw); draw(); document.head.append(s); document.body.append(b);
  });
})();
