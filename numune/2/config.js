window.V = {
  cur: { name: 'fındıq', ic: '🌰', amt: '860', slot: 'fındıq şəkli' },
  opp: { name: 'Qonşu Rəna', short: 'Rəna', slot: 'Rəqib: həyətdəki qonşu xanım, daş masanın o tayında' },
  tableWord: 'Həyətdəki daş masa',
  rank: 'Həyətin sözü keçən qonşusu',
  stakes: ['5', '25', '100'],
  tables: ['Daş masa', 'Tənək altı', 'Eyvan masası', 'Bulaq başı'],
  menu: H => `
    <div class="hy-top">
      <div><div class="hy-hi">Sabahın xeyir, qonşu!</div>${H.name()}</div>
      ${H.cur()}
    </div>
    <div class="scroll">
      <div class="hy-hero">
        ${H.slot('Həyət şəkli', 'tənək kölgəsi, daş masa, köhnə Bakı eyvanı')}
        <div class="hy-heroin"><span>🍇 Həyətdə <b>1 240</b> qonşu var</span>
          <button class="btn tap" data-go="#otur/d101">Masaya çıx</button></div>
      </div>
      <div class="hy-t">Hansı qapını döyək?</div>
      <div class="hy-doors">
        ${H.G.map(g => `<button class="hy-door tap" data-go="#otur/${g.id}">
          <span class="hy-win"><img src="${H.gimg(g)}" alt=""></span>
          <b>${g.n}</b><small>${g.p.length > 1 ? g.p[0] + '–' + g.p[g.p.length - 1] : g.p[0]} nəfər</small></button>`).join('')}
        <button class="hy-door hy-more tap" data-toast="Yeni oyunlar sonra gələcək"><span class="hy-win">＋</span><b>Tezliklə</b><small>yeni oyun</small></button>
      </div>
      <div style="height:96px"></div>
    </div>
    <nav class="hy-nav">
      <button class="tap" data-go="#profil">👤<span>Mən</span></button>
      <button class="tap" data-go="#magaza">🧺<span>Səbət</span></button>
      <button class="tap" data-go="#liderler">🏆<span>Liderlər</span></button>
      <button class="tap" data-go="#ayarlar">⚙<span>Ayarlar</span></button>
    </nav>`,
};
