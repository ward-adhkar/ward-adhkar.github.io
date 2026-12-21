(() => {
  'use strict';
  const config = window.WARD_ANALYTICS;
  if (!config || config.enabled !== true || location.hostname !== 'ward-adhkar.github.io') return;
  let endpoint;
  try { endpoint = new URL(config.endpoint); } catch (_) { return; }
  if (endpoint.protocol !== 'https:' || !/^[a-z0-9][a-z0-9-]*\.goatcounter\.com$/.test(endpoint.hostname) || endpoint.pathname !== '/count' || endpoint.search || endpoint.hash || endpoint.port || endpoint.username || endpoint.password) return;
  const cards = new Map((window.WARD_CARDS || []).map(card => [card.id, card]));
  if (!cards.size) return;
  const colors = new Map((window.WARD_PALETTE || []).map(color => [color.id, color]));
  const pending = [];
  let ready = false;
  let failed = false;
  window.goatcounter = { no_onload: true, no_events: true, endpoint: endpoint.href, path: '/', title: 'وِرد — الموقع', referrer: '' };
  // Report external origins only. Never forward referring paths or arbitrary URL parameters.
  function acquisition() {
    const params = new URLSearchParams(location.search);
    const channel = params.get('utm_source') || params.get('from');
    const known = { x: 'https://x.com', linkedin: 'https://www.linkedin.com', whatsapp: 'https://www.whatsapp.com' };
    let source = Object.prototype.hasOwnProperty.call(known, channel) ? known[channel] : '';
    if (!source && document.referrer) {
      try {
        const ref = new URL(document.referrer);
        if (/^https?:$/.test(ref.protocol) && ref.hostname !== location.hostname) source = ref.origin;
      } catch (_) {}
    }
    const campaign = new URLSearchParams();
    for (const key of ['utm_campaign', 'utm_source', 'utm_medium']) {
      const value = params.get(key);
      if (value && /^[a-zA-Z0-9_-]{1,64}$/.test(value)) campaign.set(key, value);
    }
    return { source, query: campaign.has('utm_campaign') ? '?' + campaign.toString() : '' };
  }
  const arrival = acquisition();
  function metric(path, title, no_session = true) {
    record({ path, title, event: true, no_session, referrer: '' });
  }
  function record(event) {
    if (failed) return;
    if (!ready) { if (pending.length < 64) pending.push(event); return; }
    try {
      if (typeof window.goatcounter.count !== 'function' || window.goatcounter.filter()) return;
      window.goatcounter.count(event);
    } catch (_) { /* Counting must never interrupt reading or a Wallet download. */ }
  }
  function action(id, kind, colorId, platform = 'apple') {
    const card = cards.get(id);
    if (!card) return;
    if (kind === 'wallet') {
      record({ path: 'wallet-request-visitors', title: 'زوار طلبوا إضافة بطاقة — تقديري', event: true, no_session: false, referrer: '' });
      record({ path: 'wallet-request-' + id, title: 'طلبات إضافة — ' + card.title, event: true, no_session: true, referrer: '' });
      const wallet = platform === 'google' ? 'Google Wallet' : 'Apple Wallet';
      metric('wallet-platform-' + platform, 'طلبات الإضافة إلى ' + wallet);
      metric('wallet-card-' + platform + '-' + id, wallet + ' — ' + card.title);
      // Separate breakdowns of the same click. Never send a pass URL or Google save token.
      const color = colors.get(colorId);
      if (color) {
        record({ path: 'wallet-color-' + color.id, title: 'لون البطاقة عند الإضافة — ' + color.name, event: true, no_session: true, referrer: '' });
        record({ path: 'wallet-variant-' + id + '-' + color.id, title: card.title + ' — ' + color.name, event: true, no_session: true, referrer: '' });
      }
    } else {
      record({ path: 'read-' + id, title: 'قراءة — ' + card.title, event: true, no_session: true, referrer: '' });
    }
  }
  document.addEventListener('click', event => {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    if (target.closest('#share-card')) return metric('share-card-open', 'فتح خيارات مشاركة البطاقة');
    if (target.closest('#native-share')) return metric('share-apps', 'ضغط مشاركة عبر التطبيقات');
    if (target.closest('#copy-site')) return metric('share-site-copy', 'ضغط نسخ رابط الموقع');
    if (target.closest('#copy-share')) {
      const url = document.getElementById('share-url')?.value;
      return url === location.origin + '/' ? metric('share-site-retry', 'إعادة محاولة نسخ رابط الموقع')
        : metric('share-card-copy', 'ضغط نسخ رابط البطاقة');
    }
    if (target.closest('#home-open')) {
      record({ path: 'home-screen-guide', title: 'فتح شرح إضافة وِرد للشاشة الرئيسية', event: true, no_session: false, referrer: '' });
      return;
    }
    const google = target.closest('a[data-google-card]');
    if (google && cards.has(google.dataset.googleCard) && google.href.startsWith('https://pay.google.com/gp/v/save/')) {
      const id = google.dataset.googleCard;
      const colorId = Array.from(colors.keys()).find(key => window.WARD_GOOGLE_LINKS?.[id]?.[key] === google.href);
      action(id, 'wallet', colorId, 'google');
      return;
    }
    const wallet = target.closest('a.wallet-button');
    // A fallback download follows a request that was already counted.
    if (wallet?.hasAttribute('data-wallet-direct')) return;
    if (wallet) {
      if (wallet.hash === '#wallet-route-dialog' && cards.has(wallet.dataset.walletCard)) {
        const id = wallet.dataset.walletCard;
        const selected = document.querySelector('[data-card="' + id + '"][data-color][aria-pressed="true"]');
        action(id, 'wallet', selected?.dataset.color);
        return;
      }
      try {
        const url = new URL(wallet.getAttribute('href'), location.href);
        if (url.origin !== location.origin) return;
        const card = Array.from(cards.values()).find(item => [item.pass, ...Object.values(item.variants || {})].filter(Boolean).some(path => new URL(path, location.href).pathname === url.pathname));
        if (card) {
          const colorId = Array.from(colors.keys()).find(key => card.variants?.[key] && new URL(card.variants[key], location.href).pathname === url.pathname);
          action(card.id, 'wallet', colorId);
        }
      } catch (_) { /* A malformed URL must not affect the original link. */ }
      return;
    }
    const read = target.closest('[data-read-card]');
    if (read) action(read.dataset.readCard, 'read');
  });
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://gc.zgo.at/count.js';
  script.referrerPolicy = 'no-referrer';
  script.onload = () => {
    const counter = window.goatcounter;
    const getData = counter.get_data;
    if (typeof getData === 'function') {
      counter.get_data = function(vars) {
        const data = getData.call(this, vars);
        data.q = data.e ? '' : arrival.query;
        return data;
      };
    }
    ready = true;
    record({ path: '/', title: 'وِرد — الموقع', event: false, no_session: false, referrer: arrival.source });
    // Only explicit device signals, without collecting a model identifier.
    const ua = navigator.userAgent;
    if (/iPhone/i.test(ua)) metric('device-iphone', 'زيارات آيفون بحسب تعريف المتصفح', false);
    else if (/Android/i.test(ua)) {
      if (/\b(?:SM-|GT-|SAMSUNG\b)/i.test(ua)) metric('device-samsung', 'زيارات أندرويد بتعريف سامسونج', false);
      else metric('device-android-other', 'زيارات أندرويد أخرى أو غير محددة', false);
    }
    pending.splice(0).forEach(record);
  };
  script.onerror = () => { failed = true; pending.length = 0; };
  document.head.appendChild(script);
})();
