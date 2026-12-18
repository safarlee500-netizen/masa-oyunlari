// Azərbaycan nərdi (uzun nərd) – oyun qaydaları və kompüter rəqib.
// Mövqe: b[24] – müsbət ədəd 0-cı oyunçunun (ağ), mənfi ədəd 1-ci oyunçunun (qara) daşlarıdır.
// Hər oyunçu öz yolunda q = 0..23 xanaları ilə gedir: q=0 "baş", 18..23 "ev", 24 = evə çıxmış.

export const toR = (p, q) => (p ? (q + 12) % 24 : q);
export const toQ = (p, r) => (p ? (r + 12) % 24 : r);

const own = (b, r, p) => (p ? b[r] < 0 : b[r] > 0);
const cnt = (b, r) => Math.abs(b[r]);
const rmOne = (ds, d) => { const i = ds.indexOf(d); return ds.filter((_, k) => k !== i); };

export function newGame(starter = 0) {
  const b = Array(24).fill(0);
  b[toR(0, 0)] = 15; b[toR(1, 0)] = -15;
  return { b, off: [0, 0], turn: starter, phase: 'roll', dice: [], left: [], head: 0, hl: 1, nt: [0, 0], winner: -1, mars: false, seq: 0, last: null };
}

export const clone = g => ({ ...g, b: [...g.b], off: [...g.off], dice: [...(g.dice || [])], left: [...(g.left || [])], nt: [...g.nt], last: g.last ? { ...g.last } : null });

export function roll(g, a, c) {
  const n = clone(g), p = n.turn;
  n.dice = [a, c]; n.left = a === c ? [a, a, a, a] : [a, c];
  n.head = 0;
  // İlk gedişdə 6-6, 4-4 və 3-3 gələrsə başdan iki daş götürmək olar.
  n.hl = n.nt[p] === 0 && a === c && [3, 4, 6].includes(a) ? 2 : 1;
  n.nt[p]++; n.phase = 'move'; n.seq++; n.last = { k: 'roll', p };
  return n;
}

// Gedişdən sonra 6 ardıcıl xana bağlanırsa və qarşısında rəqib daşı yoxdursa – qadağandır.
function blocksSix(b, p, t) {
  let a = t, c = t;
  const mine = q => own(b, toR(p, q), p);
  while (a > 0 && mine(a - 1)) a--;
  while (c < 23 && mine(c + 1)) c++;
  if (c - a < 5) return false;
  // rəqibin öz yolunda blokun ən uzaq xanası; ondan irəlidə rəqib daşı varsa blok icazəlidir
  let far = -1;
  for (let q = a; q <= c; q++) far = Math.max(far, toQ(1 - p, toR(p, q)));
  for (let r = 0; r < 24; r++) if (own(b, r, 1 - p) && toQ(1 - p, r) > far) return false;
  return true;
}

function rawSteps(g, p, d) {
  const b = g.b, res = [];
  let home = true, back = 99;
  for (let r = 0; r < 24; r++) if (own(b, r, p)) { const q = toQ(p, r); back = Math.min(back, q); if (q < 18) home = false; }
  for (let r = 0; r < 24; r++) {
    if (!own(b, r, p)) continue;
    const q = toQ(p, r), t = q + d;
    if (q === 0 && g.head >= g.hl) continue;
    if (t < 24) {
      const tr = toR(p, t);
      if (own(b, tr, 1 - p)) continue;
      const nb = [...b]; nb[r] += p ? 1 : -1; nb[tr] += p ? -1 : 1;
      if (blocksSix(nb, p, t)) continue;
      res.push({ q, d, t });
    } else if (home && (t === 24 || q === back)) res.push({ q, d, t: 24 });
  }
  return res;
}

export function step(g, s) {
  const n = clone(g), p = n.turn, r = toR(p, s.q), sg = p ? -1 : 1;
  n.b[r] -= sg;
  if (s.q === 0) n.head++;
  if (s.t >= 24) n.off[p]++; else n.b[toR(p, s.t)] += sg;
  n.left = rmOne(n.left, s.d);
  n.seq++; n.last = { k: 'move', p, q: s.q, t: s.t };
  if (n.off[p] === 15) { n.phase = 'over'; n.winner = p; n.mars = n.off[1 - p] === 0; }
  return n;
}

const key = g => g.b.join(',') + '|' + g.off + '|' + g.head + '|' + g.left;

function depth(g, memo) {
  if (!g.left.length) return 0;
  const k = key(g); if (memo.has(k)) return memo.get(k);
  let m = 0;
  for (const d of new Set(g.left)) for (const s of rawSteps(g, g.turn, d)) { m = Math.max(m, 1 + depth(step(g, s), memo)); if (m === g.left.length) break; }
  memo.set(k, m); return m;
}

// Qanuni addımlar: maksimum zəri oynamaq məcburidir; yalnız biri oynanırsa – böyüyü.
export function legal(g) {
  if (g.phase !== 'move' || !g.left.length) return [];
  const memo = new Map(); let list = [], mx = 0;
  for (const d of new Set(g.left)) for (const s of rawSteps(g, g.turn, d)) {
    const L = 1 + depth(step(g, s), memo);
    if (L > mx) { mx = L; list = []; }
    if (L === mx) list.push(s);
  }
  if (mx === 1 && g.left.length === 2 && g.left[0] !== g.left[1]) {
    const hi = Math.max(...g.left), h = list.filter(s => s.d === hi);
    if (h.length) list = h;
  }
  return list;
}

export function endTurn(g) {
  const n = clone(g);
  if (n.phase === 'over') return n;
  n.turn = 1 - n.turn; n.phase = 'roll'; n.left = []; n.head = 0; n.seq++; n.last = { k: 'turn', p: g.turn };
  return n;
}

export const turnDone = g => g.phase === 'move' && (!g.left.length || !legal(g).length);

// ---------- Kompüter rəqib ----------
function evaluate(g, p) {
  const b = g.b; let s = g.off[p] * 40, pts = 0;
  const occ = [];
  for (let q = 0; q < 24; q++) { const r = toR(p, q); occ[q] = own(b, r, p); if (occ[q]) { const n = cnt(b, r); s += n * q * 1.0; pts++; if (q === 0) s -= Math.max(0, n - 1) * (g.nt[p] > 6 ? 6 : 1.5); } }
  s += pts * 3;
  // rəqibin qarşısında blok (ardıcıl tutulmuş xanalar)
  let oppBack = 99;
  for (let r = 0; r < 24; r++) if (own(b, r, 1 - p)) oppBack = Math.min(oppBack, toQ(1 - p, r));
  let run = 0, best = 0;
  for (let oq = 0; oq < 24; oq++) { if (own(b, toR(1 - p, oq), p) && oq > oppBack) { run++; best = Math.max(best, run); } else run = 0; }
  s += best * best * 2;
  // evə yaxın tək dayanmış uzaq daşlar üçün kiçik cərimə yoxdur (vurmaq yoxdur), irəliləmə əsasdır
  return s;
}

export function aiTurn(g) {
  // bütün tam gedişləri sına, ən yaxşı nəticəni seç
  let frontier = [{ g, path: [] }], seen = new Map(), finals = [];
  while (frontier.length) {
    const next = [];
    for (const it of frontier) {
      const L = it.g.phase === 'over' ? [] : legal(it.g);
      if (!L.length) { finals.push(it); continue; }
      for (const s of L) {
        const ng = step(it.g, s), k = key(ng);
        if (seen.has(k)) continue; seen.set(k, 1);
        next.push({ g: ng, path: [...it.path, s] });
      }
    }
    frontier = next;
    if (seen.size > 6000) { finals.push(...frontier); break; }
  }
  let best = null, bv = -1e9;
  for (const f of finals) { const v = evaluate(f.g, g.turn) + Math.random() * 2; if (v > bv) { bv = v; best = f; } }
  return best ? best.path : [];
}
