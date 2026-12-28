'use strict';
// Get Tote: on an iPhone, a card walks through Safari's own steps. Apple gives websites no way to do it for you.
(() => {
  const ua = navigator.userAgent, card = document.getElementById('install');
  if (!/iPhone|iPod/.test(ua) || !card.showModal) return; // elsewhere the button scrolls to the steps
  const safari = /Version\/(\d+).*Safari\//.exec(ua);
  const elsewhere = !safari || /CriOS|FxiOS|EdgiOS|OPT\/|GSA\/|DuckDuckGo|Instagram|FBA[NV]|Line\//.test(ua);
  // From Safari 26, Share sits behind the ••• button at the bottom right. Before that it's bottom center.
  card.className = elsewhere ? 'elsewhere' : Number(safari[1]) >= 26 ? 'dots' : 'share';

  const open = e => { if (e) e.preventDefault(); if (!card.open) card.showModal(); };
  document.querySelector('.go .main').addEventListener('click', open);
  if (location.hash === '#install') open();
  card.addEventListener('click', e => { if (e.target === card || e.target.closest('.close')) card.close(); });

  const copy = card.querySelector('.copy');
  copy.addEventListener('click', async () => {
    const link = document.querySelector('link[rel=canonical]').href;
    try { await navigator.clipboard.writeText(link + 'about.html#install'); // opens straight to this card
      copy.textContent = 'Copied. Now paste it in Safari'; }
    catch (e) { copy.textContent = link.replace('https://', ''); } // no clipboard here, so show it to type
  });
})();
