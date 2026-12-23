// Counts the visit, for the admin's statistics (src/admin/stats.js). The count uses no cookies and keeps nothing about
// the visitor: the page tells its address, how long it was in view and, when the visitor has just arrived, the site
// they came from. The site loads no outside analytics, so there is nothing to ask consent for.
(() => {
  const me = document.currentScript, here = window.location;
  const tell = (body) => {
    try {
      const data = JSON.stringify(body);
      if (!(navigator.sendBeacon && navigator.sendBeacon('/api/v', data))) fetch('/api/v', { method: 'POST', body: data, keepalive: true }).catch(() => {});
    } catch { /* counting never gets in a page's way */ }
  };
  let from = '';
  try { from = document.referrer ? new URL(document.referrer).host : ''; } catch { /* no referrer */ }
  const query = new URLSearchParams(here.search);
  tell({ p: here.pathname, ...(from !== here.host ? { x: 1, r: from, u: query.get('utm_source') || '', c: query.get('utm_campaign') || '' } : {}) });

  // How long the page is in view: told each time it goes out of view (another tab, another app, another page), as the
  // seconds since it was last told. A tab left open behind another adds nothing.
  let since = document.visibilityState === 'visible' ? Date.now() : 0, told = false;
  const stay = () => {
    if (!since) return;
    const seconds = Math.round((Date.now() - since) / 1000);
    since = 0;
    if (seconds >= 1) { tell({ p: here.pathname, s: seconds, ...(told ? {} : { f: 1 }) }); told = true; }
  };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') since = Date.now(); else stay(); });
  window.addEventListener('pagehide', stay);

  // what was done in the shop (src/shop.js): tcStat('cos', 'tricou-motto'), tcStat('plata')
  window.tcStat = (what, key = '') => { tell({ p: here.pathname, e: key ? `${what}:${key}` : what }); };
})();
