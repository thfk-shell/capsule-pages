/* 홈: 오늘의 뽑기 → 가사 카드 */
(function () {
  const App = window.App;
  const { esc, icon } = App;

  function gachaSVG() {
    const caps = [];
    const cols = App.members.map((m) => m.color);
    const pos = [[70, 70], [100, 58], [130, 72], [60, 100], [92, 92], [124, 100], [148, 92], [78, 122], [110, 124], [138, 120]];
    pos.forEach(([x, y], i) => {
      const c = cols[i % cols.length];
      caps.push(`<g class="cap" style="--d:${i * 0.07}s" transform="translate(${x} ${y})"><circle r="13" fill="#fff" stroke="#2A2142" stroke-width="2.5"/><path d="M-13 0a13 13 0 0 1 26 0z" fill="${c}" stroke="#2A2142" stroke-width="2.5"/></g>`);
    });
    return `<svg class="gacha-svg" viewBox="0 0 200 250" aria-hidden="true">
      <rect x="40" y="140" width="120" height="96" rx="12" fill="var(--accent)" stroke="#2A2142" stroke-width="4"/>
      <rect x="40" y="140" width="120" height="30" rx="12" fill="#fff" opacity=".35"/>
      <g class="dome"><circle cx="100" cy="92" r="66" fill="#fff" fill-opacity=".55" stroke="#2A2142" stroke-width="4"/>${caps.join('')}
      <path d="M62 60a50 50 0 0 1 36-22" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round"/></g>
      <rect x="52" y="182" width="40" height="34" rx="6" fill="#2A2142"/>
      <g class="knob" style="transform-origin:128px 198px"><circle cx="128" cy="198" r="18" fill="#fff" stroke="#2A2142" stroke-width="4"/><rect x="124" y="184" width="8" height="28" rx="3" fill="#2A2142"/></g>
      <g class="drop"><circle cx="72" cy="199" r="12" fill="#fff" stroke="#2A2142" stroke-width="2.5"/><path d="M60 199a12 12 0 0 1 24 0z" fill="var(--accent)" stroke="#2A2142" stroke-width="2.5"/></g>
    </svg>`;
  }

  function noticeHTML() {
    const S = App.S, t = App.today();
    if (!App.storageOk)
      return `<div class="notice warn"><b>기록을 저장할 수 없는 상태예요.</b> 사생활 보호 모드라면 일반 창에서 열어 주세요.</div>`;
    const draws = Object.keys(S.draws).length;
    const sinceBackup = S.lastBackup ? App.diffDays(S.lastBackup, t) : 999;
    const hiddenFor = S.noticeHidden ? App.diffDays(S.noticeHidden, t) : 999;
    const first = !S.noticeHidden;
    const remind = draws >= 3 && sinceBackup > 14 && hiddenFor > 7;
    if (!first && !remind) return '';
    const msg = first
      ? '뽑은 가사와 기록은 <b>이 폰의 브라우저에만</b> 저장돼요. 브라우저 기록을 지우거나 폰을 바꾸면 사라지니, 가끔 백업해 주세요.'
      : `마지막 백업 후 ${S.lastBackup ? sinceBackup + '일' : '한 번도'} 지났어요. 모은 가사가 ${App.collectedCount()}줄이에요. 백업해 둘까요?`;
    return `<div class="notice"><p>${msg}</p><div class="notice-act">
      <button class="btn sm" data-act="backup">백업하기</button><button class="btn sm ghost" data-act="hide-notice">닫기</button></div></div>`;
  }

  function specialHTML() {
    const ev = App.eventsOn(App.today()).filter((e) => e.kind !== 'custom' && e.kind !== 'schedule');
    if (!ev.length) return '';
    const b = ev.find((e) => e.kind === 'bday');
    const extra = b ? ` 오늘 뽑기는 ${esc(b.member.name)} 파트에서 나와요.` : '';
    return `<div class="special" style="--c:${b ? b.member.color : 'var(--accent)'}">${icon('star')}<p><b>오늘은 ${esc(ev.map((e) => e.label).join(', '))}!</b>${extra}</p></div>`;
  }

  let feedMax = 5;
  function feedHTML(t) {
    const days = Object.keys(App.S.draws).filter((d) => d < t && App.lineMap[App.S.draws[d].id]).sort().reverse();
    if (!days.length) return '';
    const items = days.slice(0, feedMax).map((day, i) => {
      const d = App.S.draws[day], l = App.lineMap[d.id];
      const ago = App.diffDays(day, t);
      return `<li style="--i:${i};--al:${l.song.album.color}"><button class="noti" data-line="${l.id}">
        <span class="noti-ico">${icon('star')}</span>
        <span class="noti-main"><span class="noti-head"><b>오늘의 한 줄</b><small>${ago === 1 ? '어제' : ago + '일 전'} · ${App.dot(day).slice(5)} (${App.weekday(day)})</small></span>
        <span class="noti-text">${esc(l.text)}</span><small class="noti-song">${esc(l.song.title)}${d.isNew ? '' : ` · ${d.round}회차`}</small></span>
      </button></li>`;
    }).join('');
    return `<section class="feed"><h3 class="sec-h"><span>${icon('bell')} 지난 한 줄</span><small>${days.length}개</small></h3>
      <ul class="noti-list">${items}</ul>
      ${days.length > feedMax ? `<button class="btn ghost sm more" data-act="more">더 보기 (${days.length - feedMax}개 남음)</button>` : ''}</section>`;
  }

  App.lyricCardHTML = (l, d, opts = {}) => {
    const s = l.song, al = s.album;
    const names = App.partNames(l.parts);
    const colors = App.partColors(l.parts);
    const badge = d ? (d.isNew ? '<span class="badge new">NEW</span>' : `<span class="badge">${d.round}회차</span>`) : '';
    const fav = !!App.S.scrap[l.id];
    const tier = App.S.tiers[l.id];
    return `<article class="win lyric-card ${opts.reveal ? 'reveal' : ''}" style="--al:${al.color}">
      <div class="titlebar"><span>today_lyric.txt</span><span class="tb-btns"><i></i><i></i><i></i></span></div>
      <div class="lc-body">
        <div class="lc-top">${badge}<span class="dexno">${App.dexNo(l)}</span>${tier ? `<span class="tier-tag t-${tier}">${tier}</span>` : ''}</div>
        <p class="lyric">${esc(l.text)}</p>
        ${names.length ? `<div class="parts">${names.map((n, i) => `<span class="part" style="--c:${colors[i] || colors[0]}">${esc(n)}</span>`).join('')}</div>` : ''}
        <div class="lc-meta"><b>${esc(s.title)}</b><span>${esc(al.title)} · ${esc(al.type)} · ${App.dot(al.release)}</span></div>
      </div>
      <div class="lc-actions">
        <button class="act" data-act="listen" data-song="${s.id}">${icon('music')}<span>들으러 가기</span></button>
        <button class="act" data-act="card" data-line="${l.id}">${icon('share')}<span>공유 카드</span></button>
        <button class="act ${fav ? 'on' : ''}" data-act="scrap" data-line="${l.id}">${icon('heart')}<span>스크랩</span></button>
        <button class="act" data-act="tier" data-line="${l.id}">${icon('trophy')}<span>티어</span></button>
      </div>
    </article>`;
  };

  App.bindCardActions = (root, rerender, day) => {
    root.querySelectorAll('[data-act]').forEach((b) => {
      const act = b.dataset.act;
      if (act === 'listen') b.onclick = () => App.openSong(b.dataset.song);
      if (act === 'card') b.onclick = () => App.openShare(b.dataset.line, day);
      if (act === 'scrap') b.onclick = () => { App.toggleScrap(b.dataset.line); rerender(); };
      if (act === 'tier') b.onclick = () => App.openLine(b.dataset.line, rerender);
    });
  };

  App.views.home = {
    render(el) {
      const S = App.S, t = App.today();
      const d = S.draws[t] && App.lineMap[S.draws[t].id] ? S.draws[t] : null;
      const up = App.upcoming(1)[0];
      const total = App.lines.length;
      const reveal = App.justDrawn;
      App.justDrawn = false;

      const main = d
        ? App.lyricCardHTML(App.lineMap[d.id], d, { reveal })
        : !total
        ? `<section class="win gacha empty-lyrics">
            <div class="titlebar"><span>lucky_draw.exe</span><span class="tb-btns"><i></i><i></i><i></i></span></div>
            <div class="gacha-body">
              ${gachaSVG()}
              <p class="gacha-txt">캡슐을 채우는 중이에요</p>
              <p class="hint">아직 가사가 들어가지 않았어요. <b>설정 → 고급 → 가사 넣기</b>에서 붙여 넣어 주세요. 그날부터 뽑을 수 있어요.</p>
            </div>
          </section>`
        : `<section class="win gacha">
            <div class="titlebar"><span>lucky_draw.exe</span><span class="tb-btns"><i></i><i></i><i></i></span></div>
            <div class="gacha-body">
              ${gachaSVG()}
              <p class="gacha-txt">오늘의 한 줄이 캡슐 안에서 기다리고 있어요</p>
              <button class="btn big" data-act="draw">${icon('star')} 오늘의 한 줄 뽑기</button>
              <p class="hint">하루에 한 번만 뽑을 수 있어요. 뽑은 날만 캘린더에 남아요.</p>
            </div>
          </section>`;

      el.innerHTML = `
        ${noticeHTML()}
        ${specialHTML()}
        <div class="date-line"><span>${App.dot(t)} (${App.weekday(t)})</span>${S.dayOffset ? '<span class="test-tag">테스트 날짜</span>' : ''}</div>
        ${main}
        <div class="stats">
          <button class="stat" data-go="calendar"><small>연속 출석</small><b>${App.streak()}<i>일</i></b></button>
          <button class="stat" data-go="dex"><small>가사 도감</small><b>${App.collectedCount()}<i>/${total}</i></b></button>
          <button class="stat" data-go="calendar"><small>${up ? esc(up.label) : '다가오는 날'}</small><b>${up ? App.dday(up.days, up.ongoing) : '-'}</b></button>
        </div>
        ${feedHTML(t)}`;

      el.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => App.go(b.dataset.go)));
      el.querySelectorAll('.noti[data-line]').forEach((b) => (b.onclick = () => App.openLine(b.dataset.line, () => this.render(el))));
      const more = el.querySelector('[data-act=more]');
      if (more) more.onclick = () => { feedMax += 10; this.render(el); };
      const hide = el.querySelector('[data-act=hide-notice]');
      if (hide) hide.onclick = () => { S.noticeHidden = t; App.save(); this.render(el); };
      const bk = el.querySelector('[data-act=backup]');
      if (bk) bk.onclick = () => App.openSettings('backup');

      const btn = el.querySelector('[data-act=draw]');
      if (btn) {
        btn.onclick = () => {
          if (btn.disabled) return;
          btn.disabled = true;
          const g = el.querySelector('.gacha');
          g.classList.add('spinning');
          App.vibrate([10, 40, 10, 40, 20]);
          setTimeout(() => {
            const r = App.draw();
            if (!r) { this.render(el); return; }
            App.justDrawn = true;
            if (r.roundUp) App.toast(`도감 완성! 이제 ${App.S.round}회차가 시작돼요`);
            else if (r.isNew) App.toast('새 가사를 도감에 등록했어요');
            this.render(el);
          }, 1300);
        };
      }
      App.bindCardActions(el, () => this.render(el), t);
    },
  };
})();
