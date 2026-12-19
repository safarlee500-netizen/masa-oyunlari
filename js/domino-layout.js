// Masadakı zəncirin «ilan» kimi düzülüşü. Vahid: daşın qısa tərəfi = 1, uzun tərəfi = 2.
// Hər daş üçün: {x, y, w, h, first} – first: zəncirdəki sol rəqəmin göründüyü tərəf ('left'|'right'|'top'|'bottom')

const OPP = { left: 'right', right: 'left', top: 'bottom', bottom: 'top' };

// extra: {L, R} – hər uca qoyulacaq ehtimal olunan daş (dbl: qoşadırmı). Yerləşmə yeri «ghost» kimi qaytarılır.
export function layoutChain(chain, start, X, extra = { L: { dbl: false }, R: { dbl: false } }) {
  const out = new Array(chain.length);
  const ghosts = {};
  if (!chain.length) {
    const d = extra.R && extra.R.dbl;
    ghosts.R = d ? { x: -0.5, y: -1, w: 1, h: 2 } : { x: -1, y: -0.5, w: 2, h: 1 };
    ghosts.L = ghosts.R;
    return { tiles: out, ghosts, bbox: bboxOf([ghosts.R]) };
  }
  const s = chain[start], sd = s[0] === s[1];
  out[start] = sd ? { x: -0.5, y: -1, w: 1, h: 2, first: 'top', cross: true } : { x: -1, y: -0.5, w: 2, h: 1, first: 'left' };
  const arm = (side) => {
    // side 'R': sağa, sonra aşağı; 'L': sola, sonra yuxarı
    const down = side === 'R' ? 1 : -1;
    let dir = side === 'R' ? 1 : -1;
    let x = side === 'R' ? (sd ? 0.5 : 1) : (sd ? -0.5 : -1);
    let y = 0, prevCorner = false;
    const idxs = [];
    if (side === 'R') for (let i = start + 1; i < chain.length; i++) idxs.push(i);
    else for (let i = start - 1; i >= 0; i--) idxs.push(i);
    const place = (dbl) => {
      const cross = dbl && !prevCorner;
      const along = cross ? 1 : 2;
      const far = x + dir * along;
      if (Math.abs(far) > X) {
        // döngə: daş şaquli qoyulur
        const r = { x: dir > 0 ? x : x - 1, y: down > 0 ? y - 0.5 : y - 1.5, w: 1, h: 2 };
        r.inner = down > 0 ? 'top' : 'bottom';
        x = dir > 0 ? x + 1 : x - 1;
        y += 2 * down; dir = -dir; prevCorner = true;
        return r;
      }
      const r = cross
        ? { x: Math.min(x, far), y: y - 1, w: 1, h: 2, cross: true }
        : { x: Math.min(x, far), y: y - 0.5, w: 2, h: 1 };
      r.inner = dir > 0 ? 'left' : 'right';
      x = far; prevCorner = false;
      return r;
    };
    for (const i of idxs) {
      const t = chain[i], r = place(t[0] === t[1]);
      // sağ qolda zəncirin sol rəqəmi daxili tərəfdədir, sol qolda isə xarici tərəfdə
      r.first = side === 'R' ? r.inner : OPP[r.inner];
      if (r.cross) r.first = 'top';
      out[i] = r;
    }
    const e = extra[side];
    if (e) ghosts[side] = place(!!e.dbl);
  };
  arm('R'); arm('L');
  const all = out.concat(Object.values(ghosts));
  return { tiles: out, ghosts, bbox: bboxOf(all) };
}

function bboxOf(rs) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const r of rs) { x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y); x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.h); }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}

// Ən böyük daş ölçüsünü verən eni seç
export function fit(chain, start, W, H, maxUnit = 40) {
  let best = null;
  for (let X = 3; X <= 18; X++) {
    const L = layoutChain(chain, start, X);
    const u = Math.min(W / L.bbox.w, H / L.bbox.h, maxUnit);
    if (!best || u >= best.u - 0.01) best = { X, u, L }; // bərabərdirsə daha düz xətt
  }
  return best;
}

export function overlaps(rs) {
  for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
    const a = rs[i], b = rs[j];
    if (a.x < b.x + b.w - 1e-6 && b.x < a.x + a.w - 1e-6 && a.y < b.y + b.h - 1e-6 && b.y < a.y + a.h - 1e-6) return [i, j];
  }
  return null;
}

// Dominoxana kimi: daşlar sabit ölçüdə, zəncir ekranın ortasında düz gedir və yalnız kənarda dönür.
// Sığmayanda daşlar kiçilir.
export function fitLine(chain, start, W, H, maxU = 28, minU = 12) {
  let last = null;
  for (let u = maxU; u >= minU; u -= 1) {
    const X = Math.max(3, Math.floor(W / (2 * u) - 1));
    const L = layoutChain(chain, start, X);
    last = { X, u, L };
    if (L.bbox.w * u <= W + 0.5 && L.bbox.h * u <= H + 0.5) return last;
  }
  // ən kiçik ölçüdə də sığmırsa, köhnə üsulla sığdır
  return fit(chain, start, W, H, minU);
}
