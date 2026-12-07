/* 그림: 앨범 커버(이미지가 없을 때 자동으로 그림). 공유 카드는 card.js */
(function () {
  const App = window.App;
  const INK = '#2A2142';
  let uid = 0;

  function rng(seed) {
    let h = 0;
    for (const ch of seed) h = (Math.imul(h, 31) + ch.codePointAt(0)) | 0;
    return () => {
      h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5) | 0;
      return ((h >>> 0) % 10000) / 10000;
    };
  }
  const sparkle = (cx, cy, r) =>
    `M${cx} ${cy - r}Q${cx} ${cy} ${cx + r} ${cy}Q${cx} ${cy} ${cx} ${cy + r}Q${cx} ${cy} ${cx - r} ${cy}Q${cx} ${cy} ${cx} ${cy - r}Z`;
  const heart = (x, y, s, fill, op = 1) =>
    `<path transform="translate(${x} ${y}) scale(${s})" d="M0 4L-4.5-.5A2.6 2.6 0 0 1 0-3.6 2.6 2.6 0 0 1 4.5-.5Z" fill="${fill}" opacity="${op}"/>`;

  const PATTERNS = {
    hearts(al, r) {
      let b = '';
      for (let i = 0; i < 14; i++) b += heart(r() * 200, r() * 200, 1 + r() * 2.2, '#fff', 0.35 + r() * 0.4);
      b += heart(100, 92, 9, '#fff', 0.9) + heart(100, 92, 7.4, al.color, 0.85);
      return b;
    },
    grid(al) {
      let b = `<circle cx="100" cy="88" r="38" fill="#fff" opacity=".85"/><circle cx="100" cy="88" r="30" fill="${al.color}" opacity=".55"/>`;
      b += `<rect y="110" width="200" height="90" fill="${INK}" opacity=".18"/>`;
      for (let i = 0; i < 7; i++) {
        const y = 112 + Math.pow(i, 1.7) * 4.6;
        b += `<line x1="0" x2="200" y1="${y}" y2="${y}" stroke="#fff" stroke-width="1.4" opacity=".8"/>`;
      }
      for (let i = -6; i <= 6; i++)
        b += `<line x1="${100 + i * 8}" y1="110" x2="${100 + i * 40}" y2="200" stroke="#fff" stroke-width="1.2" opacity=".7"/>`;
      return b;
    },
    stars(al, r) {
      let b = `<rect width="200" height="200" fill="${INK}" opacity=".55"/>`;
      b += `<circle cx="140" cy="62" r="26" fill="#FFF6C8"/><circle cx="152" cy="54" r="24" fill="${al.color}" opacity=".95"/>`;
      for (let i = 0; i < 16; i++) b += `<path d="${sparkle(r() * 200, r() * 200, 1.5 + r() * 5)}" fill="#fff" opacity="${0.5 + r() * 0.5}"/>`;
      return b;
    },
  };

  App.coverSVG = (song, opts = {}) => {
    const al = song.album;
    const id = 'cv' + uid++;
    const r = rng(al.id);
    const body = (PATTERNS[al.pattern] || PATTERNS.hearts)(al, r);
    const showSong = song.titleTrack || opts.album;
    const main = opts.album ? al.title : song.title;
    const size = Math.min(24, Math.floor(320 / Math.max(main.length, 6)));
    const label = showSong
      ? `<text x="100" y="164" text-anchor="middle" font-family="Galmuri11" font-weight="700" font-size="${size}" fill="#fff" stroke="${INK}" stroke-width="3" paint-order="stroke">${App.esc(main)}</text>`
      : `<g transform="translate(150 150) rotate(-12)"><circle r="26" fill="#fff" stroke="${INK}" stroke-width="2.5"/><text y="-3" text-anchor="middle" font-family="Galmuri11" font-size="9" fill="${INK}">TRACK</text><text y="12" text-anchor="middle" font-family="Galmuri11" font-weight="700" font-size="15" fill="${INK}">${String(song.no).padStart(2, '0')}</text></g>`;
    return `<svg class="cover" viewBox="0 0 200 200" role="img" aria-label="${App.esc(al.title)} 커버">
      <defs>
        <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${al.color}"/><stop offset="1" stop-color="#fff"/></linearGradient>
        <linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient>
      </defs>
      <rect width="200" height="200" fill="url(#${id}g)"/>
      ${body}
      <text x="12" y="22" font-family="Galmuri11" font-size="10" fill="#fff" stroke="${INK}" stroke-width="2.4" paint-order="stroke">${App.esc(App.G.group.name)}</text>
      ${label}
      <rect width="200" height="200" fill="url(#${id}s)"/>
    </svg>`;
  };

  /* 내가 바꾼 앨범 커버: 360px 저화질 JPEG로 줄여 이 기기 IndexedDB에만 저장 (백업 제외) */
  const CK = (id) => `cover:${App.G.storageKey || App.G.group.name}:${id}`;
  App.customCovers = {};
  const tx = (mode, fn) => new Promise((res, rej) => {
    const r = indexedDB.open('dailyline-files', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files');
    r.onerror = () => rej(r.error);
    r.onsuccess = () => { const t = r.result.transaction('files', mode); const q = fn(t.objectStore('files')); t.oncomplete = () => res(q.result); t.onerror = () => rej(t.error); };
  });
  App.loadCovers = async () => {
    let n = 0;
    try { for (const al of App.albums) { const b = await tx('readonly', (st) => st.get(CK(al.id))); if (b) { App.customCovers[al.id] = URL.createObjectURL(b); n++; } } } catch (e) {}
    if (n) App.refresh();
  };
  setTimeout(App.loadCovers, 0);
  App.setCover = async (albumId, file) => {
    const bmp = await createImageBitmap(file);
    const side = Math.min(bmp.width, bmp.height), S = 360;
    const c = document.createElement('canvas'); c.width = c.height = S;
    c.getContext('2d').drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, S, S);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.72));
    let kept = true;
    try { await tx('readwrite', (st) => st.put(blob, CK(albumId))); } catch (e) { kept = false; }
    if (App.customCovers[albumId]) URL.revokeObjectURL(App.customCovers[albumId]);
    App.customCovers[albumId] = URL.createObjectURL(blob);
    return kept;
  };
  App.resetCover = async (albumId) => {
    try { await tx('readwrite', (st) => st.delete(CK(albumId))); } catch (e) {}
    if (App.customCovers[albumId]) URL.revokeObjectURL(App.customCovers[albumId]);
    delete App.customCovers[albumId];
  };

  /* 커버: 내가 바꾼 커버 → 지정 이미지 → 타이틀곡 영상 썸네일 → 자동 그림 */
  App.cover = (song, opts) => {
    const yt = App.youtubeId(song.youtube);
    const src = App.customCovers[song.album.id] || song.cover || (song.titleTrack && song.mv && yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : '') || song.album.cover;
    return src
      ? `<img class="cover" src="${App.esc(src)}" alt="${App.esc(song.title)} 커버" loading="lazy">`
      : App.coverSVG(song, opts);
  };
})();
