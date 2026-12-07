/* 설정: [기본] 테마·화면·버블·백업 / [고급] 멤버 색·기울기·태그·곡 추가 파일·테스트·초기화 */
(function () {
  const App = window.App;
  const { esc, icon } = App;
  let tab = 'basic';

  const toB64 = (str) => { let bin = ''; new TextEncoder().encode(str).forEach((b) => (bin += String.fromCharCode(b))); return btoa(bin); };
  const fromB64 = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s+/g, '')), (c) => c.charCodeAt(0)));

  /* ── 백업 ── */
  const payload = () => ({ app: 'daily-line', group: App.G.group.name, exportedAt: App.today(), state: App.S });
  const markBackup = () => { App.S.lastBackup = App.today(); App.save(); };
  function readBackup(text) {
    let data;
    text = String(text || '').trim();
    if (!text) throw new Error('백업 내용이 비어 있어요.');
    try { data = JSON.parse(text.startsWith('DL1:') ? fromB64(text.slice(4)) : text); }
    catch (e) { throw new Error('백업 내용을 읽지 못했어요. 코드를 빠짐없이 붙여 넣었는지 확인해 주세요.'); }
    if (!data || data.app !== 'daily-line' || !data.state) throw new Error('이 앱의 백업이 아니에요.');
    if (data.group !== App.G.group.name) throw new Error(`다른 그룹(${data.group})의 백업이에요.`);
    return data;
  }
  async function restore(text) {
    let data;
    try { data = readBackup(text); } catch (e) { App.toast(e.message); return; }
    const st = data.state;
    const lines = Object.keys(st.collected || {}).length;
    const days = Object.keys(st.draws || {}).length;
    const ok = await App.confirm({
      title: '백업 불러오기',
      msg: `<b>${App.dot(data.exportedAt || '----.--.--')}</b>에 만든 백업이에요.<br>모은 가사 ${lines}줄 · 뽑은 날 ${days}일<br><small>지금 이 폰의 기록(모은 가사 ${App.collectedCount()}줄)은 이 백업 내용으로 바뀌어요.</small>`,
      ok: '불러오기', cancel: '취소',
    });
    if (!ok) return;
    App.replaceState(st);
    App.toast('복원했어요. 다시 여는 중…');
    setTimeout(() => location.reload(), 700);
  }

  /* ── 곡 추가 파일 (docs/AI-곡추가-가이드.md 형식) ── */
  const ID_RE = /^[a-z0-9][a-z0-9-]*$/;
  function checkPack(data) {
    if (!data || data.type !== 'daily-line-songs') throw new Error('곡 추가 파일이 아니에요. (type: daily-line-songs)');
    if (data.group !== App.G.group.name) throw new Error(`다른 그룹(${data.group || '?'})용 파일이에요.`);
    if (!Array.isArray(data.albums) || !data.albums.length) throw new Error('albums 목록이 비어 있어요.');
    const errs = [];
    const members = new Set([...App.members.map((m) => m.id), 'all']);
    data.albums.forEach((a, ai) => {
      const where = `앨범 ${a.id || ai + 1}`;
      if (!a.id || !ID_RE.test(a.id)) errs.push(`${where}: id는 영어 소문자·숫자·-만 써요`);
      const exists = App.albums.some((x) => x.id === a.id);
      if (!exists && !a.title) errs.push(`${where}: 새 앨범이면 title이 필요해요`);
      if (!exists && !App.isDate(a.release)) errs.push(`${where}: 새 앨범이면 release(YYYY-MM-DD)가 필요해요`);
      if (a.color && !App.isHex(a.color)) errs.push(`${where}: color는 #RRGGBB 형식이에요`);
      if (!Array.isArray(a.songs) || !a.songs.length) errs.push(`${where}: songs가 비어 있어요`);
      (a.songs || []).forEach((s, si) => {
        const sw = `곡 ${s.id || si + 1}`;
        if (!s.id || !ID_RE.test(s.id)) errs.push(`${sw}: id는 영어 소문자·숫자·-만 써요`);
        const base = App.baseSongIds.has(s.id) ? App.songMap[s.id] : null;
        if (base && base.lines.length && !base.filled) errs.push(`${sw}: 이미 가사가 들어 있는 곡이에요`);
        if (!base && !s.title) errs.push(`${sw}: title이 필요해요`);
        const lyr = Array.isArray(s.lyrics) ? s.lyrics.join('\n') : String(s.lyrics || '');
        if (base && !lyr.trim()) errs.push(`${sw}: 가사가 비어 있어요`);
        (lyr.match(/^\s*\[([^\]]*)\]/gm) || []).forEach((tag) => {
          tag.replace(/[\s[\]]/g, '').split(',').filter(Boolean).forEach((id) => {
            if (!members.has(id)) errs.push(`${sw}: 모르는 멤버 id '${id}'`);
          });
        });
      });
    });
    return [...new Set(errs)];
  }
  const cleanSong = (s) => ({
    id: s.id, title: String(s.title || App.songMap[s.id]?.title || s.id), titleTrack: !!s.titleTrack, mv: !!s.mv,
    youtube: s.youtube || '', melon: s.melon || '', desc: s.desc || '',
    lyrics: Array.isArray(s.lyrics) ? s.lyrics.join('\n') : String(s.lyrics || ''), lyricsUrl: s.lyricsUrl || '',
  });
  /* 메모장 형식: '# 곡id' 줄 아래에 가사. '# 곡id | 제목'처럼 뒤에 아무거나 붙여도 돼요 */
  function txtToPack(text) {
    const albums = {}, errs = [];
    let cur = null;
    text.replace(/\r/g, '').split('\n').forEach((ln) => {
      const h = ln.match(/^\s*#\s*([a-z0-9][a-z0-9-]*)/i);
      if (h) {
        const s = App.songMap[h[1].toLowerCase()];
        if (!s) { errs.push(`모르는 곡 id '${h[1]}' (틀 복사로 id를 확인해 주세요)`); cur = null; return; }
        const a = (albums[s.album.id] = albums[s.album.id] || { id: s.album.id, songs: [] });
        cur = { id: s.id, lines: [], title: s.added ? s.title : undefined };
        a.songs.push(cur);
        return;
      }
      if (cur) cur.lines.push(ln);
    });
    if (errs.length) return { errs };
    const list = Object.values(albums).map((a) => ({ id: a.id, songs: a.songs.filter((x) => x.lines.join('').trim()).map((x) => ({ id: x.id, title: x.title, lyrics: x.lines })) })).filter((a) => a.songs.length);
    if (!list.length) return { errs: ["'# 곡id' 줄과 그 아래 가사가 필요해요. 틀 복사로 시작해 보세요."] };
    return { data: { type: 'daily-line-songs', group: App.G.group.name, albums: list } };
  }
  App.lyricTemplate = () => App.songs.filter((x) => !x.lines.length)
    .map((x) => `# ${x.id} | ${x.title}\n\n`).join('') || '# 곡id | 제목\n';
  async function importPack(text) {
    let data;
    if (!String(text).trim().startsWith('{')) {
      const r = txtToPack(String(text));
      if (r.errs) {
        App.sheet('가사에 문제가 있어요', `<ul class="err-list">${r.errs.slice(0, 20).map((e) => `<li>${esc(e)}</li>`).join('')}</ul>`, { dialog: true });
        return;
      }
      data = r.data;
    } else try { data = JSON.parse(text); } catch (e) { App.toast('파일을 읽지 못했어요. JSON 형식인지 확인해 주세요.'); return; }
    let errs;
    try { errs = checkPack(data); } catch (e) { App.toast(e.message); return; }
    if (errs.length) {
      App.sheet('파일에 문제가 있어요', `<p>아래 내용을 고쳐서 다시 불러와 주세요. (AI에게 이 목록을 그대로 보여 주면 고쳐 줘요)</p>
        <ul class="err-list">${errs.slice(0, 20).map((e) => `<li>${esc(e)}</li>`).join('')}</ul>`, { dialog: true });
      return;
    }
    const all = data.albums.flatMap((a) => a.songs);
    const fill = all.filter((s) => App.baseSongIds.has(s.id)).map((s) => App.songMap[s.id].title);
    const add = all.filter((s) => !App.baseSongIds.has(s.id)).map((s) => s.title);
    const parts = [];
    if (fill.length) parts.push(`가사 채우기 ${fill.length}곡<br><small>${fill.map(esc).join(' · ')}</small>`);
    if (add.length) parts.push(`새 곡 추가 ${add.length}곡<br><small>${add.map(esc).join(' · ')}</small>`);
    const ok = await App.confirm({ title: '곡 추가 파일', msg: parts.join('<br><br>') + '<br><br>불러올까요?', ok: '불러오기' });
    if (!ok) return;
    const ex = App.S.extra.albums;
    data.albums.forEach((a) => {
      let xa = ex.find((x) => x.id === a.id);
      if (!xa) { xa = { id: a.id, songs: [] }; ex.push(xa); }
      ['title', 'type', 'release', 'color', 'pattern', 'cover'].forEach((k) => { if (a[k]) xa[k] = a[k]; });
      a.songs.forEach((s) => {
        const c = cleanSong(s);
        const i = xa.songs.findIndex((y) => y.id === c.id);
        // 이미 있는 곡이면 파일에 들어 있는 항목만 덮어써요 (가사만 넣어도 링크 등은 유지)
        if (i >= 0) xa.songs[i] = { ...xa.songs[i], ...Object.fromEntries(Object.entries(c).filter(([k]) => k === 'id' || s[k] !== undefined)) };
        else xa.songs.push(c);
      });
    });
    App.save();
    App.toast('불러왔어요. 다시 여는 중…');
    setTimeout(() => location.reload(), 700);
  }
  App.importLyrics = importPack;
  async function removeAdded(songId) {
    const s = App.songMap[songId];
    const what = s && s.filled ? '채운 가사' : '추가한 곡';
    if (!(await App.confirm({ title: `${what} 지우기`, msg: `'${esc(s ? s.title : songId)}'의 ${what === '채운 가사' ? '가사' : '곡'}을 지울까요?<br><small>이 곡에서 모은 가사도 도감에서 빠져요.</small>`, ok: '지우기', danger: true }))) return;
    App.S.extra.albums.forEach((a) => (a.songs = a.songs.filter((x) => x.id !== songId)));
    App.S.extra.albums = App.S.extra.albums.filter((a) => a.songs.length);
    App.save();
    setTimeout(() => location.reload(), 300);
  }
  const readFile = (input, cb) => { const f = input.files[0]; if (f) f.text().then(cb); input.value = ''; };

  /* ── 화면 ── */
  function basicHTML(st) {
    return `
      <section class="set-sec">
        <h3 class="sec-h">테마 색 <small>멤버 색으로 바꿀 수 있어요</small></h3>
        <div class="theme-list">
          <button class="theme-chip ${st.theme === 'default' ? 'on' : ''}" data-theme="default"><i class="sw holo"></i><b>기본</b><small>Y2K 홀로그램</small></button>
          ${App.members.map((m) => `<button class="theme-chip ${st.theme === m.id ? 'on' : ''}" data-theme="${m.id}">
            <i class="sw" style="background:${m.color}"></i><b>${esc(m.name)}</b><small>생일 ${m.birthday.replace('-', '.')}</small></button>`).join('')}
        </div>
        <p class="hint">멤버 생일에는 기본 테마일 때 그 멤버 색으로 저절로 바뀌어요.</p>
      </section>
      <section class="set-sec">
        <h3 class="sec-h">화면</h3>
        <div class="seg" role="group" aria-label="화면 밝기">
          ${[['auto', '자동'], ['light', '밝게'], ['dark', '어둡게']].map(([k, v]) => `<button class="${st.mode === k ? 'on' : ''}" data-mode="${k}">${v}</button>`).join('')}
        </div>
        <label class="switch"><input type="checkbox" data-set="bubbles" ${st.bubbles ? 'checked' : ''}><span>배경에 떠다니는 멤버 색 버블</span></label>
      </section>
      <section class="set-sec" id="set-backup">
        <h3 class="sec-h">백업 · 복원 <small>${App.S.lastBackup ? '마지막 백업 ' + App.dot(App.S.lastBackup) : '아직 백업한 적 없음'}</small></h3>
        <div class="row2">
          <button class="btn" data-act="export-file">백업 파일 저장</button>
          <button class="btn ghost" data-act="export-code">백업 코드 복사</button>
        </div>
        <details class="restore">
          <summary>백업 불러오기</summary>
          <label class="file-btn btn ghost">백업 파일 선택<input type="file" accept=".json,application/json,text/plain" data-act="import-file" hidden></label>
          <textarea data-act="code" rows="3" placeholder="백업 코드(DL1:로 시작)를 붙여 넣으세요"></textarea>
          <button class="btn sm" data-act="import-code">코드로 복원</button>
        </details>
        <details class="explain">
          <summary>백업은 어떻게 작동하나요?</summary>
          <ol>
            <li>뽑은 가사, 스크랩, 티어, 일정, 설정은 모두 <b>이 폰 브라우저 안의 작은 저장 공간</b>에 글자로 적혀 있어요. 서버로 보내지 않아서 다른 사람은 볼 수 없어요.</li>
            <li><b>백업</b>은 그 내용을 그대로 복사해서 파일(또는 긴 코드)로 꺼내 주는 거예요. 지금 기록은 그대로 남아요.</li>
            <li><b>불러오기</b>는 백업 내용으로 이 폰의 기록을 바꿔요. 바꾸기 전에 백업 날짜와 개수를 보여 주고 한 번 더 물어봐요.</li>
            <li>그래서 백업 파일이나 코드만 잘 보관하면, 폰을 바꾸거나 브라우저 기록을 지워도 다시 살릴 수 있어요. 카톡 '나와의 채팅'에 붙여 두면 편해요.</li>
          </ol>
        </details>
      </section>`;
  }

  function advancedHTML(st) {
    const added = App.songs.filter((s) => s.added || s.filled);
    return `
      <section class="set-sec">
        <h3 class="sec-h">멤버 색 바꾸기 <small>테마·버블·파트 표시에 쓰여요</small></h3>
        <ul class="mcolor-list">${App.members.map((m) => `<li>
          <i class="hexsw" style="background:${m.color}"></i>
          <b>${esc(m.name)}</b>
          <input class="hex" value="${m.color.toUpperCase()}" maxlength="7" spellcheck="false" autocomplete="off" autocapitalize="characters" data-mcolor="${m.id}" aria-label="${esc(m.name)} 색 코드">
          ${m.color.toLowerCase() !== m.defaultColor.toLowerCase() ? `<button class="link" data-mreset="${m.id}">기본색</button>` : ''}</li>`).join('')}</ul>
        <p class="hint">색 코드 7글자(예: <code>#22CC88</code>)를 넣고 완료를 누르면 바뀌어요. 색 코드는 '색상 코드표'로 검색하면 찾을 수 있어요.</p>
      </section>
      <section class="set-sec">
        <h3 class="sec-h">움직임</h3>
        <label class="switch"><input type="checkbox" data-set="tilt" ${st.tilt ? 'checked' : ''} ${st.bubbles ? '' : 'disabled'}><span>폰을 기울이면 버블이 따라 굴러가기</span></label>
      </section>
      <section class="set-sec">
        <h3 class="sec-h">일정 태그 <small>캘린더 일정 추가에서도 만들 수 있어요</small></h3>
        <ul class="tag-admin">${App.S.tags.map((tg, i) => `<li>
          <i class="hexsw sm" style="background:${tg.color}"></i>
          <span>${esc(tg.name)}</span>
          <input class="hex sm" value="${tg.color.toUpperCase()}" maxlength="7" spellcheck="false" autocomplete="off" autocapitalize="characters" data-tcolor="${i}" aria-label="${esc(tg.name)} 색 코드">
          <button class="x" data-tdel="${i}" aria-label="${esc(tg.name)} 태그 삭제">${icon('close')}</button></li>`).join('')}</ul>
      </section>
      <section class="set-sec">
        <p class="hint">가사는 플레이어에서 곡을 열고 <b>가사 붙여넣기</b>로 넣어요.</p>
        <details class="mini-details"><summary>받은 파일 넣기</summary>
        <textarea class="code-box lyr-box" data-act="lyr-text" rows="4" placeholder="받은 내용을 붙여 넣으세요"></textarea>
        <div class="row2"><label class="file-btn btn ghost sm">파일 고르기<input type="file" accept=".json,.txt,application/json,text/plain" data-act="import-pack" hidden></label><button class="btn sm" data-act="lyr-go">불러오기</button></div>
        </details>
        ${added.length ? `<ul class="added-list">${added.map((s) => `<li><span><b>${esc(s.title)}</b><small>${esc(s.album.title)}${s.filled ? ' · 가사 채움' : ' · 새 곡'}</small></span><button class="x" data-rm="${s.id}" aria-label="${esc(s.title)} 지우기">${icon('close')}</button></li>`).join('')}</ul>` : ''}
      </section>
      ${App.installEvt ? `<section class="set-sec"><h3 class="sec-h">앱처럼 쓰기</h3><button class="btn" data-act="install">홈 화면에 추가</button></section>` : ''}
      <section class="set-sec">
        <h3 class="sec-h">테스트용 <small>친구에게 보여 줄 때 써요</small></h3>
        <p class="hint">날짜를 하루씩 넘겨서 뽑기·출석·도감을 미리 체험해요. 지금: ${App.dot(App.today())}${App.S.dayOffset ? ` (실제보다 ${App.S.dayOffset}일 뒤)` : ''}</p>
        <div class="row2">
          <button class="btn ghost" data-act="next-day">하루 넘기기</button>
          <button class="btn ghost" data-act="real-day" ${App.S.dayOffset ? '' : 'disabled'}>오늘로 돌아가기</button>
        </div>
        <button class="btn danger" data-act="reset">모든 기록 지우기</button>
      </section>
      <p class="hint center">${esc(App.G.group.name)} 데이터 · 곡 ${App.songs.length}개 · 가사 ${App.lines.length}줄<br>폰트: 갈무리 (SIL OFL)</p>`;
  }

  App.openSettings = (focus) => {
    if (focus === 'backup') tab = 'basic';
    const draw = (el) => {
      const st = App.S.settings;
      el.innerHTML = `
        <div class="tabs two" role="tablist">
          <button role="tab" class="tab ${tab === 'basic' ? 'on' : ''}" data-stab="basic" aria-selected="${tab === 'basic'}">기본 설정</button>
          <button role="tab" class="tab ${tab === 'adv' ? 'on' : ''}" data-stab="adv" aria-selected="${tab === 'adv'}">고급 설정</button>
        </div>
        ${tab === 'basic' ? basicHTML(st) : advancedHTML(st)}`;
      const redraw = () => draw(el);
      const q = (s) => el.querySelector(s);
      el.querySelectorAll('[data-stab]').forEach((b) => (b.onclick = () => { tab = b.dataset.stab; redraw(); el.scrollTop = 0; }));
      el.querySelectorAll('[data-theme]').forEach((b) => (b.onclick = () => { st.theme = b.dataset.theme; App.save(); App.applyTheme(); App.refresh(); redraw(); }));
      el.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => { st.mode = b.dataset.mode; App.save(); App.applyTheme(); redraw(); }));
      el.querySelectorAll('[data-set]').forEach((c) => (c.onchange = async () => {
        const k = c.dataset.set;
        st[k] = c.checked;
        if (k === 'tilt' && c.checked) {
          const ok = App.bubbles ? await App.bubbles.askTilt() : false;
          if (!ok) App.toast('이 브라우저에선 기울기를 쓸 수 없어서 천천히 떠다니기만 해요');
        }
        App.save(); App.bubbles && App.bubbles.sync(); redraw();
      }));

      /* 기본: 백업 */
      if (q('[data-act=export-file]')) {
        q('[data-act=export-file]').onclick = () => {
          const blob = new Blob([JSON.stringify(payload(), null, 1)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url; a.download = `daily-line-backup-${App.today()}.json`;
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 2000);
          markBackup(); App.toast('백업 파일 저장을 시작했어요'); redraw();
        };
        q('[data-act=export-code]').onclick = async () => {
          const code = 'DL1:' + toB64(JSON.stringify(payload()));
          try { await navigator.clipboard.writeText(code); markBackup(); App.toast('백업 코드를 복사했어요. 안전한 곳에 붙여 두세요'); redraw(); }
          catch (e) {
            q('details.restore').open = true;
            const ta = q('[data-act=code]');
            ta.value = code; ta.select();
            markBackup(); App.toast('복사가 막혀 있어요. 아래 칸의 코드를 직접 복사해 주세요');
          }
        };
        q('[data-act=import-file]').onchange = (e) => readFile(e.target, restore);
        q('[data-act=import-code]').onclick = () => restore(q('[data-act=code]').value);
        if (focus === 'backup') setTimeout(() => q('#set-backup').scrollIntoView({ behavior: 'smooth', block: 'start' }), 260);
        focus = null;
      }

      /* 고급 */
      /* 색 코드 입력: 쓰는 동안 미리보기, 완료(엔터·포커스 아웃)에 저장 */
      const hexInput = (inp, current, apply) => {
        const sw = inp.parentElement.querySelector('.hexsw');
        const norm = () => { let v = inp.value.trim().toUpperCase(); if (v && v[0] !== '#') v = '#' + v; return v; };
        inp.oninput = () => {
          const v = norm();
          const ok = App.isHex(v);
          inp.classList.toggle('bad', v.length >= 7 && !ok);
          sw.style.background = ok ? v : current;
        };
        inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } };
        inp.onchange = () => {
          const v = norm();
          if (!App.isHex(v)) { App.toast('#과 영어·숫자 6글자로 넣어 주세요 (예: #22CC88)'); inp.value = current.toUpperCase(); sw.style.background = current; inp.classList.remove('bad'); return; }
          if (v.toLowerCase() === current.toLowerCase()) { inp.value = v; return; }
          apply(v); App.toast(`${v}로 바꿨어요`);
        };
      };
      el.querySelectorAll('[data-mcolor]').forEach((inp) => {
        const m = App.memberMap[inp.dataset.mcolor];
        hexInput(inp, m.color, (v) => { App.setMemberColor(m.id, v); App.applyTheme(); App.bubbles && App.bubbles.recolor(); App.refresh(); redraw(); });
      });
      el.querySelectorAll('[data-mreset]').forEach((b) => (b.onclick = () => { App.setMemberColor(b.dataset.mreset, null); App.applyTheme(); App.bubbles && App.bubbles.recolor(); App.refresh(); redraw(); }));
      el.querySelectorAll('[data-tcolor]').forEach((inp) => {
        const tg = App.S.tags[+inp.dataset.tcolor];
        hexInput(inp, tg.color, (v) => { tg.color = v; App.save(); App.refresh(); redraw(); });
      });
      el.querySelectorAll('[data-tdel]').forEach((b) => (b.onclick = async () => {
        const tg = App.S.tags[+b.dataset.tdel];
        const used = App.S.events.filter((e) => e.tag === tg.id).length;
        if (!(await App.confirm({ title: '태그 삭제', msg: `'${esc(tg.name)}' 태그를 지울까요?${used ? `<br><small>이 태그를 쓴 일정 ${used}개는 남고, 색만 기본색이 돼요.</small>` : ''}`, ok: '지우기', danger: true }))) return;
        App.S.tags.splice(+b.dataset.tdel, 1); App.save(); App.refresh(); redraw();
      }));
      const lt = q('[data-act=lyr-tpl]');
      if (lt) lt.onclick = async () => {
        const t = App.lyricTemplate();
        try { await navigator.clipboard.writeText(t); App.toast('틀을 복사했어요. 메모장에 붙여 넣어 주세요'); }
        catch (e) { q('[data-act=lyr-text]').value = t; App.toast('복사가 막혀 있어요. 아래 칸에 틀을 넣어 뒀어요'); }
      };
      const lg = q('[data-act=lyr-go]');
      if (lg) lg.onclick = () => { const v = q('[data-act=lyr-text]').value; if (v.trim()) importPack(v); else App.toast('가사를 칸에 붙여 넣어 주세요'); };
      const pk = q('[data-act=import-pack]');
      if (pk) pk.onchange = (e) => readFile(e.target, importPack);
      el.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => removeAdded(b.dataset.rm)));
      const inst = q('[data-act=install]');
      if (inst) inst.onclick = async () => { try { App.installEvt.prompt(); await App.installEvt.userChoice; } catch (e) {} App.installEvt = null; redraw(); };
      const nd = q('[data-act=next-day]');
      if (nd) {
        nd.onclick = () => { App.S.dayOffset = (App.S.dayOffset || 0) + 1; App.save(); App.applyTheme(); App.views.calendar.reset(); redraw(); App.refresh(); App.toast(`${App.dot(App.today())}로 넘어갔어요`); };
        q('[data-act=real-day]').onclick = () => { App.S.dayOffset = 0; App.save(); App.applyTheme(); App.views.calendar.reset(); redraw(); App.refresh(); };
        q('[data-act=reset]').onclick = async () => {
          const ok = await App.confirm({ title: '모든 기록 지우기', msg: '뽑은 가사, 스크랩, 티어, 일정, 퀴즈 기록을 모두 지울까요?<br><small>되돌릴 수 없어요. 먼저 백업해 두는 걸 추천해요.</small>', ok: '모두 지우기', danger: true });
          if (!ok) return;
          const keep = { settings: App.S.settings, extra: App.S.extra, tags: App.S.tags };
          App.replaceState({ ...App.fresh(), ...keep, noticeHidden: App.today() });
          App.views.calendar.reset(); App.applyTheme(); redraw(); App.refresh(); App.toast('기록을 모두 지웠어요');
        };
      }
    };
    App.sheet('settings.ini', '', { onMount: ({ el }) => draw(el) });
  };
})();
