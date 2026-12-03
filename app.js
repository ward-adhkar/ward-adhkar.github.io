(() => {
  'use strict';
  const cards = window.WARD_CARDS;
  const dialog = document.getElementById('prayer-dialog');
  const title = document.getElementById('dialog-title');
  const text = document.getElementById('dialog-text');
  const sources = document.getElementById('dialog-sources');
  const action = document.getElementById('dialog-action');
  const time = document.getElementById('dialog-time');
  let trigger;
  function sourceLink(label, url) {
    const link = document.createElement('a');
    link.textContent = label;
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    return link;
  }
  function openPrayer(id, button) {
    const card = cards.find(item => item.id === id);
    if (!card) return;
    trigger = button;
    title.textContent = card.title;
    time.textContent = card.timing;
    text.replaceChildren();
    for (const paragraph of card.paragraphs) {
      const p = document.createElement('p');
      p.textContent = typeof paragraph === 'string' ? paragraph : paragraph.text + (paragraph.repeat ? ` (${paragraph.repeat})` : '');
      if (paragraph.note) p.className = 'reading-note';
      text.append(p);
    }
    sources.replaceChildren(sourceLink(card.source, card.url));
    if (card.extraSource) sources.append(sourceLink(card.extraSource.label, card.extraSource.url));
    const control = document.createElement(card.pass ? 'a' : 'button');
    control.className = 'wallet-button';
    if (card.pass) {
      control.href = card.pass;
      control.textContent = 'إضافة إلى Apple Wallet';
    } else {
      control.type = 'button';
      control.disabled = true;
      control.textContent = 'الإضافة إلى Wallet قريبًا';
    }
    action.replaceChildren(control);
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  document.querySelectorAll('[data-read-card]').forEach(button => button.addEventListener('click', () => openPrayer(button.dataset.readCard, button)));
  document.getElementById('close-dialog').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => trigger?.focus());
})();
