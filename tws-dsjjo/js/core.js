/* 공통: 저장, 데이터 해석(+추가 곡), 날짜, 뽑기, 기념일·일정, 테마, 화면 전환, 시트/토스트 */
(function () {
  const App = (window.App = window.App || {});
  const G = window.GROUP;

  /* ── 작은 도구들 ───────────────────────── */
  App.$ = (s, r = document) => r.querySelector(s);
  App.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  App.esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  App.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  App.shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  App.vibrate = (ms = 8) => {
    try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {}
  };
  App.isHex = (c) => /^#[0-9a-f]{6}$/i.test(String(c || ''));
  function hash(str) {
    let h = 2166136261;
    for (const ch of str) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  }

  /* ── 날짜 (항상 기기 현지 날짜 기준) ───────── */
  const pad = (n) => String(n).padStart(2, '0');
  App.ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  App.parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  App.addDays = (s, n) => { const d = App.parse(s); d.setDate(d.getDate() + n); return App.ymd(d); };
  App.dot = (s) => s.replaceAll('-', '.');
  App.weekday = (s) => '일월화수목금토'[App.parse(s).getDay()];
  App.diffDays = (a, b) => Math.round((App.parse(b) - App.parse(a)) / 86400000);
  App.isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !isNaN(App.parse(s));

  /* ── 저장 (이 기기 브라우저에만 남아요) ────── */
  const KEY = 'dailyline:' + (G.storageKey || G.group.name);
  App.DEFAULT_TAGS = [
    { id: 'cafe', name: '생일카페', color: '#FF7EB6' },
    { id: 'goods', name: '굿즈', color: '#F5B82E' },
    { id: 'show', name: '공연·행사', color: '#3FB8EE' },
    { id: 'etc', name: '기타', color: '#8CD150' },
  ];
  App.CARD_SHOW = { group: true, date: true, song: true, album: true, parts: true, dex: true, streak: false };
  App.CARD_PHOTO = { box: 'glass', pos: 'mid', dim: 1, focus: 50 }; // '내 사진' 카드 설정 (사진 자체는 IndexedDB)
  const fresh = () => ({
    v: 2,
    draws: {},       // 'YYYY-MM-DD' → { id, round, isNew }
    collected: {},   // lineId → { first, rounds: [1,2..] }
    round: 1,
    scrap: {},       // lineId → 'YYYY-MM-DD'
    tiers: {},       // lineId → 'S'|'A'|...
    events: [],      // 직접 추가한 일정 { date, end?, title, tag, yearly }
    tags: App.DEFAULT_TAGS.map((t) => ({ ...t })),
    extra: { albums: [] }, // 곡 추가 파일로 들어온 곡
    settings: {
      theme: 'default', mode: 'auto', bubbles: true, tilt: true,
      memberColors: {},
      card: { style: 'desk', show: { ...App.CARD_SHOW }, photo: { ...App.CARD_PHOTO } },
    },
    quizBest: {},
    lastBackup: null,
    noticeHidden: null,
    dayOffset: 0,
  });
  function normalize(s) {
    const base = fresh();
    const st = { ...base.settings, ...(s.settings || {}) };
    st.memberColors = { ...(s.settings?.memberColors || {}) };
    st.card = { ...base.settings.card, ...(s.settings?.card || {}) };
    st.card.show = { ...App.CARD_SHOW, ...(s.settings?.card?.show || {}) };
    st.card.photo = { ...App.CARD_PHOTO, ...(s.settings?.card?.photo || {}) };
    return {
      ...base, ...s, settings: st,
      tags: Array.isArray(s.tags) && s.tags.length ? s.tags : base.tags,
      extra: s.extra && Array.isArray(s.extra.albums) ? s.extra : { albums: [] },
      events: Array.isArray(s.events) ? s.events : [],
    };
  }
  App.fresh = fresh;
  App.normalize = normalize;
  App.storageOk = true;
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? normalize(JSON.parse(raw)) : fresh();
    } catch (e) {
      App.storageOk = false;
      return fresh();
    }
  }
  App.S = load();
  App.save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(App.S)); App.storageOk = true; }
    catch (e) { App.storageOk = false; }
  };
  App.replaceState = (s) => { App.S = normalize(s); App.save(); };

  /* ── 추가 곡(곡 추가 파일)을 그룹 데이터에 합치기 ── */
  const baseSongIds = new Set(G.albums.flatMap((a) => a.songs.map((s) => s.id)));
  App.baseSongIds = baseSongIds;
  const hasLyrics = (s) => (Array.isArray(s.lyrics) ? s.lyrics.join('') : String(s.lyrics || '')).trim().length > 0;
  App.hasLyrics = hasLyrics;
  const baseSongs = Object.fromEntries(G.albums.flatMap((a) => a.songs.map((s) => [s.id, s])));
  (App.S.extra.albums || []).forEach((xa) => {
    // 기본 데이터에 가사가 비어 있는 곡이면, 파일의 가사로 채워요 (곡 정보는 그대로)
    (xa.songs || []).forEach((s) => {
      const b = s && baseSongs[s.id];
      if (b && !hasLyrics(b) && hasLyrics(s)) { b.lyrics = s.lyrics; b.filled = true; }
    });
    const songs = (xa.songs || []).filter((s) => s && s.id && !baseSongIds.has(s.id)).map((s) => ({ ...s, added: true }));
    if (!songs.length) return;
    const al = G.albums.find((a) => a.id === xa.id);
    if (al) al.songs.push(...songs);
    else if (xa.title && App.isDate(xa.release)) {
      G.albums.push({ id: xa.id, title: xa.title, type: xa.type || '', release: xa.release,
        color: App.isHex(xa.color) ? xa.color : '#FF7EB6', pattern: xa.pattern || 'hearts', cover: xa.cover || '', songs, added: true });
    }
  });

  /* ── 그룹 데이터 해석 ──────────────────── */
  App.G = G;
  App.members = G.members;
  App.members.forEach((m) => {
    m.defaultColor = m.color;
    const c = App.S.settings.memberColors[m.id];
    if (App.isHex(c)) m.color = c;
  });
  App.memberMap = Object.fromEntries(G.members.map((m) => [m.id, m]));
  App.setMemberColor = (id, color) => {
    const m = App.memberMap[id];
    if (!m) return;
    if (!color || color.toLowerCase() === m.defaultColor.toLowerCase()) { delete App.S.settings.memberColors[id]; m.color = m.defaultColor; }
    else { App.S.settings.memberColors[id] = color; m.color = color; }
    App.save();
  };
  App.albums = G.albums;
  App.songs = [];
  App.lines = [];
  App.lineMap = {};
  App.songMap = {};

  G.albums.forEach((al, ai) => {
    al.index = ai;
    al.songs.forEach((s, si) => {
      s.album = al;
      s.no = si + 1;
      s.index = App.songs.length;
      s.display = [];
      s.lines = [];
      App.songs.push(s);
      App.songMap[s.id] = s;
      let parts = [];
      const seen = {};
      const text = Array.isArray(s.lyrics) ? s.lyrics.join('\n') : s.lyrics || '';
      text.split('\n').forEach((raw) => {
        let t = String(raw).trim();
        if (!t) return;
        const tag = t.match(/^\[([^\]]*)\]\s*/);
        if (tag) {
          parts = tag[1].split(',').map((x) => x.trim()).filter(Boolean);
          t = t.slice(tag[0].length).trim();
          if (!t) return;
        }
        const key = t.replace(/\s+/g, ' ');
        if (!seen[key]) {
          const line = { id: `${s.id}.${hash(key)}`, text: key, parts: parts.slice(), song: s, dex: 0 };
          seen[key] = line;
          s.lines.push(line);
          App.lines.push(line);
          App.lineMap[line.id] = line;
        }
        s.display.push(seen[key]);
      });
    });
  });
  App.lines.forEach((l, i) => (l.dex = i + 1));
  App.dexNo = (l) => '#' + String(l.dex).padStart(3, '0');

  App.partNames = (parts) =>
    parts.map((p) => (p === 'all' ? '모두' : App.memberMap[p]?.name)).filter(Boolean);
  App.partColors = (parts) =>
    parts.includes('all') ? App.members.map((m) => m.color) : parts.map((p) => App.memberMap[p]?.color).filter(Boolean);

  App.youtubeId = (v) => {
    if (!v) return '';
    const m = String(v).match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/);
    if (m) return m[1];
    return /^[\w-]{11}$/.test(v) ? v : '';
  };
  App.melonUrl = (v) => {
    if (!v) return '';
    if (/^\d+$/.test(String(v))) return `https://www.melon.com/song/detail.htm?songId=${v}`;
    return /^https?:\/\//.test(v) ? v : '';
  };
  /* 링크가 없을 때는 검색 결과로 보내요 (없는 주소를 지어내지 않기) */
  const q = (s) => encodeURIComponent(`${G.group.name} ${s.title}`);
  App.youtubeLink = (s) => {
    const id = App.youtubeId(s.youtube);
    return id ? { url: `https://www.youtube.com/watch?v=${id}`, search: false } : { url: `https://www.youtube.com/results?search_query=${q(s)}`, search: true };
  };
  /* 가사 보기: 지정 링크 → 멜론 곡 페이지(가사 있음) → 구글 '그룹 제목 가사' 검색 */
  App.lyricsLink = (s) => {
    if (/^https?:\/\//.test(s.lyricsUrl || '')) return { url: s.lyricsUrl, search: false };
    const u = App.melonUrl(s.melon);
    return u ? { url: u, search: false } : { url: `https://www.google.com/search?q=${q(s)}${encodeURIComponent(' 가사')}`, search: true };
  };
  App.melonLink = (s) => {
    const u = App.melonUrl(s.melon);
    return u ? { url: u, search: false } : { url: `https://www.melon.com/search/total/index.htm?q=${q(s)}`, search: true };
  };

  App.today = () => {
    const d = new Date();
    d.setDate(d.getDate() + (App.S.dayOffset || 0));
    return App.ymd(d);
  };

  /* ── 뽑기 / 수집 ────────────────────────── */
  App.isCollected = (id) => !!(App.S.collected[id] && App.lineMap[id]);
  App.collectedCount = () => Object.keys(App.S.collected).filter((id) => App.lineMap[id]).length;
  App.roundCount = () =>
    App.lines.filter((l) => (App.S.collected[l.id]?.rounds || []).includes(App.S.round)).length;

  App.birthdayMember = (day) => App.members.find((m) => day.slice(5) === m.birthday);

  App.draw = () => {
    const S = App.S;
    const t = App.today();
    if (S.draws[t] && App.lineMap[S.draws[t].id]) return { ...S.draws[t], existing: true };
    if (!App.lines.length) return null; // 아직 가사가 하나도 없어요
    let pool = App.lines.filter((l) => !(S.collected[l.id]?.rounds || []).includes(S.round));
    let roundUp = false;
    if (!pool.length) { S.round += 1; pool = App.lines.slice(); roundUp = true; }
    const bday = App.birthdayMember(t);
    if (bday) {
      const mine = pool.filter((l) => l.parts.includes(bday.id));
      if (mine.length) pool = mine;
    }
    const line = App.pick(pool);
    const c = S.collected[line.id] || { first: t, rounds: [] };
    const isNew = c.rounds.length === 0;
    c.rounds.push(S.round);
    S.collected[line.id] = c;
    S.draws[t] = { id: line.id, round: S.round, isNew };
    App.save();
    return { ...S.draws[t], roundUp };
  };

  App.streak = () => {
    let d = App.today();
    if (!App.S.draws[d]) d = App.addDays(d, -1);
    let n = 0;
    while (App.S.draws[d]) { n++; d = App.addDays(d, -1); }
    return n;
  };

  /* ── 기념일 / 일정 ──────────────────────── */
  App.tagOf = (id) => App.S.tags.find((t) => t.id === id);
  function eventDefs() {
    const ev = [];
    App.members.forEach((m) => {
      const [mm, dd] = m.birthday.split('-').map(Number);
      ev.push({ kind: 'bday', m: mm, d: dd, yearly: true, color: m.color, label: () => `${m.name} 생일`, member: m });
    });
    const [dy, dm, dd] = G.group.debut.split('-').map(Number);
    ev.push({ kind: 'debut', y: dy, m: dm, d: dd, yearly: true, color: 'var(--accent)',
      label: (yr) => (yr === dy ? '데뷔' : `데뷔 ${yr - dy}주년`) });
    G.albums.forEach((al) => {
      const [y, m, d] = al.release.split('-').map(Number);
      ev.push({ kind: 'album', y, m, d, yearly: true, color: al.color,
        label: (yr) => (yr === y ? `${al.title} 발매` : `${al.title} 발매 ${yr - y}주년`) });
    });
    (G.events || []).forEach((e) => {
      const [y, m, d] = e.date.split('-').map(Number);
      ev.push({ kind: 'schedule', y, m, d, yearly: !!e.yearly, color: 'var(--lime-ink)', label: () => e.title,
        span: e.end ? Math.max(0, App.diffDays(e.date, e.end)) : 0 });
    });
    App.S.events.forEach((e, i) => {
      if (!App.isDate(e.date)) return;
      const [y, m, d] = e.date.split('-').map(Number);
      const tag = App.tagOf(e.tag);
      ev.push({ kind: 'custom', y, m, d, yearly: !!e.yearly, color: tag ? tag.color : 'var(--accent2)', tag,
        label: () => e.title, idx: i, span: e.end && App.isDate(e.end) ? Math.max(0, App.diffDays(e.date, e.end)) : 0 });
    });
    return ev;
  }
  function occ(e, year) {
    if (e.y && year < e.y) return null;
    if (!e.yearly && year !== e.y) return null;
    return App.ymd(new Date(year, e.m - 1, e.d));
  }
  const pack = (e, yr, start) => ({ kind: e.kind, color: e.color, label: e.label(yr), idx: e.idx, member: e.member, tag: e.tag,
    start, end: App.addDays(start, e.span || 0), span: e.span || 0 });
  App.eventsOn = (day) => {
    const yr = +day.slice(0, 4);
    const out = [];
    eventDefs().forEach((e) => {
      for (const y of [yr, yr - 1]) {
        const start = occ(e, y);
        if (!start) continue;
        if (start === day || (e.span && start <= day && day <= App.addDays(start, e.span))) { out.push(pack(e, y, start)); break; }
      }
    });
    return out;
  };
  App.upcoming = (n = 4) => {
    const t = App.today();
    const yr = +t.slice(0, 4);
    const out = [];
    eventDefs().forEach((e) => {
      for (const y of [yr - 1, yr, yr + 1]) {
        const start = occ(e, y);
        if (!start) continue;
        const end = App.addDays(start, e.span || 0);
        if (end < t) continue;
        out.push({ ...pack(e, y, start), day: start, days: Math.max(0, App.diffDays(t, start)), ongoing: start < t });
        break;
      }
    });
    return out.sort((a, b) => a.days - b.days || (a.ongoing ? -1 : 1)).slice(0, n);
  };
  App.dday = (n, ongoing) => (ongoing ? '진행 중' : n === 0 ? 'D-DAY' : `D-${n}`);
  App.ddayOf = (start, end) => {
    const t = App.today();
    if (t < start) return `D-${App.diffDays(t, start)}`;
    if (t === start) return 'D-DAY';
    if (t <= end) return '진행 중';
    return '지남';
  };

  /* ── 테마 ───────────────────────────────── */
  App.applyTheme = () => {
    const root = document.documentElement;
    const st = App.S.settings;
    let accent = '#FF4F9A', accent2 = '#3FB8EE';
    const bday = App.birthdayMember(App.today());
    const pick = st.theme !== 'default' ? App.memberMap[st.theme] : bday;
    if (pick) { accent = pick.color; accent2 = pick.color; }
    root.style.setProperty('--accent', accent);
    root.style.setProperty('--accent2', pick ? `color-mix(in srgb, ${accent} 55%, #ffffff)` : accent2);
    if (st.mode === 'auto') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', st.mode);
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', accent);
  };

  /* ── 아이콘 (작은 SVG) ──────────────────── */
  const ICONS = {
    home: '<path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/>',
    disc: '<rect x="3" y="2" width="18" height="20" rx="3"/><circle cx="12" cy="15" r="4" fill="var(--icon-fill,#fff)"/><circle cx="12" cy="15" r="1.4"/><rect x="6" y="5" width="12" height="4" rx="1" fill="var(--icon-fill,#fff)"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><rect x="7" y="2" width="2" height="5"/><rect x="15" y="2" width="2" height="5"/><rect x="7" y="13" width="3" height="3" fill="var(--icon-fill,#fff)"/>',
    book: '<path d="M4 3h11l5 5v13H4z"/><path d="M15 3v5h5" fill="var(--icon-fill,#fff)" opacity=".5"/><rect x="7" y="11" width="10" height="2" fill="var(--icon-fill,#fff)"/><rect x="7" y="15" width="7" height="2" fill="var(--icon-fill,#fff)"/>',
    gear: '<path d="M10 2h4l.6 2.6 2.2 1.3 2.6-.8 2 3.4-2 1.9v2.6l2 1.9-2 3.4-2.6-.8-2.2 1.3L14 22h-4l-.6-2.6-2.2-1.3-2.6.8-2-3.4 2-1.9v-2.6l-2-1.9 2-3.4 2.6.8 2.2-1.3z"/><circle cx="12" cy="12" r="3.2" fill="var(--icon-fill,#fff)"/>',
    heart: '<path d="M12 21 3.5 12.5A5 5 0 0 1 12 6a5 5 0 0 1 8.5 6.5z"/>',
    share: '<path d="M12 2l5 5h-3v8h-4V7H7z"/><path d="M4 12h3v7h10v-7h3v10H4z"/>',
    music: '<path d="M9 4l11-2v13.5A3.5 3.5 0 1 1 18 12.4V6.3L11 7.6v10A3.5 3.5 0 1 1 9 14.4z"/>',
    star: '<path d="M12 1l2.6 8.4L23 12l-8.4 2.6L12 23l-2.6-8.4L1 12l8.4-2.6z"/>',
    close: '<path d="M5 3l7 7 7-7 2 2-7 7 7 7-2 2-7-7-7 7-2-2 7-7-7-7z"/>',
    play: '<path d="M7 4l13 8-13 8z"/>',
    pause: '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>',
    prev: '<path d="M11 12l9-7v14zM2 12l9-7v14z"/>',
    next: '<path d="M13 12 4 5v14zm9 0-9-7v14z"/>',
    plus: '<path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z"/>',
    trophy: '<path d="M6 2h12v3h4v3a5 5 0 0 1-5 5 6 6 0 0 1-3 3v3h4v3H6v-3h4v-3a6 6 0 0 1-3-3 5 5 0 0 1-5-5V5h4zm-2 5v1a3 3 0 0 0 2 2.8V7zm16 0h-2v3.8A3 3 0 0 0 20 8z"/>',
    tv: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M10 9l5 3-5 3z" fill="var(--icon-fill,#fff)"/>',
    bell: '<path d="M12 2a6 6 0 0 1 6 6v5l2 3v1H4v-1l2-3V8a6 6 0 0 1 6-6z"/><path d="M9 19h6a3 3 0 0 1-6 0z"/>',
    exit: '<path d="M4 3h10v4h-2V5H6v14h6v-2h2v4H4z"/><path d="M15 7l5 5-5 5v-3H9v-4h6z"/>',
  };
  App.icon = (name, cls = '') =>
    `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">${ICONS[name] || ''}</svg>`;

  /* ── 토스트 ─────────────────────────────── */
  let toastTimer;
  App.toast = (msg) => {
    const el = App.$('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  };

  /* ── 시트(팝업 창) ─────────────────────── */
  App.sheet = (title, html, opts = {}) => {
    const wrap = document.createElement('div');
    wrap.className = 'sheet-wrap' + (opts.dialog ? ' as-dialog' : '');
    wrap.innerHTML = `
      <div class="sheet win ${opts.cls || ''}" role="dialog" aria-modal="true" aria-label="${App.esc(title)}">
        <div class="titlebar"><span>${App.esc(title)}</span>
          <button class="tb-close" aria-label="닫기">${App.icon('close')}</button></div>
        <div class="sheet-body">${html}</div>
      </div>`;
    document.body.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add('open'));
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      wrap.classList.remove('open');
      document.removeEventListener('keydown', onKey);
      setTimeout(() => wrap.remove(), 220);
      opts.onClose && opts.onClose();
    };
    const onKey = (e) => e.key === 'Escape' && close();
    document.addEventListener('keydown', onKey);
    wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
    wrap.querySelector('.tb-close').addEventListener('click', close);
    const api = { el: wrap.querySelector('.sheet-body'), close };
    opts.onMount && opts.onMount(api);
    return api;
  };

  /* 확인 창: await App.confirm({...}) → true/false */
  App.confirm = ({ title = '확인', msg = '', ok = '확인', cancel = '취소', danger = false }) =>
    new Promise((resolve) => {
      let answered = false;
      App.sheet(title, `
        <div class="confirm">
          <p>${msg}</p>
          <div class="row2">
            <button class="btn ghost" data-act="no">${App.esc(cancel)}</button>
            <button class="btn ${danger ? 'danger-btn' : ''}" data-act="yes">${App.esc(ok)}</button>
          </div>
        </div>`, {
        dialog: true,
        onClose: () => { if (!answered) resolve(false); },
        onMount: ({ el, close }) => {
          el.querySelector('[data-act=yes]').onclick = () => { answered = true; resolve(true); close(); };
          el.querySelector('[data-act=no]').onclick = () => { answered = true; resolve(false); close(); };
          setTimeout(() => el.querySelector('[data-act=yes]').focus(), 230);
        },
      });
    });

  /* ── 화면 전환 (해시 #home 등) ─────────── */
  App.views = {};
  App.TABS = ['player', 'calendar', 'home', 'dex', 'quiz'];
  App.current = null;
  App.go = (name) => {
    if (!App.TABS.includes(name)) name = 'home';
    if (location.hash !== '#' + name) history.replaceState(null, '', '#' + name);
    App.show(name);
  };
  App.show = (name) => {
    if (!App.TABS.includes(name)) name = 'home';
    App.current = name;
    App.$$('.view').forEach((v) => (v.hidden = v.id !== 'view-' + name));
    App.$$('.nav-btn').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
    const v = App.views[name];
    v && v.render(App.$('#view-' + name));
    window.scrollTo(0, 0);
  };
  App.refresh = () => App.current && App.show(App.current);
})();
