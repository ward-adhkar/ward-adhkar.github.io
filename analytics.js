(() => {
  'use strict';
  const config = window.WARD_ANALYTICS;
  if (!config || config.enabled !== true || location.hostname !== 'ward-adhkar.github.io') return;
  let endpoint;
  try { endpoint = new URL(config.endpoint); } catch (_) { return; }
  if (endpoint.protocol !== 'https:' || !/^[a-z0-9][a-z0-9-]*\.goatcounter\.com$/.test(endpoint.hostname) || endpoint.pathname !== '/count' || endpoint.search || endpoint.hash || endpoint.port || endpoint.username || endpoint.password) return;
  const cards = new Map((window.WARD_CARDS || []).map(card => [card.id, card]));
  if (!cards.size) return;
  const pending = [];
  let ready = false;
  let failed = false;
  window.goatcounter = { no_onload: true, no_events: true, endpoint: endpoint.href, path: '/', title: 'وِرد — الموقع', referrer: '' };
  function record(event) {
    if (failed) return;
    if (!ready) { if (pending.length < 32) pending.push(event); return; }
    try {
      if (typeof window.goatcounter.count !== 'function' || window.goatcounter.filter()) return;
      window.goatcounter.count(event);
    } catch (_) { /* Counting must never interrupt reading or a Wallet download. */ }
  }
  function action(id, kind) {
    const card = cards.get(id);
    if (!card) return;
    if (kind === 'wallet') {
      record({ path: 'wallet-request-visitors', title: 'زوار طلبوا إضافة بطاقة — تقديري', event: true, no_session: false, referrer: '' });
      record({ path: 'wallet-request-' + id, title: 'طلبات إضافة — ' + card.title, event: true, no_session: true, referrer: '' });
    } else {
      record({ path: 'read-' + id, title: 'قراءة — ' + card.title, event: true, no_session: true, referrer: '' });
    }
  }
  document.addEventListener('click', event => {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    if (target.closest('#home-open')) {
      record({ path: 'home-screen-guide', title: 'فتح شرح إضافة وِرد للشاشة الرئيسية', event: true, no_session: false, referrer: '' });
      return;
    }
    const google = target.closest('a[data-google-card]');
    if (google && cards.has(google.dataset.googleCard) && google.href.startsWith('https://pay.google.com/gp/v/save/')) {
      action(google.dataset.googleCard, 'wallet');
      return;
    }
    const wallet = target.closest('a.wallet-button');
    if (wallet) {
      if (wallet.getAttribute('href') === '#wallet-route-dialog' && cards.has(wallet.dataset.walletCard)) {
        action(wallet.dataset.walletCard, 'wallet');
        return;
      }
      try {
        const url = new URL(wallet.getAttribute('href'), location.href);
        if (url.origin !== location.origin) return;
        const card = Array.from(cards.values()).find(item => [item.pass, ...Object.values(item.variants || {})].filter(Boolean).some(path => new URL(path, location.href).pathname === url.pathname));
        if (card) action(card.id, 'wallet');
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
    ready = true;
    record({ path: '/', title: 'وِرد — الموقع', event: false, no_session: false, referrer: '' });
    pending.splice(0).forEach(record);
  };
  script.onerror = () => { failed = true; pending.length = 0; };
  document.head.appendChild(script);
})();
