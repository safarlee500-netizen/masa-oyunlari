// Onlayn otaqlar – Firebase Realtime Database
import { firebaseConfig } from '../firebase-config.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
let fb = null;

const testMode = () => ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('emu');

export function configured() {
  if (testMode()) return true;
  const c = firebaseConfig || {};
  return !!(c.apiKey && c.databaseURL && c.projectId && c.appId);
}

async function init() {
  if (fb) return fb;
  const [A, D] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-database.js')]);
  const cfg = testMode() ? { apiKey: 'test', projectId: 'demo-masa', databaseURL: 'https://demo-masa.firebaseio.com', appId: 'test' } : firebaseConfig;
  const app = A.initializeApp(cfg);
  const db = D.getDatabase(app);
  if (testMode()) D.connectDatabaseEmulator(db, '127.0.0.1', 9000);
  fb = { D, db };
  return fb;
}

export function newCode() {
  const a = new Uint8Array(6); crypto.getRandomValues(a);
  return [...a].map(x => ABC[x % ABC.length]).join('');
}

export const validCode = c => /^[A-HJ-NP-Z2-9]{6}$/.test(c || '');

// Oyun vəziyyətini bazaya yazılan sadə formaya çevir
export function pack(g) {
  return {
    b: g.b.join(','), off: g.off.join(','), turn: g.turn, phase: g.phase,
    dice: (g.dice || []).join(','), left: (g.left || []).join(','), head: g.head, hl: g.hl,
    nt: g.nt.join(','), winner: g.winner, mars: !!g.mars, seq: g.seq, sc: g.sc.join(','),
    last: g.last ? [g.last.k, g.last.p, g.last.q ?? '', g.last.t ?? ''].join(':') : 'none'
  };
}
const nums = s => (s ? String(s).split(',').filter(x => x !== '').map(Number) : []);
export function unpack(s) {
  if (!s) return null;
  const L = (s.last || 'none').split(':');
  return {
    b: nums(s.b), off: nums(s.off), turn: s.turn, phase: s.phase, dice: nums(s.dice), left: nums(s.left),
    head: s.head || 0, hl: s.hl || 1, nt: nums(s.nt), winner: s.winner ?? -1, mars: !!s.mars, seq: s.seq, sc: nums(s.sc),
    last: L[0] === 'none' ? null : { k: L[0], p: +L[1], q: L[2] === '' ? undefined : +L[2], t: L[3] === '' ? undefined : +L[3] }
  };
}

export class Room {
  constructor(code, me, uid, name) { Object.assign(this, { code, me, uid, name }); this.unsubs = []; }

  static async create(game, uid, name) {
    const { D, db } = await init();
    for (let i = 0; i < 5; i++) {
      const code = newCode();
      const snap = await D.get(D.ref(db, 'rooms/' + code + '/g'));
      if (snap.exists()) continue;
      await D.update(D.ref(db, 'rooms/' + code), { g: game, t: D.serverTimestamp(), 'p/0': { n: name, u: uid, on: true } });
      const r = new Room(code, 0, uid, name); r.presence(); return r;
    }
    throw new Error('otaq yaradılmadı');
  }

  static async join(code, uid, name, game) {
    const { D, db } = await init();
    const snap = await D.get(D.ref(db, 'rooms/' + code));
    if (!snap.exists()) return { error: 'yoxdur' };
    const v = snap.val(), p = v.p || {};
    if (game && v.g && !String(v.g).startsWith(game)) return { error: 'oyun', game: v.g };
    let me;
    if (p[0] && p[0].u === uid) me = 0;
    else if (!p[1] || p[1].u === uid) me = 1;
    else return { error: 'dolu' };
    await D.set(D.ref(db, `rooms/${code}/p/${me}`), { n: name, u: uid, on: true });
    const r = new Room(code, me, uid, name); r.game = v.g; r.presence(); return { room: r };
  }

  presence() {
    const { D, db } = fb;
    const me = D.ref(db, `rooms/${this.code}/p/${this.me}`);
    this.unsubs.push(D.onValue(D.ref(db, '.info/connected'), s => {
      if (s.val() !== true) return;
      D.onDisconnect(D.child(me, 'on')).set(false);
      D.set(me, { n: this.name, u: this.uid, on: true }).catch(() => {});
    }));
  }

  listen(cb) {
    const { D, db } = fb;
    this.unsubs.push(D.onValue(D.ref(db, 'rooms/' + this.code), s => cb(s.val())));
  }

  async push(g) {
    const { D, db } = fb;
    try { await D.set(D.ref(db, `rooms/${this.code}/s`), (this.packer || pack)(g)); return true; }
    catch (e) { console.warn('yazılmadı', e); return false; }
  }

  // söhbət: hər oyunçunun son mesajı rooms/{kod}/c/{0|1}
  async chat(m) {
    const { D, db } = fb;
    try { await D.set(D.ref(db, `rooms/${this.code}/c/${this.me}`), { m: String(m).slice(0, 40), t: Date.now() }); return true; }
    catch (e) { console.warn('söhbət yazılmadı', e); return false; }
  }

  leave() {
    const { D, db } = fb;
    this.unsubs.forEach(u => u()); this.unsubs = [];
    D.set(D.ref(db, `rooms/${this.code}/p/${this.me}/on`), false).catch(() => {});
  }
}
