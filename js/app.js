import * as E from './nerd-engine.js';
import * as Net from './online.js';

const $ = s => document.querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rnd = n => { const a = new Uint32Array(1); crypto.getRandomValues(a); return 1 + (a[0] % n); };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------------- Ümumi ----------------
const GAMES = [
  { id: 'nerd', name: 'Nərd', sub: 'Azərbaycan nərdi (uzun)', ok: true, big: true },
  { id: 'tavla', name: 'Tavla', sub: 'Türk nərdi (qısa)' },
  { id: 'd101', name: 'Domino 101', sub: 'Kompüterə və dosta qarşı', ok: true, href: 'domino.html' },
  { id: 'dtel', name: 'Domino Telefon', sub: '365 xala qədər' },
  { id: 'durak', name: 'Durak', sub: 'Kart oyunu' },
  { id: 'okey', name: 'Okey', sub: 'Daşlı oyun' },
  { id: 'okey101', name: '101 Okey', sub: 'Okey daşları ilə' }
];

const store = {
  get name() { return localStorage.getItem('mo_name') || ''; },
  set name(v) { localStorage.setItem('mo_name', v); },
  get uid() {
    let u = localStorage.getItem('mo_uid');
    if (!u) { u = Net.newCode() + Net.newCode(); localStorage.setItem('mo_uid', u); }
    return u;
  }
};

function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
}
let toastT;
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('show'), 2600); }
function modal(html, onOpen) {
  $('#modalBox').innerHTML = html; $('#modal').classList.add('show'); onOpen && onOpen($('#modalBox'));
}
const closeModal = () => $('#modal').classList.remove('show');

let ac;
function snd(f, t = 0.07, v = 0.12) {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.value = f; g.gain.value = v; o.connect(g); g.connect(ac.destination);
    o.start(); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + t); o.stop(ac.currentTime + t);
  } catch (e) { }
}

function askName(title = 'Adın nədir?') {
  return new Promise(res => {
    modal(`<h3>${title}</h3><p>Dostun səni bu adla görəcək.</p>
      <input id="nm" maxlength="20" placeholder="Məsələn: Sabir" value="${esc(store.name)}">
      <button class="btn gold" id="nmOk">Davam</button>`, b => {
      const i = b.querySelector('#nm'); setTimeout(() => i.focus(), 50);
      const ok = () => { const v = i.value.trim().slice(0, 20); if (!v) { i.focus(); return; } store.name = v; closeModal(); renderName(); res(v); };
      b.querySelector('#nmOk').onclick = ok; i.onkeydown = e => { if (e.key === 'Enter') ok(); };
    });
  });
}
function renderName() { $('#nameBtn').textContent = store.name ? `Adın: ${store.name} ✎` : 'Adını yaz ✎'; }

// ---------------- Menyu ----------------
function buildMenu() {
  $('#games').innerHTML = GAMES.map(g => `<button class="game${g.big ? ' big' : ''}${g.ok ? '' : ' soon'}" data-g="${g.id}">
    <b>${g.name}</b><span>${g.sub}</span><i class="tag${g.ok ? ' ok' : ''}">${g.ok ? 'Oyna' : 'Tezliklə'}</i></button>`).join('');
  $('#games').onclick = e => {
    const b = e.target.closest('.game'); if (!b) return;
    const g = GAMES.find(x => x.id === b.dataset.g);
    if (g.href) location.href = g.href;
    else if (g.ok) show('mode'); else toast(`${g.name} tezliklə gəlir`);
  };
  $('#nameBtn').onclick = () => askName('Adını dəyiş');
  renderName();
  document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => show(b.dataset.back));
  $('#btnCpu').onclick = startCpu;
  $('#btnOnline').onclick = createOnline;
  $('#btnRules').onclick = rules;
}

function rules() {
  modal(`<h3>Nərd qaydaları</h3><ul>
    <li>Hər oyunçunun 15 daşı var, hamısı «baş» xanasında başlayır.</li>
    <li>Daşlar eyni istiqamətdə, saat əqrəbinin əksinə gedir. Sənin başın yuxarı sağda, evin aşağı sağdadır.</li>
    <li>Rəqib daşı olan xanaya daş qoymaq olmaz, daş vurmaq yoxdur.</li>
    <li>Hər gedişdə başdan bir daş götürmək olar. Yalnız ilk gedişdə 6-6, 4-4 və ya 3-3 gələrsə iki daş.</li>
    <li>Cüt zər gələndə zər dörd dəfə oynanır.</li>
    <li>İki zəri də oynamaq məcburidir. Yalnız biri oynana bilirsə, böyüyü oynanır.</li>
    <li>Qarşısında rəqibin heç bir daşı olmayan 6 ardıcıl xananı bağlamaq olmaz.</li>
    <li>Bütün daşlar evə (son 6 xana) gələndən sonra daşları çıxarmaq olar.</li>
    <li>Rəqib heç bir daş çıxarmamış qalib gəlsən, bu «mars»dır və 2 xal sayılır.</li>
  </ul><button class="btn gold" id="rOk">Aydındır</button>`, b => b.querySelector('#rOk').onclick = closeModal);
}

// ---------------- Taxta həndəsəsi ----------------
// Şəkildəki xanaların mərkəzləri (2048 px şəkil üzərində ölçülüb)
const XS = [246, 374, 502, 630, 757, 885, 1161, 1289, 1417, 1545, 1673, 1801].map(x => x / 2048);
const D = 0.059, TOP = 0.104, BOT = 0.921, MAXH = 0.40, SP = 128 / 2048;

// görünüş xanası v: 0..11 yuxarı sıra (sağdan sola), 12..23 aşağı sıra (soldan sağa)
const vx = v => (v < 12 ? XS[11 - v] : XS[v - 12]);
function slot(v, i, n) {
  const st = n > 1 ? Math.min(D, (MAXH - D) / (n - 1)) : D;
  const x = vx(v) - D / 2;
  const y = v < 12 ? TOP + i * st : BOT - D - i * st;
  return [x, y];
}

// ---------------- Oyun ----------------
let C = null; // cari oyun

function newState(starter, sc = [0, 0], seq = 0) {
  const g = E.newGame(starter); g.sc = [...sc]; g.seq = seq; return g;
}
const cloneG = g => ({ ...E.clone(g), sc: [...(g.sc || [0, 0])] });

function startCpu() {
  stopGame();
  const name = store.name || 'Sən';
  C = { mode: 'cpu', me: 0, names: [name, 'Kompüter'], g: null, q: Promise.resolve(), sel: null, turnStart: null, alive: true };
  const g = newState(rnd(2) - 1);
  enterGame();
  setState(g, false);
  say(g.turn === 0 ? 'Püşk: sən başlayırsan' : 'Püşk: kompüter başlayır');
}

function enterGame() {
  show('game');
  $('#gameSub').textContent = C.mode === 'online' ? `Otaq ${C.room.code}` : 'Kompüterə qarşı';
  buildBoard();
  renderPlayers();
}

function stopGame() {
  if (!C) return;
  C.alive = false;
  if (C.room) C.room.leave();
  C = null;
}

function buildBoard() {
  const b = $('#board');
  b.querySelectorAll('.ck,.tg,.hz').forEach(e => e.remove());
  for (let v = 0; v < 24; v++) {
    const z = document.createElement('div');
    z.className = 'hz'; z.dataset.v = v;
    const x = vx(v);
    Object.assign(z.style, { left: (x - SP / 2) * 100 + '%', width: SP * 100 + '%', top: (v < 12 ? 0.08 : 0.5) * 100 + '%', height: 0.42 * 100 + '%' });
    z.onclick = () => tapPoint(v);
    b.appendChild(z);
  }
}

// r (taxta xanası) → görünüş xanası (öz baxış bucağından)
const rv = r => (C.me === 1 ? (r + 12) % 24 : r);
const vr = v => (C.me === 1 ? (v + 12) % 24 : v);

function renderBoard(g, hideTop = -1) {
  const b = $('#board');
  b.querySelectorAll('.ck:not(.fly),.tg').forEach(e => e.remove());
  const frag = document.createDocumentFragment();
  const L = myLegal(g);
  const srcQ = new Set(L.map(s => s.q));
  for (let r = 0; r < 24; r++) {
    const n = Math.abs(g.b[r]); if (!n) continue;
    const p = g.b[r] > 0 ? 0 : 1, v = rv(r);
    const shown = r === hideTop ? n - 1 : n;
    for (let i = 0; i < shown; i++) {
      const [x, y] = slot(v, i, n);
      const e = document.createElement('div');
      e.className = 'ck ' + (p ? 'k' : 'w');
      e.style.left = x * 100 + '%'; e.style.top = y * 100 + '%';
      if (i === shown - 1 && p === C.me && L.length) {
        const q = E.toQ(p, r);
        if (C.sel === q) e.classList.add('sel'); else if (C.sel == null && srcQ.has(q)) e.classList.add('src');
      }
      if (i === shown - 1 && n > 5) e.innerHTML = `<span class="n">${n}</span>`;
      e.style.zIndex = 2 + i;
      frag.appendChild(e);
    }
  }
  if (C.sel != null) {
    for (const s of L.filter(s => s.q === C.sel && s.t < 24)) {
      const r = E.toR(C.me, s.t), v = rv(r), n = Math.abs(g.b[r]);
      const [x, y] = slot(v, n, n + 1);
      const t = document.createElement('div'); t.className = 'tg';
      t.style.left = x * 100 + '%'; t.style.top = y * 100 + '%';
      frag.appendChild(t);
    }
  }
  b.appendChild(frag);
}

function renderPlayers() {
  if (!C) return;
  const g = C.g, me = C.me, op = 1 - me;
  const set = (el, p) => {
    el.className = 'player ' + (el.id === 'pMe' ? 'me' : 'opp') + (p ? ' black' : ' white') + (g && g.turn === p && g.phase !== 'over' ? ' turn' : '');
    el.querySelector('.nm').textContent = C.names[p] || (p === me ? 'Sən' : 'Rəqib');
    el.querySelector('.offc').textContent = g ? `Çıxan: ${g.off[p]}/15` : '';
    const d = el.querySelector('.dot');
    d.className = 'dot' + (C.mode === 'online' ? ' show' + (C.online && C.online[p] === false ? ' off' : '') : '');
  };
  set($('#pMe'), me); set($('#pOpp'), op);
  const sc = (g && g.sc) || [0, 0];
  $('#score').textContent = `${sc[me]} : ${sc[op]}`;
}

function renderDice(g, rolling = false) {
  const d = $('#dice');
  if (!g.dice || !g.dice.length || g.phase === 'roll') { d.innerHTML = ''; d.className = 'dice'; return; }
  const all = g.dice[0] === g.dice[1] ? [g.dice[0], g.dice[0], g.dice[0], g.dice[0]] : [...g.dice];
  const rem = [...g.left];
  d.className = 'dice' + (all.length === 4 ? ' four' : '');
  d.innerHTML = all.map(v => {
    let used = false;
    if (!rolling) { const i = rem.indexOf(v); if (i < 0) used = true; else rem.splice(i, 1); }
    const vv = rolling ? rnd(6) : v;
    return `<i class="die v${vv}${used ? ' used' : ''}${rolling ? ' roll' : ''}"></i>`;
  }).join('');
}

const say = t => { $('#msg').textContent = t; };

function myLegal(g) {
  if (!C || !g || g.phase !== 'move' || g.turn !== C.me || C.busy) return [];
  return C.legal && C.legalSeq === g.seq ? C.legal : (C.legal = E.legal(g), C.legalSeq = g.seq, C.legal);
}

function renderAll() {
  if (!C || !C.g) return;
  const g = C.g;
  renderBoard(g); renderPlayers(); renderDice(g);
  const mine = g.turn === C.me && g.phase !== 'over';
  const L = myLegal(g);
  $('#btnRoll').hidden = !(mine && g.phase === 'roll' && !C.busy);
  const offStep = C.sel != null && pickOff(L, C.sel);
  $('#btnOff').hidden = !offStep;
  $('#btnUndo').hidden = !(mine && g.phase === 'move' && C.turnStart && C.turnStart.seq < g.seq && !C.busy);
}

function pickOff(L, q) {
  const o = L.filter(s => s.q === q && s.t >= 24).sort((a, b) => a.d - b.d);
  return o[0] || null;
}

// ---------- vəziyyətin dəyişməsi ----------
function setState(ng, animate = true) {
  const prev = C.g; C.g = ng; const ctx = C;
  C.legal = null;
  C.q = C.q.then(() => present(ctx, prev, ng, animate)).then(() => { if (ctx.alive && ctx.g === ng) after(ctx); }).catch(e => console.error(e));
}

async function present(ctx, prev, ng, animate) {
  if (!ctx.alive) return;
  const L = ng.last;
  if (animate && prev && L && ng.seq === prev.seq + 1) {
    if (L.k === 'roll') {
      ctx.busy = true; renderBoard(prev); renderPlayers();
      $('#btnRoll').hidden = true; $('#btnUndo').hidden = true; $('#btnOff').hidden = true;
      for (let i = 0; i < 7; i++) { renderDice(ng, true); snd(180 + i * 25, 0.04, 0.08); await sleep(70); }
      ctx.busy = false;
    } else if (L.k === 'move') {
      await flyMove(prev, ng, L);
    }
  }
  if (!ctx.alive) return;
  if (L && L.k === 'turn') C.sel = null;
  renderAll();
  if (L && L.k === 'roll' && animate) {
    const who = L.p === ctx.me ? 'Sənin zərin' : (ctx.mode === 'cpu' ? 'Kompüterin zəri' : 'Rəqibin zəri');
    say(`${who}: ${ng.dice[0]} və ${ng.dice[1]}${ng.dice[0] === ng.dice[1] ? ' (cüt)' : ''}`);
  }
}

async function flyMove(prev, ng, L) {
  const p = L.p, fr = E.toR(p, L.q), nFrom = Math.abs(prev.b[fr]);
  const [x1, y1] = slot(rv(fr), nFrom - 1, nFrom);
  let x2, y2, tr = -1;
  if (L.t >= 24) { x2 = 0.955; y2 = (rv(E.toR(p, 23)) < 12 ? 0.02 : 0.92); }
  else { tr = E.toR(p, L.t); const n = Math.abs(ng.b[tr]); [x2, y2] = slot(rv(tr), n - 1, n); }
  C.busy = true;
  renderBoard(ng, tr);
  const f = document.createElement('div');
  f.className = 'ck fly ' + (p ? 'k' : 'w');
  f.style.left = x1 * 100 + '%'; f.style.top = y1 * 100 + '%';
  $('#board').appendChild(f);
  await sleep(20);
  f.style.left = x2 * 100 + '%'; f.style.top = y2 * 100 + '%';
  if (L.t >= 24) f.style.opacity = '0';
  await sleep(300);
  f.remove(); C.busy = false;
  snd(L.t >= 24 ? 520 : 330, 0.07);
}

// vəziyyətdən sonra nə baş verir
async function after(ctx) {
  const g = ctx.g;
  if (g.phase === 'over') return finish(ctx);
  if (ctx.mode === 'cpu' && g.turn === 1) return cpuAct(ctx, g);
  if (g.turn !== ctx.me) {
    say(ctx.mode === 'online' ? `${ctx.names[1 - ctx.me] || 'Rəqib'} oynayır…` : '');
    return;
  }
  if (g.phase === 'roll') { ctx.turnStart = null; if (g.last && g.last.k !== 'roll') say('Sənin növbən. Zər at!'); return; }
  // move
  // bu növbənin başlanğıcı (zər atılandan dərhal sonra) – «Geri al» üçün
  if (!ctx.turnStart || ctx.turnStart.nt !== g.nt[ctx.me]) ctx.turnStart = { nt: g.nt[ctx.me], seq: g.seq, g: cloneG(g) };
  if (E.turnDone(g)) {
    const none = g.left.length > 0;
    if (none) say(g.left.length === (g.dice[0] === g.dice[1] ? 4 : 2) ? 'Gedişin yoxdur, növbə rəqibə keçir.' : 'Qalan zər oynanmır, növbə rəqibə keçir.');
    await sleep(none ? 1500 : 350);
    if (ctx.alive && ctx.g === g) act(ctx, E.endTurn(g));
    return;
  }
  if (!g.last || g.last.k !== 'roll') say('Daşı seç, sonra sarı yerə bas.');
}

async function cpuAct(ctx, g) {
  if (g.phase === 'roll') {
    say('Kompüter zər atır…'); await sleep(800);
    if (ctx.alive && ctx.g === g) act(ctx, E.roll(g, rnd(6), rnd(6)));
    return;
  }
  if (E.turnDone(g)) {
    if (g.left.length) say('Kompüterin gedişi yoxdur.');
    await sleep(g.left.length ? 1300 : 400);
    if (ctx.alive && ctx.g === g) act(ctx, E.endTurn(g));
    return;
  }
  await sleep(450);
  if (!ctx.alive || ctx.g !== g) return;
  const path = E.aiTurn(g);
  if (path.length) act(ctx, E.step(g, path[0]));
}

// lokal hərəkət: vəziyyəti dəyiş və onlayn isə göndər
function act(ctx, ng) {
  const prev = ctx.g;
  ng.sc = [...(prev.sc || [0, 0])];
  if (ng.phase === 'over' && prev.phase !== 'over') ng.sc[ng.winner] += ng.mars ? 2 : 1;
  setState(ng);
  if (ctx.mode === 'online') ctx.room.push(ng);
}

// ---------- toxunuşlar ----------
function tapPoint(v) {
  if (!C || C.busy) return;
  const g = C.g, L = myLegal(g); if (!L.length) return;
  const r = vr(v), q = E.toQ(C.me, r);
  if (C.sel != null) {
    const s = L.find(s => s.q === C.sel && s.t === q && s.t < 24);
    if (s) { C.sel = null; act(C, E.step(g, s)); return; }
  }
  const mine = C.me ? g.b[r] < 0 : g.b[r] > 0;
  if (mine && L.some(s => s.q === q)) { C.sel = C.sel === q ? null : q; snd(600, 0.03, 0.06); }
  else C.sel = null;
  renderAll();
}

function rollMine() {
  if (!C || C.busy) return;
  const g = C.g;
  if (g.turn !== C.me || g.phase !== 'roll') return;
  act(C, E.roll(g, rnd(6), rnd(6)));
}

function bearOff() {
  if (!C || C.busy || C.sel == null) return;
  const s = pickOff(myLegal(C.g), C.sel);
  if (s) { C.sel = null; act(C, E.step(C.g, s)); }
}

function undo() {
  if (!C || C.busy || !C.turnStart) return;
  const g = C.g;
  if (g.turn !== C.me || g.phase !== 'move' || C.turnStart.seq >= g.seq) return;
  const ng = cloneG(C.turnStart.g); ng.seq = g.seq + 1; ng.last = { k: 'undo', p: C.me }; ng.sc = [...(g.sc || [0, 0])];
  C.sel = null;
  setState(ng, false);
  if (C.mode === 'online') C.room.push(ng);
  C.turnStart.seq = ng.seq;
  say('Gedişlər geri alındı.');
}

function finish(ctx) {
  const g = ctx.g, iWon = g.winner === ctx.me;
  snd(iWon ? 660 : 220, 0.4, 0.15);
  const wn = ctx.names[g.winner] || (iWon ? 'Sən' : 'Rəqib');
  say(iWon ? 'Qalib gəldin!' : `${wn} qalib gəldi.`);
  const sc = g.sc || [0, 0];
  modal(`<h3>${iWon ? 'Əhsən, qalib gəldin!' : esc(wn) + ' qalib gəldi'}</h3>
    ${g.mars ? '<p><b>Mars!</b> Bu oyun 2 xal sayılır.</p>' : ''}
    <p>Hesab: ${esc(ctx.names[ctx.me] || 'Sən')} ${sc[ctx.me]} : ${sc[1 - ctx.me]} ${esc(ctx.names[1 - ctx.me] || 'Rəqib')}</p>
    <button class="btn gold" id="again">Yenidən oyna</button>
    <button class="btn plain" id="toMenu">Menyuya qayıt</button>`, b => {
    b.querySelector('#again').onclick = () => { closeModal(); rematch(ctx); };
    b.querySelector('#toMenu').onclick = () => { closeModal(); stopGame(); show('menu'); };
  });
}

function rematch(ctx) {
  if (!ctx.alive) return;
  const g = ctx.g;
  if (g.phase !== 'over') return; // dost artıq yeni oyuna başlayıb
  const ng = newState(g.winner, g.sc, g.seq + 1);
  ng.last = { k: 'new', p: g.winner };
  ctx.turnStart = null; ctx.sel = null;
  setState(ng, false);
  if (ctx.mode === 'online') ctx.room.push(ng);
  say(ng.turn === ctx.me ? 'Yeni oyun: qalib başlayır, sənin növbən.' : 'Yeni oyun: qalib başlayır.');
}

function exitGame() {
  modal(`<h3>Oyundan çıxırsan?</h3><p>${C && C.mode === 'online' ? 'Otaq linki ilə sonra yenidən qayıda bilərsən.' : 'Bu oyun yadda qalmayacaq.'}</p>
    <button class="btn gold" id="yes">Bəli, çıx</button><button class="btn plain" id="no">Oyuna qal</button>`, b => {
    b.querySelector('#yes').onclick = () => { closeModal(); stopGame(); setUrlCode(null); show('menu'); };
    b.querySelector('#no').onclick = closeModal;
  });
}

// ---------------- Onlayn ----------------
function needConfig() {
  modal(`<h3>Onlayn hələ qoşulmayıb</h3><p>Onlayn oyun üçün Firebase məlumatları <b>firebase-config.js</b> faylına yazılmalıdır.</p>
    <p>Bu iş bir dəfə görülür, sonra dostlarınla oynaya bilərsən.</p><button class="btn gold" id="ok">Aydındır</button>`,
    b => b.querySelector('#ok').onclick = closeModal);
}

async function createOnline() {
  if (!Net.configured()) return needConfig();
  const name = store.name || await askName();
  stopGame();
  $('#btnOnline').disabled = true;
  try {
    const room = await Net.Room.create('nerd', store.uid, name);
    openRoom(room);
  } catch (e) {
    console.error(e); toast('Otaq yaradılmadı. İnterneti yoxla.');
  } finally { $('#btnOnline').disabled = false; }
}

async function joinOnline(code) {
  if (!Net.configured()) { show('menu'); return needConfig(); }
  const name = store.name || await askName('Oyuna qoşulmaq üçün adını yaz');
  show('room'); $('#roomCode').textContent = code; $('#shareBox').hidden = true; $('#roomLink').hidden = true;
  $('#roomInfo').textContent = 'Otağa qoşulur…'; $('#roomStatus').innerHTML = '<span class="spin"></span> Bir az gözlə…';
  try {
    const res = await Net.Room.join(code, store.uid, name, 'nerd');
    if (res.error === 'oyun' && String(res.game).startsWith('d101')) { location.replace('domino.html' + location.search); return; }
    if (res.error) {
      show('menu'); setUrlCode(null);
      return toast(res.error === 'dolu' ? 'Bu otaq artıq doludur.' : 'Belə otaq tapılmadı.');
    }
    openRoom(res.room);
  } catch (e) {
    console.error(e); show('menu'); toast('Qoşulmaq alınmadı. İnterneti yoxla.');
  }
}

function setUrlCode(code) {
  const u = new URL(location.href);
  if (code) u.searchParams.set('otaq', code); else u.searchParams.delete('otaq');
  history.replaceState(null, '', u);
}

function roomLink(code) { return location.origin + location.pathname + '?otaq=' + code; }

function openRoom(room) {
  stopGame();
  C = { mode: 'online', me: room.me, room, names: ['', ''], online: [true, true], g: null, q: Promise.resolve(), sel: null, alive: true, entered: false };
  const ctx = C, link = roomLink(room.code);
  setUrlCode(room.code);
  show('room');
  $('#roomCode').textContent = room.code;
  $('#roomLink').textContent = link; $('#roomLink').hidden = false;
  $('#shareBox').hidden = room.me !== 0;
  $('#roomInfo').textContent = room.me === 0 ? 'Dostun bu linki açsın:' : 'Otağa qoşuldun.';
  $('#roomStatus').innerHTML = room.me === 0 ? '<span class="spin"></span> Dostun qoşulması gözlənilir…' : '<span class="spin"></span> Oyun başlayır…';
  const text = `Gəl nərd oynayaq! 🎲 Otaq: ${room.code}\n${link}`;
  $('#btnWa').onclick = () => { location.href = 'https://wa.me/?text=' + encodeURIComponent(text); };
  $('#btnShare').hidden = !navigator.share;
  $('#btnShare').onclick = () => navigator.share({ title: 'Nərd', text: `Gəl nərd oynayaq! 🎲 Otaq: ${room.code}`, url: link }).catch(() => {});
  $('#btnCopy').onclick = async () => { try { await navigator.clipboard.writeText(link); toast('Link kopyalandı'); } catch (e) { toast('Linki əl ilə seçib kopyala'); } };
  $('#btnRoomBack').onclick = () => { stopGame(); setUrlCode(null); show('mode'); };

  room.listen(v => {
    if (!ctx.alive || !v) return;
    const p = v.p || {};
    ctx.names = [p[0] ? p[0].n : '', p[1] ? p[1].n : ''];
    ctx.online = [!!(p[0] && p[0].on), !!(p[1] && p[1].on)];
    // ev sahibi: dost gəldi, oyun yoxdursa başlat
    if (!v.s && room.me === 0 && p[1] && !ctx.starting) {
      ctx.starting = true;
      const g = newState(rnd(2) - 1, [0, 0], 1); g.last = { k: 'new', p: g.turn };
      room.push(g);
      return;
    }
    if (v.s) {
      const s = Net.unpack(v.s);
      if (!ctx.entered) {
        ctx.entered = true; enterGame();
        setState(s, false);
        const st = s.turn === ctx.me ? 'sən başlayırsan' : `${ctx.names[s.turn] || 'rəqib'} başlayır`;
        if (s.seq <= 1) say('Püşk: ' + st); 
      } else if (!ctx.g || s.seq > ctx.g.seq) {
        if (ctx.g && ctx.g.phase === 'over' && s.phase !== 'over') closeModal();
        setState(s, s.last && s.last.k !== 'undo' && s.last.k !== 'new');
        if (s.last && s.last.k === 'new') say(s.turn === ctx.me ? 'Yeni oyun başladı, sənin növbən.' : 'Yeni oyun başladı.');
        if (s.last && s.last.k === 'undo' && s.last.p !== ctx.me) say('Rəqib gedişini geri aldı.');
      }
      renderPlayers();
      const op = 1 - ctx.me;
      if (ctx.entered && !ctx.online[op] && p[op]) say(`${ctx.names[op] || 'Rəqib'} bağlantını itirdi. Gözləyək…`);
    }
  });
}

// ---------------- Başlanğıc ----------------
function boot() {
  buildMenu();
  $('#btnExit').onclick = exitGame;
  $('#btnRoll').onclick = rollMine;
  $('#btnOff').onclick = bearOff;
  $('#btnUndo').onclick = undo;
  $('#modal').onclick = e => { if (e.target.id === 'modal' && !$('#modalBox #again') && !$('#modalBox #nmOk')) closeModal(); };
  const code = (new URLSearchParams(location.search).get('otaq') || '').toUpperCase();
  if (Net.validCode(code)) joinOnline(code);
  else show(location.hash === '#nerd' ? 'mode' : 'menu');
}
boot();

// test üçün
window.__mo = { get C() { return C; }, E, setState: (g, a) => setState(g, a) };
