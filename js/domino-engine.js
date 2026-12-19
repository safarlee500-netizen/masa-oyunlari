// Domino 101 – qaydalar (2 oyunçu)
// Daş: [a, b] (a <= b), id 0..27. Masadakı zəncir soldan sağa yönəlmiş cütlərdir: [[sol, sağ], ...]

export const TILES = [];
for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) TILES.push([a, b]);
const IDC = 'abcdefghijklmnopqrstuvwxyzAB';
export const TARGET = 101, FIRST_MIN = 13, MAX_TRIES = 3, HAND = 7;
export const DOUBLE_ORDER = [1, 2, 3, 4, 5, 6, 0]; // ilk oyun «1 qoşa» ilə, yoxdursa növbəti qoşa

export const pip = id => TILES[id][0] + TILES[id][1];
export const isDouble = id => TILES[id][0] === TILES[id][1];
export const handSum = h => h.reduce((s, id) => s + pip(id), 0);
export const has6 = h => h.some(id => TILES[id][0] === 6 || TILES[id][1] === 6);
export const idOf = (a, b) => TILES.findIndex(t => t[0] === Math.min(a, b) && t[1] === Math.max(a, b));

export function clone(g) {
  return {
    ...g, chain: g.chain.map(t => [...t]), hands: g.hands.map(h => [...h]), bz: [...g.bz],
    sc: [...g.sc], pend: [...g.pend], tries: [...g.tries], wins: [...g.wins], last: g.last ? { ...g.last } : null,
    opt: g.opt ? { ...g.opt } : undefined
  };
}

export const ends = g => g.chain.length ? [g.chain[0][0], g.chain[g.chain.length - 1][1]] : null;

// ilk oyunda başlanmalı olan qoşa (əllərdə olan ən kiçik qoşa, 1-dən başlayaraq)
export function requiredDouble(hands) {
  for (const v of DOUBLE_ORDER) {
    const id = idOf(v, v);
    for (let p = 0; p < 2; p++) if (hands[p].includes(id)) return { id, p };
  }
  return null;
}

// Mümkün gedişlər: {id, end: 'L' | 'R'}
export function legal(g, p = g.turn) {
  if (g.phase !== 'move' || g.turn !== p) return [];
  const h = g.hands[p];
  if (!g.chain.length) {
    if (g.rn === 1) {
      const r = requiredDouble(g.hands);
      return r && r.p === p ? [{ id: r.id, end: 'R' }] : [];
    }
    return h.map(id => ({ id, end: 'R' }));
  }
  const [L, R] = ends(g), out = [];
  for (const id of h) {
    const [a, b] = TILES[id];
    if (a === L || b === L) out.push({ id, end: 'L' });
    if (a === R || b === R) out.push({ id, end: 'R' });
  }
  return out;
}

// Seçimlər (g.opt): keep – bazarda həmişə qalan daş sayı («Bazardan 2 daş» = 2), free – uyğun daş olsa da bazardan götürmək olar
export const optOf = g => g.opt || { keep: 0, free: false };
export const bazarLeft = g => Math.max(0, g.bz.length - optOf(g).keep); // götürülə bilən daşlar
export const canDraw = g => g.phase === 'move' && bazarLeft(g) > 0 && (optOf(g).free || !legal(g).length);
export const mustPass = g => g.phase === 'move' && !legal(g).length && bazarLeft(g) === 0;
// otaq adından seçimlər: d101, d101b2, d101bs, d101b2bs
export const optFromName = n => ({ keep: /b2/.test(n || '') ? 2 : 0, free: /bs/.test(n || '') });
export const nameFromOpt = o => 'd101' + (o && o.keep ? 'b2' : '') + (o && o.free ? 'bs' : '');

// ---------- yeni oyun (paylama) ----------
function shuffle(rng) {
  const a = TILES.map((_, i) => i);
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// prev: əvvəlki vəziyyət (yoxdursa yeni matç). rng: 0..1
export function newRound(prev, rng = Math.random, opt) {
  const newMatch = !prev || prev.mo;
  let hands, bz, redeals = 0;
  const rn = newMatch ? 1 : prev.rn + 1;
  for (;;) {
    const d = shuffle(rng);
    hands = [d.slice(0, HAND), d.slice(HAND, HAND * 2)]; bz = d.slice(HAND * 2);
    // Göyçə qaydası: oyunçulardan birində heç bir 6-lıq daş yoxdursa, daşlar yenidən qarışdırılır
    if (!has6(hands[0]) || !has6(hands[1])) { redeals++; continue; }
    if (rn === 1 && !requiredDouble(hands)) continue;
    break;
  }
  let turn;
  if (rn === 1) turn = requiredDouble(hands).p;
  else turn = prev.winner === 0 || prev.winner === 1 ? prev.winner : prev.starter;
  const g = {
    chain: [], start: 0, hands, bz, turn, starter: turn, phase: 'move', rn,
    sc: newMatch ? [0, 0] : [...prev.sc], pend: newMatch ? [0, 0] : [...prev.pend],
    tries: newMatch ? [0, 0] : [...prev.tries], carry: newMatch ? 0 : prev.carry, passes: 0,
    winner: -1, res: '', wins: prev ? [...prev.wins] : [0, 0], mo: false,
    seq: prev ? prev.seq + 1 : 0, last: { k: 'new', p: turn, r: redeals },
    opt: opt || (prev && prev.opt) || { keep: 0, free: false }
  };
  return g;
}

// ---------- gedişlər ----------
export function play(g0, mv) {
  const g = clone(g0), p = g.turn;
  if (!legal(g0).some(m => m.id === mv.id && m.end === mv.end)) throw new Error('qanunsuz gediş');
  const [a, b] = TILES[mv.id];
  if (!g.chain.length) { g.chain.push([a, b]); g.start = 0; }
  else if (mv.end === 'L') { const L = g.chain[0][0]; g.chain.unshift(a === L ? [b, a] : [a, b]); g.start++; }
  else { const R = g.chain[g.chain.length - 1][1]; g.chain.push(a === R ? [a, b] : [b, a]); }
  g.hands[p] = g.hands[p].filter(x => x !== mv.id);
  g.passes = 0; g.seq++;
  g.last = { k: 'play', p, id: mv.id, end: mv.end };
  if (!g.hands[p].length) return endRound(g, 'd', p);
  g.turn = 1 - p;
  return g;
}

export function draw(g0, idx = 0) {
  if (!canDraw(g0)) throw new Error('götürmək olmaz');
  const g = clone(g0), p = g.turn;
  idx = Math.max(0, Math.min(idx | 0, bazarLeft(g0) - 1));
  const [id] = g.bz.splice(idx, 1); g.hands[p].push(id);
  g.seq++; g.last = { k: 'draw', p, id };
  return g;
}

export function pass(g0) {
  if (!mustPass(g0)) throw new Error('keçmək olmaz');
  const g = clone(g0), p = g.turn;
  g.passes++; g.seq++; g.last = { k: 'pass', p };
  if (g.passes >= 2) return endRound(g, 'b', -1);
  g.turn = 1 - p;
  return g;
}

// res kodu: [növ][nəticə]xal  növ: d=daşlar bitdi, b=bağlı oyun, t=bağlı və bərabər
// nəticə: A=hesaba yazıldı, O=ilk dəfə 13 yığıb hesaba düşdü, P=13-ə çatmadı (gözləmədə), R=3 dəfədə 13 olmadı, sıfırlandı, E=bərabər (növbəti qalibə keçir)
export function endRound(g, kind, w) {
  const h = [handSum(g.hands[0]), handSum(g.hands[1])];
  let pts;
  if (kind === 'b') {
    if (h[0] === h[1]) {
      g.carry += h[0]; g.winner = 2; g.phase = 'over';
      g.res = 'tE' + h[0];
      return g;
    }
    w = h[0] < h[1] ? 0 : 1; pts = h[1 - w];
  } else pts = h[1 - w];
  const total = pts + g.carry; g.carry = 0;
  let code;
  if (g.sc[w] > 0) { g.sc[w] += total; code = 'A'; }
  else {
    g.pend[w] += total; g.tries[w]++;
    if (g.pend[w] >= FIRST_MIN) { g.sc[w] = g.pend[w]; g.pend[w] = 0; g.tries[w] = 0; code = 'O'; }
    else if (g.tries[w] >= MAX_TRIES) { g.pend[w] = 0; g.tries[w] = 0; code = 'R'; }
    else code = 'P';
  }
  g.winner = w; g.phase = 'over'; g.res = kind + code + total;
  if (g.sc[w] >= TARGET) {
    g.mo = true;
    g.wins[w] += g.sc[1 - w] === 0 ? 2 : 1; // quru məğlubiyyət iki qələbə sayılır
  }
  return g;
}

// Onlayn oyundan çıxan məğlub sayılır, rəqib matçı udur
export function forfeit(g0, p) {
  const g = clone(g0);
  g.phase = 'over'; g.winner = 1 - p; g.mo = true; g.res = 'qQ0';
  g.wins[1 - p] += 1; g.seq++; g.last = { k: 'quit', p };
  return g;
}

export function parseRes(res) {
  if (!res) return null;
  return { kind: res[0], code: res[1], total: +res.slice(2) };
}

// ---------- kompüter ----------
export function aiMove(g) {
  const L = legal(g); if (!L.length) return null;
  const p = g.turn, h = g.hands[p], opp = g.hands[1 - p].length;
  let best = null, bs = -1e9;
  for (const m of L) {
    const t = TILES[m.id];
    let s = pip(m.id) * 1.0 + (isDouble(m.id) ? 6 : 0);
    // yeni açıq uc
    let nEnds;
    if (!g.chain.length) nEnds = [t[0], t[1]];
    else {
      const [EL, ER] = ends(g);
      const tv = m.end === 'L' ? EL : ER, nv = t[0] === tv ? t[1] : t[0];
      nEnds = m.end === 'L' ? [nv, ER] : [EL, nv];
    }
    const rest = h.filter(x => x !== m.id);
    // sonra oynaya biləcəyim daşlar
    const follow = rest.filter(x => TILES[x].includes(nEnds[0]) || TILES[x].includes(nEnds[1])).length;
    s += follow * 2.5;
    // rəqib az daşla qalıbsa, ağır daşları tez boşalt
    if (opp <= 2) s += pip(m.id) * 1.5;
    if (s > bs) { bs = s; best = m; }
  }
  return best;
}

// ---------- onlayn üçün sıxlaşdırma (bazanın qaydalarındakı sahələrə uyğun) ----------
const enc = ids => ids.map(i => IDC[i]).join('');
const dec = s => [...(s || '')].map(c => IDC.indexOf(c));
const nums = s => (s ? String(s).split(',').filter(x => x !== '').map(Number) : []);
export function pack(g) {
  const last = !g.last ? 'none' : [g.last.k, g.last.p, g.last.id ?? '', g.last.end ?? '', g.last.r ?? ''].join(':');
  return {
    b: g.chain.map(t => t.join('')).join('') + '|' + enc(g.hands[0]) + '|' + enc(g.hands[1]) + '|' + enc(g.bz),
    off: g.pend.join(','), turn: g.turn, phase: g.phase, dice: g.res || '-', left: g.wins.join(','),
    head: g.start, hl: g.rn, nt: [g.tries[0], g.tries[1], g.carry, g.passes, g.starter].join(','),
    winner: g.winner, mars: !!g.mo, seq: g.seq, sc: g.sc.join(','), last
  };
}
export function unpack(s) {
  if (!s || typeof s.b !== 'string' || s.b.split('|').length !== 4) return null;
  const [c, h0, h1, bz] = s.b.split('|');
  const chain = [];
  for (let i = 0; i + 1 < c.length; i += 2) chain.push([+c[i], +c[i + 1]]);
  const nt = nums(s.nt), L = (s.last || 'none').split(':');
  return {
    chain, start: s.head || 0, hands: [dec(h0), dec(h1)], bz: dec(bz), turn: s.turn, phase: s.phase,
    rn: s.hl || 1, sc: nums(s.sc), pend: nums(s.off), tries: [nt[0] || 0, nt[1] || 0], carry: nt[2] || 0,
    passes: nt[3] || 0, starter: nt[4] || 0, winner: s.winner ?? -1, res: s.dice === '-' ? '' : (s.dice || ''),
    wins: nums(s.left).length === 2 ? nums(s.left) : [0, 0], mo: !!s.mars, seq: s.seq,
    last: L[0] === 'none' ? null : { k: L[0], p: +L[1], id: L[2] === '' ? undefined : +L[2], end: L[3] || undefined, r: L[4] === '' ? undefined : +L[4] }
  };
}
