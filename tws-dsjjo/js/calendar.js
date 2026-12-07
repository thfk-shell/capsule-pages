/* 캘린더: 가까운 D-day + 뽑기 기록 + 기념일 + 내 일정(색 태그, 여러 날 일정) */
(function () {
  const App = window.App;
  const { esc, icon } = App;
  const SWATCHES = ['#FF7EB6', '#FF5C7A', '#FF9F45', '#F5B82E', '#8CD150', '#3FCFB0', '#3FB8EE', '#6F8BFF', '#9B7BEA', '#8A7F9E'];
  App.SWATCHES = SWATCHES;
  let ym = null;      // 'YYYY-MM'
  let sel = null;     // 선택한 날짜

  const rangeText = (e) => (e.span ? `${App.dot(e.start).slice(5)}~${App.dot(e.end).slice(5)}` : '');

  function dayPanel(day) {
    const S = App.S, t = App.today();
    const d = S.draws[day];
    const l = d && App.lineMap[d.id];
    let lyric;
    if (l) {
      lyric = `<button class="mini-lyric" data-line="${l.id}" style="--al:${l.song.album.color}">
        <span class="dexno">${App.dexNo(l)}</span><b>${esc(l.text)}</b><small>${esc(l.song.title)}</small></button>`;
    } else if (day === t) {
      lyric = `<p class="muted">오늘은 아직 안 뽑았어요.</p><button class="btn sm" data-act="to-home">뽑으러 가기</button>`;
    } else if (day > t) {
      lyric = `<p class="muted">아직 오지 않은 날이에요.</p>`;
    } else {
      lyric = `<p class="muted">이 날은 뽑기를 하지 않아서 비어 있어요.</p>`;
    }
    const ev = App.eventsOn(day);
    const evs = ev.length
      ? `<ul class="ev-list">${ev.map((e) => `<li>
          <i style="background:${e.color}"></i>
          <span class="ev-t">${esc(e.label)}${e.span ? `<small>${rangeText(e)}</small>` : ''}${e.tag ? `<small class="ev-tag" style="--c:${e.tag.color}">${esc(e.tag.name)}</small>` : ''}</span>
          <b class="ev-dd">${App.ddayOf(e.start, e.end)}</b>
          ${e.kind === 'custom' ? `<button class="x" data-del="${e.idx}" aria-label="일정 삭제">${icon('close')}</button>` : ''}</li>`).join('')}</ul>`
      : '';
    return `<div class="day-panel win">
      <div class="titlebar"><span>${App.dot(day)} (${App.weekday(day)})</span></div>
      <div class="dp-body">${lyric}${evs}
        <button class="btn sm ghost" data-act="add">${icon('plus')} 이 날에 일정 추가</button></div></div>`;
  }

  function tagChips(selected) {
    return App.S.tags.map((tg) => `<label class="tag-chip" style="--c:${tg.color}">
      <input type="radio" name="tag" value="${esc(tg.id)}" ${tg.id === selected ? 'checked' : ''}><i></i><span>${esc(tg.name)}</span></label>`).join('') +
      `<button type="button" class="tag-chip add" data-act="new-tag">${icon('plus')}<span>새 태그</span></button>`;
  }

  App.addEvent = (day, rerender) => {
    let selected = App.S.tags[0]?.id;
    App.sheet('일정 추가', `
      <form class="form" id="ev-form" novalidate>
        <label>내용<input type="text" name="title" maxlength="40" placeholder="예: 지오 생일카페, 앨범 예약 판매" required></label>
        <div class="field"><span class="lbl">태그 <small>색으로 구분돼요</small></span>
          <div class="tag-pick">${tagChips(selected)}</div>
          <div class="new-tag" hidden>
            <input type="text" name="tagName" maxlength="12" placeholder="태그 이름 (예: 팬사인회)">
            <div class="swatches">${SWATCHES.map((c, i) => `<label class="sw-pick" style="--c:${c}"><input type="radio" name="tagColor" value="${c}" ${i === 0 ? 'checked' : ''}><i></i></label>`).join('')}</div>
            <button type="button" class="btn sm" data-act="make-tag">태그 만들기</button>
          </div>
        </div>
        <label>${'날짜'}<input type="date" name="date" value="${day}" required></label>
        <label class="check"><input type="checkbox" name="range"> 여러 날 이어지는 일정 (생일카페처럼)</label>
        <label class="end-field" hidden>끝나는 날<input type="date" name="end" value="${App.addDays(day, 2)}"></label>
        <label class="check"><input type="checkbox" name="yearly"> 매년 반복</label>
        <p class="hint">저장하면 캘린더 맨 위 D-day 목록과 홈에도 나와요.</p>
        <button class="btn" type="submit">저장</button>
      </form>`, {
      onMount: ({ el, close }) => {
        const form = el.querySelector('form');
        const f = form.elements; // form.title / form.tagName 은 폼 자체 속성과 겹쳐서 elements로 접근
        const pickBox = el.querySelector('.tag-pick');
        const newBox = el.querySelector('.new-tag');
        const bindPick = () => {
          pickBox.querySelectorAll('input[name=tag]').forEach((r) => (r.onchange = () => (selected = r.value)));
          pickBox.querySelector('[data-act=new-tag]').onclick = () => { newBox.hidden = !newBox.hidden; if (!newBox.hidden) newBox.querySelector('input').focus(); };
        };
        bindPick();
        el.querySelector('[data-act=make-tag]').onclick = () => {
          const name = f.tagName.value.trim();
          if (!name) { App.toast('태그 이름을 적어 주세요'); return; }
          const color = (form.querySelector('[name=tagColor]:checked') || {}).value || SWATCHES[0];
          const tg = { id: 't' + Date.now().toString(36), name, color };
          App.S.tags.push(tg); App.save();
          selected = tg.id;
          pickBox.innerHTML = tagChips(selected); bindPick();
          f.tagName.value = ''; newBox.hidden = true;
          App.toast(`'${name}' 태그를 만들었어요`);
        };
        f.range.onchange = () => { el.querySelector('.end-field').hidden = !f.range.checked; };
        form.onsubmit = (e) => {
          e.preventDefault();
          const title = f.title.value.trim();
          const date = f.date.value;
          if (!title) { App.toast('내용을 적어 주세요'); f.title.focus(); return; }
          if (!App.isDate(date)) { App.toast('날짜를 골라 주세요'); return; }
          const ev = { date, title, tag: selected, yearly: f.yearly.checked };
          if (f.range.checked) {
            if (!App.isDate(f.end.value) || f.end.value < date) { App.toast('끝나는 날이 시작 날보다 앞이에요'); return; }
            if (f.end.value > date) ev.end = f.end.value;
          }
          App.S.events.push(ev);
          App.save();
          sel = date; ym = date.slice(0, 7);
          close();
          App.toast('일정을 추가했어요');
          rerender && rerender();
        };
        setTimeout(() => f.title.focus(), 250);
      },
    });
  };

  App.views.calendar = {
    render(el) {
      const S = App.S, t = App.today();
      if (!ym) ym = t.slice(0, 7);
      if (!sel) sel = t;
      const [y, m] = ym.split('-').map(Number);
      const first = new Date(y, m - 1, 1);
      const days = new Date(y, m, 0).getDate();
      const up = App.upcoming(5);
      const hero = up[0];
      let cells = '';
      for (let i = 0; i < first.getDay(); i++) cells += '<span class="cell empty"></span>';
      let monthCount = 0;
      for (let dnum = 1; dnum <= days; dnum++) {
        const day = `${ym}-${String(dnum).padStart(2, '0')}`;
        const d = S.draws[day];
        const l = d && App.lineMap[d.id];
        if (l) monthCount++;
        const ev = App.eventsOn(day);
        const band = ev.find((e) => e.span);
        cells += `<button class="cell ${l ? 'drawn' : ''} ${day === t ? 'today' : ''} ${day === sel ? 'sel' : ''} ${day > t ? 'future' : ''}"
          data-day="${day}" style="${l ? `--al:${l.song.album.color};` : ''}${band ? `--band:${band.color}` : ''}" aria-label="${dnum}일${l ? ', 뽑기 기록 있음' : ''}${ev.length ? ', ' + esc(ev.map((e) => e.label).join(', ')) : ''}">
          <span class="n">${dnum}</span>
          ${l ? `<span class="stk">${icon('star')}</span>` : ''}
          ${l && S.scrap[l.id] ? `<span class="fav">${icon('heart')}</span>` : ''}
          ${band ? '<span class="band"></span>' : ''}
          <span class="evdots">${ev.filter((e) => !e.span).slice(0, 3).map((e) => `<i style="background:${e.color}"></i>`).join('')}</span>
        </button>`;
      }

      el.innerHTML = `
        ${hero ? `<section class="dday win">
          <div class="titlebar"><span>countdown.exe</span><span class="tb-btns"><i></i><i></i><i></i></span></div>
          <div class="dday-body">
            <div class="dday-main"><b class="dnum">${App.dday(hero.days, hero.ongoing)}</b><span>${esc(hero.label)}</span><small>${App.dot(hero.day)} (${App.weekday(hero.day)})${hero.span ? ' ~ ' + App.dot(hero.end).slice(5) : ''}</small></div>
            <ul class="dday-next">${up.slice(1).map((u) => `<li><i style="background:${u.color}"></i><span>${esc(u.label)}</span><b>${App.dday(u.days, u.ongoing)}</b></li>`).join('')}</ul>
          </div></section>` : ''}
        <section class="cal win">
          <div class="cal-head">
            <button class="icon-btn" data-mv="-1" aria-label="이전 달">${icon('prev')}</button>
            <b>${y}년 ${m}월</b>
            <button class="icon-btn" data-mv="1" aria-label="다음 달">${icon('next')}</button>
          </div>
          <div class="cal-week">${'일월화수목금토'.split('').map((w) => `<span>${w}</span>`).join('')}</div>
          <div class="cal-grid">${cells}</div>
          <div class="cal-foot"><span>이번 달 ${monthCount}일 기록</span><span>연속 ${App.streak()}일</span>
            ${ym !== t.slice(0, 7) ? '<button class="link" data-act="this-month">이번 달로</button>' : ''}</div>
        </section>
        ${dayPanel(sel)}
        <p class="legend"><span><i class="lg-draw"></i>뽑은 날</span><span><i style="background:var(--accent)"></i>데뷔·발매</span><span><i class="lg-bday"></i>멤버 생일</span>
          ${S.tags.map((tg) => `<span><i style="background:${tg.color}"></i>${esc(tg.name)}</span>`).join('')}</p>`;

      const rerender = () => this.render(el);
      el.querySelectorAll('[data-mv]').forEach((b) => (b.onclick = () => {
        const d = new Date(y, m - 1 + +b.dataset.mv, 1);
        ym = App.ymd(d).slice(0, 7);
        rerender();
      }));
      const tm = el.querySelector('[data-act=this-month]');
      if (tm) tm.onclick = () => { ym = t.slice(0, 7); sel = t; rerender(); };
      el.querySelectorAll('.cell[data-day]').forEach((c) => (c.onclick = () => { sel = c.dataset.day; rerender(); }));
      const ml = el.querySelector('.mini-lyric');
      if (ml) ml.onclick = () => App.openLine(ml.dataset.line, rerender);
      const th = el.querySelector('[data-act=to-home]');
      if (th) th.onclick = () => App.go('home');
      el.querySelector('[data-act=add]').onclick = () => App.addEvent(sel, rerender);
      el.querySelectorAll('[data-del]').forEach((b) => (b.onclick = async () => {
        const e = App.S.events[+b.dataset.del];
        if (!e) return;
        if (!(await App.confirm({ title: '일정 삭제', msg: `'${esc(e.title)}' 일정을 지울까요?`, ok: '지우기', danger: true }))) return;
        App.S.events.splice(+b.dataset.del, 1);
        App.save(); App.toast('일정을 지웠어요'); rerender();
      }));
    },
    reset() { ym = null; sel = null; },
  };
})();
