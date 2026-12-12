/* Kulüp Cep çerezsiz ölçüm (edge site-olay). Çerez/localStorage/sessionStorage yok; sayfa
   yüklemesi kimliği yalnız bellekte; metin/form değeri gönderilmez; DNT/GPC → hiç gönderme. data-uc uç ezer. */
(function () {
  var n = navigator, d = document, w = window, L = location;
  if (n.doNotTrack === '1' || w.doNotTrack === '1' || n.globalPrivacyControl) return;
  var s = d.currentScript;
  var UC = (s && s.getAttribute('data-uc')) || 'https://vacclpalhraqrndlgjeh.supabase.co/functions/v1/site-olay';
  // Cihaza hiçbir şey yazılmaz: kimlik yalnız bu sayfa yüklemesi boyunca bellekte yaşar.
  var ot = Array.from(crypto.getRandomValues(new Uint8Array(12)), function (b) { return b.toString(36); }).join('');
  function gonder(o) {
    var g = JSON.stringify({ oturum: ot, olaylar: [o] });
    try { if (n.sendBeacon && n.sendBeacon(UC, new Blob([g], { type: 'text/plain' }))) return; } catch (e) {}
    try { fetch(UC, { method: 'POST', body: g, keepalive: true, credentials: 'omit' }).catch(function () {}); } catch (e) {}
  }
  function sorgu(u) {
    var q = [];
    ['paket', 'donem'].forEach(function (k) { var v = u.searchParams.get(k); if (v) q.push(k + '=' + encodeURIComponent(v)); });
    return q.length ? '?' + q.join('&') : '';
  }
  var v = { tur: 'gorunum', sayfa: L.pathname, dil: n.language };
  try { var r = d.referrer && new URL(d.referrer); if (r && r.host !== L.host) v.kaynak = r.hostname; } catch (e) {}
  var p = new URLSearchParams(L.search), utm = {}, varU = 0;
  ['source', 'medium', 'campaign', 'term', 'content'].forEach(function (k) {
    var x = p.get('utm_' + k); if (x) { utm[k] = x.slice(0, 60); varU = 1; }
  });
  if (varU) v.utm = utm;
  gonder(v);
  // tık: data-olc / yol / id
  d.addEventListener('click', function (e) {
    var el = e.target && e.target.closest && e.target.closest('a,button,[data-olc]');
    if (!el) return;
    var h = el.getAttribute('data-olc');
    if (!h && el.tagName === 'A' && el.href) {
      try {
        var u = new URL(el.href, L.href);
        if (!/^https?:$/.test(u.protocol)) h = u.protocol;
        else if (u.host === L.host) h = (u.pathname === L.pathname && u.hash) ? u.hash : u.pathname + sorgu(u);
        else h = u.hostname + u.pathname + sorgu(u);
      } catch (x) {}
    }
    if (!h) h = el.id ? '#' + el.id : el.tagName.toLowerCase();
    gonder({ tur: 'tik', sayfa: L.pathname, hedef: String(h).slice(0, 120) });
  }, true);
  // Ayrılış: görünür süre
  var bas = d.visibilityState === 'visible' ? performance.now() : null;
  function gizle() {
    if (bas == null) return;
    var ms = Math.round(performance.now() - bas);
    bas = null;
    if (ms > 0) gonder({ tur: 'ayrilis', sayfa: L.pathname, sure_ms: ms });
  }
  d.addEventListener('visibilitychange', function () { if (d.visibilityState === 'hidden') gizle(); else bas = performance.now(); });
  w.addEventListener('pagehide', gizle);
  w.addEventListener('pageshow', function (e) { if (e.persisted) bas = performance.now(); });
})();
