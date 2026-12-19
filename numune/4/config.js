window.V = {
  cur: { name: 'ulduz', ic: '⭐', amt: '2 400', slot: 'ulduz şəkli' },
  opp: { name: 'Leyla', short: 'Leyla', slot: 'Rəqib: sadə xətli gənc qız, masanın o tayında' },
  tableWord: 'Masa',
  rank: 'Usta',
  stakes: ['20', '100', '500'],
  tables: ['Qoz', 'Açıq palıd', 'Qara mərmər', 'Kətan'],
  menu: H => `
    <div class="md-top">
      <div><small>Salam,</small><b>Sən</b></div>
      <div class="md-r">${H.cur()}<button class="md-ic tap" data-go="#ayarlar">⚙</button></div>
    </div>
    <div class="scroll">
      <button class="md-hero tap" data-go="#nerd/nerd">
        <div class="md-ht"><small>Yarımçıq qalıb</small><b>Nərd · Leyla ilə</b><span>Hesab 1 : 0 · sənin növbən</span></div>
        <img src="${H.A}nerd_taxta.jpg" alt=""><span class="md-cont">Davam et →</span>
      </button>
      <div class="md-sec"><b>Oyunlar</b><small>${H.G.length} oyun</small></div>
      <div class="md-games">
        ${H.G.map(g => `<button class="md-g tap" data-go="#otur/${g.id}"><span><img src="${H.gimg(g)}" alt=""></span><b>${g.n}</b><small>${g.p.length > 1 ? g.p[0] + '–' + g.p[g.p.length - 1] : g.p[0]} nəfər</small></button>`).join('')}
      </div>
      <div class="md-sec"><b>Bu gün</b><small>● 1 240 nəfər onlayn</small></div>
      <div class="md-today">
        <div><b>5</b><small>qələbə seriyası</small></div>
        <div><b>3/5</b><small>günün tapşırığı</small></div>
        <div><b>#23</b><small>həftənin yeri</small></div>
      </div>
      <div style="height:20px"></div>
    </div>
    <nav class="md-nav">
      <button class="on tap"><i>⌂</i>Ana</button>
      <button class="tap" data-go="#liderler"><i>↑</i>Liderlər</button>
      <button class="tap" data-go="#magaza"><i>◇</i>Mağaza</button>
      <button class="tap" data-go="#profil"><i>○</i>Profil</button>
    </nav>`,
};
