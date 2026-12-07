/* 배경: 멤버 색 버블이 떠다니고, 폰을 기울이면 굴러가고, 서로 부딪히면 튕겨요 */
(function () {
  const App = window.App;
  const cv = document.getElementById('bg');
  const ctx = cv.getContext('2d');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let W = 0, H = 0, dpr = 1, raf = 0, last = 0, t = 0;
  let gx = 0, gy = 0, tiltOn = false, listening = false;
  let balls = [];

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    balls.forEach((b) => { b.x = Math.min(Math.max(b.x, b.r), W - b.r); b.y = Math.min(Math.max(b.y, b.r), H - b.r); });
  }

  function make() {
    const scale = Math.min(Math.max(Math.min(W, H) / 420, 0.8), 1.6);
    balls = [];
    App.members.forEach((m, i) => {
      for (let k = 0; k < 2; k++) {
        const r = (24 + Math.random() * 30) * scale;
        balls.push({ c: m.color, r, m: r * r, x: r + Math.random() * (W - 2 * r), y: r + Math.random() * (H - 2 * r),
          vx: (Math.random() - 0.5) * 0.8, vy: (Math.random() - 0.5) * 0.8, ph: i * 1.7 + k });
      }
    });
  }

  function onTilt(e) {
    if (e.gamma == null) return;
    tiltOn = true;
    gx = Math.sin((e.gamma * Math.PI) / 180);
    gy = Math.sin((Math.max(-90, Math.min(90, e.beta)) * Math.PI) / 180);
  }
  function listen(on) {
    if (on && !listening) { window.addEventListener('deviceorientation', onTilt); listening = true; }
    if (!on && listening) { window.removeEventListener('deviceorientation', onTilt); listening = false; tiltOn = false; }
  }

  function step(dt) {
    t += dt;
    const useTilt = tiltOn && App.S.settings.tilt;
    for (const b of balls) {
      if (useTilt) { b.vx += gx * 0.35 * dt; b.vy += gy * 0.35 * dt; }
      else { b.vx += Math.sin(t * 0.004 + b.ph) * 0.006 * dt; b.vy += Math.cos(t * 0.003 + b.ph) * 0.006 * dt; }
      const damp = useTilt ? 0.992 : 0.985;
      b.vx *= Math.pow(damp, dt); b.vy *= Math.pow(damp, dt);
      const sp = Math.hypot(b.vx, b.vy), max = useTilt ? 14 : 1.2;
      if (sp > max) { b.vx *= max / sp; b.vy *= max / sp; }
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.75; }
      if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * 0.75; }
      if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy) * 0.75; }
      if (b.y > H - b.r) { b.y = H - b.r; b.vy = -Math.abs(b.vy) * 0.75; }
    }
    for (let i = 0; i < balls.length; i++) {
      for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i], b = balls[j];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = a.r + b.r;
        if (d >= min || d === 0) continue;
        const nx = dx / d, ny = dy / d, over = min - d, tm = a.m + b.m;
        a.x -= nx * over * (b.m / tm); a.y -= ny * over * (b.m / tm);
        b.x += nx * over * (a.m / tm); b.y += ny * over * (a.m / tm);
        const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rv > 0) continue;
        const jimp = (-(1 + 0.85) * rv) / (1 / a.m + 1 / b.m);
        a.vx -= (jimp * nx) / a.m; a.vy -= (jimp * ny) / a.m;
        b.vx += (jimp * nx) / b.m; b.vy += (jimp * ny) / b.m;
      }
    }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const dark = getComputedStyle(document.documentElement).colorScheme.includes('dark') &&
      (document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches));
    for (const b of balls) {
      const g = ctx.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.1, b.x, b.y, b.r);
      g.addColorStop(0, 'rgba(255,255,255,.55)');
      g.addColorStop(0.45, b.c + (dark ? '40' : '38'));
      g.addColorStop(1, b.c + (dark ? '70' : '60'));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = b.c + '90'; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      ctx.beginPath(); ctx.ellipse(b.x - b.r * 0.38, b.y - b.r * 0.42, b.r * 0.22, b.r * 0.12, -0.6, 0, Math.PI * 2); ctx.fill();
    }
  }

  function loop(now) {
    const dt = Math.min((now - (last || now)) / 16.67, 3);
    last = now;
    step(dt); draw();
    raf = requestAnimationFrame(loop);
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; last = 0; }

  function sync() {
    const st = App.S.settings;
    const on = st.bubbles;
    cv.hidden = !on;
    listen(on && st.tilt);
    stop();
    if (!on) return;
    if (!balls.length) make();
    if (reduce.matches || document.hidden) { draw(); return; }
    raf = requestAnimationFrame(loop);
  }

  App.bubbles = {
    sync,
    recolor() { make(); sync(); },
    async askTilt() {
      try {
        const D = window.DeviceOrientationEvent;
        if (!D) return false;
        if (typeof D.requestPermission === 'function') return (await D.requestPermission()) === 'granted';
        return true;
      } catch (e) { return false; }
    },
  };

  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener && reduce.addEventListener('change', sync);
  resize();
})();
