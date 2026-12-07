/* 도감: 가사 도감(회차) · 스크랩북 · 내 티어표 */
(function () {
  const App = window.App;
  const { esc, icon } = App;
  const TIERS = ['S', 'A', 'B', 'C', 'D'];
  let tab = 'dex';

  App.toggleScrap = (id) => {
    if (App.S.scrap[id]) { delete App.S.scrap[id]; App.toast('스크랩에서 뺐어요'); }
    else { App.S.scrap[id] = App.today(); App.toast('스크랩북에 붙였어요'); }
    App.save();
  };
  App.setTier = (id, t) => {
    if (!t || App.S.tiers[id] === t) delete App.S.tiers[id];
    else App.S.tiers[id] = t;
    App.save();
  };

  const masked = (txt) => txt.replace(/\S/g, '▒');

  /* 가사 한 줄 상세 */
  App.openLine = (id, after) => {
    const l = App.lineMap[id];
    if (!l || !App.isCollected(id)) return;
    const c = App.S.collected[id];
    const s = l.song;
    const names = App.partNames(l.parts), colors = App.partColors(l.parts);
    const draw = (body) => {
      const tier = App.S.tiers[id];
      const fav = !!App.S.scrap[id];
      body.innerHTML = `
        <div class="line-detail" style="--al:${s.album.color}">
          <p class="lyric">${esc(l.text)}</p>
          ${names.length ? `<div class="parts">${names.map((n, i) => `<span class="part" style="--c:${colors[i] || colors[0]}">${esc(n)}</span>`).join('')}</div>` : ''}
          <p class="ld-meta"><b>${esc(s.title)}</b> · ${esc(s.album.title)}</p>
          <p class="ld-rounds">처음 만난 날 ${App.dot(c.first)} ${c.rounds.map((r) => `<span class="badge">${r}회차</span>`).join('')}</p>
        </div>
        <h3 class="sec-h">내 티어 <small>다시 누르면 해제</small></h3>
        <div class="tier-pick">${TIERS.map((t) => `<button class="tp t-${t} ${tier === t ? 'on' : ''}" data-t="${t}" aria-pressed="${tier === t}">${t}</button>`).join('')}</div>
        <div class="row3">
          <button class="btn ${fav ? '' : 'ghost'}" data-act="fav">${icon('heart')} ${fav ? '스크랩됨' : '스크랩'}</button>
          <button class="btn ghost" data-act="card">${icon('share')} 공유 카드</button>
          <button class="btn ghost" data-act="listen">${icon('music')} 들으러</button>
        </div>`;
      body.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { App.setTier(id, b.dataset.t); draw(body); after && after(); }));
      body.querySelector('[data-act=fav]').onclick = () => { App.toggleScrap(id); draw(body); after && after(); };
      body.querySelector('[data-act=card]').onclick = () => {
        const day = Object.keys(App.S.draws).filter((d) => App.S.draws[d].id === id).sort().pop() || App.today();
        App.openShare(id, day);
      };
      body.querySelector('[data-act=listen]').onclick = () => App.openSong(s.id);
    };
    App.sheet(`${App.dexNo(l)}.txt`, '', { onMount: ({ el }) => draw(el) });
  };

  function dexTab() {
    let html = '';
    App.albums.forEach((al) => {
      const all = al.songs.flatMap((s) => s.lines);
      const got = all.filter((l) => App.isCollected(l.id)).length;
      html += `<section class="dex-album" style="--al:${al.color}">
        <header><div class="mini-cover">${App.cover(al.songs[0], { album: true })}</div>
          <div><b>${esc(al.title)}</b><small>${esc(al.type)} · ${got}/${all.length}</small>
          <div class="bar"><i style="width:${(got / Math.max(all.length, 1)) * 100}%"></i></div></div></header>`;
      al.songs.forEach((s) => {
        const sg = s.lines.filter((l) => App.isCollected(l.id)).length;
        if (!s.lines.length) { html += `<h4 class="dex-song pending"><span>${esc(s.title)}</span><small>가사 준비 중</small></h4>`; return; }
        html += `<h4 class="dex-song"><span>${esc(s.title)}</span><small>${sg}/${s.lines.length}</small></h4><ul class="dex-list">`;
        s.lines.forEach((l) => {
          const c = App.S.collected[l.id];
          const got = App.isCollected(l.id);
          const rounds = got ? c.rounds.length : 0;
          html += got
            ? `<li><button class="dex-row" data-line="${l.id}"><span class="dexno">${App.dexNo(l)}</span><span class="t">${esc(l.text)}</span>
                <span class="marks">${App.S.scrap[l.id] ? `<i class="m-fav">${icon('heart')}</i>` : ''}${App.S.tiers[l.id] ? `<i class="tier-tag t-${App.S.tiers[l.id]}">${App.S.tiers[l.id]}</i>` : ''}${rounds > 1 ? `<i class="m-round">×${rounds}</i>` : ''}</span></button></li>`
            : `<li><div class="dex-row unknown"><span class="dexno">${App.dexNo(l)}</span><span class="t">${masked(l.text)}</span></div></li>`;
        });
        html += '</ul>';
      });
      html += '</section>';
    });
    return html;
  }

  function scrapTab() {
    const ids = Object.keys(App.S.scrap).filter((id) => App.lineMap[id]).sort((a, b) => (App.S.scrap[b] > App.S.scrap[a] ? 1 : -1));
    if (!ids.length) return `<div class="empty-state">${icon('heart')}<p>아직 스크랩한 가사가 없어요.<br>마음에 드는 가사에서 <b>스크랩</b>을 눌러 오려 붙여 보세요.</p></div>`;
    return `<div class="scrapbook">${ids.map((id, i) => {
      const l = App.lineMap[id];
      return `<button class="clip" data-line="${id}" style="--rot:${(i % 3 - 1) * 1.6}deg;--al:${l.song.album.color}">
        <span class="tape"></span>
        <span class="clip-date">${App.dot(App.S.scrap[id])} 스크랩</span>
        <b>${esc(l.text)}</b>
        <small>— ${esc(l.song.title)}</small></button>`;
    }).join('')}</div>`;
  }

  function tierTab() {
    const collected = App.lines.filter((l) => App.isCollected(l.id));
    if (!collected.length) return `<div class="empty-state">${icon('trophy')}<p>가사를 뽑으면 여기서 나만의 티어표를 만들 수 있어요.</p></div>`;
    const rows = TIERS.map((t) => {
      const items = collected.filter((l) => App.S.tiers[l.id] === t);
      return `<div class="tier-row"><span class="tier-label t-${t}">${t}</span><div class="tier-items">${
        items.length ? items.map((l) => `<button class="tier-chip" data-line="${l.id}" style="--al:${l.song.album.color}">${esc(l.text)}</button>`).join('') : '<span class="muted sm">비어 있음</span>'
      }</div></div>`;
    }).join('');
    const rest = collected.filter((l) => !App.S.tiers[l.id]);
    return `<div class="tier-board win"><div class="titlebar"><span>my_tier_list.xls</span></div>${rows}</div>
      ${rest.length ? `<h3 class="sec-h">아직 티어를 안 정한 가사 <small>${rest.length}줄</small></h3>
      <ul class="tier-todo">${rest.map((l) => `<li><span class="t">${esc(l.text)}</span><span class="tp-row">${TIERS.map((t) => `<button class="tp sm t-${t}" data-quick="${l.id}" data-t="${t}" aria-label="${t} 티어">${t}</button>`).join('')}</span></li>`).join('')}</ul>` : '<p class="hint center">모은 가사의 티어를 모두 정했어요.</p>'}`;
  }

  App.views.dex = {
    render(el) {
      const total = App.lines.length;
      const got = App.collectedCount();
      const rc = App.roundCount();
      el.innerHTML = `
        <section class="dex-head win">
          <div class="titlebar"><span>lyric_dex.exe</span><span class="tb-btns"><i></i><i></i><i></i></span></div>
          <div class="dh-body">
            <div class="dh-num"><b>${got}</b><span>/ ${total}줄</span></div>
            <div class="bar big"><i style="width:${(got / Math.max(total, 1)) * 100}%"></i></div>
            <p class="muted">지금 <b>${App.S.round}회차</b> · 이번 회차 ${rc}/${total}. 한 번 나온 가사는 회차가 끝날 때까지 다시 안 나와요.</p>
          </div>
        </section>
        <div class="tabs" role="tablist">
          ${[['dex', '도감'], ['scrap', '스크랩북'], ['tier', '티어표']].map(([k, v]) => `<button role="tab" class="tab ${tab === k ? 'on' : ''}" data-tab="${k}" aria-selected="${tab === k}">${v}</button>`).join('')}
        </div>
        <div class="tab-body">${tab === 'dex' ? dexTab() : tab === 'scrap' ? scrapTab() : tierTab()}</div>`;
      const rerender = () => this.render(el);
      el.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; rerender(); }));
      el.querySelectorAll('[data-line]').forEach((b) => (b.onclick = () => App.openLine(b.dataset.line, rerender)));
      el.querySelectorAll('[data-quick]').forEach((b) => (b.onclick = () => { App.setTier(b.dataset.quick, b.dataset.t); rerender(); }));
    },
  };
})();
