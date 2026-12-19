import * as E from './domino-engine.js';
import { fit, layoutChain } from './domino-layout.js';
import * as Net from './online.js';

const $ = s => document.querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rand = () => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const GAME = 'd101';

const store = {
  get name() { return localStorage.getItem('mo_name') || ''; },
  set name(v) { localStorage.setItem('mo_name', v); },
  get uid() {
    let u = localStorage.getItem('mo_uid');
    if (!u) { u = Net.newCode() + Net.newCode(); localStorage.setItem('mo_uid', u); }
    return u;
  }
};

function show(id) { document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id)); }
let toastT;
function toast(t, ms = 2800) { const e = $('#toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('show'), ms); }
function modal(html, onOpen) { $('#modalBox').innerHTML = html; $('#modal').classList.add('show'); onOpen && onOpen($('#modalBox')); }
const closeModal = () => $('#modal').classList.remove('show');
const say = t => { $('#msg').textContent = t; };

let ac;
function snd(f, t = 0.07, v = 0.12, type = 'triangle') {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = f; g.gain.value = v; o.connect(g); g.connect(ac.destination);
    o.start(); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + t); o.stop(ac.currentTime + t);
  } catch (e) { }
}
const clack = () => { snd(1400, 0.035, 0.16, 'square'); setTimeout(() => snd(900, 0.05, 0.1, 'square'), 25); };

// ---------------- Daşın şəkli ----------------
// xalların yeri (yarım kvadratın içində, faizlə)
const P = { a: 22, m: 50, z: 78 };
const PIPS = [
  [], [['m', 'm']], [['a', 'a'], ['z', 'z']], [['a', 'a'], ['m', 'm'], ['z', 'z']],
  [['a', 'a'], ['z', 'a'], ['a', 'z'], ['z', 'z']], [['a', 'a'], ['z', 'a'], ['m', 'm'], ['a', 'z'], ['z', 'z']],
  [['a', 'a'], ['z', 'a'], ['a', 'm'], ['z', 'm'], ['a', 'z'], ['z', 'z']]
];
const half = (v, cls) => `<i class="hf ${cls}">${PIPS[v].map(([x, y]) => `<b style="left:${P[x]}%;top:${P[y]}%"></b>`).join('')}</i>`;
const tileInner = (top, bot) => half(top, 't') + half(bot, 'b');
function tileEl(top, bot, cls = '') {
  const e = document.createElement('span');
  e.className = 'dt ' + cls; e.innerHTML = tileInner(top, bot);
  return e;
}
const tileHTML = (top, bot, cls = '') => `<span class="dt ${cls}">${tileInner(top, bot)}</span>`;

// ---------------- Vəziyyət ----------------
let C = null;

function names(p) { return (C && C.names[p]) || (p === C.me ? 'Sən' : C.mode === 'cpu' ? 'Kompüter' : 'Rəqib'); }

function stopGame() {
  if (!C) return;
  C.alive = false;
  if (C.room) C.room.leave();
  C = null;
}

function startCpu() {
  stopGame();
  C = { mode: 'cpu', me: 0, names: [store.name || 'Sən', 'Kompüter'], g: null, q: Promise.resolve(), sel: null, alive: true };
  enterGame();
  setState(E.newRound(null, rand), false);
}

function enterGame() {
  show('game');
  closeModal();
  requestAnimationFrame(() => render());
}

function setState(ng, animate = true) {
  const prev = C.g; C.g = ng; C.sel = null; const ctx = C;
  C.q = C.q.then(() => present(ctx, prev, ng, animate)).then(() => { if (ctx.alive && ctx.g === ng) after(ctx); }).catch(e => console.error(e));
}

async function present(ctx, prev, ng, animate) {
  if (!ctx.alive) return;
  const L = ng.last;
  render(animate ? L : null);
  if (!L) return;
  if (L.k === 'play') { clack(); await sleep(animate ? 260 : 0); }
  if (L.k === 'draw' && animate) { snd(520, 0.05, 0.06); await sleep(L.p === ctx.me ? 120 : 380); }
  if (L.k === 'new') {
    if (L.r > 0) toast('Göyçə qaydası: birində 6-lıq daş yox idi, daşlar yenidən qarışdırıldı.', 3500);
  }
}

// ---------------- Göstərmə ----------------
function render(L = null) {
  if (!C || !C.g) return;
  const g = C.g, me = C.me, op = 1 - me;
  renderPlayers();
  $('#bzN').textContent = g.bz.length;
  $('#wins').textContent = `${g.wins[me]} : ${g.wins[op]}`;
  $('#roundNo').textContent = `oyun ${g.rn}`;
  // rəqibin əli (arxası üstə)
  const oh = $('#oppHand'); const n = g.hands[op].length;
  oh.innerHTML = Array.from({ length: n }, () => '<span class="dt back"></span>').join('');
  renderChain(L);
  renderHand(L);
  renderButtons();
}

function renderPlayers() {
  const g = C.g, me = C.me;
  const set = (el, p) => {
    el.classList.toggle('turn', g.turn === p && g.phase === 'move');
    el.querySelector('.nm').textContent = names(p);
    el.querySelector('.pts').textContent = g.sc[p];
    const pend = el.querySelector('.pend');
    if (g.sc[p] > 0) pend.textContent = p === me ? '' : `${g.hands[p].length} daş`;
    else pend.textContent = (g.pend[p] ? `yazılmayıb: ${g.pend[p]} · ${g.tries[p]}/3` : 'hələ yazılmayıb') + (p === me ? '' : ` · ${g.hands[p].length} daş`);
    const d = el.querySelector('.dot');
    d.className = 'dot' + (C.mode === 'online' ? ' show' + (C.online && C.online[p] === false ? ' off' : '') : '');
  };
  set($('#pMe'), me); set($('#pOpp'), 1 - me);
}

function myLegal() {
  const g = C.g;
  if (!g || g.phase !== 'move' || g.turn !== C.me || C.busy) return [];
  return E.legal(g);
}

// bir daş üçün fərqli yerlər (eyni rəqəmli uclarda biri kifayətdir)
function optionsFor(id) {
  const g = C.g, L = myLegal().filter(m => m.id === id);
  if (L.length < 2) return L;
  const [EL, ER] = E.ends(g);
  if (EL === ER) { // iki uc eynidir: qısa qola qoy
    const leftN = g.start, rightN = g.chain.length - 1 - g.start;
    return [L.find(m => m.end === (leftN <= rightN ? 'L' : 'R'))];
  }
  return L;
}

function orient(t, first) {
  // first: zəncirin sol rəqəminin göründüyü tərəf. Qaytarır [yuxarı, aşağı, fırlanma]
  const [a, b] = t;
  if (first === 'left') return [a, b, -90];
  if (first === 'right') return [b, a, -90];
  if (first === 'top') return [a, b, 0];
  return [b, a, 0];
}

function renderChain(L) {
  const g = C.g, box = $('#chain');
  const W = box.clientWidth, H = box.clientHeight;
  box.innerHTML = '';
  if (!W || !H) return;
  if (!g.chain.length) {
    if (g.phase === 'move') {
      const r = g.rn === 1 ? E.requiredDouble(g.hands) : null;
      const hint = document.createElement('div');
      hint.className = 'ghostLbl'; hint.style.left = '50%'; hint.style.top = '50%';
      hint.textContent = r ? `${E.TILES[r.id][0]} qoşa ilə başlanır` : `${names(g.turn)} istədiyi daşla başlayır`;
      box.appendChild(hint);
    }
    return;
  }
  const maxU = Math.min(46, W / 7);
  const F = fit(g.chain, g.start, W, H, maxU);
  const u = F.u, bb = F.L.bbox;
  const ox = (W - bb.w * u) / 2 - bb.x0 * u, oy = (H - bb.h * u) / 2 - bb.y0 * u;
  C.view = { X: F.X, u, ox, oy };
  const frag = document.createDocumentFragment();
  const lastIdx = L && L.k === 'play' ? (L.end === 'L' || g.chain.length === 1 ? 0 : g.chain.length - 1) : -1;
  F.L.tiles.forEach((r, i) => {
    const [top, bot, rot] = orient(g.chain[i], r.first);
    const e = tileEl(top, bot, i === lastIdx ? 'new' + (L.p !== C.me ? ' lastop' : '') : '');
    place(e, r, rot);
    frag.appendChild(e);
  });
  // seçilmiş daş üçün iki mümkün yer
  if (C.sel != null) {
    const opts = optionsFor(C.sel);
    const t = E.TILES[C.sel], dbl = t[0] === t[1];
    const G = layoutChain(g.chain, g.start, F.X, { L: { dbl }, R: { dbl } }).ghosts;
    const [EL, ER] = E.ends(g);
    for (const m of opts) {
      const r = G[m.end];
      const ot = m.end === 'R' ? (t[0] === ER ? [t[0], t[1]] : [t[1], t[0]]) : (t[1] === EL ? [t[0], t[1]] : [t[1], t[0]]);
      const first = r.cross ? 'top' : (m.end === 'R' ? r.inner : { left: 'right', right: 'left', top: 'bottom', bottom: 'top' }[r.inner]);
      const [top, bot, rot] = orient(ot, first);
      const e = tileEl(top, bot, 'ghost');
      place(e, r, rot);
      frag.appendChild(e);
      // böyük toxunma sahəsi
      const hit = document.createElement('div');
      hit.className = 'ghostHit';
      const pad = u * 0.6;
      Object.assign(hit.style, { left: (ox + r.x * u - pad) + 'px', top: (oy + r.y * u - pad) + 'px', width: (r.w * u + 2 * pad) + 'px', height: (r.h * u + 2 * pad) + 'px' });
      hit.dataset.end = m.end;
      hit.onclick = ev => { ev.stopPropagation(); playMine({ id: C.sel, end: m.end }); };
      frag.appendChild(hit);
    }
  }
  box.appendChild(frag);
}

function place(e, r, rot) {
  const v = C.view, u = v.u;
  const cx = v.ox + (r.x + r.w / 2) * u, cy = v.oy + (r.y + r.h / 2) * u;
  const w = u, h = 2 * u;
  Object.assign(e.style, { width: w + 'px', height: h + 'px', left: (cx - w / 2) + 'px', top: (cy - h / 2) + 'px', transform: rot ? `rotate(${rot}deg)` : '' });
}

function renderHand(L) {
  const g = C.g, h = g.hands[C.me], box = $('#hand');
  const W = box.clientWidth || 360;
  const n = h.length;
  const perRow = n <= 8 ? Math.max(n, 7) : Math.ceil(n / 2);
  const gap = 6;
  let w = Math.floor((W - gap * (perRow - 1)) / perRow);
  w = Math.max(26, Math.min(w, 54, n > 8 ? Math.floor((window.innerHeight * 0.26 - 10) / 4) : 60));
  const legal = myLegal(), can = new Set(legal.map(m => m.id));
  const mine = g.phase === 'move' && g.turn === C.me;
  // daşları rəqəmə görə düz
  const sorted = [...h].sort((a, b) => E.TILES[a][0] - E.TILES[b][0] || E.TILES[a][1] - E.TILES[b][1]);
  box.innerHTML = '';
  for (const id of sorted) {
    const [a, b] = E.TILES[id];
    let cls = '';
    if (mine) cls = can.has(id) ? 'can' : 'dim';
    if (C.sel === id) cls = 'sel';
    if (L && L.k === 'draw' && L.p === C.me && L.id === id) cls += ' new';
    const e = tileEl(a, b, cls);
    e.style.width = w + 'px'; e.style.height = 2 * w + 'px';
    e.dataset.id = id;
    e.onclick = () => tapTile(id, e);
    box.appendChild(e);
  }
}

function renderButtons() {
  const g = C.g, mine = g.phase === 'move' && g.turn === C.me && !C.busy;
  const draw = mine && E.canDraw(g), pass = mine && E.mustPass(g);
  $('#btnDraw').hidden = !draw;
  $('#btnPass').hidden = !pass;
  $('#bazar').classList.toggle('go', draw);
}

// ---------------- Növbə ----------------
async function after(ctx) {
  const g = ctx.g;
  if (g.phase === 'over') return roundOver(ctx);
  if (ctx.mode === 'cpu' && g.turn === 1) return cpuAct(ctx, g);
  if (g.turn !== ctx.me) {
    say(`${names(g.turn)} ${ctx.mode === 'cpu' ? 'fikirləşir' : 'oynayır'}…`);
    return;
  }
  // mənim növbəm
  const L = E.legal(g);
  if (!g.chain.length) {
    if (g.rn === 1) {
      const r = E.requiredDouble(g.hands), v = E.TILES[r.id][0];
      say(v === 1 ? 'Səndə 1 qoşa var, onunla başla.' : `1 qoşa heç kimdə yoxdur. ${v} qoşa ilə başla.`);
    } else say('Sən başlayırsan: istədiyin daşı qoy.');
    return;
  }
  if (L.length) {
    const lp = g.last;
    const pre = lp && lp.k === 'pass' && lp.p !== ctx.me ? `${names(lp.p)} keçdi. ` : '';
    say(pre + 'Sənin növbən: işıqlanan daşa bas.');
  } else if (g.bz.length) say('Uyğun daşın yoxdur, bazardan götür.');
  else say('Uyğun daş yoxdur, bazar da boşdur. «Keç» düyməsinə bas.');
}

async function cpuAct(ctx, g) {
  say('Kompüter fikirləşir…');
  const m = E.aiMove(g);
  await sleep(m ? (g.chain.length ? 750 : 900) : E.canDraw(g) ? 420 : 900);
  if (!ctx.alive || ctx.g !== g) return;
  if (m) act(ctx, E.play(g, m));
  else if (E.canDraw(g)) { say('Kompüter bazardan götürür…'); act(ctx, E.draw(g)); }
  else { toast('Kompüterin gedişi yoxdur, keçdi.'); act(ctx, E.pass(g)); }
}

function act(ctx, ng) {
  setState(ng);
  if (ctx.mode === 'online') ctx.room.push(ng);
}

// ---------------- Toxunuşlar ----------------
function tapTile(id, el) {
  if (!C || C.busy) return;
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
  if (opts.length === 1) { playMine(opts[0]); return; }
  C.sel = C.sel === id ? null : id;
  snd(700, 0.03, 0.05);
  if (C.sel != null) say('Bu daş iki uca da gedir. Sarı yerə bas.');
  else after(C);
  renderChain(null); renderHand(null);
}

function playMine(m) {
  if (!C || C.busy) return;
  const g = C.g;
  if (!E.legal(g).some(x => x.id === m.id && x.end === m.end)) return;
  C.sel = null;
  act(C, E.play(g, m));
}

function drawMine() {
  if (!C || C.busy) return;
  const g = C.g;
  if (g.turn !== C.me) return;
  if (!E.canDraw(g)) { if (E.legal(g).length) toast('Oynaya biləcəyin daş var, bazardan götürmək olmaz.'); return; }
  act(C, E.draw(g));
}

function passMine() {
  if (!C || C.busy) return;
  const g = C.g;
  if (g.turn !== C.me || !E.mustPass(g)) return;
  act(C, E.pass(g));
}

// ---------------- Oyunun sonu ----------------
function roundOver(ctx) {
  const g = ctx.g, me = ctx.me, op = 1 - me, R = E.parseRes(g.res);
  const h = [E.handSum(g.hands[0]), E.handSum(g.hands[1])];
  const w = g.winner, wn = w === 2 ? '' : names(w), iWon = w === me;
  snd(iWon ? 660 : w === 2 ? 440 : 230, 0.35, 0.14);
  let title, lines = [];
  if (R.kind === 't') {
    title = 'Oyun bağlı gəldi';
    lines.push(`Hər iki tərəfdə ${h[0]} xal qaldı.`);
    lines.push(`Bu ${h[0]} xal növbəti oyunun qalibinə yazılacaq (yığılan cəmi: ${g.carry}).`);
  } else {
    title = iWon ? 'Bu oyunu sən uddun!' : `${esc(wn)} uddu`;
    const pts = h[1 - w], carry = R.total - pts;
    if (R.kind === 'd') lines.push(`${iWon ? 'Daşlarını bitirdin' : esc(wn) + ' daşlarını bitirdi'}. ${iWon ? 'Rəqibin' : 'Sənin'} əlində ${pts} xal qaldı.`);
    else lines.push(`Oyun bağlı gəldi. Sənin əlində ${h[me]}, ${esc(names(op))} əlində ${h[op]} xal qaldı. Az sayı olan qazanır.`);
    if (carry > 0) lines.push(`Əvvəlki bərabər oyundan +${carry} xal da əlavə olundu.`);
    if (R.code === 'A') lines.push(`<b>+${R.total}</b> xal yazıldı.`);
    if (R.code === 'O') lines.push(`<b>${R.total}</b> xal: 13-ü keçdi, hesab açıldı.`);
    if (R.code === 'P') lines.push(`${R.total} xal hələ yazılmır, ilk yazı ən az 13 olmalıdır. Yığılan: ${g.pend[w]}, cəhd ${g.tries[w]}/3.`);
    if (R.code === 'R') lines.push('3 cəhddə 13 xal yığılmadı, yığılan xallar sıfırlandı.');
  }
  let matchLine = '';
  if (g.mo) {
    const dry = g.sc[1 - w] === 0;
    title = iWon ? 'Əhsən, matçı uddun!' : `${esc(wn)} matçı uddu`;
    matchLine = `<p><b>${esc(wn)} ${g.sc[w]} xalla 101-ə çatdı.</b></p>` +
      (dry ? '<p><b>Quru məğlubiyyət!</b> Rəqib heç xal yaza bilmədi, bu qələbə 2 sayılır.</p>' : '');
  }
  const row = p => `<tr><td>${esc(names(p))}${g.sc[p] === 0 && g.pend[p] ? `<small>yazılmayıb: ${g.pend[p]} · ${g.tries[p]}/3</small>` : ''}</td><td>${g.sc[p]}</td></tr>`;
  const handRow = p => `<div class="rlbl">${esc(names(p))}: ${h[p]} xal</div><div class="rhand">${g.hands[p].map(id => tileHTML(E.TILES[id][0], E.TILES[id][1])).join('')}</div>`;
  modal(`<h3>${title}</h3>
    <div class="res">${lines.map(l => `<p>${l}</p>`).join('')}</div>
    ${g.hands[op].length ? handRow(op) : ''}${g.hands[me].length ? handRow(me) : ''}
    ${matchLine}
    <table class="sct">${row(me)}${row(op)}</table>
    ${g.mo ? `<p>Matçlar: ${g.wins[me]} : ${g.wins[op]}</p>` : ''}
    <button class="btn gold" id="again">${g.mo ? 'Yeni matç' : 'Növbəti oyun'}</button>
    <button class="btn plain" id="toMenu">Menyuya qayıt</button>`, b => {
    b.querySelector('#again').onclick = () => nextRound(ctx);
    b.querySelector('#toMenu').onclick = () => { closeModal(); stopGame(); setUrlCode(null); show('mode'); };
  });
  say(g.mo ? 'Matç bitdi.' : 'Oyun bitdi.');
}

async function nextRound(ctx) {
  if (!ctx.alive) return;
  const g = ctx.g;
  if (g.phase !== 'over') { closeModal(); return; } // dost artıq başladıb
  const ng = E.newRound(g, rand);
  closeModal();
  if (ctx.mode === 'online') {
    // əvvəl bazaya yazılır, sonra dinləyici vəziyyəti gətirir (eyni anda basılsa biri qalib gəlir)
    const ok = await ctx.room.push(ng);
    if (!ok) { await sleep(1200); if (ctx.alive && ctx.g.seq <= g.seq) say('Yeni oyun başladılmadı, interneti yoxla.'); }
    return;
  }
  setState(ng, false);
}

function exitGame() {
  modal(`<h3>Oyundan çıxırsan?</h3><p>${C && C.mode === 'online' ? 'Otaq linki ilə sonra yenidən qayıda bilərsən.' : 'Bu oyun yadda qalmayacaq.'}</p>
    <button class="btn gold" id="yes">Bəli, çıx</button><button class="btn plain" id="no">Oyuna qal</button>`, b => {
    b.querySelector('#yes').onclick = () => { closeModal(); stopGame(); setUrlCode(null); show('mode'); };
    b.querySelector('#no').onclick = closeModal;
  });
}

function rules() {
  modal(`<h3>Domino 101 qaydaları</h3><ul>
    <li>28 daş var. Hər oyunçuya 7 daş paylanır, qalan 14 daş bazarda qalır.</li>
    <li>Matçın ilk oyunu <b>1 qoşa</b> ilə başlanır. 1 qoşa heç kimdə yoxdursa, növbəti qoşa (2 qoşa, 3 qoşa…) ilə.</li>
    <li>Sonrakı oyunları əvvəlki oyunun qalibi istədiyi daşla başlayır.</li>
    <li>Daş masadakı uclardan birinə eyni rəqəmlə qoyulur. Uyğun daş yoxdursa, bazardan götürülür. Bazar bitibsə, növbə keçir.</li>
    <li>Daşlarını birinci bitirən rəqibin əlində qalan xalları alır.</li>
    <li><b>İlk yazı ən az 13 xal</b> olmalıdır. 3 cəhddə 13 yığılmasa, yığılan xallar sıfırlanır.</li>
    <li><b>Bağlı oyun:</b> heç kəsin gedişi qalmayanda əllərdəki xallar sayılır. Az sayı olan tərəf çox sayı olanın xalını alır.</li>
    <li>Saylar bərabərdirsə, bu xal növbəti oyunun qalibinə yazılır. Bu xal 13-dən çoxdursa, qalibin özünün 13 yığması lazım deyil.</li>
    <li><b>Göyçə qaydası:</b> paylananda oyunçulardan birində heç bir 6-lıq daş yoxdursa, daşlar yenidən qarışdırılır.</li>
    <li>101 xala ilk çatan matçı udur. Rəqib heç xal yaza bilməyibsə, bu <b>quru məğlubiyyət</b>dir və qələbə 2 sayılır.</li>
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
function renderName() { $('#nameBtn').textContent = store.name ? `Adın: ${store.name} ✎` : 'Adını yaz ✎'; }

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
  try { openRoom(await Net.Room.create(GAME, store.uid, name)); }
  catch (e) { console.error(e); toast('Otaq yaradılmadı. İnterneti yoxla.'); }
  finally { $('#btnOnline').disabled = false; }
}

async function joinOnline(code) {
  if (!Net.configured()) { show('mode'); return needConfig(); }
  const name = store.name || await askName('Oyuna qoşulmaq üçün adını yaz');
  show('room'); $('#roomCode').textContent = code; $('#shareBox').hidden = true; $('#roomLink').hidden = true;
  $('#roomInfo').textContent = 'Otağa qoşulur…'; $('#roomStatus').innerHTML = '<span class="spin"></span> Bir az gözlə…';
  try {
    const res = await Net.Room.join(code, store.uid, name, GAME);
    if (res.error === 'oyun') { location.replace('index.html' + location.search); return; }
    if (res.error) { show('mode'); setUrlCode(null); return toast(res.error === 'dolu' ? 'Bu otaq artıq doludur.' : 'Belə otaq tapılmadı.'); }
    openRoom(res.room);
  } catch (e) { console.error(e); show('mode'); toast('Qoşulmaq alınmadı. İnterneti yoxla.'); }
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
  C = { mode: 'online', me: room.me, room, names: ['', ''], online: [true, true], g: null, q: Promise.resolve(), sel: null, alive: true, entered: false };
  const ctx = C, link = roomLink(room.code);
  setUrlCode(room.code);
  show('room');
  $('#roomCode').textContent = room.code;
  $('#roomLink').textContent = link; $('#roomLink').hidden = false;
  $('#shareBox').hidden = room.me !== 0;
  $('#roomInfo').textContent = room.me === 0 ? 'Dostun bu linki açsın:' : 'Otağa qoşuldun.';
  $('#roomStatus').innerHTML = room.me === 0 ? '<span class="spin"></span> Dostun qoşulması gözlənilir…' : '<span class="spin"></span> Oyun başlayır…';
  const text = `Gəl domino 101 oynayaq! 🁫 Otaq: ${room.code}\n${link}`;
  $('#btnWa').onclick = () => { location.href = 'https://wa.me/?text=' + encodeURIComponent(text); };
  $('#btnShare').hidden = !navigator.share;
  $('#btnShare').onclick = () => navigator.share({ title: 'Domino 101', text: `Gəl domino 101 oynayaq! Otaq: ${room.code}`, url: link }).catch(() => {});
  $('#btnCopy').onclick = async () => { try { await navigator.clipboard.writeText(link); toast('Link kopyalandı'); } catch (e) { toast('Linki əl ilə seçib kopyala'); } };
  $('#btnRoomBack').onclick = () => { stopGame(); setUrlCode(null); show('mode'); };

  room.listen(v => {
    if (!ctx.alive || !v) return;
    const p = v.p || {};
    ctx.names = [p[0] ? p[0].n : '', p[1] ? p[1].n : ''];
    ctx.online = [!!(p[0] && p[0].on), !!(p[1] && p[1].on)];
    if (!v.s && room.me === 0 && p[1] && !ctx.starting) {
      ctx.starting = true;
      const g = E.newRound(null, rand); g.seq = 1;
      room.push(g);
      return;
    }
    if (v.s) {
      const s = E.unpack(v.s);
      if (!s) return;
      const same = ctx.g && JSON.stringify(E.pack(ctx.g)) === JSON.stringify(E.pack(s));
      if (!ctx.entered) {
        ctx.entered = true; enterGame();
        setState(s, false);
      } else if (!ctx.g || s.seq > ctx.g.seq || (s.seq === ctx.g.seq && !same)) {
        if (ctx.g && ctx.g.phase === 'over' && s.phase !== 'over') closeModal();
        setState(s, s.last && s.last.k !== 'new');
      }
      renderPlayers();
      const op = 1 - ctx.me;
      if (ctx.entered && !ctx.online[op] && p[op]) say(`${names(op)} bağlantını itirdi. Gözləyək…`);
    }
  });
}

// ---------------- Başlanğıc ----------------
function boot() {
  const lt = $('#logoTile'); lt.innerHTML = tileInner(1, 1);
  $('#btnCpu').onclick = startCpu;
  $('#btnOnline').onclick = createOnline;
  $('#btnRules').onclick = rules;
  $('#nameBtn').onclick = () => askName('Adını dəyiş');
  renderName();
  $('#btnExit').onclick = exitGame;
  $('#btnDraw').onclick = drawMine;
  $('#bazar').onclick = drawMine;
  $('#btnPass').onclick = passMine;
  $('#table').onclick = () => { if (C && C.sel != null) { C.sel = null; after(C); renderChain(null); renderHand(null); } };
  $('#modal').onclick = e => { if (e.target.id === 'modal' && !$('#modalBox #again') && !$('#modalBox #nmOk')) closeModal(); };
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => C && C.g && render(), 120); });
  const code = (new URLSearchParams(location.search).get('otaq') || '').toUpperCase();
  if (Net.validCode(code)) joinOnline(code);
  else show('mode');
}
boot();

// test üçün
window.__dm = { get C() { return C; }, E, setState: (g, a) => setState(g, a) };
