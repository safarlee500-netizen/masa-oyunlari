(function () {
  let i = 0;
  const card = (H, g) => `<span class="nt-img"><img src="${H.gimg(g)}" alt=""></span>
      <b>${g.n}</b><small>${g.sub} · ${g.p.length > 1 ? g.p[0] + '–' + g.p[g.p.length - 1] : g.p[0]} nəfər</small>`;
  window.V = {
    cur: { name: 'jeton', ic: '🟡', amt: '3 100', slot: 'qızılı jeton şəkli' },
    opp: { name: 'Gecə Kamal', short: 'Kamal', slot: 'Rəqib: gödəkçəli kişi, arxada gecə Bakı işıqları, masanın o tayında' },
    tableWord: 'Gecə masası',
    rank: 'Gecə quşu',
    stakes: ['50', '250', '1000'],
    tables: ['Qızılı haşiyə', 'Neon xətt', 'Qara mərmər', 'Bulvar gecəsi'],
    menu: H => `
      <div class="nt-glow"></div>
      <div class="nt-top">
        <button class="nt-c tap" data-go="#profil">👤</button>
        <div class="nt-name">${H.name()}</div>
        ${H.cur()}
      </div>
      <div class="nt-live">🌙 Bu gecə <b>1 240</b> nəfər oyaqdır</div>
      <div class="nt-q">Bu gecə nə oynayırıq?</div>
      <div class="nt-stage">
        <button class="nt-arr tap" data-pick="-1">‹</button>
        <div class="nt-card" id="ntCard">${card(H, H.G[i])}</div>
        <button class="nt-arr tap" data-pick="1">›</button>
      </div>
      <div class="nt-dots">${H.G.map((g, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
      <button class="btn nt-sit tap" id="ntSit" data-go="#otur/${H.G[i].id}">Masaya otur</button>
      <div class="nt-corners">
        <button class="tap" data-go="#liderler">🏆<span>Liderlər</span></button>
        <button class="tap" data-go="#magaza">💎<span>Mağaza</span></button>
        <button class="tap" data-go="#ayarlar">⚙<span>Ayarlar</span></button>
      </div>`,
    pick: (d) => {
      const H = window.H;
      i = (i + Number(d) + H.G.length) % H.G.length;
      const c = document.getElementById('ntCard');
      c.classList.remove('swp'); void c.offsetWidth; c.classList.add('swp');
      c.innerHTML = card(H, H.G[i]);
      document.getElementById('ntSit').dataset.go = '#otur/' + H.G[i].id;
      document.querySelectorAll('.nt-dots i').forEach((e, k) => e.classList.toggle('on', k === i));
    },
  };
})();
