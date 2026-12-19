window.V = {
  cur: { name: 'abbası', ic: '🪙', amt: '340', slot: 'köhnə abbası sikkəsinin şəkli' },
  opp: { name: 'Nizami', short: 'Nizami', slot: 'Rəqib: xalça üstündə bardaş qurub oturan gənc, mütəkkəyə söykənib' },
  tableWord: 'Xalça üstündə',
  rank: 'Xalçanın başında oturan',
  stakes: ['2', '10', '40'],
  tables: ['Qırmızı Qarabağ', 'Göy Quba', 'Şirvan', 'Təbriz'],
  menu: H => `
    <div class="xc-head">
      <div class="xc-orn"></div>
      <div class="xc-title">${H.name()}<small>masa oyunları</small></div>
      <div class="xc-meta"><span>● 1 240 nəfər oyundadır</span>${H.cur()}</div>
    </div>
    <nav class="xc-nav">
      <button class="on tap">Oyunlar</button>
      <button class="tap" data-go="#profil">Profil</button>
      <button class="tap" data-go="#magaza">Bazar</button>
      <button class="tap" data-go="#liderler">Liderlər</button>
      <button class="tap" data-go="#ayarlar">⚙</button>
    </nav>
    <div class="scroll">
      <div class="xc-list">
        ${H.G.map((g, i) => `<button class="xc-row xc-c${i % 3} tap" data-go="#otur/${g.id}">
          <span class="xc-med"><img src="${H.gimg(g)}" alt=""></span>
          <span class="xc-n">${g.n}<small>${g.sub} · ${g.p.length > 1 ? g.p[0] + '–' + g.p[g.p.length - 1] : g.p[0]} nəfər</small></span>
          <span class="xc-go">›</span></button>`).join('')}
      </div>
      <button class="xc-quick tap" data-go="#otur/nerd">Tez oyna<small>kim boşdursa, onunla</small></button>
    </div>`,
};
