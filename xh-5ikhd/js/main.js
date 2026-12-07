/* 시작 */
(function () {
  const App = window.App;
  const G = App.G;

  const site = G.site || {};
  document.title = site.title || `${G.group.name} · 오늘의 한 줄`;
  App.$('#brand').textContent = G.group.name;
  // 받침에 맞춰 을/를 (괄호 속은 무시)
  const fd = String(G.group.fandom || '').replace(/\s*\(.*\)\s*$/, '');
  const c = fd.charCodeAt(fd.length - 1);
  const josa = c >= 0xac00 && c <= 0xd7a3 ? ((c - 0xac00) % 28 ? '을' : '를') : '을(를)';
  App.$('#brand-sub').textContent = site.sub || (site.forName ? `${site.forName}의 오늘의 한 줄` : `${G.group.fandom}${josa} 위한 오늘의 한 줄`);

  App.applyTheme();
  App.$$('.nav-btn').forEach((b) => (b.onclick = () => App.go(b.dataset.tab)));
  App.$('#gear').onclick = () => App.openSettings();
  window.addEventListener('hashchange', () => App.show(location.hash.slice(1)));
  document.addEventListener('keydown', (e) => {
    if (document.querySelector('.sheet-wrap')) return;
    if (/input|textarea|select/i.test(e.target.tagName)) return;
    const v = App.views[App.current];
    v && v.key && v.key(e);
  });
  window.addEventListener('resize', () => App.current === 'player' && App.views.player.layout());

  // 자정이 지나면 날짜를 다시 계산
  let lastDay = App.today();
  setInterval(() => {
    const d = App.today();
    if (d !== lastDay) { lastDay = d; App.applyTheme(); App.refresh(); }
  }, 60000);

  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); App.installEvt = e; });

  if ('serviceWorker' in navigator && /^https:|^http:\/\/localhost|^http:\/\/127\./.test(location.href)) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  App.bubbles.sync();
  App.show(location.hash.slice(1) || 'home');
})();
