(() => {
  'use strict';
  const cards = window.WARD_CARDS || [];
  const palette = window.WARD_PALETTE || [];
  const byId = new Map(cards.map(card => [card.id, card]));
  const byColor = new Map(palette.map(color => [color.id, color]));
  const $ = id => document.getElementById(id);
  const storageKey = 'ward-preferences-v1';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch (_) { /* Preferences are optional. */ }
  if (typeof saved !== 'object' || Array.isArray(saved)) saved = {};
  const favorites = new Set(Array.isArray(saved.favorites) ? saved.favorites.filter(id => byId.has(id)) : []);
  const choices = {};
  for (const card of cards) choices[card.id] = byColor.has(saved.colors?.[card.id]) ? saved.colors[card.id] : 'green';
  const sizes = [18, 21, 24, 27, 30];
  let size = sizes.includes(saved.textSize) ? saved.textSize : 21;
  let favoritesOnly = false;
  let current = null;
  let trigger = null;
  let toastTimer;
  const dialog = $('prayer-dialog');
  const userAgent = navigator.userAgent || '';
  const isIOS = /iPhone|iPad|iPod/i.test(userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isGoogleApp = isIOS && /\bGSA\//i.test(userAgent);
  const isImageDevice = !isIOS && (/Android|HarmonyOS|OpenHarmony|HUAWEI|HuaweiBrowser|HMSCore/i.test(userAgent) || navigator.userAgentData?.platform === 'Android');
  // Some in-app browsers deliberately present themselves as Safari.
  // Keep the explicit help link available independently of detection.
  const isXApp = isIOS && /\b(?:Twitter(?: for (?:iPhone|iPad))?|TwitterAndroid|TwitteriOS|TwitterApp|X(?:iOS|App))\b|\bX\/\d/i.test(userAgent);
  let xReferral = new URL(location.href).searchParams.get('from') === 'x';
  try { xReferral = xReferral || /(^|\.)(?:t\.co|twitter\.com|x\.com)$/i.test(new URL(document.referrer).hostname); } catch (_) {}
  // LinkedIn on iOS may render a pkpass archive as plain text.
  let linkedInSource = /linkedin|liapp\//i.test(userAgent) || new URL(location.href).searchParams.get('from') === 'linkedin';
  try { linkedInSource = linkedInSource || /(^|\.)(linkedin\.com|lnkd\.in)$/i.test(new URL(document.referrer).hostname); } catch (_) {}
  const embeddedIOS = isIOS && /AppleWebKit/i.test(userAgent) &&
    !/Safari\/|CriOS\/|FxiOS\/|EdgiOS\/|OPiOS\//i.test(userAgent) &&
    !navigator.standalone && !matchMedia('(display-mode: standalone)').matches;
  const useSafariHelp = isIOS && !isGoogleApp && !isXApp && (linkedInSource || embeddedIOS);
  const guided = isGoogleApp || isXApp || useSafariHelp;
  const walletRoute = $('wallet-route-dialog');
  let walletRouteTrigger = null;
  const guide = $('google-wallet-note');
  guide.hidden = !(guided || (isIOS && xReferral));
  if (isXApp || (isIOS && xReferral && !isGoogleApp)) {
    guide.querySelector('strong').textContent = 'الإضافة من X';
    guide.querySelector('p').textContent = isXApp
      ? 'اختر البطاقة واللون، ثم اضغط على زر الإضافة لإكمالها في Safari.'
      : 'إذا بدأ تنزيل ملف، فافتح البطاقة في وِرد واضغط «لم تظهر معاينة البطاقة؟» لفتحها في Safari.';
  }
  if (useSafariHelp) {
    guide.querySelector('strong').textContent = 'أكمل الإضافة في Safari';
    guide.querySelector('p').textContent = 'اختر بطاقتك ولونها، ثم اضغط زر الإضافة واختر «فتح البطاقة في Safari».';
    walletRoute.querySelector('.route-other').hidden = true;
    walletRoute.querySelector('.route-intro').textContent = 'افتح البطاقة في Safari، ثم اضغط «إضافة».';
    $('wallet-route-title').textContent = 'إضافة البطاقة';
    walletRoute.querySelector('.route-hint').hidden = true;
    walletRoute.querySelector('.route-copy-box p').hidden = true;
  }
  const google = isImageDevice && !/HarmonyOS|OpenHarmony|HUAWEI|HuaweiBrowser|HMSCore/i.test(userAgent)
    && cards.every(card => palette.every(color => window.WARD_GOOGLE_LINKS?.[card.id]?.[color.id]?.startsWith('https://pay.google.com/gp/v/save/')));
  const saveTitle = $('save-step-title');
  const saveCopy = $('save-step-copy');
  if (isIOS) {
    $('device-copy').textContent = 'وأضف بطاقتك إلى محفظة الآيفون.';
    saveTitle.textContent = 'أضفها إلى Apple Wallet';
    saveCopy.textContent = 'اضغط زر الإضافة، ثم أكّد الإضافة في Apple Wallet.';
  }
  let googleLink;
  if (isImageDevice) {
    $('device-copy').textContent = 'واحفظ بطاقتك كصورة على هاتفك.';
    $('catalogue-copy').textContent = 'اختر اللون الذي يناسبك، ثم احفظ البطاقة.';
    $('image-faq').hidden = $('image-direct').hidden = false;
    $('wallet-help').hidden = $('dialog-help').hidden = true;
    saveTitle.textContent = 'احفظها كصورة';
    saveCopy.textContent = 'اضغط «حفظ كصورة». إذا فتحت الصورة، اضغط عليها مطوّلًا واختر تنزيلها.';
    document.querySelectorAll('[data-wallet-card], #dialog-wallet').forEach(el => {
      el.querySelector('use').setAttribute('href', '#i-save');
      el.querySelector('span').textContent = 'حفظ كصورة';
    });
    if (google) {
      $('dialog-wallet').style.display = 'none';
      $('image-direct').hidden = true;
      $('device-copy').textContent = 'وأضف بطاقتك إلى Google Wallet.';
      $('catalogue-copy').textContent = 'اختر الدعاء واللون، ثم أضف البطاقة إلى محفظتك.';
      saveTitle.textContent = 'أضفها إلى Google Wallet';
      saveCopy.textContent = 'اضغط «إضافة إلى Google Wallet»، ثم أكّد الإضافة.';
      $('image-faq-copy').textContent = 'افتح تطبيق Google Wallet، وستجد البطاقة ضمن بطاقاتك.';
      const googleAccountFaq = $('google-account-faq');
      if (googleAccountFaq) googleAccountFaq.hidden = false;
      googleLink = document.createElement('a');
      googleLink.id = 'google-save';
      googleLink.rel = 'noreferrer';
      googleLink.style.cssText = 'display:flex;justify-content:center;align-items:center;min-height:48px;margin:0 auto 8px';
      const badge = document.createElement('img');
      badge.src = 'google-wallet-ar.svg';
      badge.alt = 'إضافة إلى Google Wallet';
      badge.style.cssText = 'display:block;width:312px;max-width:100%;height:auto';
      googleLink.append(badge);
      $('dialog-wallet').before(googleLink);
    }
    const image = document.createElement('img');
    image.id = 'image-preview';
    $('wallet-preview').hidden = true;
    $('wallet-preview').after(image);
    document.querySelector('#preview-details .subtle').textContent = google ? 'هذه معاينة للبطاقة باللون المختار.' : 'تُحفظ الصورة بالنص الكامل واللون المختار. حجم خط القراءة خاص بالموقع.';
  }
  const shortNames = { green: 'أخضر', navy: 'كحلي', mauve: 'موف', sand: 'رملي' };
  function persist() {
    try { localStorage.setItem(storageKey, JSON.stringify({ favorites: [...favorites], colors: choices, textSize: size })); } catch (_) { /* Reading and downloads continue if storage is blocked. */ }
  }
  function announce(message) {
    $('status-message').textContent = message;
    $('status-message').classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('status-message').classList.remove('visible'), 3500);
  }
  function openDialog(element) {
    if (element.open) return;
    if (typeof element.showModal === 'function') element.showModal();
    else element.setAttribute('open', '');
  }
  function closeDialog(element) {
    if (typeof element.close === 'function') element.close();
    else { element.removeAttribute('open'); element.dispatchEvent(new Event('close')); }
  }
  function favoriteLabel(card) {
    return (favorites.has(card.id) ? 'إزالة ' : 'إضافة ') + card.title + (favorites.has(card.id) ? ' من المفضلة' : ' إلى المفضلة');
  }
  // Keep the suggestion local to this device. No timezone or location is sent.
  function updateMoment() {
    const hour = new Date().getHours();
    const id = hour < 5 || hour >= 22 ? 'sleep' : hour >= 17 ? 'evening' : 'morning';
    const card = byId.get(id);
    if (!card || $('moment').dataset.time === id) return;
    $('moment').dataset.time = id;
    $('moment-title').textContent = card.title;
    $('moment-copy').textContent = card.encouragement.value;
    $('moment-icon').setAttribute('href', id === 'morning' ? '#i-sun' : '#i-moon');
    $('now').dataset.readCard = id;
    $('moment').hidden = false;
  }
  let momentTimer;
  function scheduleMoment() {
    clearTimeout(momentTimer);
    updateMoment();
    if (document.hidden) return;
    momentTimer = setTimeout(scheduleMoment, 60000 - Date.now() % 60000 + 30);
  }
  window.addEventListener('pageshow', scheduleMoment);
  window.addEventListener('focus', scheduleMoment);
  document.addEventListener('visibilitychange', scheduleMoment);
  $('choose').addEventListener('click', () => openPrayer($('moment').dataset.time, $('choose')));

  const keywords = {
    morning: 'صباح فجر بداية اليوم', evening: 'مساء مغرب غروب',
    sleep: 'نوم ليل قبل المنام', exam: 'اختبار اختبارات الامتحان امتحانات اختباراتي',
    study: 'المذاكرة دراسة اختبار اختبارات امتحان امتحانات دروس',
    travel: 'سفر رحلة طائرة مسافر', worry: 'قلق حزن كرب ضيق توتر هم',
    protection: 'حماية تحصين حفظ', prayer: 'بعد الصلاة صلاه صلوات',
    leaving: 'خروج بيت المنزل', deceased: 'ميت للمتوفى متوفي وفاة للميتة',
    kursi: 'الكرسي البقرة'
  };
  const normalize = text => text.normalize('NFKD').replace(/[\u0640\u064b-\u065f\u0670]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').trim();
  const index = new Map(cards.map(card => [card.id, normalize([card.title, keywords[card.id],
    ...card.paragraphs.map(p => typeof p === 'string' ? p : p.note ? '' : p.text)].join(' '))]));
  $('finder').hidden = false;
  $('query').addEventListener('input', syncFavorites);
  $('query').addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      $('query').blur();
      $('cards').scrollIntoView({block:'start'});
    }
  });
  $('clear-query').addEventListener('click', () => {
    $('query').value = '';
    syncFavorites();
    $('query').focus();
  });
  function syncFavorites() {
    const query = normalize($('query').value);
    const words = query.split(/\s+/);
    let matches = 0;
    for (const card of cards) {
      const button = document.querySelector(`[data-favorite="${card.id}"]`);
      button.setAttribute('aria-pressed', String(favorites.has(card.id)));
      button.setAttribute('aria-label', favoriteLabel(card));
      const show = query ? words.every(word => index.get(card.id).includes(word))
        : !favoritesOnly || favorites.has(card.id);
      $('card-' + card.id).hidden = !show;
      if (show) matches++;
    }
    $('favorites-count').textContent = favorites.size.toLocaleString('ar-SA');
    $('favorites-empty').hidden = !!query || !favoritesOnly || favorites.size > 0;
    $('clear-query').hidden = !$('query').value;
    document.querySelector('.catalogue-tools').hidden = !!query;
    $('result').hidden = !query;
    $('result').textContent = !query ? '' : matches === 2 ? 'بطاقتان تناسبان بحثك'
      : matches ? 'نتائج البحث (' + matches.toLocaleString('ar-SA') + ')' : 'ما لقينا بطاقة. جرّب كلمة مثل «الصباح» أو «السفر».';

    if (current) {
      $('dialog-favorite').setAttribute('aria-pressed', String(favorites.has(current.id)));
      $('dialog-favorite').setAttribute('aria-label', favoriteLabel(current));
    }
  }
  function toggleFavorite(id) {
    if (!byId.has(id)) return;
    const added = !favorites.has(id);
    if (added) favorites.add(id); else favorites.delete(id);
    persist(); syncFavorites();
    announce(added ? 'حُفظت في مفضلتك على هذا الجهاز' : 'أُزيلت من المفضلة');
  }
  function setFilter(onlyFavorites) {
    favoritesOnly = onlyFavorites;
    $('show-all').classList.toggle('active', !onlyFavorites);
    $('show-favorites').classList.toggle('active', onlyFavorites);
    $('show-all').setAttribute('aria-pressed', String(!onlyFavorites));
    $('show-favorites').setAttribute('aria-pressed', String(onlyFavorites));
    syncFavorites();
  }
  function syncSize() {
    dialog.style.setProperty('--reading-size', size + 'px');
    $('text-smaller').disabled = size === sizes[0];
    $('text-larger').disabled = size === sizes[sizes.length - 1];
    $('text-size-label').textContent = size.toLocaleString('ar-SA');
    $('text-size-label').setAttribute('aria-label', 'حجم خط الدعاء ' + size);
  }
  function syncColor(id) {
    const card = byId.get(id);
    const color = byColor.get(choices[id]);
    if (!card || !color) return;
    const face = $('card-' + id).querySelector('.card-face');
    face.style.setProperty('--card-bg', color.background);
    face.style.setProperty('--card-fg', color.foreground);
    face.style.setProperty('--card-label', color.label);
    const outerLink = document.querySelector(`[data-wallet-card="${id}"]`);
    const file = 'ward-' + id + '-' + color.id + '.png';
    if (google) {
      outerLink.href = window.WARD_GOOGLE_LINKS[id][color.id];
      outerLink.dataset.googleCard = id;
      outerLink.rel = 'noreferrer';
      outerLink.querySelector('use').setAttribute('href', '#i-wallet');
      outerLink.querySelector('span').textContent = 'إضافة إلى Google Wallet';
      outerLink.setAttribute('aria-label', 'إضافة ' + card.title + ' إلى Google Wallet باللون ' + color.name);
    } else if (isImageDevice) {
      outerLink.href = file;
      outerLink.download = file;
      outerLink.setAttribute('aria-label', 'حفظ ' + card.title + ' كصورة باللون ' + color.name);
    } else {
      outerLink.href = useSafariHelp ? '#wallet-route-dialog' : card.variants[color.id];
      outerLink.setAttribute('aria-label', `إضافة ${card.title} إلى Apple Wallet باللون ${color.name}`);
    }
    const swatch = document.querySelector(`[data-selected-swatch="${id}"]`);
    swatch.className = 'swatch swatch-' + color.id;
    document.querySelector(`[data-color-name="${id}"]`).textContent = shortNames[color.id];
    document.querySelectorAll(`[data-color][data-card="${id}"]`).forEach(button => button.setAttribute('aria-pressed', String(button.dataset.color === color.id)));
    if (current?.id !== id) return;
    $('dialog-color-name').textContent = color.name;
    $('dialog-color-swatch').className = 'swatch swatch-' + color.id;
    $('dialog-wallet').href = outerLink.href;
    if (isImageDevice) {
      if (google) {
        googleLink.href = window.WARD_GOOGLE_LINKS[id][color.id];
        googleLink.dataset.googleCard = id;
        googleLink.setAttribute('aria-label', 'إضافة ' + card.title + ' إلى Google Wallet باللون ' + color.name);
      }
      if (!google) {
        $('dialog-wallet').download = file;
        $('image-direct').href = file;
      }
      $('image-preview').alt = 'معاينة ' + card.title + ' باللون ' + color.name;
      $('image-preview').src = file;
    }
    $('dialog-wallet').dataset.walletCard = id;
    $('dialog-wallet').setAttribute('aria-label', google ? 'حفظ ' + card.title + ' كصورة باللون ' + color.name : outerLink.getAttribute('aria-label'));
    if (isImageDevice) return;
    const preview = $('wallet-preview');
    preview.style.setProperty('--preview-bg', color.background);
    preview.style.setProperty('--preview-fg', color.foreground);
    preview.style.setProperty('--preview-label', color.label);
    $('preview-title').textContent = card.title;
    $('preview-label').textContent = card.encouragement.label;
    $('preview-copy').textContent = card.encouragement.value;
    const art = $('preview-art');
    art.alt = 'نص ' + card.title + ' باللون ' + color.name;
    if (art.getAttribute('src') !== card.artwork[color.id]) {
      art.style.visibility = 'hidden';
      art.onload = () => { art.style.visibility = 'visible'; };
      art.src = card.artwork[color.id];
      if (art.complete && art.naturalWidth) art.style.visibility = 'visible';
    }
  }
  function chooseColor(id, colorId) {
    if (!byId.has(id) || !byColor.has(colorId)) return;
    choices[id] = colorId;
    persist(); syncColor(id);
    if (current?.id === id && new URL(location.href).searchParams.has('card')) {
      const url = new URL(location.href); url.searchParams.set('color', colorId);
      history.replaceState(null, '', url);
    }
    announce('لون بطاقتك: ' + byColor.get(colorId).name);
  }
  function sourceLink(label, url) {
    const a = document.createElement('a');
    a.textContent = label; a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
    return a;
  }
  let safariTimer;
  function cancelSafariHelp() { clearTimeout(safariTimer); }
  if (isGoogleApp) {
    window.addEventListener('pagehide', cancelSafariHelp);
    document.addEventListener('visibilitychange', () => { if (document.hidden) cancelSafariHelp(); });
    document.addEventListener('click', cancelSafariHelp, true);
    dialog.addEventListener('close', cancelSafariHelp);
  }
  function openWalletRoute(id, button, launch = false) {
    const card = byId.get(id);
    const color = byColor.get(choices[id]);
    if (isImageDevice || !card || !color) return false;
    const url = new URL(card.variants[color.id], location.href);
    if (url.origin !== location.origin || url.protocol !== 'https:' || !url.pathname.endsWith('.pkpass')) return false;
    if (launch && isGoogleApp) {
      const chosen = color.id;
      safariTimer = setTimeout(() => {
        if (!document.hidden && !walletRoute.open && button.isConnected &&
            button.dataset.walletCard === id && choices[id] === chosen) openWalletRoute(id, button);
      }, 1800);
      try {
        window.location.assign(url.href.replace(/^https:/, 'x-safari-https:'));
        return true;
      } catch (_) { cancelSafariHelp(); }
    }
    walletRouteTrigger = button;
    $('wallet-route-card').textContent = card.title + ' · ' + color.name;
    $('wallet-route-url').value = url.href;
    $('wallet-route-safari').href = url.href.replace(/^https:/, 'x-safari-https:');
    $('wallet-route-safari').hidden = !isIOS;
    if (!useSafariHelp) $('wallet-route-direct').href = url.href;
    $('wallet-route-direct').dataset.walletCard = id;
    $('wallet-route-status').textContent = '';
    openDialog(walletRoute);
    walletRoute.scrollTop = 0;
    $('close-wallet-route').focus({ preventScroll: true });
    return true;
  }
  const views = [$('tab-preview'), $('tab-read')];
  function selectView(reading) {
    views.forEach((tab, i) => {
      const active = i === Number(reading);
      tab.tabIndex = active ? 0 : -1;
      tab.setAttribute('aria-selected', String(active));
      $(tab.getAttribute('aria-controls')).hidden = !active;
    });
    $('dialog-body').scrollTop = 0;
  }
  views.forEach((tab, i) => {
    tab.addEventListener('click', () => selectView(i === 1));
    tab.addEventListener('keydown', event => {
      if (!['ArrowRight','ArrowLeft','Home','End'].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : 1 - i;
      selectView(next === 1);
      views[next].focus({ preventScroll: true });
    });
  });
  function openPrayer(id, button) {
    const card = byId.get(id);
    if (!card) return;
    current = card; trigger = button || null;
    $('dialog-title').textContent = card.title;
    $('dialog-time').textContent = card.timing;
    const paragraphs = card.paragraphs.map(paragraph => {
      const p = document.createElement('p');
      p.textContent = typeof paragraph === 'string' ? paragraph : paragraph.text + (paragraph.repeat ? ` (${paragraph.repeat})` : '');
      if (typeof paragraph === 'object' && paragraph.note) p.className = 'reading-note';
      return p;
    });
    $('dialog-text').replaceChildren(...paragraphs);
    const sources = Array.isArray(card.sources) ? card.sources.map(source => sourceLink(source.label, source.url)) : [sourceLink(card.source, card.url)];
    if (card.extraSource) sources.push(sourceLink(card.extraSource.label, card.extraSource.url));
    if (id === 'kursi') sources.push(sourceLink('القراءة بعد الصلاة وعند النوم', 'https://binbaz.org.sa/fatwas/11594/فضل-قراءة-اية-الكرسي-عقب-الصلوات'));
    const summary = dialog.querySelector('.source-details summary');
    summary.textContent = sources.length ? 'مصادر الدعاء' : 'عن الدعاء';
    if (!sources.length) sources.push(document.createTextNode(card.front_note || card.source));
    $('dialog-sources').replaceChildren(...sources);
    $('dialog-colors').replaceChildren(...palette.map(color => {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'color-option';
      button.dataset.card = id; button.dataset.color = color.id;
      const swatch = document.createElement('span'); swatch.className = 'swatch swatch-' + color.id;
      button.append(swatch, document.createTextNode(color.name));
      return button;
    }));
    $('tab-read').textContent = id === 'kursi' ? 'قراءة الآية' : id === 'prayer' ? 'قراءة الأذكار' : 'قراءة الدعاء';
    selectView(button === $('now'));
    dialog.querySelector('.source-details').open = false;
    syncColor(id); syncFavorites(); syncSize();
    openDialog(dialog); dialog.scrollTop = 0; $('dialog-body').scrollTop = 0;
    if (!isImageDevice) palette.forEach(color => { const preload = new Image(); preload.src = card.artwork[color.id]; });
    $('close-dialog').focus({ preventScroll: true });
  }
  async function copyLink(url) {
    if (!navigator.clipboard?.writeText) return false;
    try { await navigator.clipboard.writeText(url); announce('تم نسخ الرابط'); return true; } catch (_) { return false; }
  }
  function fallbackShare(url) {
    const sharingCard = !!current && url.endsWith('.html');
    $('share-title').textContent = sharingCard ? 'رابط البطاقة' : 'رابط الموقع';
    $('share-url').setAttribute('aria-label', sharingCard ? 'رابط البطاقة للمشاركة' : 'رابط الموقع للمشاركة');
    $('share-dialog').querySelector('p').textContent = sharingCard ? 'شارك البطاقة باللون الذي اخترته.' : 'انسخ رابط وِرد وشاركه مع من تحب.';
    $('share-url').value = url; openDialog($('share-dialog'));
    $('share-url').focus(); $('share-url').select();
  }
  async function shareCard() {
    if (!current) return;
    const page = current.id + '-' + choices[current.id] + '.html';
    fallbackShare(new URL(page, location.href).href);
    $('native-share').hidden = typeof navigator.share !== 'function';
  }
  function handleRoute() {
    const url = new URL(location.href);
    const id = url.searchParams.get('card');
    if (!byId.has(id)) return;
    const color = url.searchParams.get('color');
    if (byColor.has(color)) { choices[id] = color; persist(); syncColor(id); }
    openPrayer(id, document.querySelector(`.card-grid [data-read-card="${id}"]`));
  }
  document.addEventListener('click', event => {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    const wallet = target.closest('a.wallet-button[data-wallet-card]');
    if (wallet && guided && !wallet.hasAttribute('data-wallet-direct') && !event.defaultPrevented && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && event.button === 0) {
      if (openWalletRoute(wallet.dataset.walletCard, wallet, isGoogleApp)) { event.preventDefault(); return; }
    }
    const read = target.closest('[data-read-card]');
    if (read) { openPrayer(read.dataset.readCard, read); return; }
    const favorite = target.closest('[data-favorite]');
    if (favorite) { toggleFavorite(favorite.dataset.favorite); return; }
    const colorButton = target.closest('[data-color][data-card]');
    if (colorButton) {
      chooseColor(colorButton.dataset.card, colorButton.dataset.color);
      const picker = colorButton.closest('.color-picker');
      if (picker) { picker.open = false; picker.querySelector('summary').focus({ preventScroll: true }); }
      if (colorButton.closest('#dialog-colors')) $('dialog-body').scrollTop = 0;
    }
  });
  document.querySelectorAll('.color-picker').forEach(picker => picker.addEventListener('toggle', () => {
    if (picker.open) document.querySelectorAll('.color-picker').forEach(other => { if (other !== picker) other.open = false; });
  }));
  $('show-all').addEventListener('click', () => setFilter(false));
  $('show-favorites').addEventListener('click', () => setFilter(true));
  $('dialog-favorite').addEventListener('click', () => current && toggleFavorite(current.id));
  $('close-dialog').addEventListener('click', () => closeDialog(dialog));
  dialog.addEventListener('close', () => {
    current = null;
    const url = new URL(location.href);
    if (url.searchParams.has('card')) { url.searchParams.delete('card'); url.searchParams.delete('color'); if (['x', 'linkedin'].includes(url.searchParams.get('from'))) url.searchParams.delete('from'); history.replaceState(null, '', url); }
    if (trigger && !trigger.closest('[hidden]')) trigger.focus({ preventScroll: true });
    else ($('query').value ? $('query') : $('show-favorites')).focus({ preventScroll: true });
  });
  for (const element of [dialog, $('share-dialog'), walletRoute, $('steps')]) element.addEventListener('click', event => {
    if (event.target !== element) return;
    const box = element.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) closeDialog(element);
  });
  $('close-share').addEventListener('click', () => closeDialog($('share-dialog')));
  $('copy-share').addEventListener('click', async () => { if (await copyLink($('share-url').value)) closeDialog($('share-dialog')); else { $('share-url').focus(); $('share-url').select(); } });
  $('native-share').addEventListener('click', async () => {
    if (typeof navigator.share !== 'function') return;
    try { await navigator.share({ title: current ? current.title + ' | وِرد' : 'وِرد', url: $('share-url').value }); }
    catch (error) { if (error.name !== 'AbortError') announce('يمكنك نسخ الرابط ومشاركته.'); }
  });
  $('share-card').addEventListener('click', shareCard);
  $('close-wallet-route').addEventListener('click', () => closeDialog(walletRoute));
  walletRoute.addEventListener('close', () => walletRouteTrigger?.focus({ preventScroll: true }));
  $('wallet-route-copy').addEventListener('click', async () => {
    const field = $('wallet-route-url');
    field.focus(); field.select();
    const copied = await copyLink(field.value);
    $('wallet-route-status').textContent = copied ? 'تم نسخ رابط بطاقتك. افتح Safari والصق الرابط في شريط العنوان، ثم اضغط «انتقال».' : 'حدد الرابط في الخانة واختر «نسخ»، ثم افتحه في Safari.';
    if (!copied) { field.focus(); field.select(); }
  });
  $('wallet-route-safari').addEventListener('click', () => {
    $('wallet-route-status').textContent = 'إذا ظهر طلب فتح Safari، اختر «فتح». إذا لم ينتقل المتصفح، استخدم «نسخ رابط البطاقة» بالأسفل.';
  });
  $('copy-site').addEventListener('click', async () => { const url = new URL('./', location.href).href; if (!await copyLink(url)) fallbackShare(url); });
  $('text-smaller').addEventListener('click', () => { size = sizes[Math.max(0, sizes.indexOf(size) - 1)]; persist(); syncSize(); });
  $('text-larger').addEventListener('click', () => { size = sizes[Math.min(sizes.length - 1, sizes.indexOf(size) + 1)]; persist(); syncSize(); });
  $('dialog-help').addEventListener('click', event => {
    if (current && openWalletRoute(current.id, $('dialog-help'))) event.preventDefault();
  });
  const steps = $('steps');
  const howLink = document.querySelector('.site-header a[href="#how"]');
  if (steps.showModal) {
    const wallet = google ? 'Google Wallet' : isIOS ? 'Apple Wallet' : '';
    $('guide-platform').textContent = wallet || (isImageDevice ? 'حفظ كصورة' : 'الحفظ على الجوال');
    $('guide-save').textContent = saveTitle.textContent;
    $('guide-confirm').textContent = google ? 'اضغط زر الإضافة، واختر حسابك إذا طُلب منك، ثم أكّد الإضافة.'
      : guided ? 'اضغط زر الإضافة، وأكمل في Safari، ثم اختر «إضافة».'
      : isIOS ? 'اضغط زر الإضافة، ثم اختر «إضافة» في المعاينة.' : saveCopy.textContent;
    $('guide-open').textContent = google ? 'افتح Google Wallet واختر بطاقة وِرد.'
      : isIOS ? 'افتح تطبيق «المحفظة» واختر بطاقة وِرد.'
      : isImageDevice ? 'تلقاها في التنزيلات أو معرض الصور.' : 'افتح وِرد من جوالك لإضافة البطاقة للمحفظة.';
    const showSteps = () => {
      openDialog(steps);
      steps.scrollTop = 0;
      document.documentElement.classList.add('home-lock');
    };
    howLink.setAttribute('aria-haspopup', 'dialog');
    howLink.addEventListener('click', event => { event.preventDefault(); showSteps(); });
    $('how').hidden = true;
    if (isImageDevice && !google) steps.querySelector('aside').textContent = 'تقدر تحفظ أكثر من بطاقة بالألوان اللي تعجبك.';
    $('dismiss').onclick = () => closeDialog(steps);
    steps.addEventListener('close', () => document.documentElement.classList.remove('home-lock'));
    $('back').onclick = () => {
      closeDialog(steps);
      $('cards-title').tabIndex = -1;
      $('cards-title').focus({preventScroll:true});
      $('cards').scrollIntoView();
    };
    window.addEventListener('hashchange', () => { if (location.hash === '#how') showSteps(); });
    if (location.hash === '#how' && !location.search.includes('card=')) showSteps();
  }
  document.querySelector('.intro-copy > p').textContent = isImageDevice && !google
    ? 'بطاقات أدعية وأذكار مجانية تحفظها على جوّالك.' : 'بطاقات أدعية وأذكار مجانية في محفظة جوّالك.';
  $('cards-title').textContent = 'اختر بطاقتك';
  $('catalogue-copy').hidden = true;
  document.querySelector('#cards .eyebrow').hidden = true;
  scheduleMoment();
  window.addEventListener('popstate', handleRoute);
  cards.forEach(card => syncColor(card.id)); syncFavorites(); syncSize(); handleRoute();
})();
