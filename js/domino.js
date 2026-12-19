import * as E from './domino-engine.js';
import { fitLine, layoutChain } from './domino-layout.js';
import * as Net from './online.js';

const $ = s => document.querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rand = () => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const GAME = 'd101';
const TURN_SEC = 25;
const OPP_OF = { left: 'right', right: 'left', top: 'bottom', bottom: 'top' };

const store = {
  get name() { return localStorage.getItem('mo_name') || ''; },
  set name(v) { localStorage.setItem('mo_name', v); },
  get uid() {
    let u = localStorage.getItem('mo_uid');
    if (!u) { u = Net.newCode() + Net.newCode(); localStorage.setItem('mo_uid', u); }
    return u;
  },
  get opt() { try { return { keep: 0, free: false, ...JSON.parse(localStorage.getItem('mo_d101_opt') || '{}') }; } catch (e) { return { keep: 0, free: false }; } },
  set opt(v) { localStorage.setItem('mo_d101_opt', JSON.stringify(v)); }
};

function show(id) { document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id)); }
let toastT;
function toast(t, ms = 2600) { const e = $('#toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('show'), ms); }
function modal(html, onOpen, cls = '') { const b = $('#modalBox'); b.className = 'box ' + cls; b.innerHTML = html; $('#modal').classList.add('show'); onOpen && onOpen(b); }
const closeModal = () => { $('#modal').classList.remove('show'); clearInterval(modalIv); };
let modalIv;

let ac;
function snd(f, t = 0.07, v = 0.12, type = 'triangle') {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = f; g.gain.value = v; o.connect(g); g.connect(ac.destination);
    o.start(); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + t); o.stop(ac.currentTime + t);
  } catch (e) { }
}
// daşın masaya dəyməsi: qısa küy partlayışı (taqqıltı)
let noiseBuf;
function clack(vol = 0.5) {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.06), ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ac.sampleRate * 0.008));
    }
    const src = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noiseBuf; bp.type = 'bandpass'; bp.frequency.value = 2200 + Math.random() * 600; bp.Q.value = 1.4;
    g.gain.value = vol; src.connect(bp); bp.connect(g); g.connect(ac.destination); src.start();
    snd(420 + Math.random() * 60, 0.05, 0.05, 'sine');
  } catch (e) { }
}

// ---------------- Daşın şəkli ----------------
const P = { a: 22, m: 50, z: 78 };
const PIPS = [
  [], [['m', 'm']], [['a', 'a'], ['z', 'z']], [['a', 'a'], ['m', 'm'], ['z', 'z']],
  [['a', 'a'], ['z', 'a'], ['a', 'z'], ['z', 'z']], [['a', 'a'], ['z', 'a'], ['m', 'm'], ['a', 'z'], ['z', 'z']],
  [['a', 'a'], ['z', 'a'], ['a', 'm'], ['z', 'm'], ['a', 'z'], ['z', 'z']]
];
const half = (v, cls) => `<i class="hf ${cls}">${PIPS[v].map(([x, y]) => `<b style="left:${P[x]}%;top:${P[y]}%"></b>`).join('')}</i>`;
const tileInner = (top, bot) => half(top, 't') + half(bot, 'b');
function tileEl(top, bot, cls = '') { const e = document.createElement('span'); e.className = 'dt ' + cls; e.innerHTML = tileInner(top, bot); return e; }
function backEl(cls = '') { const e = document.createElement('span'); e.className = 'dt back ' + cls; return e; }
const tileHTML = (top, bot, cls = '') => `<span class="dt ${cls}">${tileInner(top, bot)}</span>`;
function orient(t, first) {
  const [a, b] = t;
  if (first === 'left') return [a, b, -90];
  if (first === 'right') return [b, a, -90];
  if (first === 'top') return [a, b, 0];
  return [b, a, 0];
}
const center = r => [r.left + r.width / 2, r.top + r.height / 2];

// ---------------- Vəziyyət ----------------
let C = null;
const names = p => (C && C.names[p]) || (p === C.me ? 'Sən' : C.mode === 'cpu' ? 'Nizami' : 'Rəqib');

function stopGame() {
  if (!C) return;
  C.alive = false;
  clearInterval(C.tick);
  if (C.room) C.room.leave();
  C = null;
  $('#bzPanel').classList.remove('show'); $('#chatPanel').classList.remove('show');
  $('#fly').innerHTML = '';
}

function newCtx(extra) {
  const c = { me: 0, names: ['', ''], g: null, q: Promise.resolve(), sel: null, alive: true, busy: false, lastPlay: -1, tk: null, chatSeen: [0, 0], ...extra };
  c.tick = setInterval(() => tick(c), 250);
  return c;
}

function startCpu() {
  stopGame();
  C = newCtx({ mode: 'cpu', names: [store.name || 'Sən', 'Nizami'] });
  enterGame();
  setState(E.newRound(null, rand, store.opt));
}

function enterGame() {
  show('game');
  closeModal();
  $('#ava').classList.remove('turn');
}

function setState(ng, animate = true) {
  const prev = C.g; C.g = ng; C.sel = null; const ctx = C;
  C.q = C.q.then(() => present(ctx, prev, ng, animate)).then(() => { if (ctx.alive && ctx.g === ng) after(ctx); }).catch(e => console.error(e));
}

async function present(ctx, prev, ng, animate) {
  if (!ctx.alive) return;
  const L = ng.last;
  if (L && (L.k === 'new' || !prev)) ctx.lastPlay = -1;
  // növbə saatı: növbə dəyişəndə yenidən başlayır (bazardan götürəndə yox)
  const resetT = !ctx.tk || !L || L.k !== 'draw' || ctx.tk.turn !== ng.turn;
  if (resetT) ctx.tk = { turn: ng.turn, t0: Date.now() };
  ctx.busy = true;
  try {
    if (animate && L && L.k === 'new') await shuffleDeal(ctx, ng);
    else if (animate && prev && L && L.k === 'play' && ng.seq === prev.seq + 1) await flyPlay(ctx, ng, L);
    else if (animate && prev && L && L.k === 'draw' && ng.seq === prev.seq + 1) await flyDraw(ctx, ng, L);
    else if (L && L.k === 'play') { ctx.lastPlay = L.id; clack(); }
  } finally { ctx.busy = false; }
  if (!ctx.alive) return;
  if (resetT) ctx.tk.t0 = Date.now(); // animasiya vaxtı saata düşmür
  render();
  if (L && L.k === 'new' && L.r > 0) toast('Göyçə qaydası: birində 6-lıq daş yox idi, daşlar yenidən qarışdırıldı.', 3200);
  if (L && L.k === 'pass' && L.p !== ctx.me) toast(`${names(L.p)} keçdi: uyğun daşı yoxdur.`);
}

// ---------------- Göstərmə ----------------
function render() {
  if (!C || !C.g) return;
  const g = C.g, me = C.me, op = 1 - me;
  showScores(g);
  $('#rnd').textContent = `Raund ${g.rn}`;
  $('#bzN').textContent = g.bz.length;
  const pl = [];
  for (const p of [me, op]) if (g.sc[p] === 0 && g.pend[p] > 0) pl.push(`${p === me ? 'Sən' : esc(names(op))}: ${g.pend[p]} xal yazılmayıb (${g.tries[p]}/3)`);
  if (g.carry > 0) pl.push(`Növbəti qalibə +${g.carry}`);
  $('#pendLine').innerHTML = pl.join(' · ');
  const on = names(op);
  $('#oName').textContent = on;
  if ($('#scOpN')) $('#scOpN').textContent = on;
  $('#avaL').textContent = (on.trim()[0] || 'R').toUpperCase();
  $('#oCnt').textContent = C.dealing ? 0 : g.hands[op].length;
  const d = $('#oDot');
  d.className = 'odot' + (C.mode === 'online' ? ' show' + (C.online && C.online[op] === false ? ' off' : '') : '');
  renderChain();
  renderHand();
  renderTurn();
  renderBazar();
}

// hesab sayaraq artır, yanında «+N» uçur
function showScores(g) {
  const me = C.me, op = 1 - me;
  const prev = C.shownSc || [g.sc[0], g.sc[1]];
  C.shownSc = [g.sc[0], g.sc[1]];
  for (const [p, el] of [[me, $('#scMe')], [op, $('#scOp')]]) {
    const a = prev[p], b = g.sc[p];
    if (b <= a || C.dealing) { el.textContent = b; continue; }
    const t0 = performance.now(), dur = 900;
    const stepF = now => { const k = Math.min(1, (now - t0) / dur); el.textContent = Math.round(a + (b - a) * k); if (k < 1) requestAnimationFrame(stepF); };
    requestAnimationFrame(stepF);
    const f = document.createElement('div'); f.className = 'plus'; f.textContent = '+' + (b - a);
    const r = el.getBoundingClientRect(); f.style.left = (r.left + r.width / 2) + 'px'; f.style.top = (r.bottom + 4) + 'px';
    document.body.appendChild(f); setTimeout(() => f.remove(), 1500);
    snd(780, 0.12, 0.08); setTimeout(() => snd(1040, 0.15, 0.08), 120);
  }
}

function banner(text) {
  const b = document.createElement('div'); b.className = 'banner'; b.textContent = text;
  $('#table').appendChild(b);
  snd(523, 0.12, 0.1); setTimeout(() => snd(784, 0.25, 0.1), 110);
  return new Promise(res => setTimeout(() => { b.remove(); res(); }, 1150));
}

function myLegal() {
  const g = C.g;
  if (!g || g.phase !== 'move' || g.turn !== C.me || C.busy) return [];
  return E.legal(g);
}

function optionsFor(id) {
  const g = C.g, L = myLegal().filter(m => m.id === id);
  if (L.length < 2) return L;
  const [EL, ER] = E.ends(g);
  if (EL === ER) {
    const leftN = g.start, rightN = g.chain.length - 1 - g.start;
    return [L.find(m => m.end === (leftN <= rightN ? 'L' : 'R'))];
  }
  return L;
}

function chainIndexOfLast(g) {
  if (C.lastPlay < 0) return -1;
  const [a, b] = E.TILES[C.lastPlay];
  return g.chain.findIndex(t => (t[0] === a && t[1] === b) || (t[0] === b && t[1] === a));
}

function renderChain(hideIdx = -1) {
  const g = C.g, box = $('#chain');
  const W = box.clientWidth, H = box.clientHeight;
  box.querySelectorAll('.ghost,.ghostHit,.hintlbl').forEach(e => e.remove());
  if (!box.querySelector('.watermark')) box.insertAdjacentHTML('afterbegin', '<div class="watermark"></div>');
  const old = new Map([...box.querySelectorAll('.dt.ct')].map(e => [e.dataset.k, e]));
  if (!W || !H || C.dealing || !g.chain.length) {
    old.forEach(e => e.remove());
    if (W && H && !C.dealing && !g.chain.length && g.phase === 'move') {
      const r = g.rn === 1 ? E.requiredDouble(g.hands) : null;
      const h = document.createElement('div'); h.className = 'hintlbl';
      h.textContent = r ? `${E.TILES[r.id][0]} qoşa ilə başlanır` : `${names(g.turn)} istədiyi daşla başlayır`;
      box.appendChild(h);
    }
    return;
  }
  const F = fitLine(g.chain, g.start, W, H, Math.max(14, Math.min(24, Math.floor(W / 16))), 9);
  const u = F.u, bb = F.L.bbox;
  const ox = W / 2;
  const oy = (H - bb.h * u) / 2 - bb.y0 * u;
  C.view = { X: F.X, u, ox, oy };
  const last = chainIndexOfLast(g);
  // hər daş öz elementini saxlayır: yeni daş gələndə köhnələr yerindən atlanmır, ölçü dəyişəndə yavaşca sürüşür
  F.L.tiles.forEach((r, i) => {
    const t = g.chain[i], k = String(E.idOf(t[0], t[1]));
    const [top, bot, rot] = orient(t, r.first);
    let e = old.get(k);
    if (e) old.delete(k); else { e = document.createElement('span'); e.dataset.k = k; box.appendChild(e); }
    const o = top + '' + bot;
    if (e.dataset.o !== o) { e.innerHTML = tileInner(top, bot); e.dataset.o = o; }
    e.className = 'dt ct' + (i === last ? ' last' : '') + (i === hideIdx ? ' hid' : '');
    e.dataset.i = i;
    place(e, r, rot);
  });
  old.forEach(e => e.remove());
  if (C.sel != null) {
    const opts = optionsFor(C.sel);
    const t = E.TILES[C.sel], dbl = t[0] === t[1];
    const G = layoutChain(g.chain, g.start, F.X, { L: { dbl }, R: { dbl } }).ghosts;
    const [EL, ER] = E.ends(g);
    for (const m of opts) {
      const r = G[m.end];
      const ot = m.end === 'R' ? (t[0] === ER ? [t[0], t[1]] : [t[1], t[0]]) : (t[1] === EL ? [t[0], t[1]] : [t[1], t[0]]);
      const first = dbl ? (r.w > r.h ? 'left' : 'top') : (m.end === 'R' ? r.inner : OPP_OF[r.inner]);
      const [top, bot, rot] = orient(ot, first);
      const e = tileEl(top, bot, 'ghost');
      place(e, r, rot);
      box.appendChild(e);
      const hit = document.createElement('div');
      hit.className = 'ghostHit';
      const pad = Math.max(u * 0.8, 14);
      Object.assign(hit.style, { left: (ox + r.x * u - pad) + 'px', top: (oy + r.y * u - pad) + 'px', width: (r.w * u + 2 * pad) + 'px', height: (r.h * u + 2 * pad) + 'px' });
      hit.dataset.end = m.end;
      hit.onclick = ev => { ev.stopPropagation(); const el = $(`#hand .dt[data-id="${C.sel}"]`); playMine({ id: C.sel, end: m.end }, el); };
      box.appendChild(hit);
    }
  }
}

function place(e, r, rot) {
  const v = C.view, u = v.u;
  const cx = v.ox + (r.x + r.w / 2) * u, cy = v.oy + (r.y + r.h / 2) * u;
  Object.assign(e.style, { width: u + 'px', height: 2 * u + 'px', left: (cx - u / 2) + 'px', top: (cy - u) + 'px', transform: rot ? `rotate(${rot}deg)` : '' });
  e.dataset.rot = rot;
}

function handTileW(n) {
  const W = ($('#hand').clientWidth || 360) - 20;
  const perRow = n <= 8 ? Math.max(n, 7) : Math.ceil(n / 2);
  let w = Math.floor((W - 6 * (perRow - 1)) / perRow);
  return Math.max(24, Math.min(w, 50, n > 8 ? Math.floor((innerHeight * 0.24 - 10) / 4) : 50));
}

function renderHand(hideId = -1) {
  const g = C.g, box = $('#hand');
  box.innerHTML = '';
  if (C.dealing) return;
  const h = g.hands[C.me], w = handTileW(h.length);
  const legal = myLegal(), can = new Set(legal.map(m => m.id));
  const mine = g.phase === 'move' && g.turn === C.me;
  const sorted = [...h].sort((a, b) => E.TILES[a][0] - E.TILES[b][0] || E.TILES[a][1] - E.TILES[b][1]);
  for (const id of sorted) {
    const [a, b] = E.TILES[id];
    let cls = mine && !C.busy ? (can.has(id) ? 'can' : 'dim') : '';
    if (C.sel === id) cls = 'sel';
    if (id === hideId) cls += ' hid';
    const e = tileEl(a, b, cls);
    e.style.width = w + 'px'; e.style.height = 2 * w + 'px';
    e.dataset.id = id;
    e.onpointerdown = ev => pressTile(id, e, ev);
    box.appendChild(e);
  }
}

function renderTurn(text) {
  const g = C.g, mine = g.phase === 'move' && g.turn === C.me;
  const t = $('#turn');
  t.classList.toggle('mine', !!mine && !C.dealing);
  $('.opp').classList.toggle('oturn', g.phase === 'move' && g.turn !== C.me && !C.dealing);
  let s = text;
  if (!s) {
    if (C.dealing) s = 'Daşlar qarışdırılır<i class="dots"></i>';
    else if (g.phase !== 'move') s = g.mo ? 'Matç bitdi' : 'Raund bitdi';
    else if (mine) {
      if (C.sel != null) s = 'İki uca gedir: sarı yerə bas';
      else if (!g.chain.length && g.rn === 1) s = `${E.TILES[E.requiredDouble(g.hands).id][0]} qoşanı qoy`;
      else if (E.legal(g).length) s = 'Sənin növbəndir';
      else if (E.canDraw(g)) s = 'Bazardan daş götür';
      else s = 'Gediş yoxdur, keçirsən';
    } else s = `<em>${esc(names(g.turn))}</em> fikirləşir<i class="dots"></i>`;
  }
  $('#turnTxt').innerHTML = s;
}

function renderBazar() {
  // panel animasiya zamanı da bağlanmır: uyğun daş gələnə (və ya bazar bitənə) qədər açıq qalır
  const g = C.g, mine = g.phase === 'move' && g.turn === C.me && !C.dealing;
  const can = mine && E.canDraw(g), forced = can && !E.legal(g).length;
  $('#bazar').classList.toggle('go', can);
  const panel = $('#bzPanel');
  if (forced) C.bzOpen = true;
  if (!can) C.bzOpen = false;
  panel.classList.toggle('show', !!C.bzOpen);
  if (!C.bzOpen) return;
  const n = g.bz.length, keep = E.optOf(g).keep, left = E.bazarLeft(g);
  $('#bzCnt').textContent = `${n} daş`;
  $('#bzClose').hidden = forced;
  $('#bzNote').textContent = keep ? `Son ${keep} daş həmişə bazarda qalır` : 'Bazardakı bütün daşları götürmək olar';
  const grid = $('#bzGrid'); grid.innerHTML = '';
  for (let i = 0; i < n; i++) {
    const e = backEl(i >= left ? 'keep' : '');
    if (i < left) e.onclick = () => drawMine(i, e);
    grid.appendChild(e);
  }
}

// ---------------- Animasiyalar ----------------
function flyTile(el, from, to, ms = 360) {
  // from/to: {x, y, w, rot, s}
  const fly = $('#fly');
  Object.assign(el.style, { position: 'fixed', width: from.w + 'px', height: 2 * from.w + 'px', left: (from.x - from.w / 2) + 'px', top: (from.y - from.w) + 'px', transform: `rotate(${from.rot || 0}deg) scale(${from.s || 1})`, transitionDuration: ms + 'ms' });
  fly.appendChild(el);
  return new Promise(res => {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      Object.assign(el.style, { left: (to.x - from.w / 2) + 'px', top: (to.y - from.w) + 'px', transform: `rotate(${to.rot || 0}deg) scale(${to.s || 1})` });
      if (to.fade) el.style.opacity = '0';
      setTimeout(() => { el.remove(); res(); }, ms + 20);
    }));
  });
}

async function flyPlay(ctx, ng, L) {
  // yeni daşı gizli çək, sonra əldən (və ya rəqibdən) uçur
  const src = L.p === ctx.me && ctx.flySrc ? ctx.flySrc : $('#ava').getBoundingClientRect();
  ctx.flySrc = null;
  ctx.lastPlay = L.id;
  const idx = L.end === 'L' || ng.chain.length === 1 ? 0 : ng.chain.length - 1;
  render();
  renderChain(idx);
  const tgt = $(`#chain .dt[data-i="${idx}"]`);
  if (!tgt) { clack(); return; }
  const u = ctx.view.u, rot = +tgt.dataset.rot || 0;
  const [tx, ty] = center(tgt.getBoundingClientRect());
  const [sx, sy] = center(src);
  const el = document.createElement('span'); el.className = 'dt';
  el.innerHTML = tgt.innerHTML;
  const srcScale = L.p === ctx.me ? (src.width / u) : 0.7;
  await flyTile(el, { x: sx, y: sy, w: u, rot: 0, s: srcScale }, { x: tx, y: ty, rot, s: 1 }, L.p === ctx.me ? 260 : 380);
  tgt.classList.remove('hid');
  tgt.classList.add('land'); setTimeout(() => tgt.classList.remove('land'), 320);
  clack();
}

async function flyDraw(ctx, ng, L) {
  const src = $('#bazar').getBoundingClientRect();
  const [sx, sy] = center(src);
  if (L.p === ctx.me) {
    render(); renderHand(L.id);
    const tgt = $(`#hand .dt[data-id="${L.id}"]`);
    if (!tgt) return;
    const r = tgt.getBoundingClientRect(), [tx, ty] = center(r);
    const [a, b] = E.TILES[L.id];
    snd(520, 0.05, 0.06);
    await flyTile(tileEl(a, b), { x: sx, y: sy, w: r.width, s: 0.5 }, { x: tx, y: ty, s: 1 }, 320);
    tgt.classList.remove('hid');
  } else {
    render();
    const [tx, ty] = center($('#ava').getBoundingClientRect());
    snd(520, 0.05, 0.05);
    await flyTile(backEl(), { x: sx, y: sy, w: 18 }, { x: tx, y: ty, s: 0.8, fade: true }, 380);
  }
}

async function shuffleDeal(ctx, ng) {
  ctx.dealing = true;
  closeModal();
  render();
  const fx = $('#fx'), tb = $('#table').getBoundingClientRect();
  const W = tb.width, H = tb.height, w = 22;
  fx.innerHTML = '';
  const tiles = [];
  for (let i = 0; i < 28; i++) {
    const e = backEl();
    Object.assign(e.style, { width: w + 'px', height: 2 * w + 'px', left: (W / 2 - w / 2) + 'px', top: (H / 2 - w) + 'px', transform: `rotate(${Math.floor(rand() * 360)}deg)` });
    fx.appendChild(e); tiles.push(e);
  }
  const scatter = () => tiles.forEach(e => Object.assign(e.style, {
    left: (10 + rand() * (W - 2 * w - 20)) + 'px', top: (10 + rand() * (H - 3 * w - 20)) + 'px', transform: `rotate(${Math.floor(rand() * 360)}deg)` }));
  await sleep(40);
  scatter(); snd(300, 0.25, 0.05, 'sawtooth'); await sleep(560);
  if (!ctx.alive) return;
  scatter(); snd(280, 0.25, 0.05, 'sawtooth'); await sleep(560);
  if (!ctx.alive) return;
  tiles.forEach((e, i) => Object.assign(e.style, { left: (W / 2 - w / 2 + (i % 7 - 3) * 2) + 'px', top: (H / 2 - w) + 'px', transform: `rotate(${i % 2 ? 90 : 0}deg)` }));
  await sleep(450);
  // paylama: hərəyə 7 daş, bir-bir
  const hand = $('#hand').getBoundingClientRect(), ava = $('#ava').getBoundingClientRect();
  const myTo = { x: hand.left + hand.width / 2 - tb.left, y: hand.top + hand.height / 2 - tb.top };
  const opTo = { x: ava.left + ava.width / 2 - tb.left, y: ava.top + ava.height / 2 - tb.top };
  for (let k = 0; k < 14 && ctx.alive; k++) {
    const e = tiles.pop(), mine = (k % 2 === 0) === (ng.turn === ctx.me);
    const to = mine ? myTo : opTo;
    Object.assign(e.style, { left: (to.x - w / 2 + (mine ? ((k >> 1) - 3) * 30 : 0)) + 'px', top: (to.y - w) + 'px', transform: 'rotate(0deg)', opacity: mine ? '1' : '0' });
    snd(900 + k * 20, 0.02, 0.04);
    await sleep(85);
  }
  await sleep(350);
  fx.innerHTML = '';
  ctx.dealing = false;
}

// ---------------- Saat ----------------
function tick(ctx) {
  if (!ctx.alive || !ctx.g || !ctx.tk) return;
  const g = ctx.g;
  const on = g.phase === 'move' && !ctx.dealing;
  const left = on ? Math.max(0, TURN_SEC - (Date.now() - ctx.tk.t0) / 1000) : 0;
  const mine = on && g.turn === ctx.me;
  const tm = $('#timer');
  tm.textContent = on && !(ctx.mode === 'cpu' && !mine) ? `${Math.ceil(left)} san` : '';
  tm.classList.toggle('low', on && left <= 5);
  $('#tprog').style.width = mine ? (100 * left / TURN_SEC) + '%' : '0';
  $('#ava .ring').style.setProperty('--p', on && !mine ? (100 * left / TURN_SEC).toFixed(1) : 0);
  if (!on || ctx.busy) return;
  if (mine && left <= 0 && !ctx.autoBusy) autoMove(ctx, true);
  // rəqib bağlantını itiribsə və vaxtı çoxdan bitibsə, onun yerinə avtomatik gediş
  if (!mine && ctx.mode === 'online' && ctx.online && ctx.online[1 - ctx.me] === false &&
      (Date.now() - ctx.tk.t0) / 1000 > TURN_SEC + 10 && !ctx.autoBusy) autoMove(ctx, false);
}

function autoMove(ctx, mine) {
  const g = ctx.g;
  ctx.autoBusy = true; setTimeout(() => { ctx.autoBusy = false; }, 600);
  if (mine) toast('Vaxt bitdi, gediş avtomatik edildi.');
  ctx.bzOpen = false; ctx.sel = null;
  const m = E.aiMove(g);
  if (m) { if (mine) ctx.flySrc = ($(`#hand .dt[data-id="${m.id}"]`) || $('#hand')).getBoundingClientRect(); act(ctx, E.play(g, m)); }
  else if (E.canDraw(g)) act(ctx, E.draw(g, Math.floor(rand() * E.bazarLeft(g))));
  else if (E.mustPass(g)) act(ctx, E.pass(g));
}

// ---------------- Növbə ----------------
async function after(ctx) {
  const g = ctx.g;
  render();
  if (g.phase === 'over') return roundOver(ctx);
  if (ctx.mode === 'cpu' && g.turn === 1) return cpuAct(ctx, g);
  if (g.turn !== ctx.me) return;
  if (E.mustPass(g)) {
    await sleep(1100);
    if (ctx.alive && ctx.g === g && !ctx.busy) { toast('Uyğun daşın yoxdur, bazar da bağlıdır: keçdin.'); act(ctx, E.pass(g)); }
  }
}

async function cpuAct(ctx, g) {
  const m = E.aiMove(g);
  const nOpt = E.legal(g).length;
  await sleep(m ? (nOpt <= 1 ? 450 + rand() * 350 : 650 + rand() * 1100) : E.canDraw(g) ? 260 : 900);
  if (!ctx.alive || ctx.g !== g) return;
  if (m) act(ctx, E.play(g, m));
  else if (E.canDraw(g)) act(ctx, E.draw(g, Math.floor(rand() * E.bazarLeft(g))));
  else act(ctx, E.pass(g));
  if (rand() < 0.04 && m) setTimeout(() => ctx.alive && bubble('opp', ['🤔', '😎', '😄', 'Uğurlar!'][Math.floor(rand() * 4)]), 900);
}

function act(ctx, ng) {
  setState(ng);
  if (ctx.mode === 'online') ctx.room.push(ng);
}

// ---------------- Toxunuşlar ----------------
// ---------- sürüşdürüb qoymaq ----------
function pressTile(id, el, ev) {
  if (!C || ev.button > 0) return;
  ev.preventDefault();
  const sx = ev.clientX, sy = ev.clientY, pid = ev.pointerId;
  let drag = null;
  try { el.setPointerCapture(pid); } catch (e) { }
  const canDrag = () => C && !C.busy && !C.dealing && C.g.phase === 'move' && C.g.turn === C.me && optionsFor(id).length > 0;
  const move = e => {
    if (e.pointerId !== pid) return;
    if (!drag) {
      if (Math.hypot(e.clientX - sx, e.clientY - sy) < 10 || !canDrag()) return;
      const r = el.getBoundingClientRect();
      const [a, b] = E.TILES[id];
      const c = tileEl(a, b, 'drag');
      Object.assign(c.style, { position: 'fixed', width: r.width + 'px', height: r.height + 'px', transition: 'none', transform: 'scale(1.08)' });
      $('#fly').appendChild(c);
      drag = { c, dx: sx - r.left, dy: sy - r.top, w: r.width, h: r.height };
      el.classList.add('hid');
      C.sel = id; renderChain(); renderTurn();
    }
    drag.c.style.left = (e.clientX - drag.dx) + 'px';
    drag.c.style.top = (e.clientY - drag.dy) + 'px';
    // yaxın ucu işıqlandır
    const hit = nearestHit(e.clientX, e.clientY);
    document.querySelectorAll('#chain .ghostHit').forEach(h => h.classList.toggle('near', h === hit));
  };
  const up = e => {
    if (e.pointerId !== pid) return;
    el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
    if (!drag) { if (e.type === 'pointerup') tapTile(id, el); return; }
    const hit = nearestHit(e.clientX, e.clientY);
    const opts = optionsFor(id);
    const handTop = $('#hand').getBoundingClientRect().top;
    let m = hit ? opts.find(o => o.end === hit.dataset.end) : null;
    if (!m && opts.length === 1 && e.clientY < handTop - 10) m = opts[0];
    const cr = drag.c.getBoundingClientRect();
    if (m && C && !C.busy) {
      drag.c.remove();
      C.flySrc = cr;
      playMine(m, null, cr);
    } else {
      // geri qayıt
      const r = el.getBoundingClientRect();
      drag.c.style.transition = 'left .2s, top .2s, transform .2s';
      drag.c.style.left = r.left + 'px'; drag.c.style.top = r.top + 'px'; drag.c.style.transform = 'scale(1)';
      setTimeout(() => { drag.c.remove(); el.classList.remove('hid'); }, 210);
      if (C) { C.sel = opts.length > 1 ? id : null; renderChain(); renderHand(); renderTurn(); }
    }
  };
  el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}

function nearestHit(x, y) {
  let best = null, bd = 1e9;
  document.querySelectorAll('#chain .ghostHit').forEach(h => {
    const r = h.getBoundingClientRect(), m = 26;
    if (x < r.left - m || x > r.right + m || y < r.top - m || y > r.bottom + m) return;
    const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
    if (d < bd) { bd = d; best = h; }
  });
  return best;
}

function tapTile(id, el) {
  if (!C || C.busy || C.dealing) return;
  const g = C.g;
  if (g.phase !== 'move') return;
  if (g.turn !== C.me) { toast('Rəqibin növbəsidir, gözlə.'); return; }
  const opts = optionsFor(id);
  if (!opts.length) {
    el.classList.remove('no'); void el.offsetWidth; el.classList.add('no');
    const [EL, ER] = E.ends(g) || [];
    if (!g.chain.length) toast(`Əvvəlcə ${E.TILES[E.requiredDouble(g.hands).id][0]} qoşa qoyulmalıdır.`);
    else toast(EL === ER ? `Bu daş ${EL} ucuna uyğun gəlmir.` : `Bu daş uclara (${EL} və ${ER}) uyğun gəlmir.`);
    return;
  }
  if (opts.length === 1) { playMine(opts[0], el); return; }
  C.sel = C.sel === id ? null : id;
  snd(700, 0.03, 0.05);
  renderChain(); renderHand(); renderTurn();
}

function playMine(m, el, srcRect) {
  if (!C || C.busy) return;
  const g = C.g;
  if (!E.legal(g).some(x => x.id === m.id && x.end === m.end)) return;
  C.flySrc = srcRect || (el || $('#hand')).getBoundingClientRect();
  C.sel = null; C.bzOpen = false;
  act(C, E.play(g, m));
}

function drawMine(i) {
  if (!C || C.busy || C.dealing) return;
  const g = C.g;
  if (g.turn !== C.me || g.phase !== 'move') return;
  if (!E.canDraw(g)) { if (E.legal(g).length) toast('Oynaya biləcəyin daş var, bazardan götürmək olmaz.'); return; }
  if (i == null) { C.bzOpen = true; renderBazar(); return; }
  const ng = E.draw(g, i);
  // sərbəst bazarda bir daş götürəndən sonra pəncərə bağlanır
  if (E.legal(ng).length) C.bzOpen = false;
  act(C, ng);
}

// ---------------- Raund sonu ----------------
async function roundOver(ctx) {
  const g = ctx.g, me = ctx.me, op = 1 - me, R = E.parseRes(g.res);
  const L = g.last;
  if (R && R.kind !== 'q' && !ctx.bannered) {
    ctx.bannered = g.seq;
    await banner(R.kind === 'd' ? 'Domino!' : 'Balıq!');
    if (!ctx.alive || ctx.g !== g) return;
  }
  ctx.bannered = false;
  C.bzOpen = false; renderBazar();
  if (L && L.k === 'quit') {
    const iQuit = L.p === me;
    modal(`<h3>${iQuit ? 'Masadan çıxdın' : esc(names(L.p)) + ' masadan çıxdı'}</h3>
      <p>${iQuit ? 'Oyun məğlubiyyət sayıldı.' : 'Qələbə sənindir!'}</p>
      <div class="rsc"><div><small>${esc(names(me))}</small><b>${g.wins[me]}</b><em>qələbə</em></div><div><small>${esc(names(op))}</small><b>${g.wins[op]}</b><em>qələbə</em></div></div>
      <button class="btn gold" id="toMenu">Menyuya qayıt</button>`, b => {
      b.querySelector('#toMenu').onclick = () => { closeModal(); stopGame(); setUrlCode(null); show('setup'); };
    }, 'rbox');
    return;
  }
  const h = [E.handSum(g.hands[0]), E.handSum(g.hands[1])];
  const w = g.winner, iWon = w === me;
  snd(iWon ? 660 : w === 2 ? 440 : 230, 0.35, 0.14);
  let title, gain = '', notes = [];
  if (R.kind === 't') {
    title = 'Oyun bağlı gəldi, bərabər';
    notes.push(`Hər iki tərəfdə ${h[0]} xal qaldı. Bu xal növbəti raundun qalibinə yazılacaq (cəmi ${g.carry}).`);
  } else {
    title = iWon ? 'Sən raundu uddun!' : `${esc(names(w))} raundu uddu!`;
    const pts = h[1 - w], carry = R.total - pts;
    const loserTiles = g.hands[1 - w].map((id, k) => tileHTML(E.TILES[id][0], E.TILES[id][1], 'rev" style="animation-delay:' + (k * 0.12) + 's')).join('');
    gain = `<div class="gain">${loserTiles ? `<span class="rhand">${loserTiles}</span>` : ''}<span>→ +<span id="cntUp" data-to="${R.total}">0</span></span></div>`;
    if (R.kind === 'b') notes.push(`Oyun bağlı gəldi: sənin əlində ${h[me]}, ${esc(names(op))} əlində ${h[op]} xal. Az sayı olan qazandı.`);
    if (carry > 0) notes.push(`+${carry} əvvəlki bərabər raunddan gəldi.`);
    if (R.code === 'O') notes.push('13-ü keçdi, hesab açıldı.');
    if (R.code === 'P') notes.push(`İlk yazı ən az 13 olmalıdır: ${g.pend[w]} xal gözləyir, cəhd ${g.tries[w]}/3.`);
    if (R.code === 'R') notes.push('3 cəhddə 13 yığılmadı, xallar sıfırlandı.');
  }
  let mo = '';
  if (g.mo) {
    title = iWon ? 'Əhsən, matçı uddun!' : `${esc(names(w))} matçı uddu`;
    if (g.sc[1 - w] === 0) notes.push('<b>Quru məğlubiyyət:</b> rəqib heç xal yaza bilmədi, bu qələbə 2 sayılır.');
    mo = `<p class="rnote">Matçlar: ${esc(names(me))} ${g.wins[me]} : ${g.wins[op]} ${esc(names(op))}</p>`;
  }
  const sub = p => g.sc[p] === 0 && g.pend[p] ? `<em>yazılmayıb ${g.pend[p]} · ${g.tries[p]}/3</em>` : '';
  modal(`<div class="rava">${esc(((w === 2 ? '=' : names(w)).trim()[0] || '?').toUpperCase())}</div>
    <h3>${title}</h3>${gain}
    ${notes.map(n => `<p class="rnote">${n}</p>`).join('')}
    <div class="rsc"><div><small>${esc(names(me))}</small><b>${g.sc[me]}</b>${sub(me)}</div><div><small>${esc(names(op))}</small><b>${g.sc[op]}</b>${sub(op)}</div></div>
    ${mo}
    <button class="btn gold" id="again">${g.mo ? 'Yeni matç' : 'Davam · <span id="cd">5</span>'}</button>
    ${g.mo ? '<button class="btn plain" id="toMenu">Menyuya qayıt</button>' : ''}`, b => {
    b.querySelector('#again').onclick = () => nextRound(ctx);
    const cu = b.querySelector('#cntUp');
    if (cu) {
      const to = +cu.dataset.to, t0 = performance.now() + g.hands[1 - w].length * 120, dur = 700;
      const st = now => { const k = Math.max(0, Math.min(1, (now - t0) / dur)); cu.textContent = Math.round(to * k); if (k < 1) requestAnimationFrame(st); else snd(988, 0.15, 0.08); };
      requestAnimationFrame(st);
    }
    const tm = b.querySelector('#toMenu');
    if (tm) tm.onclick = () => { closeModal(); stopGame(); setUrlCode(null); show('setup'); };
    if (!g.mo) {
      let n = 5;
      clearInterval(modalIv);
      modalIv = setInterval(() => {
        n--; const cd = b.querySelector('#cd'); if (cd) cd.textContent = Math.max(n, 0);
        if (n <= 0) { clearInterval(modalIv); if (ctx.alive && ctx.g === g) nextRound(ctx); }
      }, 1000);
    }
  }, 'rbox');
}

async function nextRound(ctx) {
  if (!ctx.alive) return;
  const g = ctx.g;
  closeModal();
  if (g.phase !== 'over') return;
  const ng = E.newRound(g, rand);
  if (ctx.mode === 'online') {
    const ok = await ctx.room.push(ng);
    if (!ok) { await sleep(1500); if (ctx.alive && ctx.g.seq <= g.seq) toast('Yeni raund başlamadı, interneti yoxla.'); }
    return;
  }
  setState(ng);
}

function exitGame() {
  const live = C && C.mode === 'online' && C.g && !(C.g.phase === 'over' && C.g.mo);
  modal(`<h3>Masadan çıxırsan?</h3><p>${live ? 'Oyun məğlubiyyət sayılır.' : C && C.mode === 'cpu' ? 'Bu oyun yadda qalmayacaq.' : 'Otaqdan çıxırsan.'}</p>
    <button class="btn gold" id="no">Masada qal</button><button class="btn red" id="yes">Çıx</button>`, b => {
    b.querySelector('#yes').onclick = async () => {
      closeModal();
      if (live) { const fg = E.forfeit(C.g, C.me); await C.room.push(fg); }
      stopGame(); setUrlCode(null); show('setup');
    };
    b.querySelector('#no').onclick = closeModal;
  }, 'rbox');
}

// ---------------- Söhbət ----------------
const EMOJI = ['👍', '😮', '😢', '😎', '👏', '🔥', '🤔', '😤', '😂', '❤️', '🤝', '🤣', '🙏', '💪', '🫡', '🥳'];
const PHRASES = ['Salam!', 'Uğurlar!', 'Sağ ol!', 'Yaxşı oyun idi!', 'Bir oyun da?', 'Tez ol 🙂'];
const bubT = {};
function bubble(who, text) {
  const e = $(who === 'me' ? '#myBub' : '#oppBub');
  e.textContent = text;
  e.classList.toggle('big', /^\p{Extended_Pictographic}[\uFE0F\u200D\p{Extended_Pictographic}]*$/u.test(text));
  e.classList.add('show');
  clearTimeout(bubT[who]); bubT[who] = setTimeout(() => e.classList.remove('show'), 3000);
  if (who !== 'me') snd(880, 0.06, 0.06);
}
async function sendChat(text) {
  text = String(text || '').trim().slice(0, 40);
  if (!text || !C) return;
  $('#chatPanel').classList.remove('show');
  bubble('me', text);
  if (C.mode === 'online') {
    const ok = await C.room.chat(text);
    if (!ok && !C.chatWarned) { C.chatWarned = true; toast('Söhbət hələ işləmir: Firebase qaydaları yenilənməlidir.', 3500); }
  } else {
    const ctx = C;
    const reply = { 'Salam!': 'Salam!', 'Uğurlar!': 'Sağ ol, sənə də!', 'Sağ ol!': '👍', 'Yaxşı oyun idi!': 'Sağ ol!', 'Bir oyun da?': 'Gəl!' }[text]
      || (rand() < 0.6 ? EMOJI[Math.floor(rand() * EMOJI.length)] : null);
    if (reply) setTimeout(() => ctx.alive && bubble('opp', reply), 1200 + rand() * 800);
  }
}
function buildChat() {
  $('#emoGrid').innerHTML = EMOJI.map(e => `<button type="button">${e}</button>`).join('');
  $('#qpGrid').innerHTML = PHRASES.map(p => `<button type="button">${p}</button>`).join('');
  $('#emoGrid').onclick = e => { const b = e.target.closest('button'); if (b) sendChat(b.textContent); };
  $('#qpGrid').onclick = e => { const b = e.target.closest('button'); if (b) sendChat(b.textContent); };
  $('#chatForm').onsubmit = e => { e.preventDefault(); const i = $('#chatIn'); sendChat(i.value); i.value = ''; i.blur(); };
  $('#btnChat').onclick = () => { C && (C.bzOpen = false, renderBazar()); $('#chatPanel').classList.toggle('show'); };
  $('#chatClose').onclick = () => $('#chatPanel').classList.remove('show');
}

// ---------------- Qaydalar və ad ----------------
function rules() {
  modal(`<h3>Domino 101 qaydaları</h3><ul>
    <li>28 daş var. Hər oyunçuya 7 daş paylanır, qalan 14 daş bazarda qalır.</li>
    <li>Matçın ilk raundu <b>1 qoşa</b> ilə başlanır. 1 qoşa heç kimdə yoxdursa, növbəti qoşa (2 qoşa, 3 qoşa…) ilə.</li>
    <li>Sonrakı raundları əvvəlki raundun qalibi istədiyi daşla başlayır.</li>
    <li>Daş uclardan birinə eyni rəqəmlə qoyulur. Uyğun daş yoxdursa, bazardan götürülür. Bazar bitibsə, növbə keçir.</li>
    <li>Hər gediş üçün 25 saniyə var. Vaxt bitsə, gediş avtomatik edilir.</li>
    <li>Daşlarını birinci bitirən rəqibin əlində qalan xalları alır.</li>
    <li><b>İlk yazı ən az 13 xal</b> olmalıdır. 3 cəhddə 13 yığılmasa, yığılan xallar sıfırlanır.</li>
    <li><b>Bağlı oyun:</b> heç kəsin gedişi qalmayanda əllərdəki xallar sayılır. Az sayı olan tərəf çox sayı olanın xalını alır.</li>
    <li>Saylar bərabərdirsə, bu xal növbəti raundun qalibinə yazılır. Bu xal 13-dən çoxdursa, qalibin özünün 13 yığması lazım deyil.</li>
    <li><b>Göyçə qaydası:</b> paylananda oyunçulardan birində heç bir 6-lıq daş yoxdursa, daşlar yenidən qarışdırılır.</li>
    <li>101 xala ilk çatan matçı udur. Rəqib heç xal yaza bilməyibsə, bu <b>quru məğlubiyyət</b>dir və qələbə 2 sayılır.</li>
    <li>Onlayn oyunda masadan çıxmaq məğlubiyyət sayılır.</li>
  </ul><button class="btn gold" id="rOk">Aydındır</button>`, b => b.querySelector('#rOk').onclick = closeModal);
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
function renderName() { $('#nameBtn').textContent = store.name ? `${store.name} ✎` : 'Adını yaz ✎'; }

// ---------------- Onlayn ----------------
function needConfig() {
  modal(`<h3>Onlayn hələ qoşulmayıb</h3><p>Onlayn oyun üçün Firebase məlumatları <b>firebase-config.js</b> faylına yazılmalıdır.</p>
    <button class="btn gold" id="ok">Aydındır</button>`, b => b.querySelector('#ok').onclick = closeModal);
}

async function createOnline() {
  if (!Net.configured()) return needConfig();
  const name = store.name || await askName();
  stopGame();
  $('#btnOnline').disabled = true;
  try { openRoom(await Net.Room.create(E.nameFromOpt(store.opt), store.uid, name)); }
  catch (e) { console.error(e); toast('Otaq yaradılmadı. İnterneti yoxla.'); }
  finally { $('#btnOnline').disabled = false; }
}

async function joinOnline(code) {
  if (!Net.configured()) { show('setup'); return needConfig(); }
  const name = store.name || await askName('Oyuna qoşulmaq üçün adını yaz');
  show('room'); $('#roomCode').textContent = code; $('#shareBox').hidden = true; $('#roomLink').hidden = true;
  $('#roomInfo').textContent = 'Otağa qoşulur…'; $('#roomStatus').innerHTML = '<span class="spin"></span> Bir az gözlə…';
  try {
    const res = await Net.Room.join(code, store.uid, name, GAME);
    if (res.error === 'oyun') { location.replace('index.html' + location.search); return; }
    if (res.error) { show('setup'); setUrlCode(null); return toast(res.error === 'dolu' ? 'Bu otaq artıq doludur.' : 'Belə otaq tapılmadı.'); }
    openRoom(res.room);
  } catch (e) { console.error(e); show('setup'); toast('Qoşulmaq alınmadı. İnterneti yoxla.'); }
}

function setUrlCode(code) {
  const u = new URL(location.href);
  if (code) u.searchParams.set('otaq', code); else u.searchParams.delete('otaq');
  history.replaceState(null, '', u);
}
const roomLink = code => location.origin + location.pathname + '?otaq=' + code;

function openRoom(room) {
  stopGame();
  room.packer = E.pack;
  C = newCtx({ mode: 'online', me: room.me, room, online: [true, true], entered: false, opt: null });
  const ctx = C, link = roomLink(room.code);
  setUrlCode(room.code);
  show('room');
  $('#roomCode').textContent = room.code;
  $('#roomLink').textContent = link; $('#roomLink').hidden = false;
  $('#shareBox').hidden = room.me !== 0;
  $('#roomInfo').textContent = room.me === 0 ? 'Dostun bu linki açsın:' : 'Otağa qoşuldun.';
  $('#roomStatus').innerHTML = room.me === 0 ? '<span class="spin"></span> Dostun qoşulması gözlənilir…' : '<span class="spin"></span> Oyun başlayır…';
  const text = `Gəl domino 101 oynayaq! Otaq: ${room.code}\n${link}`;
  $('#btnWa').onclick = () => { location.href = 'https://wa.me/?text=' + encodeURIComponent(text); };
  $('#btnShare').hidden = !navigator.share;
  $('#btnShare').onclick = () => navigator.share({ title: 'Domino 101', text: `Gəl domino 101 oynayaq! Otaq: ${room.code}`, url: link }).catch(() => {});
  $('#btnCopy').onclick = async () => { try { await navigator.clipboard.writeText(link); toast('Link kopyalandı'); } catch (e) { toast('Linki əl ilə seçib kopyala'); } };
  $('#btnRoomBack').onclick = () => { stopGame(); setUrlCode(null); show('setup'); };

  room.listen(v => {
    if (!ctx.alive || !v) return;
    const p = v.p || {};
    const opt = E.optFromName(v.g);
    ctx.names = [p[0] ? p[0].n : '', p[1] ? p[1].n : ''];
    ctx.online = [!!(p[0] && p[0].on), !!(p[1] && p[1].on)];
    if (!v.s && room.me === 0 && p[1] && !ctx.starting) {
      ctx.starting = true;
      const g = E.newRound(null, rand, opt); g.seq = 1;
      room.push(g);
      return;
    }
    // söhbət
    const op = 1 - ctx.me, c = v.c && v.c[op];
    if (c && c.t !== ctx.chatSeen[op]) {
      const fresh = ctx.chatSeen[op] !== 0 || Date.now() - c.t < 15000;
      ctx.chatSeen[op] = c.t;
      if (fresh && ctx.entered) bubble('opp', c.m);
    }
    if (v.s) {
      const s = E.unpack(v.s);
      if (!s) return;
      s.opt = opt;
      const same = ctx.g && JSON.stringify(E.pack(ctx.g)) === JSON.stringify(E.pack(s));
      if (!ctx.entered) {
        ctx.entered = true; enterGame();
        setState(s, s.seq <= 1);
      } else if (!ctx.g || s.seq > ctx.g.seq || (s.seq === ctx.g.seq && !same)) {
        if (ctx.g && ctx.g.phase === 'over' && s.phase !== 'over') closeModal();
        setState(s, true);
      }
      if (!ctx.busy) render();
    }
  });
}

// ---------------- Başlanğıc ----------------
function boot() {
  const o = store.opt;
  $('#optKeep').checked = !!o.keep; $('#optFree').checked = !!o.free;
  const saveOpt = () => { store.opt = { keep: $('#optKeep').checked ? 2 : 0, free: $('#optFree').checked }; };
  $('#optKeep').onchange = saveOpt; $('#optFree').onchange = saveOpt;
  document.querySelectorAll('[data-soon]').forEach(b => b.onclick = () => toast(`${b.dataset.soon} tezliklə gəlir`));
  $('#btnCpu').onclick = startCpu;
  $('#btnOnline').onclick = createOnline;
  $('#btnRules').onclick = rules;
  $('#nameBtn').onclick = () => askName('Adını dəyiş');
  renderName();
  buildChat();
  $('#btnExit').onclick = exitGame;
  $('#bazar').onclick = () => drawMine(null);
  $('#bzClose').onclick = () => { if (C) { C.bzOpen = false; renderBazar(); } };
  $('#table').onclick = () => { if (C && C.sel != null) { C.sel = null; renderChain(); renderHand(); renderTurn(); } };
  $('#modal').onclick = e => { if (e.target.id === 'modal' && !$('#modalBox #again') && !$('#modalBox #nmOk') && !$('#modalBox #toMenu')) closeModal(); };
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => C && C.g && !C.busy && render(), 120); });
  const code = (new URLSearchParams(location.search).get('otaq') || '').toUpperCase();
  if (Net.validCode(code)) joinOnline(code);
  else show('setup');
}
boot();

// test üçün
window.__dm = { get C() { return C; }, E, setState: (g, a) => setState(g, a) };
