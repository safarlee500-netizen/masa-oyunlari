window.V = {
  cur: { name: 'nabat', ic: '🍬', amt: '1 250', slot: 'nabat şəkli' },
  opp: { name: 'Əli dayı', short: 'Əli', slot: 'Rəqib: kepkalı, bığlı çayxana dayısı, masanın o tayında oturur' },
  tableWord: 'Çayxana masası',
  rank: 'Çayxana ağsaqqalı',
  stakes: ['10', '50', '200'],
  tables: ['Qoz masa', 'Sədəfli masa', 'Mis məcməyi', 'Yaşıl mahud'],
  menu: H => `
    <div class="ch-bg"></div>
    <div class="ch-top">
      <div class="ch-sign">${H.name()}<small>çayxana</small></div>
      ${H.cur()}
    </div>
    <div class="ch-live"><span></span>İndi çayxanada <b>1 240</b> nəfər oynayır</div>
    <div class="scroll ch-scroll">
      <div class="ch-board">
        <div class="ch-bh">Bu gün nə oynayaq?</div>
        ${H.G.map(g => `<button class="ch-item tap" data-go="#otur/${g.id}">
          <img src="${H.gimg(g)}" alt=""><span class="ch-n">${g.n}<small>${g.sub}</small></span>
          <span class="ch-dots"></span><span class="ch-p">${g.p.length > 1 ? g.p[0] + '–' + g.p[g.p.length - 1] : g.p[0]} nəfər</span></button>`).join('')}
      </div>
      <button class="ch-quick tap" data-go="#otur/nerd"><span>☕</span>Tez oyun<small>Boş stulu tap, otur</small></button>
    </div>
    <nav class="ch-nav">
      <button class="tap" data-go="#profil"><i>👤</i>Profil</button>
      <button class="tap" data-go="#magaza"><i>🛒</i>Bazar</button>
      <button class="tap" data-go="#liderler"><i>🏆</i>Liderlər</button>
      <button class="tap" data-go="#ayarlar"><i>⚙</i>Ayarlar</button>
    </nav>`,
};
