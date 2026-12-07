/* 인스타 스토리용 공유 카드 (1080×1920)
   템플릿 2개: desk(데스크톱 창) / phone(폴더폰 문자). 넣을 정보는 체크칸으로 고름 */
(function () {
  const App = window.App;
  const { esc, icon } = App;
  const INK = '#2A2142';
  const W = 1080, H = 1920;
  const F = (w, px) => `${w} ${px}px Galmuri11, sans-serif`;
  const mix = (a, b, t) => {
    const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const A = p(a), B = p(b);
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
  };

  const OPTS = [
    ['group', '그룹명'], ['date', '날짜'], ['song', '곡 제목'], ['album', '앨범·발매일'],
    ['parts', '파트 멤버'], ['dex', '도감 번호'], ['streak', '연속 출석'],
  ];
  const STYLES = [['desk', '데스크톱 창'], ['phone', '폴더폰 문자'], ['photo', '내 사진']];

  /* ── 내 사진: 이 기기 IndexedDB에만 저장 (백업에는 안 들어가요) ── */
  const PKEY = 'photo:' + (App.G.storageKey || App.G.group.name);
  let photoBmp = null, photoLoaded = false;
  const idb = () => new Promise((res, rej) => {
    const r = indexedDB.open('dailyline-files', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  const idbDo = async (mode, fn) => { const db = await idb(); return new Promise((res, rej) => {
    const t = db.transaction('files', mode); const rq = fn(t.objectStore('files'));
    t.oncomplete = () => res(rq.result); t.onerror = () => rej(t.error); }); };
  const toBmp = (blob) => (window.createImageBitmap ? createImageBitmap(blob) : new Promise((res, rej) => {
    const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = URL.createObjectURL(blob); }));
  async function getPhoto() {
    if (photoLoaded) return photoBmp;
    photoLoaded = true;
    try { const b = await idbDo('readonly', (st) => st.get(PKEY)); if (b) photoBmp = await toBmp(b); } catch (e) {}
    return photoBmp;
  }
  async function setPhoto(file) {
    const src = await toBmp(file);
    const k = Math.min(1, 2000 / Math.max(src.width, src.height));
    const c = document.createElement('canvas');
    c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
    photoBmp = await toBmp(blob); photoLoaded = true;
    try { await idbDo('readwrite', (st) => st.put(blob, PKEY)); return true; } catch (e) { return false; }
  }
  async function delPhoto() {
    photoBmp = null; photoLoaded = true;
    try { await idbDo('readwrite', (st) => st.delete(PKEY)); } catch (e) {}
  }

  function rng(seed) {
    let h = 7;
    for (const ch of seed) h = (Math.imul(h, 31) + ch.codePointAt(0)) | 0;
    return () => { h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5) | 0; return ((h >>> 0) % 10000) / 10000; };
  }
  function rr(x, X, Y, w, h, r) { x.beginPath(); x.roundRect ? x.roundRect(X, Y, w, h, r) : x.rect(X, Y, w, h); }
  function sparkle(x, cx, cy, r, fill = '#fff', stroke) {
    x.beginPath(); x.moveTo(cx, cy - r);
    x.quadraticCurveTo(cx, cy, cx + r, cy); x.quadraticCurveTo(cx, cy, cx, cy + r);
    x.quadraticCurveTo(cx, cy, cx - r, cy); x.quadraticCurveTo(cx, cy, cx, cy - r);
    x.fillStyle = fill; x.fill();
    if (stroke) { x.lineWidth = Math.max(3, r * 0.08); x.strokeStyle = stroke; x.stroke(); }
  }
  /* 픽셀 하트 (도트 그림) */
  const HEART = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];
  function pixelHeart(x, cx, cy, px, fill) {
    const w = 7 * px, h = 6 * px;
    HEART.forEach((row, j) => [...row].forEach((c, i) => {
      if (c !== '1') return;
      x.fillStyle = INK; x.fillRect(cx - w / 2 + i * px - 3, cy - h / 2 + j * px - 3, px + 6, px + 6);
    }));
    HEART.forEach((row, j) => [...row].forEach((c, i) => {
      if (c !== '1') return;
      x.fillStyle = fill; x.fillRect(cx - w / 2 + i * px, cy - h / 2 + j * px, px, px);
    }));
    x.fillStyle = '#fff'; x.fillRect(cx - w / 2 + px, cy - h / 2 + px, px, px);
  }
  function wrapText(x, text, maxW) {
    const out = []; let cur = '';
    for (const w of text.split(' ')) {
      const t = cur ? cur + ' ' + w : w;
      if (x.measureText(t).width <= maxW) { cur = t; continue; }
      if (cur) out.push(cur);
      if (x.measureText(w).width <= maxW) { cur = w; continue; }
      cur = '';
      for (const ch of w) { if (x.measureText(cur + ch).width > maxW) { out.push(cur); cur = ch; } else cur += ch; }
    }
    if (cur) out.push(cur);
    return out;
  }
  function fitLyric(x, text, maxW, maxLines, start, min) {
    let size = start, rows;
    do { x.font = F(700, size); rows = wrapText(x, text, maxW); size -= 4; } while (rows.length > maxLines && size >= min);
    return { rows, size: size + 4 };
  }
  /* 크롬(금속) 글씨 */
  function chromeText(x, text, cx, y, size, c1, c2, maxW = 960) {
    x.font = F(700, size);
    while (x.measureText(text).width > maxW && size > 40) { size -= 4; x.font = F(700, size); }
    x.textAlign = 'center'; x.lineJoin = 'round';
    x.lineWidth = size * 0.26; x.strokeStyle = INK;
    x.strokeText(text, cx + 9, y + 9); x.fillStyle = INK; x.fillText(text, cx + 9, y + 9);
    x.strokeText(text, cx, y);
    const g = x.createLinearGradient(0, y - size * 0.8, 0, y + size * 0.1);
    g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.42, c2); g.addColorStop(0.5, '#FFFFFF');
    g.addColorStop(0.56, c1); g.addColorStop(1, '#FFF0F8');
    x.fillStyle = g; x.fillText(text, cx, y);
    x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,.8)'; x.strokeText(text, cx, y);
  }
  /* 홀로그램 배경 */
  function holo(x, al, accent, seed, pinkish) {
    const g = x.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, pinkish ? '#FFD6EC' : al.color); g.addColorStop(0.5, '#FFFFFF'); g.addColorStop(1, accent);
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    const blobs = [['#FFB3DE', 120, 300, 520], ['#A8F0FF', 960, 620, 560], ['#E6FFA0', 180, 1300, 480], ['#CDB8FF', 900, 1650, 560], ['#FFFFFF', 540, 980, 420]];
    blobs.forEach(([c, bx, by, r]) => {
      const rg = x.createRadialGradient(bx, by, 0, bx, by, r);
      rg.addColorStop(0, c + 'CC'); rg.addColorStop(1, c + '00');
      x.fillStyle = rg; x.fillRect(0, 0, W, H);
    });
    x.save(); x.globalAlpha = 0.18; x.translate(W / 2, H / 2); x.rotate(-0.5);
    for (let i = -1800; i < 1800; i += 220) {
      const sg = x.createLinearGradient(i, 0, i + 120, 0);
      sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, '#fff'); sg.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = sg; x.fillRect(i, -1800, 120, 3600);
    }
    x.restore();
    x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = 2;
    for (let i = 0; i <= W; i += 60) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, H); x.stroke(); }
    for (let i = 0; i <= H; i += 60) { x.beginPath(); x.moveTo(0, i); x.lineTo(W, i); x.stroke(); }
    const r = rng(seed);
    for (let i = 0; i < 140; i++) {
      x.fillStyle = ['#fff', '#fff', '#FFE3F3', '#E9FFF9', '#FFFBD6'][i % 5];
      x.globalAlpha = 0.5 + r() * 0.5;
      const s = 2 + r() * 5; x.fillRect(r() * W, r() * H, s, s);
    }
    x.globalAlpha = 1;
    for (let i = 0; i < 12; i++) sparkle(x, r() * W, r() * H, 10 + r() * 26);
  }
  function pill(x, text, cx, y, size, fill, color = INK) {
    x.font = F(700, size);
    const w = x.measureText(text).width + size * 1.6, h = size * 1.7;
    x.fillStyle = INK; rr(x, cx - w / 2 + 6, y + 6, w, h, h / 2); x.fill();
    x.fillStyle = fill; rr(x, cx - w / 2, y, w, h, h / 2); x.fill();
    x.lineWidth = 6; x.strokeStyle = INK; x.stroke();
    x.fillStyle = color; x.textAlign = 'center'; x.fillText(text, cx, y + h * 0.68);
    return h;
  }
  function burst(x, cx, cy, r, fill, lines, rot = -0.2) {
    x.save(); x.translate(cx, cy); x.rotate(rot);
    x.beginPath();
    for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12, rad = i % 2 ? r * 0.8 : r; x.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); }
    x.closePath(); x.fillStyle = fill; x.fill(); x.lineWidth = 7; x.strokeStyle = INK; x.stroke();
    x.fillStyle = INK; x.textAlign = 'center';
    lines.forEach(([t, s], i) => { x.font = F(700, s); x.fillText(t, 0, (i - (lines.length - 1) / 2) * s * 1.15 + s * 0.35); });
    x.restore();
  }
  function cd(x, cx, cy, R, c1, c2) {
    const g = x.createConicGradient ? x.createConicGradient(0, cx, cy) : null;
    if (g) { ['#FFFFFF', c1, '#C9F7FF', '#FFFFFF', c2, '#FFF3B0', '#FFFFFF'].forEach((c, i, a) => g.addColorStop(i / (a.length - 1), c)); }
    x.fillStyle = g || c1; x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.fill();
    x.lineWidth = 8; x.strokeStyle = INK; x.stroke();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(cx, cy, R * 0.26, 0, Math.PI * 2); x.fill(); x.stroke();
    x.beginPath(); x.arc(cx, cy, R * 0.1, 0, Math.PI * 2); x.fillStyle = INK; x.fill();
  }

  function info(lineId, day) {
    const l = App.lineMap[lineId], s = l.song, al = s.album;
    const d = App.S.draws[day] || null;
    return { l, s, al, d, names: App.partNames(l.parts), colors: App.partColors(l.parts) };
  }
  const dateText = (day) => `${App.dot(day)} (${App.weekday(day)})`;

  /* ── 템플릿 1: 데스크톱 창 ── */
  function drawDesk(x, I, day, show, accent, accent2) {
    const { l, s, al, d, names, colors } = I;
    holo(x, al, accent, l.id, false);
    let y = 120;
    if (show.group) { chromeText(x, App.G.group.name, W / 2, y + 120, 124, accent, accent2); y += 170; }
    if (show.date) { pill(x, `♥ ${dateText(day)} ♥`, W / 2, y + 10, 38, '#FFFFFF'); y += 110; }
    sparkle(x, 120, 150, 40, '#fff', INK); sparkle(x, 980, 300, 30, '#FFF6B0', INK);

    const PX = 80, PW = 920, PY = Math.max(y + 40, 260), PH = 1000;
    x.fillStyle = INK; rr(x, PX + 22, PY + 22, PW, PH, 34); x.fill();
    x.fillStyle = '#fff'; rr(x, PX, PY, PW, PH, 34); x.fill();
    x.save(); rr(x, PX, PY, PW, PH, 34); x.clip();
    x.strokeStyle = '#EFE8FF'; x.lineWidth = 3;
    for (let ly = PY + 170; ly < PY + PH; ly += 66) { x.beginPath(); x.moveTo(PX, ly); x.lineTo(PX + PW, ly); x.stroke(); }
    const tg = x.createLinearGradient(PX, 0, PX + PW, 0);
    tg.addColorStop(0, accent); tg.addColorStop(1, al.color);
    x.fillStyle = tg; x.fillRect(PX, PY, PW, 104);
    x.fillStyle = 'rgba(255,255,255,.18)';
    for (let i = -100; i < PW; i += 46) { x.beginPath(); x.moveTo(PX + i, PY + 104); x.lineTo(PX + i + 24, PY + 104); x.lineTo(PX + i + 84, PY); x.lineTo(PX + i + 60, PY); x.fill(); }
    x.fillStyle = INK; x.fillRect(PX, PY + 104, PW, 8);
    x.restore();
    rr(x, PX, PY, PW, PH, 34); x.lineWidth = 9; x.strokeStyle = INK; x.stroke();
    x.textAlign = 'left'; x.font = F(700, 42); x.lineWidth = 8; x.strokeStyle = INK;
    x.strokeText('today_lyric.txt', PX + 36, PY + 66); x.fillStyle = '#fff'; x.fillText('today_lyric.txt', PX + 36, PY + 66);
    ['_', '□', '×'].forEach((g, i) => {
      const bx = PX + PW - 196 + i * 58, by = PY + 28;
      x.fillStyle = '#fff'; x.fillRect(bx, by, 46, 46); x.lineWidth = 6; x.strokeStyle = INK; x.strokeRect(bx, by, 46, 46);
      x.fillStyle = INK; x.font = F(700, 34); x.textAlign = 'center'; x.fillText(g, bx + 23, by + 36);
    });

    const bottomH = (show.song ? 64 : 0) + (show.album ? 50 : 0) + (show.parts && names.length ? 100 : 0);
    const areaTop = PY + 150, areaH = PH - 190 - bottomH;
    if (show.dex) { x.textAlign = 'left'; x.fillStyle = '#8A80A8'; x.font = F(700, 36); x.fillText(`${App.dexNo(l)} / ${App.lines.length}`, PX + 44, PY + 168); }
    const { rows, size } = fitLyric(x, l.text, 760, 5, 92, 56);
    const lh = size * 1.38;
    const top = areaTop + (areaH - rows.length * lh) / 2 + size * 0.9;
    x.textAlign = 'center'; x.fillStyle = INK; x.font = F(700, size);
    rows.forEach((row, i) => x.fillText(row, W / 2, top + i * lh));
    let by = PY + PH - 40 - bottomH;
    if (show.parts && names.length) { pill(x, '♪ ' + names.join(' · '), W / 2, by, 36, colors[0] || accent, '#fff'); by += 100; }
    if (show.song) { x.fillStyle = INK; x.font = F(700, 48); x.textAlign = 'center'; x.fillText(s.title, W / 2, by + 44); by += 64; }
    if (show.album) { x.fillStyle = '#6B6286'; x.font = F(400, 32); x.fillText(`${al.title} · ${al.type} · ${App.dot(al.release)}`, W / 2, by + 34); }

    if (d) burst(x, PX + PW - 40, PY + 150, 92, d.isNew ? '#C9F25B' : '#FFE16B', d.isNew ? [['NEW!', 44]] : [[`${d.round}회차`, 36]], 0.25);
    if (show.streak) burst(x, PX + PW - 100, PY + PH + 50, 104, '#FFB3DE', [['연속', 30], [`${App.streak()}일째`, 40]], -0.2);

    const gy = PY + PH + 70;
    if (show.dex && gy + 120 < H) {
      const got = App.collectedCount(), tot = App.lines.length;
      x.textAlign = 'left'; x.fillStyle = INK; x.font = F(700, 34);
      x.fillText(`LYRIC DEX LOADING... ${got}/${tot}`, 110, gy + 40);
      const bw = 580, bx = 110, byy = gy + 62;
      x.fillStyle = '#fff'; rr(x, bx, byy, bw, 46, 23); x.fill(); x.lineWidth = 6; x.strokeStyle = INK; x.stroke();
      x.save(); rr(x, bx + 6, byy + 6, Math.max(30, (bw - 12) * got / tot), 34, 17); x.clip();
      for (let i = 0; i < bw; i += 30) { x.fillStyle = i % 60 ? accent2 : accent; x.fillRect(bx + i, byy, 30, 46); }
      x.restore();
    }
    pixelHeart(x, 150, H - 210, 14, accent);
    pixelHeart(x, 260, H - 120, 9, '#FFE16B');
    cd(x, 930, H - 150, 190, accent, al.color);
    x.textAlign = 'left'; x.fillStyle = INK; x.font = F(400, 28); x.globalAlpha = 0.75;
    x.fillText('DAILY LINE ✦ ' + App.G.group.fandom, 60, H - 40); x.globalAlpha = 1;
  }

  /* ── 템플릿 2: 폴더폰 문자 ── */
  function drawPhone(x, I, day, show, accent, accent2) {
    const { l, s, al, d, names } = I;
    holo(x, al, accent, l.id + 'p', true);
    if (show.group) chromeText(x, App.G.group.name, W / 2, 210, 110, accent, accent2);
    const BX = 170, BW = 740, BY = show.group ? 290 : 200, BH = 960;

    // 줄(폰줄) + 참
    x.lineWidth = 6; x.strokeStyle = INK;
    x.beginPath(); x.moveTo(BX + 40, BY + 60); x.bezierCurveTo(60, BY + 140, 60, BY + 300, 110, BY + 420); x.stroke();
    App.members.forEach((m, i) => {
      const t = (i + 1) / (App.members.length + 1);
      const px = BX + 40 + (110 - BX - 40) * t - Math.sin(t * Math.PI) * 70, py = BY + 60 + 360 * t;
      x.fillStyle = m.color; x.beginPath(); x.arc(px, py, 20, 0, Math.PI * 2); x.fill(); x.lineWidth = 5; x.stroke();
      x.fillStyle = 'rgba(255,255,255,.8)'; x.beginPath(); x.arc(px - 6, py - 6, 6, 0, Math.PI * 2); x.fill();
    });
    pixelHeart(x, 110, BY + 480, 16, accent);

    // 윗판
    const bg = x.createLinearGradient(BX, 0, BX + BW, 0);
    bg.addColorStop(0, accent); bg.addColorStop(0.5, '#FFFFFF'); bg.addColorStop(1, accent2);
    x.fillStyle = INK; rr(x, BX + 18, BY + 18, BW, BH, 80); x.fill();
    x.fillStyle = bg; rr(x, BX, BY, BW, BH, 80); x.fill(); x.lineWidth = 9; x.strokeStyle = INK; x.stroke();
    x.fillStyle = 'rgba(255,255,255,.55)'; rr(x, BX + 40, BY + 26, BW - 80, 40, 20); x.fill();
    x.fillStyle = INK; rr(x, W / 2 - 70, BY + 70, 140, 16, 8); x.fill();

    // 화면
    const SX = BX + 60, SY = BY + 120, SW = BW - 120, SH = BH - 250;
    const sg = x.createLinearGradient(0, SY, 0, SY + SH);
    sg.addColorStop(0, '#F5FCFF'); sg.addColorStop(1, '#D9ECFF');
    x.fillStyle = sg; rr(x, SX, SY, SW, SH, 28); x.fill(); x.lineWidth = 9; x.strokeStyle = INK; x.stroke();
    x.save(); rr(x, SX, SY, SW, SH, 28); x.clip();
    x.fillStyle = 'rgba(42,33,66,.06)';
    for (let i = SY; i < SY + SH; i += 8) x.fillRect(SX, i, SW, 2);
    // 상태바
    x.fillStyle = INK;
    for (let i = 0; i < 4; i++) x.fillRect(SX + 30 + i * 18, SY + 54 - i * 10, 12, 10 + i * 10);
    x.font = F(700, 30); x.textAlign = 'center';
    x.fillText(show.date ? dateText(day) : '♥ ♥ ♥', SX + SW / 2, SY + 52);
    x.strokeStyle = INK; x.lineWidth = 4; x.strokeRect(SX + SW - 90, SY + 26, 54, 28); x.fillRect(SX + SW - 36, SY + 34, 6, 12);
    for (let i = 0; i < 3; i++) x.fillRect(SX + SW - 85 + i * 17, SY + 31, 13, 18);
    // 헤더
    x.fillStyle = accent; x.fillRect(SX, SY + 76, SW, 76);
    x.fillStyle = INK; x.fillRect(SX, SY + 150, SW, 5);
    x.fillStyle = '#fff'; x.fillRect(SX + 30, SY + 92, 62, 44); x.lineWidth = 5; x.strokeStyle = INK; x.strokeRect(SX + 30, SY + 92, 62, 44);
    x.beginPath(); x.moveTo(SX + 30, SY + 92); x.lineTo(SX + 61, SY + 118); x.lineTo(SX + 92, SY + 92); x.stroke();
    x.textAlign = 'left'; x.font = F(700, 36); x.lineWidth = 7; x.strokeText('새 메시지 1통', SX + 112, SY + 128);
    x.fillStyle = '#fff'; x.fillText('새 메시지 1통', SX + 112, SY + 128);
    if (show.dex) { x.textAlign = 'right'; x.font = F(700, 28); x.fillStyle = '#fff'; x.strokeText(App.dexNo(l), SX + SW - 26, SY + 126); x.fillText(App.dexNo(l), SX + SW - 26, SY + 126); }
    // 본문
    let ty = SY + 210;
    x.textAlign = 'left'; x.fillStyle = '#5B5378'; x.font = F(700, 30);
    if (show.parts && names.length) { x.fillText(`From. ${names.join(', ')}`, SX + 34, ty); ty += 20; }
    const tail = (show.song ? 64 : 0) + (show.album ? 44 : 0);
    const { rows, size } = fitLyric(x, l.text, SW - 80, 6, 70, 44);
    const lh = size * 1.42;
    const avail = SY + SH - 90 - tail - ty;
    let ly = ty + Math.max(30, (avail - rows.length * lh) / 2) + size * 0.8;
    x.fillStyle = INK; x.font = F(700, size); x.textAlign = 'left';
    rows.forEach((row, i) => x.fillText(row, SX + 40, ly + i * lh));
    let my = SY + SH - 96 - tail + 40;
    x.textAlign = 'right';
    if (show.song) { x.fillStyle = INK; x.font = F(700, 38); x.fillText(`─ ${s.title}`, SX + SW - 36, my + 20); my += 64; }
    if (show.album) { x.fillStyle = '#6B6286'; x.font = F(400, 28); x.fillText(`${al.title} · ${App.dot(al.release)}`, SX + SW - 36, my + 6); }
    // 소프트키
    x.fillStyle = INK; x.fillRect(SX, SY + SH - 62, SW, 62);
    x.fillStyle = '#fff'; x.font = F(700, 30); x.textAlign = 'left'; x.fillText('메뉴', SX + 30, SY + SH - 20);
    x.textAlign = 'right'; x.fillText('답장', SX + SW - 30, SY + SH - 20);
    x.textAlign = 'center'; x.fillStyle = '#C9F25B'; x.fillText('♥ 저장 ♥', SX + SW / 2, SY + SH - 20);
    x.restore();
    x.fillStyle = INK; x.font = F(700, 30); x.textAlign = 'center'; x.globalAlpha = 0.65;
    x.fillText('DAILY LINE', W / 2, BY + BH - 52); x.globalAlpha = 1;

    // 경첩
    const HY = BY + BH - 6;
    const hg = x.createLinearGradient(0, HY, 0, HY + 70);
    hg.addColorStop(0, '#FFFFFF'); hg.addColorStop(0.5, '#C9C3DE'); hg.addColorStop(1, '#FFFFFF');
    x.fillStyle = hg; rr(x, BX + 90, HY, BW - 180, 70, 30); x.fill(); x.lineWidth = 8; x.strokeStyle = INK; x.stroke();

    // 아랫판
    const LY = HY + 60;
    x.fillStyle = INK; rr(x, BX + 18, LY + 18, BW, 900, 80); x.fill();
    x.fillStyle = bg; rr(x, BX, LY, BW, 900, 80); x.fill(); x.lineWidth = 9; x.stroke();
    const kc = W / 2, ky = LY + 150;
    x.fillStyle = '#fff'; x.beginPath(); x.arc(kc, ky, 104, 0, Math.PI * 2); x.fill(); x.lineWidth = 8; x.stroke();
    const kg = x.createRadialGradient(kc - 14, ky - 18, 4, kc, ky, 50);
    kg.addColorStop(0, '#fff'); kg.addColorStop(0.35, accent); kg.addColorStop(1, accent);
    x.fillStyle = kg; x.beginPath(); x.arc(kc, ky, 48, 0, Math.PI * 2); x.fill(); x.stroke();
    [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dx, dy]) => {
      x.fillStyle = INK; x.beginPath();
      const ax = kc + dx * 78, ay = ky + dy * 78;
      x.moveTo(ax + dx * 12, ay + dy * 12); x.lineTo(ax - dy * 12 - dx * 8, ay + dx * 12 - dy * 8); x.lineTo(ax + dy * 12 - dx * 8, ay - dx * 12 - dy * 8); x.fill();
    });
    [[BX + 60, 'SEND'], [BX + BW - 200, 'END']].forEach(([sx, t]) => {
      x.fillStyle = '#fff'; rr(x, sx, ky - 36, 140, 72, 30); x.fill(); x.lineWidth = 6; x.stroke();
      x.fillStyle = INK; x.font = F(700, 30); x.textAlign = 'center'; x.fillText(t, sx + 70, ky + 10);
    });
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
    keys.forEach((k, i) => {
      const cx = BX + 110 + (i % 3) * 190, cy = LY + 300 + Math.floor(i / 3) * 104;
      if (cy > H) return;
      x.fillStyle = '#fff'; rr(x, cx, cy, 150, 78, 34); x.fill(); x.lineWidth = 6; x.stroke();
      x.fillStyle = INK; x.font = F(700, 40); x.textAlign = 'center'; x.fillText(k, cx + 75, cy + 54);
    });

    if (d) burst(x, BX + BW - 10, BY + 110, 90, d.isNew ? '#C9F25B' : '#FFE16B', d.isNew ? [['NEW!', 42]] : [[`${d.round}회차`, 34]], 0.25);
    if (show.streak) burst(x, BX + BW + 40, BY + 520, 96, '#FFB3DE', [['연속', 28], [`${App.streak()}일째`, 38]], 0.15);
    sparkle(x, 960, 160, 36, '#fff', INK); sparkle(x, 90, 1700, 30, '#FFF6B0', INK);
    x.textAlign = 'left'; x.fillStyle = INK; x.font = F(400, 28); x.globalAlpha = 0.8;
    x.fillText('✦ ' + App.G.group.fandom, 40, H - 40); x.globalAlpha = 1;
  }

  /* ── 템플릿 3: 내 사진 배경 + 반투명 창 ── */
  function drawPhoto(x, I, day, show, accent, accent2, img, P) {
    const { l, s, al, d, names, colors } = I;
    const paint = () => {
      if (!img) { holo(x, al, accent, l.id, true); return; }
      const k = Math.max(W / img.width, H / img.height), iw = img.width * k, ih = img.height * k;
      x.drawImage(img, (W - iw) / 2, (H - ih) / 2, iw, ih);
    };
    paint();
    const dim = [0, 0.2, 0.42][P.dim] ?? 0.2;
    if (dim) { x.fillStyle = `rgba(20,14,36,${dim})`; x.fillRect(0, 0, W, H); }
    if (!img) { x.fillStyle = INK; x.font = F(700, 40); x.textAlign = 'center'; x.globalAlpha = 0.55; x.fillText('↓ 아래에서 사진을 골라 주세요', W / 2, 200); x.globalAlpha = 1; }

    const PX = 90, PW = 900, TB = 92;
    const { rows, size } = fitLyric(x, l.text, 760, 6, 80, 46);
    const lh = size * 1.4;
    const metaH = (show.parts && names.length ? 92 : 0) + (show.song ? 60 : 0) + (show.album ? 46 : 0);
    const headH = show.group || show.date ? 64 : 0;
    const PH = TB + 50 + headH + rows.length * lh + 30 + metaH + 40;
    const PY = P.pos === 'top' ? 230 : P.pos === 'bot' ? H - PH - 300 : (H - PH) / 2;

    // 유리: 배경을 흐리게 다시 그려서 창 안에만 보이게
    x.fillStyle = 'rgba(20,14,36,.55)'; rr(x, PX + 18, PY + 18, PW, PH, 30); x.fill();
    x.save(); rr(x, PX, PY, PW, PH, 30); x.clip();
    if ('filter' in x) { x.filter = 'blur(28px)'; paint(); x.filter = 'none'; }
    x.fillStyle = 'rgba(255,255,255,.62)'; x.fillRect(PX, PY, PW, PH);
    const tg = x.createLinearGradient(PX, 0, PX + PW, 0);
    tg.addColorStop(0, accent); tg.addColorStop(1, al.color);
    x.fillStyle = tg; x.fillRect(PX, PY, PW, TB);
    x.fillStyle = 'rgba(255,255,255,.2)';
    for (let i = -100; i < PW; i += 46) { x.beginPath(); x.moveTo(PX + i, PY + TB); x.lineTo(PX + i + 24, PY + TB); x.lineTo(PX + i + 84, PY); x.lineTo(PX + i + 60, PY); x.fill(); }
    x.fillStyle = INK; x.fillRect(PX, PY + TB, PW, 7);
    x.restore();
    rr(x, PX, PY, PW, PH, 30); x.lineWidth = 8; x.strokeStyle = INK; x.stroke();
    x.textAlign = 'left'; x.font = F(700, 38); x.lineWidth = 8; x.strokeStyle = INK;
    x.strokeText('my_lyric.txt', PX + 34, PY + 60); x.fillStyle = '#fff'; x.fillText('my_lyric.txt', PX + 34, PY + 60);
    ['_', '×'].forEach((g, i) => {
      const bx = PX + PW - 130 + i * 56, by = PY + 24;
      x.fillStyle = '#fff'; x.fillRect(bx, by, 44, 44); x.lineWidth = 5; x.strokeRect(bx, by, 44, 44);
      x.fillStyle = INK; x.font = F(700, 32); x.textAlign = 'center'; x.fillText(g, bx + 22, by + 34);
    });

    let y = PY + TB + 50;
    if (headH) {
      const head = [show.group ? App.G.group.name : '', show.date ? dateText(day) : ''].filter(Boolean).join('  ·  ');
      x.fillStyle = '#5B5276'; x.font = F(700, 34); x.textAlign = 'center'; x.fillText(head, W / 2, y + 20); y += headH;
    }
    x.fillStyle = INK; x.font = F(700, size); x.textAlign = 'center';
    rows.forEach((row, i) => x.fillText(row, W / 2, y + size * 0.9 + i * lh));
    y += rows.length * lh + 30;
    if (show.parts && names.length) { pill(x, '♪ ' + names.join(' · '), W / 2, y, 34, colors[0] || accent, '#fff'); y += 92; }
    if (show.song) { x.fillStyle = INK; x.font = F(700, 44); x.fillText(s.title, W / 2, y + 42); y += 60; }
    if (show.album) { x.fillStyle = '#5B5276'; x.font = F(400, 30); x.fillText(`${al.title} · ${App.dot(al.release)}`, W / 2, y + 32); }
    if (show.dex) { x.textAlign = 'right'; x.fillStyle = '#fff'; x.font = F(700, 30); x.fillText(App.dexNo(l), PX + PW - 150, PY + 58); }

    if (d) burst(x, PX + 30, PY + PH + 6, 78, d.isNew ? '#C9F25B' : '#FFE16B', d.isNew ? [['NEW!', 36]] : [[`${d.round}회차`, 30]], -0.25);
    if (show.streak) burst(x, PX + PW - 30, PY + PH + 20, 90, '#FFB3DE', [['연속', 26], [`${App.streak()}일째`, 34]], 0.2);
    sparkle(x, PX + PW + 10, PY - 30, 34, '#fff', INK); sparkle(x, PX - 20, PY + PH + 40, 26, '#FFF6B0', INK);
    x.textAlign = 'left'; x.font = F(400, 28); x.fillStyle = '#fff'; x.globalAlpha = 0.85;
    x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 8;
    x.fillText('DAILY LINE ✦ ' + App.G.group.fandom, 40, H - 40);
    x.shadowBlur = 0; x.globalAlpha = 1;
  }

  App.renderCard = async (lineId, day, opts = {}) => {
    const card = App.S.settings.card;
    const style = opts.style || card.style;
    const show = opts.show || card.show;
    try { await Promise.all([document.fonts.load('700 80px Galmuri11'), document.fonts.load('400 40px Galmuri11')]); } catch (e) {}
    const cs = getComputedStyle(document.documentElement);
    let accent = cs.getPropertyValue('--accent').trim();
    if (!App.isHex(accent)) accent = '#FF4F9A';
    let accent2 = cs.getPropertyValue('--accent2').trim();
    if (!App.isHex(accent2)) accent2 = mix(accent, '#ffffff', 0.45);
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const x = cv.getContext('2d');
    const I = info(lineId, day);
    if (style === 'photo') drawPhoto(x, I, day, show, accent, accent2, await getPhoto(), card.photo);
    else (style === 'phone' ? drawPhone : drawDesk)(x, I, day, show, accent, accent2);
    return cv;
  };

  App.openShare = (lineId, day) => {
    day = day || App.today();
    const card = App.S.settings.card;
    let url = '', blob = null, timer = 0, ticket = 0;
    const fname = `daily-line-${day}.png`;
    App.sheet('공유 카드 만들기', `
      <div class="card-editor">
        <div class="preview-box"><img class="share-preview" alt="공유 카드 미리보기"><span class="loading">그리는 중…</span></div>
        <div class="seg" role="group" aria-label="카드 모양">
          ${STYLES.map(([k, v]) => `<button data-style="${k}" class="${card.style === k ? 'on' : ''}">${v}</button>`).join('')}
        </div>
        <div class="photo-opts" ${card.style === 'photo' ? '' : 'hidden'}>
          <div class="row2">
            <label class="file-btn btn ghost">사진 고르기<input type="file" accept="image/*" data-act="photo" hidden></label>
            <button class="btn ghost" data-act="photo-del">사진 빼기</button>
          </div>
          ${[['pos', '창 위치', [['top', '위'], ['mid', '가운데'], ['bot', '아래']]], ['dim', '사진 어둡게', [[0, '없음'], [1, '조금'], [2, '많이']]]].map(([k, label, opts]) => `
          <div class="opt-row"><span>${label}</span><div class="seg" data-pk="${k}">${opts.map(([v, t]) => `<button data-pv="${v}" class="${String(card.photo[k]) === String(v) ? 'on' : ''}">${t}</button>`).join('')}</div></div>`).join('')}
          <p class="hint">사진은 이 폰에만 저장돼요. 백업에는 들어가지 않아요.</p>
        </div>
        <fieldset class="card-opts"><legend>카드에 넣을 정보</legend>
          ${OPTS.map(([k, v]) => `<label class="chk"><input type="checkbox" data-opt="${k}" ${card.show[k] ? 'checked' : ''}><span>${v}</span></label>`).join('')}
        </fieldset>
        <div class="row2">
          <button class="btn" data-act="share">${icon('share')} 공유하기</button>
          <button class="btn ghost" data-act="save">이미지 저장</button>
        </div>
        <p class="hint center">미리보기 이미지를 길게 눌러 저장할 수도 있어요.</p>
      </div>`, {
      cls: 'sheet-share',
      onClose: () => { clearTimeout(timer); if (url) setTimeout(() => URL.revokeObjectURL(url), 1000); },
      onMount: ({ el }) => {
        const img = el.querySelector('.share-preview');
        const box = el.querySelector('.preview-box');
        const draw = async () => {
          const my = ++ticket;
          box.classList.add('busy');
          let cv;
          try { cv = await App.renderCard(lineId, day); } catch (e) { App.toast('카드를 만들지 못했어요'); return; }
          const b = await new Promise((res) => cv.toBlob(res, 'image/png'));
          if (my !== ticket) return;
          if (url) URL.revokeObjectURL(url);
          blob = b; url = URL.createObjectURL(b);
          img.src = url;
          box.classList.remove('busy');
        };
        const later = () => { clearTimeout(timer); timer = setTimeout(draw, 120); };
        el.querySelectorAll('[data-style]').forEach((b) => (b.onclick = () => {
          card.style = b.dataset.style; App.save();
          el.querySelectorAll('[data-style]').forEach((x) => x.classList.toggle('on', x === b));
          el.querySelector('.photo-opts').hidden = card.style !== 'photo';
          later();
        }));
        el.querySelectorAll('[data-pk]').forEach((g) => g.querySelectorAll('[data-pv]').forEach((b) => (b.onclick = () => {
          const v = b.dataset.pv;
          card.photo[g.dataset.pk] = g.dataset.pk === 'dim' ? +v : v; App.save();
          g.querySelectorAll('[data-pv]').forEach((x) => x.classList.toggle('on', x === b));
          later();
        })));
        el.querySelector('[data-act=photo]').onchange = async (e) => {
          const f = e.target.files[0]; e.target.value = '';
          if (!f) return;
          box.classList.add('busy');
          try { const kept = await setPhoto(f); if (!kept) App.toast('이번만 쓸게요. 이 브라우저는 사진 저장이 막혀 있어요'); }
          catch (err) { App.toast('사진을 열지 못했어요'); }
          draw();
        };
        el.querySelector('[data-act=photo-del]').onclick = async () => { await delPhoto(); draw(); };
        el.querySelectorAll('[data-opt]').forEach((c) => (c.onchange = () => { card.show[c.dataset.opt] = c.checked; App.save(); later(); }));
        el.querySelector('[data-act=share]').onclick = async () => {
          if (!blob) return;
          try {
            const file = new File([blob], fname, { type: 'image/png' });
            if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file] });
            else App.toast('여기선 바로 공유가 안 돼요. 저장한 뒤 올려 주세요.');
          } catch (e) { if (e.name !== 'AbortError') App.toast('공유하지 못했어요. 저장한 뒤 올려 주세요.'); }
        };
        el.querySelector('[data-act=save]').onclick = () => {
          if (!url) return;
          const a = document.createElement('a');
          a.href = url; a.download = fname;
          document.body.appendChild(a); a.click(); a.remove();
          App.toast('저장을 시작했어요. 안 되면 이미지를 길게 눌러 주세요.');
        };
        draw();
      },
    });
  };
})();
