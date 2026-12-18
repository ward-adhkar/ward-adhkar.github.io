(() => {
  const el = id => document.getElementById(id);
  const sheet = el('home-sheet');
  if (!sheet || !sheet.showModal || navigator.standalone || matchMedia('(display-mode: standalone)').matches) return;
  const devices = [...sheet.querySelectorAll('[data-home-device]')];
  const icons = {
    browser: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5Z"/>',
    share: '<path d="M8 9H5v12h14V9h-3M12 14V2m-4 4 4-4 4 4"/>',
    menu: '<path d="M12 5v.1M12 12v.1M12 19v.1" stroke-width="3.6" stroke-linecap="round"/>',
    add: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M7 12h10M12 7v10"/>',
    done: '<path d="m5 12 5 5L20 6"/>'
  };
  const steps = {
    ios: [
      ['browser', 'افتح وِرد في <bdi>Safari</bdi>.'],
      ['share', 'اضغط «مشاركة» مباشرة أو من قائمة الصفحة.'],
      ['add', 'مرّر لأسفل واختر «إضافة إلى الشاشة الرئيسية».'],
      ['done', 'تأكّد أن الاسم «وِرد»، ثم اضغط «إضافة».']
    ],
    android: [
      ['browser', 'افتح وِرد في <bdi>Chrome</bdi>.'],
      ['menu', 'اضغط على النقاط الثلاث بجانب شريط العنوان.'],
      ['add', 'اختر «الإضافة إلى الشاشة الرئيسية»، أو «تثبيت وإنشاء اختصار» ثم «إنشاء اختصار».'],
      ['done', 'سمِّ الاختصار «وِرد»، ثم أكّد الإضافة.']
    ]
  };
  const copy = el('home-copy').querySelector('span');
  const url = el('home-url');
  url.value = new URL('/', location.href).href;
  function select(device) {
    devices.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.homeDevice === device)));
    el('home-steps').innerHTML = steps[device].map(([icon, text]) =>
      '<li><svg viewBox="0 0 24 24" aria-hidden="true">' + icons[icon] + '</svg><span>' + text + '</span></li>'
    ).join('');
  }
  select(/Android/i.test(navigator.userAgent) || navigator.userAgentData?.platform === 'Android' ? 'android' : 'ios');
  devices.forEach(b => b.onclick = () => select(b.dataset.homeDevice));
  el('home-open').onclick = () => {
    copy.textContent = 'نسخ رابط وِرد';
    url.hidden = true;
    sheet.showModal();
    sheet.scrollTop = 0;
    document.documentElement.classList.add('home-lock');
  };
  sheet.onclose = () => document.documentElement.classList.remove('home-lock');
  el('home-close').onclick = () => sheet.close();
  sheet.onclick = e => {
    if (e.target !== sheet) return;
    const r = sheet.getBoundingClientRect();
    if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) sheet.close();
  };
  el('home-copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(url.value);
      copy.textContent = 'تم نسخ الرابط';
    } catch {
      url.hidden = false;
      url.focus();
      url.select();
      copy.textContent = 'حدّد الرابط وانسخه';
    }
  };
  el('home-tip').hidden = false;
})();
