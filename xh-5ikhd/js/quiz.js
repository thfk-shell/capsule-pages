/* 퀴즈: 곡 맞히기 · 빈칸 채우기 · 다음 가사 잇기 (있는 가사만으로 만들어서 비용 0) */
(function () {
  const App = window.App;
  const { esc, icon, shuffle, pick } = App;
  const N = 10;
  const MIN_LINES = 12;
  const MODES = {
    song: { name: '곡 맞히기', desc: '가사 한 줄을 보고 어떤 곡인지 골라요' },
    blank: { name: '빈칸 채우기', desc: '가사 속 빠진 단어를 골라요' },
    next: { name: '다음 가사 잇기', desc: '이 줄 다음에 오는 가사를 골라요' },
  };
  let game = null;
  let onlyMine = false;

  const tokensOf = (t) => t.split(' ').filter((w) => w.replace(/[^\p{L}\p{N}]/gu, '').length >= 2);

  function makeQ(mode, pool) {
    const all = App.lines;
    for (let tries = 0; tries < 40; tries++) {
      const l = pick(pool);
      const s = l.song;
      if (mode === 'song') {
        const others = shuffle(App.songs.filter((x) => x !== s)).slice(0, 3).map((x) => x.title);
        return { prompt: l.text, answer: s.title, options: shuffle([s.title, ...others]), line: l };
      }
      if (mode === 'blank') {
        const toks = tokensOf(l.text);
        if (!toks.length) continue;
        const ans = pick(toks);
        const bank = [...new Set(all.filter((x) => x.song !== s).flatMap((x) => tokensOf(x.text)))].filter((w) => w !== ans);
        if (bank.length < 3) continue;
        const words = l.text.split(' ');
        const idx = words.indexOf(ans);
        words[idx] = '____';
        return { prompt: words.join(' '), answer: ans, options: shuffle([ans, ...shuffle(bank).slice(0, 3)]), line: l };
      }
      if (mode === 'next') {
        const i = s.lines.indexOf(l);
        if (i < 0 || i >= s.lines.length - 1) continue;
        const ans = s.lines[i + 1].text;
        const bank = all.filter((x) => x.text !== ans && x !== l).map((x) => x.text);
        return { prompt: l.text, answer: ans, options: shuffle([ans, ...shuffle(bank).slice(0, 3)]), line: l, sub: s.title };
      }
    }
    return null;
  }

  function start(mode) {
    const mine = App.lines.filter((l) => App.isCollected(l.id));
    const pool = onlyMine && mine.length >= 8 ? mine : App.lines;
    const qs = [];
    let guard = 0;
    while (qs.length < N && guard++ < 200) {
      const q = makeQ(mode, pool);
      if (q && !qs.some((x) => x.prompt === q.prompt)) qs.push(q);
    }
    game = { mode, qs, i: 0, score: 0, picked: null };
  }

  function menuHTML() {
    const mine = App.lines.filter((l) => App.isCollected(l.id)).length;
    const canMine = mine >= 8;
    const ready = App.lines.length >= MIN_LINES && App.songs.filter((x) => x.lines.length).length >= 2;
    if (!ready) return `<section class="quiz-head win">
        <div class="titlebar"><span>quiz_game.exe</span><span class="tb-btns"><i></i><i></i><i></i></span></div>
        <div class="qh-body"><p>퀴즈는 가사로 문제를 만들어요.</p>
        <p class="hint">가사가 ${MIN_LINES}줄 이상, 2곡 이상 들어오면 열려요. (지금 ${App.lines.length}줄)</p></div></section>`;
    return `
      <section class="quiz-head win">
        <div class="titlebar"><span>quiz_game.exe</span><span class="tb-btns"><i></i><i></i><i></i></span></div>
        <div class="qh-body">
          <p>${N}문제씩 나와요. 한 판에 1분이면 충분해요.</p>
          <div class="seg" role="group" aria-label="문제 범위">
            <button class="${!onlyMine ? 'on' : ''}" data-range="all">전체 가사</button>
            <button class="${onlyMine ? 'on' : ''}" data-range="mine" ${canMine ? '' : 'disabled'}>내가 모은 가사만</button>
          </div>
          ${canMine ? '' : `<p class="hint">'내가 모은 가사만'은 가사를 8줄 이상 모으면 열려요. (지금 ${mine}줄)</p>`}
        </div>
      </section>
      <div class="mode-list">
        ${Object.entries(MODES).map(([k, m]) => `
          <button class="mode-card" data-mode="${k}">
            <span class="mc-ico">${icon(k === 'song' ? 'disc' : k === 'blank' ? 'book' : 'next')}</span>
            <span class="mc-txt"><b>${m.name}</b><small>${m.desc}</small></span>
            <span class="mc-best">최고<b>${App.S.quizBest[k] ?? '-'}</b></span>
          </button>`).join('')}
      </div>`;
  }

  function playHTML() {
    const q = game.qs[game.i];
    const done = game.picked !== null;
    return `
      <div class="quiz-top"><button class="btn sm ghost" data-act="exit">${icon('exit')} 나가기</button>
        <span>${MODES[game.mode].name}</span><b>${game.i + 1} / ${game.qs.length}</b></div>
      <div class="bar"><i style="width:${(game.i / game.qs.length) * 100}%"></i></div>
      <section class="q-card win" style="--al:${q.line.song.album.color}">
        <div class="titlebar"><span>Q${game.i + 1}</span><span>점수 ${game.score}</span></div>
        <p class="q-prompt">${esc(q.prompt)}</p>
        ${game.mode === 'next' ? `<p class="muted center">${esc(q.sub)}</p>` : ''}
      </section>
      <div class="options">
        ${q.options.map((o, i) => {
          let cls = '';
          if (done) cls = o === q.answer ? 'right' : o === game.picked ? 'wrong' : 'dim';
          return `<button class="opt ${cls}" data-o="${i}" ${done ? 'disabled' : ''}>${esc(o)}</button>`;
        }).join('')}
      </div>
      ${done ? `<p class="q-reveal">${game.picked === q.answer ? '정답!' : '아쉬워요.'} <small>${esc(q.line.song.title)} · ${esc(q.line.song.album.title)}</small></p>
        <button class="btn big" data-act="next">${game.i + 1 < game.qs.length ? '다음 문제' : '결과 보기'}</button>` : ''}`;
  }

  function resultHTML() {
    const best = App.S.quizBest[game.mode];
    const msg = game.score === game.qs.length ? '만점! 진짜 찐팬 인증' : game.score >= 7 ? '이 정도면 고수예요' : game.score >= 4 ? '조금만 더 들어 볼까요?' : '오늘부터 정주행 시작!';
    return `<section class="result win">
      <div class="titlebar"><span>result.txt</span></div>
      <div class="res-body"><small>${MODES[game.mode].name}</small><b class="res-score">${game.score}<i>/${game.qs.length}</i></b>
      <p>${msg}</p><p class="muted">최고 기록 ${best}점</p>
      <div class="row2"><button class="btn" data-act="again">한 판 더</button><button class="btn ghost" data-act="quit">다른 퀴즈</button></div></div></section>`;
  }

  App.views.quiz = {
    render(el) {
      const rerender = () => this.render(el);
      if (!game) el.innerHTML = menuHTML();
      else if (game.i >= game.qs.length) el.innerHTML = resultHTML();
      else el.innerHTML = playHTML();

      el.querySelectorAll('[data-range]').forEach((b) => (b.onclick = () => { onlyMine = b.dataset.range === 'mine'; rerender(); }));
      el.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = async () => {
        const m = MODES[b.dataset.mode];
        const ok = await App.confirm({
          title: '퀴즈 시작',
          msg: `<b>${m.name}</b> 퀴즈를 시작할까요?<br><small>${N}문제 · ${onlyMine ? '내가 모은 가사만' : '전체 가사'} · 중간에 나가기 가능</small>`,
          ok: '시작하기', cancel: '취소',
        });
        if (!ok) return;
        start(b.dataset.mode);
        if (!game.qs.length) { game = null; App.toast('이 퀴즈를 만들 가사가 아직 부족해요'); }
        rerender();
      }));
      el.querySelectorAll('[data-o]').forEach((b) => (b.onclick = () => {
        const q = game.qs[game.i];
        game.picked = q.options[+b.dataset.o];
        if (game.picked === q.answer) { game.score++; App.vibrate(12); } else App.vibrate([30, 40, 30]);
        rerender();
      }));
      const nx = el.querySelector('[data-act=next]');
      if (nx) nx.onclick = () => {
        game.i++; game.picked = null;
        if (game.i >= game.qs.length) {
          const prev = App.S.quizBest[game.mode] ?? -1;
          if (game.score > prev) { App.S.quizBest[game.mode] = game.score; App.save(); if (prev >= 0) App.toast('최고 기록 갱신!'); }
        }
        rerender();
      };
      el.querySelectorAll('[data-act=quit]').forEach((b) => (b.onclick = () => { game = null; rerender(); }));
      const ex = el.querySelector('[data-act=exit]');
      if (ex) ex.onclick = async () => {
        const ok = await App.confirm({ title: '퀴즈 나가기', msg: `퀴즈를 그만할까요?<br><small>지금까지 ${game.score}점, 이번 판 점수는 저장되지 않아요.</small>`, ok: '그만하기', cancel: '계속 풀기' });
        if (ok) { game = null; rerender(); }
      };
      const ag = el.querySelector('[data-act=again]');
      if (ag) ag.onclick = () => { start(game.mode); rerender(); };
    },
  };
})();
