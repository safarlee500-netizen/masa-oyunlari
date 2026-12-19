// Masadakı zəncirin «ilan» kimi düzülüşü. Vahid: daşın qısa tərəfi = 1, uzun tərəfi = 2.
// Hər daş üçün: {x, y, w, h, first} – first: zəncirdəki sol rəqəmin göründüyü tərəf ('left'|'right'|'top'|'bottom')

const OPP = { left: 'right', right: 'left', top: 'bottom', bottom: 'top' };

// extra: {L, R} – hər uca qoyulacaq ehtimal olunan daş (dbl: qoşadırmı). Yerləşmə yeri «ghost» kimi qaytarılır.
export function layoutChain(chain, start, X, extra = { L: { dbl: false }, R: { dbl: false } }) {
  // Qaydalar: düz sırada adi daş üfüqi, qoşa həmişə eninə (şaquli).
  // Kənara çatanda zəncir şaquli sütunla dönür (ən azı 4 vahid), sütunda adi daş şaquli, qoşa yenə eninə (üfüqi).
  // Sıralar arası məsafə ən azı 3 vahiddir, ona görə qonşu sıralar bir-birinə dəymir.
  const out = new Array(chain.length);
  const ghosts = {};
  if (!chain.length) {
    const d = extra.R && extra.R.dbl;
    ghosts.R = d ? { x: -0.5, y: -1, w: 1, h: 2, cross: true } : { x: -1, y: -0.5, w: 2, h: 1 };
    ghosts.L = ghosts.R;
    return { tiles: out, ghosts, bbox: bboxOf([ghosts.R]) };
  }
  const s = chain[start], sd = s[0] === s[1];
  out[start] = sd ? { x: -0.5, y: -1, w: 1, h: 2, first: 'top', cross: true } : { x: -1, y: -0.5, w: 2, h: 1, first: 'left' };
  const arm = (side) => {
    const down = side === 'R' ? 1 : -1;
    let dir = side === 'R' ? 1 : -1;
    let x = side === 'R' ? (sd ? 0.5 : 1) : (sd ? -0.5 : -1);
    let y = 0, mode = 'h', cx = 0, cur = 0, len = 0, prevCross = sd;
    const idxs = [];
    if (side === 'R') for (let i = start + 1; i < chain.length; i++) idxs.push(i);
    else for (let i = start - 1; i >= 0; i--) idxs.push(i);
    let lastV = null; // sütundakı son şaquli adi daş
    const place = (dbl) => {
      // sütundan çıxış: sütun ən azı 4 vahiddirsə, son sütun daşı şaquli adi daşdırsa və gələn daş qoşa deyilsə.
      // Belə olanda yeni sıra heç vaxt qoşa ilə başlamır və qoşa şaquli daşın yanında əyri durmur.
      if (mode === 'v' && len >= 4 && !dbl && lastV) {
        y = cur - 0.5 * down; dir = -dir; mode = 'h';
        x = dir > 0 ? lastV.x + lastV.w : lastV.x; prevCross = false;
      }
      if (mode === 'h') {
        const along = dbl ? 1 : 2, far = x + dir * along;
        // qoşa heç vaxt dönmə yaratmır: eninə sırada qalır.
        // Eninə qoşadan dərhal sonra da dönülmür (qoşanın yanında şaquli daş əyri görünür): bir daş da düz gedir.
        if (dbl || prevCross || Math.abs(far) <= X) {
          const r = dbl ? { x: Math.min(x, far), y: y - 1, w: 1, h: 2, cross: true } : { x: Math.min(x, far), y: y - 0.5, w: 2, h: 1 };
          r.inner = dir > 0 ? 'left' : 'right';
          x = far; prevCross = dbl;
          return r;
        }
        // dönmə: sütuna keç
        mode = 'v'; cx = x + dir * 0.5; cur = down > 0 ? y - 0.5 : y + 0.5; len = 0; lastV = null; prevCross = false;
      }
      // sütun: adi daş şaquli, qoşa üfüqi (yenə eninə)
      let r;
      if (dbl) { r = { x: cx - 1, y: down > 0 ? cur : cur - 1, w: 2, h: 1, cross: true, hd: true }; cur += down; len += 1; lastV = null; }
      else { r = { x: cx - 0.5, y: down > 0 ? cur : cur - 2, w: 1, h: 2 }; cur += 2 * down; len += 2; lastV = r; }
      r.inner = down > 0 ? 'top' : 'bottom';
      return r;
    };
    for (const i of idxs) {
      const t = chain[i], r = place(t[0] === t[1]);
      r.first = r.hd ? 'left' : r.cross ? 'top' : (side === 'R' ? r.inner : OPP[r.inner]);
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

// Dominoxana kimi: daş ölçüsü sabitdir, zəncir ekranın eni boyu düz gedir, yalnız kənarda dönür.
// Yer çatmayanda daş ölçüsü kiçilir (bütün daşlar birlikdə, yavaşca).
export function fitLine(chain, start, W, H, maxU = 24, minU = 10) {
  for (let u = maxU; u >= minU; u -= 1) {
    const X = Math.max(3, Math.floor(W / (2 * u)) - 4);
    const L = layoutChain(chain, start, X);
    const halfW = Math.max(-L.bbox.x0, L.bbox.x1);
    if (2 * halfW * u <= W + 0.5 && L.bbox.h * u <= H + 0.5) return { X, u, L };
  }
  const u = minU, X = Math.max(3, Math.floor(W / (2 * u)) - 4);
  return { X, u, L: layoutChain(chain, start, X) };
}
