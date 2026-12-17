/* Kulüp Cep — veli kayıt formu (edge kayit-basvuru; sözleşme docs/analiz/P4-kayit-formu.md).
   Jeton adresin # kısmında: sunucu günlüğüne ve Referer'a gitmez. Çerez/depolama yok (yalnız dil
   seçimi, sitenin geri kalanıyla aynı anahtar). Form içeriği hiçbir yerde saklanmaz. */
(() => {
  'use strict';
  const RIZA_SURUM = 'kayit-formu-2026-12-v1';
  const LANGS = ['tr', 'en', 'es', 'de', 'it', 'ru'];
  const yerel = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const q = new URLSearchParams(location.search);
  const UC = (yerel && q.get('uc')) || document.currentScript?.dataset.uc
    || 'https://vacclpalhraqrndlgjeh.supabase.co/functions/v1/kayit-basvuru';
  const jeton = (location.hash.replace(/^#(k=)?/, '') || q.get('k') || '').trim();

  const $ = (id) => document.getElementById(id);
  const form = $('form'), durum = $('durum'), sel = $('lang');
  let dict = null, lang = 'tr', bilgi = null, tsId = null, tsJeton = '';

  const t = (k) => (dict && (dict[lang]?.[k] ?? dict.tr[k])) ?? null;
  const pick = () => {
    let s = null; try { s = localStorage.getItem('kulupcep.site.lang'); } catch {}
    const n = (navigator.language || 'tr').slice(0, 2).toLowerCase();
    return [q.get('lang'), s, n].find((c) => c && LANGS.includes(c)) || 'tr';
  };
  const kacis = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function uygula() {
    document.documentElement.lang = lang; sel.value = lang;
    if (!dict) return;
    document.querySelectorAll('[data-i18n]').forEach((e) => { const v = t(e.dataset.i18n); if (v != null) e.textContent = v; });
    document.querySelectorAll('[data-i18n-html]').forEach((e) => {
      let v = t(e.dataset.i18nHtml); if (v == null) return;
      // Kulüp adı kullanıcı verisi: yalnız kaçışlı metin olarak girer
      // İşlevle yerine koy: dizede "$&", "$'", "$`" özel kalıptır (ad "$'" → şablon parçası araya girer)
      if ('kulup' in e.dataset) v = v.replace('{kulup}', () => '<strong translate="no">' + kacis(bilgi?.kulup_ad || '') + '</strong>');
      e.innerHTML = v;
    });
    document.querySelectorAll('[data-i18n-attr]').forEach((e) => e.dataset.i18nAttr.split(';').forEach((p) => { const [a, k] = p.split(':'); const v = t(k); if (v != null) e.setAttribute(a, v); }));
    const ti = t('title'); if (ti) document.title = (bilgi?.kulup_ad ? bilgi.kulup_ad + ' · ' : '') + ti;
    sporlariDoldur();
    // Görünen hata metinleri de dile uysun
    document.querySelectorAll('.hata[data-k]').forEach((e) => { e.textContent = t(e.dataset.k) || ''; });
  }

  async function sozluk() {
    try { dict = await (await fetch('kayit-i18n.json')).json(); } catch { dict = null; }
  }

  async function cagir(govde) {
    const r = await fetch(UC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(govde), credentials: 'omit', referrerPolicy: 'no-referrer' });
    let j = null; try { j = await r.json(); } catch {}
    return { s: r.status, j: j || {} };
  }

  function durumGoster(anahtar, kotu) {
    durum.hidden = false; form.hidden = true;
    durum.classList.toggle('bad', !!kotu);
    durum.innerHTML = '';
    const p = document.createElement('p'); p.style.margin = '0'; p.dataset.i18n = anahtar; p.textContent = t(anahtar) || anahtar;
    durum.append(p);
    if (anahtar === 'st.hata') {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'secenek'; b.style.marginTop = '.8rem';
      b.dataset.i18n = 'retry'; b.textContent = t('retry') || 'Tekrar dene'; b.addEventListener('click', yukle);
      durum.append(b);
    }
  }

  function sporlariDoldur() {
    const s = $('spor'), alan = $('spor-alan'), sp = bilgi?.sporlar || [];
    alan.hidden = sp.length < 2; s.required = sp.length >= 2;
    const secili = s.value;
    s.length = 1; s.options[0].textContent = t('o.sec') || 'Seçin';
    sp.forEach((id) => s.add(new Option(t('sp.' + id) || id, id)));
    if (sp.includes(secili)) s.value = secili;
  }

  function kulupBasligi() {
    $('kulup').hidden = false;
    $('kulup-ad').textContent = bilgi.kulup_ad || '';
    const logo = bilgi.kulup_logo || '';
    if (/^data:image\/(png|jpe?g|webp|gif|svg\+xml);/i.test(logo) || /^https:\/\//.test(logo)) { $('kulup-logo').src = logo; $('kulup-logo').hidden = false; }
    if (/^#[0-9a-f]{3,8}$/i.test(bilgi.kulup_renk || '')) document.documentElement.style.setProperty('--kulup', bilgi.kulup_renk);
    const g = $('kulup-grup');
    g.hidden = !bilgi.takim_ad;
    if (bilgi.takim_ad) { g.textContent = ''; const s = document.createElement('span'); s.dataset.i18n = 'grup'; s.textContent = t('grup') || 'Grup'; g.append(s, ': ' + bilgi.takim_ad); }
  }

  function turnstile(site) {
    if (!site) return;
    const ciz = () => { tsId = window.turnstile.render('#ts', { sitekey: site, theme: 'dark', language: lang, callback: (j) => { tsJeton = j; alanHata('dogrulama', null); }, 'expired-callback': () => { tsJeton = ''; } }); };
    if (window.turnstile) return ciz();
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.async = true;
    s.onload = ciz; document.head.append(s);
  }

  async function yukle() {
    if (!/^[A-Za-z0-9_-]{32}$/.test(jeton)) return durumGoster('st.yok', true);
    durumGoster('loading');
    let r;
    try { r = await cagir({ islem: 'bilgi', k: jeton }); } catch { return durumGoster('st.hata', true); }
    if (r.s === 404 || r.j.durum === 'yok') return durumGoster('st.yok', true);
    if (r.s !== 200) return durumGoster('st.hata', true);
    if (r.j.durum !== 'acik') return durumGoster('st.kapali', true);
    bilgi = r.j;
    kulupBasligi();
    durum.hidden = true; form.hidden = false;
    $('surum').textContent = RIZA_SURUM;
    const bugun = new Date(); const g = (d) => d.toISOString().slice(0, 10);
    const enGec = new Date(bugun); enGec.setFullYear(bugun.getFullYear() - 1);
    const enErken = new Date(bugun); enErken.setFullYear(bugun.getFullYear() - 18); enErken.setDate(enErken.getDate() + 1);
    $('dogum_tarihi').max = g(enGec); $('dogum_tarihi').min = g(enErken);
    uygula();
    turnstile(r.j.turnstile_site);
  }

  // --- Doğrulama: alan bırakılınca (dokunulduysa), gönderimde hepsi; yazarken yalnız temizle ---
  const KURAL = {
    cocuk_ad: (v) => v.trim().length >= 1 && !/[<>0-9]/.test(v),
    cocuk_soyad: (v) => v.trim().length >= 1 && !/[<>0-9]/.test(v),
    dogum_tarihi: (v, el) => !!v && (!el.min || v >= el.min) && (!el.max || v <= el.max),
    veli_ad: (v) => v.trim().length >= 2 && v.trim().length <= 80 && !/[<>]/.test(v),
    veli_tel: (v) => { const h = v.replace(/[\s().-]/g, ''); return /^(0[1-9]\d{9}|[1-9]\d{9}|00[1-9]\d{6,13}|\+[1-9]\d{6,14})$/.test(h); },
    veli_eposta: (v) => !v.trim() || /^[^\s@<>?&=,;:"'()[\]\\/]+@[^\s@<>?&=,;:"'()[\]\\/]+\.[^\s@<>?&=,;:"'()[\]\\/]+$/.test(v.trim()),
    notlar: (v) => v.length <= 500,
    spor: (v, el) => !el.required || !!v,
  };
  function alanHata(ad, anahtar) {
    const h = $('h-' + ad); if (!h) return;
    if (anahtar) { h.dataset.k = anahtar; h.textContent = t(anahtar) || anahtar; } else { delete h.dataset.k; h.textContent = ''; }
    const el = ad === 'cinsiyet' ? $('cinsiyet-grup') : ad === 'onay' ? null : $(ad);
    if (el && anahtar) el.setAttribute('aria-invalid', 'true');
    else if (el) el.removeAttribute('aria-invalid');
  }
  const denetle = (ad) => {
    const el = $(ad); const iyi = KURAL[ad](el.value, el);
    alanHata(ad, iyi ? null : 'e.' + ad); return iyi;
  };
  Object.keys(KURAL).forEach((ad) => {
    const el = $(ad);
    el.addEventListener('blur', () => { if (el.value || el.dataset.dokundu) denetle(ad); });
    el.addEventListener('input', () => { el.dataset.dokundu = '1'; if ($('h-' + ad).textContent && KURAL[ad](el.value, el)) alanHata(ad, null); });
  });
  form.querySelectorAll('input[name=cinsiyet]').forEach((r) => r.addEventListener('change', () => alanHata('cinsiyet', null)));
  ['onay_aydinlatma', 'onay_riza'].forEach((id) => $(id).addEventListener('change', () => { if ($('onay_aydinlatma').checked && $('onay_riza').checked) alanHata('onay', null); }));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ozet = $('ozet'); ozet.textContent = ''; delete ozet.dataset.k;
    const kotu = [];
    for (const ad of ['cocuk_ad', 'cocuk_soyad', 'dogum_tarihi']) if (!denetle(ad)) kotu.push($(ad));
    const cins = form.querySelector('input[name=cinsiyet]:checked')?.value || '';
    if (!cins) { alanHata('cinsiyet', 'e.cinsiyet'); kotu.push(form.querySelector('input[name=cinsiyet]')); }
    for (const ad of ['spor', 'notlar', 'veli_ad', 'veli_tel', 'veli_eposta']) if (!denetle(ad)) kotu.push($(ad));
    if (!$('onay_aydinlatma').checked || !$('onay_riza').checked) { alanHata('onay', 'e.onay'); kotu.push(!$('onay_aydinlatma').checked ? $('onay_aydinlatma') : $('onay_riza')); }
    if (bilgi.turnstile_site && !tsJeton) { alanHata('dogrulama', 'e.dogrulama'); if (!kotu.length) kotu.push($('ts')); }
    if (kotu.length) { ozet.dataset.k = 'e.summary'; ozet.textContent = t('e.summary'); kotu[0].focus(); return; }

    const btn = $('gonder'); btn.disabled = true; btn.textContent = t('sending');
    const sp = bilgi.sporlar || [];
    let r;
    try {
      r = await cagir({
        islem: 'gonder', k: jeton, turnstile: tsJeton, web_sitesi: $('web_sitesi').value, dil: lang,
        onaylar: { aydinlatma: true, riza: true }, riza_surum: RIZA_SURUM,
        veli_ad: $('veli_ad').value.trim(), veli_tel: $('veli_tel').value.trim(), veli_eposta: $('veli_eposta').value.trim(),
        cocuk_ad: $('cocuk_ad').value.trim(), cocuk_soyad: $('cocuk_soyad').value.trim(),
        dogum_tarihi: $('dogum_tarihi').value, cinsiyet: cins,
        spor: sp.length === 1 ? sp[0] : $('spor').value, notlar: $('notlar').value.trim(),
      });
    } catch { r = null; }
    btn.disabled = false; btn.textContent = t('btn');
    if (tsId != null && window.turnstile) { window.turnstile.reset(tsId); tsJeton = ''; }
    if (r && r.s === 200 && r.j.ok) {
      form.hidden = true; $('tamam').hidden = false; $('tamam').focus(); return;
    }
    const kod = r?.j?.kod; const alan = r?.j?.ayrinti?.alan;
    if (kod === 'yok') return durumGoster('st.yok', true);
    if (kod === 'kapali') return durumGoster('st.kapali', true);
    let anahtar = !r ? 'e.ag' : kod === 'onay' ? 'e.onay' : kod === 'dogrulama' ? 'e.dogrulama' : kod === 'sinir' ? 'e.sinir' : kod === 'dolu' ? 'e.dolu' : 'e.sunucu';
    if (kod === 'gecersiz' && alan && $('h-' + alan)) { alanHata(alan, 'e.' + alan); ($(alan) || form.querySelector(`[name=${alan}]`))?.focus(); anahtar = 'e.summary'; }
    ozet.dataset.k = anahtar; ozet.textContent = t(anahtar); if (anahtar !== 'e.summary') ozet.focus();
  });

  $('yeniden').addEventListener('click', () => {
    // Veli bilgileri kalır; çocuk alanları ve onaylar sıfırlanır
    ['cocuk_ad', 'cocuk_soyad', 'dogum_tarihi', 'notlar'].forEach((id) => { $(id).value = ''; delete $(id).dataset.dokundu; });
    form.querySelectorAll('input[name=cinsiyet]').forEach((r) => { r.checked = false; });
    $('onay_aydinlatma').checked = false; $('onay_riza').checked = false;
    $('tamam').hidden = true; form.hidden = false; $('cocuk_ad').focus();
  });

  sel.addEventListener('change', () => { lang = sel.value; try { localStorage.setItem('kulupcep.site.lang', lang); } catch {} uygula(); });

  lang = pick(); sel.value = lang;
  sozluk().then(() => { uygula(); return yukle(); });
})();
