'use strict';
// Plays the real app inside the homepage's phone (index.html?demo). Nothing here is ever saved.
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const finger = document.createElement('div');
  finger.id = 'finger';
  $('app').append(finger);
  let stopped = calm.matches, seen = true;

  // A real touch hands the demo over to the visitor.
  addEventListener('pointerdown', e => { if (e.isTrusted) { stopped = true; finger.hidden = true; } }, true);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe($('app'));
  const pause = async ms => {
    await wait(ms);
    while (!stopped && (document.hidden || !seen)) await wait(300);
    if (stopped) throw 0;
  };

  const point = (x, y) => { finger.style.translate = `${x}px ${y}px`; };
  const middle = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const send = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, isPrimary: true, pointerId: 99, clientX: x, clientY: y }));
  async function tap(el) {
    point(...middle(el));
    await pause(520);
    finger.classList.add('down');
    await pause(150);
    finger.classList.remove('down');
    el.click();
  }
  async function swipe(el, by) {
    const r = el.getBoundingClientRect(), y = r.top + r.height / 2, x = by > 0 ? r.left + 90 : r.right - 90;
    point(x, y);
    await pause(520);
    finger.classList.add('down', 'drag');
    send(el, 'pointerdown', x, y);
    try {
      for (let n = 1; n <= 26; n++) {
        const at = x + by * (1 - (1 - n / 26) ** 2);
        point(at, y);
        send(el, 'pointermove', at, y);
        await pause(16);
      }
      await pause(120);
    } finally {
      send(el, 'pointerup', x + by, y);
      finger.classList.remove('down', 'drag');
    }
  }

  async function play() {
    for (;;) {
      state = sample();
      atHome = true;
      $('view').hidden = true;
      render();
      finger.hidden = false;
      point(300, 640);
      await pause(900);
      await tap($('cards').querySelector('button'));
      await pause(700);
      await swipe($('active').querySelector('li:not(.is-done) .row'), 190);
      await pause(1100);
      await tap($('plus'));
      await pause(500);
      for (const s of ['M', 'Mi']) { $('add').value = s; showChips(); await pause(260); }
      await pause(500);
      await tap($('chips').querySelector('button'));
      await pause(900);
      await tap($('addBtn'));
      await pause(500);
      for (const id of list().items.filter(i => !i.doneAt).map(i => i.id)) {
        await swipe($('active').querySelector(`[data-id="${id}"] .row`), 190);
        await pause(620);
      }
      point(300, 700);
      await pause(2900);
      await tap($('homeBtn'));
      await pause(1800);
    }
  }
  play().catch(e => { if (e) throw e; });
})();
