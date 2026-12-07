/* 플레이어: 커버플로우 + 클릭휠 MP3, 곡 상세(영상·가사·링크) */
(function () {
  const App = window.App;
  const { esc, icon } = App;
  let cur = 0;
  let menuOpen = false, menuIdx = 0;
  let marqueeTimer = null;
  let root = null;

  const menuItems = () => [
    ...App.albums.map((al) => ({ label: al.title, sub: `${al.type} · ${al.songs.length}곡`, act: () => go(al.songs[0].index) })),
    { label: '셔플', sub: '아무 곡이나', act: () => go(Math.floor(Math.random() * App.songs.length)) },
  ];

  function layout() {
    if (!root) return;
    const items = root.querySelectorAll('.cf-item');
    const stage = root.querySelector('.cf-stage');
    const size = Math.min(stage.clientWidth * 0.5, 210);
    stage.style.setProperty('--size', size + 'px');
    items.forEach((it, i) => {
      const d = i - cur, a = Math.abs(d), sg = Math.sign(d);
      const tx = d === 0 ? 0 : sg * (size * 0.7 + (a - 1) * size * 0.26);
      const rot = d === 0 ? 0 : -sg * 60;
      const z = d === 0 ? 40 : -60 - a * 30;
      it.style.transform = `translateX(calc(-50% + ${tx}px)) translateZ(${z}px) rotateY(${rot}deg)`;
      it.style.zIndex = 50 - a;
      it.style.opacity = a > 2 ? 0 : 1;
      it.style.pointerEvents = a > 2 ? 'none' : '';
      it.classList.toggle('cur', d === 0);
      it.setAttribute('aria-hidden', a > 2 ? 'true' : 'false');
    });
    const s = App.songs[cur];
    root.querySelector('.lcd-sub').innerHTML =
      `<span>${String(cur + 1).padStart(2, '0')} / ${String(App.songs.length).padStart(2, '0')}</span><span>${s.titleTrack ? '타이틀곡' : `TRACK ${String(s.no).padStart(2, '0')}`}</span>`;
    setMarquee(false);
  }

  function setMarquee(lyric) {
    if (!root) return;
    const s = App.songs[cur];
    const el = root.querySelector('.marquee span');
    const txt = lyric && s.lines.length ? `“${App.pick(s.lines).text}”` : `${s.title}  —  ${s.album.title}`;
    el.classList.toggle('as-lyric', !!lyric);
    el.classList.remove('glitch'); void el.offsetWidth; el.classList.add('glitch');
    el.textContent = txt;
  }

  function go(i) {
    const n = App.songs.length;
    cur = ((i % n) + n) % n;
    App.vibrate(6);
    layout();
  }
  const step = (dir) => {
    if (menuOpen) { const n = menuItems().length; menuIdx = (menuIdx + dir + n) % n; renderMenu(); App.vibrate(5); }
    else go(cur + dir);
  };

  function renderMenu() {
    const m = root.querySelector('.lcd-menu');
    m.hidden = !menuOpen;
    if (!menuOpen) return;
    m.innerHTML = `<div class="menu-head">MENU</div>` + menuItems()
      .map((it, i) => `<button class="menu-item ${i === menuIdx ? 'on' : ''}" data-i="${i}"><b>${esc(it.label)}</b><small>${esc(it.sub)}</small></button>`).join('');
    m.querySelectorAll('.menu-item').forEach((b) => (b.onclick = () => { menuIdx = +b.dataset.i; select(); }));
  }
  function toggleMenu() { menuOpen = !menuOpen; renderMenu(); App.vibrate(10); }
  function select() {
    if (menuOpen) { const it = menuItems()[menuIdx]; menuOpen = false; renderMenu(); it.act(); }
    else App.openSong(App.songs[cur].id);
  }

  function bindWheel(wheel) {
    const center = () => { const r = wheel.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    const angle = (e) => { const [cx, cy] = center(); return (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI; };
    let drag = false, last = 0, acc = 0, moved = 0, startAng = 0;
    wheel.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.wheel-center')) return;
      drag = true; last = startAng = angle(e); acc = 0; moved = 0;
      try { wheel.setPointerCapture(e.pointerId); } catch (_) {}
    });
    wheel.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const a = angle(e);
      let da = a - last;
      if (da > 180) da -= 360;
      if (da < -180) da += 360;
      last = a; acc += da; moved += Math.abs(da);
      while (acc >= 28) { acc -= 28; step(1); }
      while (acc <= -28) { acc += 28; step(-1); }
    });
    const end = () => {
      if (!drag) return;
      drag = false;
      if (moved > 10) return;
      const a = startAng;
      if (a > -135 && a < -45) toggleMenu();
      else if (a >= -45 && a <= 45) step(1);
      else if (a > 45 && a < 135) select();
      else step(-1);
    };
    wheel.addEventListener('pointerup', end);
    wheel.addEventListener('pointercancel', () => (drag = false));
    wheel.querySelector('.wheel-center').onclick = select;
  }

  function bindStage(stage) {
    let x0 = null, moved = false;
    // 커버에 포커스가 가면 브라우저가 무대를 옆으로 스크롤해 버려서 항상 제자리로
    stage.addEventListener('scroll', () => { stage.scrollLeft = 0; stage.scrollTop = 0; });
    stage.addEventListener('pointerdown', (e) => { x0 = e.clientX; moved = false; });
    stage.addEventListener('pointermove', (e) => { if (x0 !== null && Math.abs(e.clientX - x0) > 12) moved = true; });
    stage.addEventListener('pointerup', (e) => {
      if (x0 === null) return;
      const dx = e.clientX - x0; x0 = null;
      if (Math.abs(dx) > 36) { step(dx < 0 ? 1 : -1); return; }
      const it = e.target.closest('.cf-item');
      if (!it || moved) return;
      const i = +it.dataset.i;
      if (i === cur) App.openSong(App.songs[i].id); else go(i);
    });
  }

  App.views.player = {
    render(el) {
      root = el;
      menuOpen = false;
      el.innerHTML = `
        <div class="mp3">
          <div class="mp3-screen">
            <div class="lcd-top"><span>${icon('music')} ${esc(App.G.group.name)}</span><span class="batt"><i></i><i></i><i></i></span></div>
            <div class="cf-stage" role="listbox" aria-label="곡 목록">
              ${App.songs.map((s, i) => `<button class="cf-item" data-i="${i}" tabindex="-1" aria-label="${esc(s.title)}">${App.cover(s)}</button>`).join('')}
            </div>
            <div class="marquee" aria-live="polite"><span></span></div>
            <div class="lcd-sub"></div>
            <div class="lcd-menu" hidden></div>
          </div>
          <div class="wheel" aria-label="클릭휠: 돌리면 곡 이동">
            <span class="wl top">MENU</span>
            <span class="wl right">${icon('next')}</span>
            <span class="wl bottom">${icon('play')}${icon('pause')}</span>
            <span class="wl left">${icon('prev')}</span>
            <button class="wheel-center" aria-label="선택"></button>
          </div>
          <p class="hint center">휠을 손가락으로 빙글 돌리거나 커버를 옆으로 밀어 보세요. 가운데를 누르면 곡이 열려요.</p>
        </div>`;
      bindWheel(el.querySelector('.wheel'));
      bindStage(el.querySelector('.cf-stage'));
      requestAnimationFrame(layout);
      clearInterval(marqueeTimer);
      let flip = false;
      marqueeTimer = setInterval(() => {
        if (App.current !== 'player' || document.hidden) return;
        flip = !flip;
        setMarquee(flip);
      }, 4500);
    },
    key(e) {
      if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'Enter') select();
    },
    layout,
  };

  /* ── 곡 상세 ── */
  App.openSong = (id) => {
    const s = App.songMap[id];
    if (!s) return;
    cur = s.index;
    if (App.current === 'player') layout();
    const al = s.album;
    const yt = App.youtubeId(s.youtube);
    const ytL = App.youtubeLink(s), lyrL = App.lyricsLink(s);
    const video = yt
      ? `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${yt}?playsinline=1" title="${esc(s.title)} 영상" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>`
      : `<div class="video empty">${icon('tv')}<p>아직 연결된 영상이 없어요.<br><small>아래 버튼을 누르면 유튜브·멜론에서 이 곡을 찾아 줘요.</small></p></div>`;
    const lyr = s.display.map((l) => {
      const colors = App.partColors(l.parts);
      const got = App.isCollected(l.id);
      return `<li class="${got ? 'got' : ''}" ${got ? `data-line="${l.id}"` : ''}>
        <span class="dots">${colors.slice(0, 4).map((c) => `<i style="background:${c}"></i>`).join('')}</span>
        <span class="t">${esc(l.text)}</span>${got ? `<span class="stamp">${icon('star')}</span>` : ''}</li>`;
    }).join('');
    App.sheet(s.title, `
      <div class="song-hero">
        <div class="song-cover">${App.cover(s)}</div>
        <div class="song-info">
          <div class="chips">${s.titleTrack ? '<span class="badge new">타이틀곡</span>' : ''}<span class="badge">${s.mv ? '뮤직비디오' : '음원'}</span></div>
          <h2>${esc(s.title)}</h2>
          <p>${esc(al.title)} · ${esc(al.type)}</p>
          <p class="muted">${App.dot(al.release)} 발매 · TRACK ${String(s.no).padStart(2, '0')}</p>
        </div>
      </div>
      ${video}
      <div class="links">
        <a class="btn yt" href="${esc(ytL.url)}" target="_blank" rel="noopener">${icon('play')} 유튜브${ytL.search ? ' 검색' : ''}</a>
        <a class="btn melon" href="${esc(lyrL.url)}" target="_blank" rel="noopener">${icon('book')} 가사 ${lyrL.search ? '찾기' : '보기'}</a>
      </div>
      <div class="song-tools">
        <label class="file-btn btn ghost sm">앨범 커버 바꾸기<input type="file" accept="image/*" data-act="cover" hidden></label>
        ${App.customCovers[al.id] ? '<button class="btn ghost sm" data-act="cover-reset">기본 커버로</button>' : ''}
        ${!s.lines.length || s.filled || s.added ? '<button class="btn ghost sm" data-act="paste">가사 붙여넣기</button>' : ''}
      </div>
      ${s.desc ? `<p class="song-desc">${esc(s.desc)}</p>` : ''}
      <h3 class="sec-h">가사 <small>${icon('star')} 표시는 내가 뽑은 줄</small></h3>
      ${lyr ? `<ol class="lyrics-full">${lyr}</ol>` : '<p class="hint lyrics-empty">가사 준비 중이에요. 가사 파일이 들어오면 여기에 보여요.</p>'}`, {
      cls: 'sheet-song',
      onMount: ({ el, close }) => {
        el.querySelectorAll('[data-line]').forEach((li) => (li.onclick = () => App.openLine(li.dataset.line)));
        const reopen = () => { close(); App.refresh(); setTimeout(() => App.openSong(id), 260); };
        el.querySelector('[data-act=cover]').onchange = async (e) => {
          const f = e.target.files[0]; e.target.value = '';
          if (!f) return;
          try { const kept = await App.setCover(al.id, f); App.toast(kept ? `${al.title} 커버를 바꿨어요` : '이번만 바뀌어요. 이 브라우저는 저장이 막혀 있어요'); reopen(); }
          catch (err) { App.toast('사진을 열지 못했어요'); }
        };
        const cr = el.querySelector('[data-act=cover-reset]');
        if (cr) cr.onclick = async () => { await App.resetCover(al.id); reopen(); };
        const ps = el.querySelector('[data-act=paste]');
        if (ps) ps.onclick = () => App.sheet(`${s.title} 가사`, `
            <p class="notice"><b>엔터(줄바꿈) 하나 = 가사 한 줄</b>이에요. 붙여 넣은 줄 그대로 한 줄씩 뽑기·도감에 들어가요. 빈 줄은 무시되고, 같은 줄이 반복되면 도감엔 한 번만 들어가요.</p>
            <p class="hint">가사를 통째로 붙여 넣어요. 파트를 표시하려면 줄 앞에 <code>[멤버id]</code>, 다 같이는 <code>[all]</code> (안 써도 돼요).<br>
            멤버 id: ${App.members.map((m) => `<code>${m.id}</code> ${esc(m.name)}`).join(' · ')}</p>
            <textarea class="lyr-box" rows="10" data-act="lyr-one"></textarea>
            <button class="btn big" data-act="lyr-save">저장하기</button>`, {
          onMount: (sh) => {
            sh.el.querySelector('[data-act=lyr-save]').onclick = () => {
              const v = sh.el.querySelector('[data-act=lyr-one]').value;
              if (!v.trim()) { App.toast('가사를 붙여 넣어 주세요'); return; }
              App.importLyrics(`# ${s.id}\n${v.replace(/^\s*#/gm, '')}`);
            };
          },
        });
      },
    });
  };
})();
