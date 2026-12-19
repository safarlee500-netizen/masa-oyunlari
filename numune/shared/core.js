// Nümunələr üçün ümumi ekranlar. Hər nümunə window.V-ni əvvəlcədən təyin edir
// (pul, rəqib, menyu görünüşü), bu fayl qalan ekranları qurur və bir-birinə bağlayır.
(function () {
  const V = window.V;
  const A = '../../assets/';
  const $ = (s, r = document) => r.querySelector(s);
  const app = $('#app');

  const G = [
    { id: 'nerd', n: 'Nərd', sub: 'Uzun nərd', p: [2], img: 'nerd_taxta.jpg', t: 'nerd' },
    { id: 'tavla', n: 'Tavla', sub: 'Qısa nərd', p: [2], img: 'tavla_taxta.jpg', t: 'nerd' },
    { id: 'd101', n: 'Domino 101', sub: '101 xala qədər', p: [2, 3, 4], img: 'domino_bos_das.webp', t: 'domino' },
    { id: 'dtel', n: 'Telefon', sub: 'Domino, 5-ə bölünən', p: [2, 3, 4], img: 'domino_das.webp', t: 'domino' },
    { id: 'durak', n: 'Durak', sub: 'Kart oyunu', p: [2, 3, 4], img: 'kart_kral.webp', t: null },
    { id: 'okey', n: 'Okey', sub: 'Daşlarla', p: [4], img: 'okey_saxta_das.webp', t: null },
    { id: 'okey101', n: '101 Okey', sub: 'Daşlarla, xallı', p: [4], img: 'okey_bos_das.webp', t: null },
  ];
  const byId = id => G.find(g => g.id === id) || G[0];

  // ---- köməkçilər (menyular da işlədir) ----
  const H = {
    G, A,
    cur: (amt = V.cur.amt) => `<span class="cur"><i>${V.cur.ic}</i>${amt}</span>`,
    slot: (title, desc = '', cls = '') => `<div class="slot ${cls}"><div><b>${title}</b>${desc}</div></div>`,
    name: () => `<span class="appname">ad sonra</span>`,
    gimg: g => A + g.img,
  };
  window.H = H;

  // ---- ekranlar ----
  const back = (to = '#menu') => `<button class="back tap" data-go="${to}">‹</button>`;
  const bar = (title, to) => `<div class="bar">${back(to)}<h2>${title}</h2>${H.cur()}</div>`;

  function tileHTML(a, b, horiz, extra = '') {
    const P = { 0: [], 1: [[50, 50]], 2: [[27, 25], [73, 75]], 3: [[27, 25], [50, 50], [73, 75]], 4: [[27, 25], [73, 25], [27, 75], [73, 75]],
      5: [[27, 25], [73, 25], [50, 50], [27, 75], [73, 75]], 6: [[27, 22], [73, 22], [27, 50], [73, 50], [27, 78], [73, 78]] };
    const half = (n, c) => `<span class="hf ${c}">${P[n].map(([x, y]) => `<b style="left:${x}%;top:${y}%"></b>`).join('')}</span>`;
    return `<div class="${horiz ? 'dh' : 'dv'} ${extra}"><div class="dt ${extra.includes('last') ? 'last' : ''}">${half(a, 't')}${half(b, 'b')}</div></div>`;
  }

  function seatScr(gid) {
    const g = byId(gid);
    const two = g.p.length === 1 && g.p[0] === 2;
    return `<section class="scr seatscr" id="s-otur">
      ${bar(g.n, '#menu')}
      <div class="seatwrap">
        <div class="seatinfo" id="seatinfo"></div>
        <div class="seattable ${two ? 'two' : ''}" data-g="${g.id}">
          <div class="tb">${V.tableWord}<br>${g.n}</div>
          <button class="chair me bot">Sən<small>yerin</small></button>
          <button class="chair top tap" data-seat="top">+ Otur<small>boş stul</small></button>
          ${two ? '' : `<button class="chair lft tap" data-seat="lft">+<small>boş</small></button>
          <button class="chair rgt tap" data-seat="rgt">+<small>boş</small></button>`}
        </div>
        <div style="font-size:13px;opacity:.8">Boş stula toxun, masaya neçə nəfər oturacağını seç</div>
        <div class="stake">${V.stakes.map((s, i) => `<button class="${i === 1 ? 'on' : ''}" data-stake>${V.cur.ic} ${s}</button>`).join('')}</div>
        <button class="btn tap" style="width:100%;max-width:320px" data-act="sit">Masaya keç</button>
      </div></section>`;
  }

  function dominoScr(gid) {
    const g = byId(gid && gid.startsWith('d') ? gid : 'd101');
    const chain = [[2, 5, 1], [5, 5, 0], [5, 1, 1], [1, 1, 0], [1, 4, 1], [4, 6, 1], [6, 3, 1]];
    const hand = [[3, 3], [0, 4], [2, 6], [6, 1], [4, 4], [5, 0]];
    return `<section class="scr tablescr" id="s-domino">
      <div class="ghead">${back('#menu')}<div class="t">${g.n}<small>${V.tableWord} · ${g.id === 'dtel' ? '5-ə bölünən xallar' : '101 xala qədər'}</small></div>${H.cur('50')}</div>
      <div class="opp">${H.slot(V.opp.name, V.opp.slot)}<div class="who">${V.opp.name}<small>Səv. 12</small></div>
        <div class="oppback">${'<i></i>'.repeat(5)}</div></div>
      <div class="felt">
        <div class="score"><span>Sən 34</span><span>101</span><span>${V.opp.short} 21</span></div>
        <div class="chainrow">${chain.map(([a, b, h], i) => tileHTML(a, b, !!h, i === chain.length - 1 ? 'last' : '')).join('')}</div>
        <div class="hintline">Sənin növbən: <b>2</b> və ya <b>3</b> ilə bitən daş qoy</div>
      </div>
      <div class="hand">${hand.map(([a, b], i) => tileHTML(a, b, false, i === 2 ? 'up' : '')).join('')}</div>
      <div class="me">${H.slot('Sən', '', 'round')}<div class="nm">Sən<small>Bazarda 7 daş</small></div><span class="turn">Sənin növbən · 0:18</span>
        <div class="tools"><button class="tap" data-act="chat">💬</button><button class="tap" data-go="#ayarlar">⚙</button></div></div>
    </section>`;
  }

  function nerdScr(gid) {
    const g = byId(gid === 'tavla' ? 'tavla' : 'nerd');
    const XS = [246, 374, 502, 630, 757, 885, 1161, 1289, 1417, 1545, 1673, 1801].map(x => x / 2048);
    const D = 0.059, TOP = 0.104, BOT = 0.921, MAXH = 0.40;
    const vx = v => (v < 12 ? XS[11 - v] : XS[v - 12]);
    const slot = (v, i, n) => { const st = n > 1 ? Math.min(D, (MAXH - D) / (n - 1)) : D; return [vx(v) - D / 2, v < 12 ? TOP + i * st : BOT - D - i * st]; };
    const S = [[0, 9, 'w'], [13, 2, 'w'], [16, 2, 'w'], [19, 1, 'w'], [21, 1, 'w'], [12, 8, 'k'], [2, 3, 'k'], [4, 2, 'k'], [7, 1, 'k'], [9, 1, 'k']];
    let ck = '';
    for (const [v, n, c] of S) for (let i = 0; i < n; i++) {
      const [x, y] = slot(v, i, n);
      ck += `<div class="ck ${c} ${v === 16 && i === n - 1 ? 'sel' : ''}" style="left:${x * 100}%;top:${y * 100}%;z-index:${2 + i}"></div>`;
    }
    return `<section class="scr tablescr" id="s-nerd">
      <div class="ghead">${back('#menu')}<div class="t">${g.n}<small>${V.tableWord} · 3 oyuna qədər</small></div>${H.cur('50')}</div>
      <div class="opp">${H.slot(V.opp.name, V.opp.slot)}<div class="who">${V.opp.name}<small>Səv. 12 · 1 oyun</small></div></div>
      <div class="felt nfelt">
        <div class="nboard"><img src="${A}nerd_taxta.jpg" alt="Nərd taxtası">${ck}</div>
        <div class="dice"><div class="die v6"></div><div class="die v3"></div></div>
      </div>
      <div class="me">${H.slot('Sən', '', 'round')}<div class="nm">Sən<small>Ağ daşlar · 1 oyun</small></div><span class="turn">Sənin növbən · 0:21</span>
        <div class="tools"><button class="tap" data-act="chat">💬</button><button class="tap" data-go="#ayarlar">⚙</button></div></div>
    </section>`;
  }

  const LB = [['Elnur', 'Bakı', 4820], ['Səbinə', 'Sumqayıt', 4510], ['Rauf', 'Gəncə', 4390], ['Vüsal', 'Bakı', 4105], ['Aytən', 'Lənkəran', 3980],
    ['Kamran', 'Şəki', 3720], ['Nigar', 'Bakı', 3655], ['Tural', 'Mingəçevir', 3410], ['Ülviyyə', 'Quba', 3290], ['Orxan', 'Bakı', 3150]];
  function leadScr() {
    return `<section class="scr" id="s-liderler">${bar('Liderlər')}
      <div class="tabs"><button class="on" data-tab>Bu həftə</button><button data-tab>Bütün vaxt</button><button data-tab>Dostlar</button></div>
      <div class="scroll"><div class="list">
        ${LB.map(([n, c, p], i) => `<div class="row"><span class="rk">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span>${H.slot('', 'şəkil')}<div class="nm">${n}<small>${c}</small></div>${H.cur(String(p).replace(/\B(?=(\d{3})+$)/g, ' '))}</div>`).join('')}
        <div class="row mine"><span class="rk">23</span>${H.slot('', 'şəkil')}<div class="nm">Sən<small>Bakı</small></div>${H.cur('1 870')}</div>
      </div></div></section>`;
  }

  function shopScr() {
    const packs = [['100', '0,99 ₼'], ['500', '3,99 ₼'], ['1 500', '9,99 ₼'], ['+20', 'Reklama bax']];
    return `<section class="scr" id="s-magaza">${bar('Mağaza')}
      <div class="tabs"><button class="on" data-tab>${V.cur.name[0].toUpperCase() + V.cur.name.slice(1)}</button><button data-tab>Masalar</button><button data-tab>Daşlar</button></div>
      <div class="scroll">
        <div class="sec-t">${V.cur.name[0].toUpperCase() + V.cur.name.slice(1)} al</div>
        <div class="grid2">${packs.map(([a, p], i) => `<div class="card">${H.slot(V.cur.ic + ' ' + a, i === 3 ? 'pulsuz' : V.cur.slot)}<div class="pr">${a} ${V.cur.name}</div><button class="btn ${i === 3 ? 'sec' : ''} tap" data-toast="Nümunədir, alış yoxdur">${p}</button></div>`).join('')}</div>
        <div class="sec-t">Masalar</div>
        <div class="grid2">${V.tables.map((t, i) => `<div class="card">${H.slot(t, 'masa şəkli')}<div class="pr">${t}</div><button class="btn ${i ? '' : 'sec'} tap" data-toast="Nümunədir">${i ? V.cur.ic + ' ' + (i * 400) : 'Səndədir'}</button></div>`).join('')}</div>
        <div class="sec-t">Daşlar</div>
        <div class="grid2" style="padding-bottom:22px">
          <div class="card"><div class="slot" style="border-style:solid"><img src="${A}domino_bos_das.webp" style="height:76px"></div><div class="pr">Fil sümüyü domino</div><button class="btn sec tap">Səndədir</button></div>
          <div class="card"><div class="slot" style="border-style:solid"><div style="display:flex;gap:6px"><span class="ck w" style="position:static;width:46px;display:block"></span><span class="ck k" style="position:static;width:46px;display:block"></span></div></div><div class="pr">Sədəf nərd daşları</div><button class="btn sec tap">Səndədir</button></div>
        </div>
      </div></section>`;
  }

  function profScr() {
    const per = [['Nərd', 62], ['Domino 101', 48], ['Telefon', 17], ['Durak', 9], ['Okey', 5]];
    return `<section class="scr" id="s-profil">${bar('Profil')}
      <div class="scroll">
        <div style="display:flex;gap:14px;align-items:center;padding:4px 14px 14px">${H.slot('Sənin personajın', 'şəkil sonra', 'round" style="width:96px;height:96px')}
          <div><div style="font:var(--hfont);font-size:22px">Sən</div><div style="opacity:.8;font-size:14px">Səviyyə 7 · ${V.rank}</div>
          <div style="margin-top:6px">${H.cur()}</div></div></div>
        <div class="lvl"><i></i></div><div style="font-size:12px;opacity:.75;padding:4px 14px 12px">Növbəti səviyyəyə 380 xal qalıb</div>
        <div class="stat"><div><b>248</b><small>oyun</small></div><div><b>141</b><small>qələbə</small></div><div><b>9</b><small>ən uzun seriya</small></div></div>
        <div class="sec-t">Oyunlara görə qələbə</div>
        <div class="list">${per.map(([n, w]) => `<div class="row"><div class="nm">${n}</div><b>${w}</b></div>`).join('')}</div>
        <div class="list"><button class="btn sec tap" data-go="#ayarlar">⚙ Ayarlar</button></div>
      </div></section>`;
  }

  function setScr() {
    return `<section class="scr" id="s-ayarlar">${bar('Ayarlar')}
      <div class="scroll"><div class="list">
        <div class="sec-t" style="padding:4px 0 0">Masa səsi</div>
        <button class="opt tap" data-snd><div class="nm">Çayxana səsi<small>stəkan cingiltisi, zər səsi, söhbət uğultusu</small></div><span class="radio on"></span></button>
        <button class="opt tap" data-snd><div class="nm">Saz və muğam<small>arxada sakit saz</small></div><span class="radio"></span></button>
        <button class="opt tap" data-snd><div class="nm">Səssiz</div><span class="radio"></span></button>
        <div class="sec-t" style="padding:8px 0 0">Oyun</div>
        <button class="opt tap" data-sw><div class="nm">Titrəmə</div><span class="sw on"></span></button>
        <button class="opt tap" data-sw><div class="nm">Söhbət<small>hazır sözlər və emojilər</small></div><span class="sw on"></span></button>
        <button class="opt tap" data-sw><div class="nm">Gedişi təsdiqlə</div><span class="sw"></span></button>
      </div></div></section>`;
  }

  const PH = ['Salam əleyküm!', 'Əhsən!', 'Ay sağ ol', 'Bir də?', 'Tələsmə', 'Bu nə gediş idi!', 'Çay gətirin!', 'Yaxşı oyun idi'];
  const EM = ['😄', '👏', '🔥', '😅', '🙏', '☕', '😎'];
  const sheet = `<div class="shade" id="shade"></div><div class="sheet" id="chat"><h3>Masaya söz at</h3>
    <div class="phr">${PH.map(p => `<button class="tap" data-say="${p}">${p}</button>`).join('')}</div>
    <div class="emo">${EM.map(e => `<button class="tap" data-say="${e}">${e}</button>`).join('')}</div></div>
    <div class="toast" id="toast"></div>`;

  // ---- yönləndirmə ----
  function render() {
    const h = (location.hash || '#menu').slice(1).split('/');
    let html;
    switch (h[0]) {
      case 'otur': html = seatScr(h[1]); break;
      case 'domino': html = dominoScr(h[1]); break;
      case 'nerd': html = nerdScr(h[1]); break;
      case 'liderler': html = leadScr(); break;
      case 'magaza': html = shopScr(); break;
      case 'profil': html = profScr(); break;
      case 'ayarlar': html = setScr(); break;
      default: html = `<section class="scr menuscr" id="s-menu">${V.menu(H)}</section>`;
    }
    app.innerHTML = html + sheet;
    app.firstElementChild.classList.add('on');
    if (h[0] === 'otur') seatUpdate();
    if (V.after) V.after(h[0]);
  }

  function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 1800); }

  function seatUpdate() {
    const tb = $('.seattable'); if (!tb) return;
    const g = byId(tb.dataset.g);
    const n = 1 + tb.querySelectorAll('.chair.taken').length;
    const txt = { 1: ['Stul seç', 'Ən azı bir boş stula toxun'], 2: ['2 nəfər', 'Təkbətək'], 3: ['3 nəfər', 'Hərə özü üçün'], 4: ['4 nəfər', g.id === 'd101' ? '2x2 komanda: qarşındakı yoldaşındır' : 'Hərə özü üçün'] }[n];
    const ok = g.p.includes(n);
    $('#seatinfo').innerHTML = `<b>${txt[0]}</b>${ok || n === 1 ? txt[1] : `${g.n} ${g.p.join(', ')} nəfərlə oynanır`}`;
    $('[data-act="sit"]').style.opacity = ok ? 1 : .5;
  }

  app.addEventListener('click', e => {
    const t = e.target.closest('[data-go],[data-act],[data-seat],[data-say],[data-toast],[data-tab],[data-stake],[data-snd],[data-sw],[data-pick]');
    if (!t) return;
    if (t.dataset.go) { location.hash = t.dataset.go; return; }
    if (t.dataset.toast) return toast(t.dataset.toast);
    if (t.dataset.seat) {
      t.classList.toggle('taken');
      const on = t.classList.contains('taken');
      t.innerHTML = on ? `Rəqib<small>gözlənilir</small>` : (t.dataset.seat === 'top' ? '+ Otur<small>boş stul</small>' : '+<small>boş</small>');
      return seatUpdate();
    }
    if (t.hasAttribute('data-tab')) { t.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === t)); return; }
    if (t.hasAttribute('data-stake')) { t.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === t)); return; }
    if (t.hasAttribute('data-snd')) { app.querySelectorAll('[data-snd] .radio').forEach(r => r.classList.toggle('on', r.parentNode === t)); return; }
    if (t.hasAttribute('data-sw')) { t.querySelector('.sw').classList.toggle('on'); return; }
    if (t.dataset.pick && V.pick) return V.pick(t.dataset.pick, t);
    const a = t.dataset.act;
    if (a === 'sit') {
      const tb = $('.seattable'), g = byId(tb.dataset.g);
      const n = 1 + tb.querySelectorAll('.chair.taken').length;
      if (!g.p.includes(n)) return toast(n === 1 ? 'Əvvəl boş stula toxun' : `${g.n} ${g.p.join(', ')} nəfərlə oynanır`);
      if (!g.t) return toast(`${g.n} masası bu nümunədə yoxdur. Domino və Nərd masasına bax`);
      location.hash = `#${g.t}/${g.id}`; return;
    }
    if (a === 'chat') { $('#chat').classList.add('on'); $('#shade').classList.add('on'); return; }
    if (t.dataset.say) {
      $('#chat').classList.remove('on'); $('#shade').classList.remove('on');
      bubble(t.dataset.say, 'me');
      setTimeout(() => bubble(PH[1 + Math.floor(Math.random() * 3)], 'opp'), 1300);
    }
  });
  app.addEventListener('click', e => { if (e.target.id === 'shade') { $('#chat').classList.remove('on'); e.target.classList.remove('on'); } });

  function bubble(text, who) {
    const b = document.createElement('div'); b.className = 'bubble'; b.textContent = text;
    const ref = who === 'me' ? $('.me') : $('.opp .who');
    if (!ref) return;
    const r = ref.getBoundingClientRect(), ar = app.getBoundingClientRect();
    b.style.left = (r.left - ar.left + (who === 'me' ? 12 : r.width * 0.2)) + 'px';
    b.style.top = (who === 'me' ? r.top - ar.top - 44 : r.bottom - ar.top + 8) + 'px';
    app.appendChild(b); setTimeout(() => b.remove(), 2200);
  }

  window.addEventListener('hashchange', render);
  render();
})();
