'use strict';
const VERSION = '0.9.0';
const KEY = 'lists-app-v1';
const $ = id => document.getElementById(id);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const CHECK = '<i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></i>';
const GRIP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h16M4 15h16"/></svg>';

// Every color is dark enough for white text.
const COLORS = [['Leaf', '#12704a'], ['Blueberry', '#2f55b8'], ['Beet', '#a62650'], ['Marmalade', '#a65400'], ['Plum', '#74398c'], ['Lagoon', '#0f6878']];

/* ---------- data ---------- */
const newList = (name, color = 0) => ({ id: uid(), name, color, items: [] });
function nextColor() {
  const used = COLORS.map((c, i) => state.lists.filter(l => l.color === i).length);
  return used.indexOf(Math.min(...used));
}

// Accepts anything and returns clean lists, or null if it isn't list data.
function cleanLists(raw) {
  if (!raw || !Array.isArray(raw.lists)) return null;
  return raw.lists.filter(l => l && Array.isArray(l.items)).map((l, n) => ({
    id: String(l.id || uid()),
    color: COLORS[l.color] ? l.color : n % COLORS.length,
    name: String(l.name || 'Untitled'),
    items: l.items.filter(i => i && typeof i.text === 'string' && i.text.trim())
      .map(i => ({ id: String(i.id || uid()), text: i.text, doneAt: Number(i.doneAt) || 0 })),
  }));
}

function load() {
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
    const data = JSON.parse(raw);
    const lists = cleanLists(data);
    if (lists) return { lists, current: data.current, learned: { ...data.learned } };
  } catch (e) { /* fall through to a fresh start */ }
  if (raw) try { localStorage.setItem(KEY + '-unreadable', raw); } catch (e) {}
  return { lists: [], current: null, learned: {} };
}

let state = load();
const list = () => state.lists.find(l => l.id === state.current) || state.lists[0];

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch (e) { toast("Couldn't save. Your phone may be out of storage."); }
}
function commit() {
  const el = document.activeElement;
  if (el && el.isContentEditable) el.blur(); // keeps a half-finished rename
  save();
  render();
}

/* ---------- render ---------- */
function rowFor(item) {
  const li = document.createElement('li');
  li.dataset.id = item.id;
  li.classList.toggle('is-done', !!item.doneAt);
  const row = document.createElement('div');
  row.className = 'row';
  const check = document.createElement('button');
  check.className = 'check';
  check.setAttribute('role', 'checkbox');
  check.setAttribute('aria-checked', String(!!item.doneAt));
  check.setAttribute('aria-label', item.text);
  check.innerHTML = CHECK;
  const text = document.createElement('div');
  text.className = 'text';
  text.textContent = item.text;
  row.append(check, text);
  const grip = document.createElement('button');
  grip.className = 'grip';
  grip.setAttribute('aria-label', 'Reorder ' + item.text);
  grip.innerHTML = GRIP;
  row.append(grip);
  li.append(row);
  return li;
}

// While a finger is on a row, redraws wait so the row isn't pulled out from under it.
let touching = false, stale = false, popId = null;

function render() {
  if (touching) { stale = true; return; }
  stale = false;
  if (!list()) atHome = true;
  document.documentElement.classList.toggle('at-home', atHome);
  if (atHome) return renderHome();
  document.documentElement.style.setProperty('--c', COLORS[list().color][1]);
  const l = list();
  state.current = l.id;
  const total = l.items.length, done = l.items.filter(i => i.doneAt).length, all = total > 0 && done === total;
  $('active').replaceChildren(...l.items.map(rowFor));
  $('clearDone').hidden = !done;
  $('empty').hidden = !all;
  $('view').classList.toggle('is-empty', !total);
  $('learn').hidden = !total || (state.learned.right && state.learned.left);
  $('count').hidden = $('track').hidden = !total;
  $('count').textContent = `${done} of ${total} done`;
  $('track').firstElementChild.style.width = (total ? done / total * 100 : 0) + '%';
  const pop = popId && document.querySelector(`li[data-id="${CSS.escape(popId)}"]`);
  if (pop) pop.classList.add('pop');
  popId = null;
  if (document.activeElement !== $('title')) $('title').value = l.name;
}

function renderHome() {
  $('cards').replaceChildren(...state.lists.map(l => {
    const total = l.items.length, done = l.items.filter(i => i.doneAt).length;
    const b = document.createElement('button');
    b.dataset.id = l.id;
    b.classList.toggle('full', total > 0 && done === total);
    b.setAttribute('aria-label', total ? `${l.name}, ${done} of ${total} done` : `${l.name}, empty`);
    const name = document.createElement('b'), note = document.createElement('span');
    name.textContent = l.name;
    note.textContent = total ? `${done}/${total}` : 'Empty';
    b.append(name, note);
    if (total) b.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="12"/><circle class="arc" cx="14" cy="14" r="12" pathLength="100" stroke-dasharray="${done / total * 100} 100"/><path d="M9 14.5l3.4 3.4L19 11"/></svg>`);
    const slot = document.createElement('div');
    slot.className = 'slot';
    slot.style.setProperty('--card', COLORS[l.color][1]);
    slot.append(b);
    return slot;
  }));
  $('first').hidden = !!state.lists.length;
  $('newBtn').hidden = !state.lists.length;
}

// Scrolls only the given box. scrollIntoView would also shift the page itself on iOS.
function reveal(el, box, below) {
  const r = el.getBoundingClientRect(), b = box.getBoundingClientRect();
  if (r.bottom > b.bottom - below) box.scrollTop += r.bottom - b.bottom + below;
  else if (r.top < b.top + 12) box.scrollTop -= b.top + 12 - r.top;
}

/* ---------- moving between screens ---------- */
let atHome = true;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const move = (el, frames, ms) => el.animate(frames, { duration: calm.matches ? 0 : ms, easing: 'cubic-bezier(.3, .8, .2, 1)' });

// The shape of a card or button on the home screen, as a cut-out of the full screen.
function cutout(el) {
  const a = $('view').getBoundingClientRect(), r = el.getBoundingClientRect();
  return `inset(${r.top - a.top}px ${a.right - r.right}px ${a.bottom - r.bottom}px ${r.left - a.left}px round 20px)`;
}
function openList(id, from) {
  state.current = id;
  atHome = false;
  $('view').hidden = false;
  closeAdd();
  $('home').inert = true;
  commit();
  $('scroll').scrollTop = 0;
  move($('view'), { clipPath: [cutout(from), 'inset(0px 0px 0px 0px round 0px)'] }, 380);
  move($('content'), { opacity: [0, 0, 1] }, 380);
}
// dragged: how far a back swipe has already moved the list, in pixels.
function goHome(dragged = 0) {
  if (document.activeElement) document.activeElement.blur();
  const id = state.current;
  atHome = true;
  $('home').inert = false;
  commit();
  const card = $('cards').querySelector(`[data-id="${CSS.escape(String(id))}"]`);
  if (card) reveal(card, $('home'), 100);
  // Shrinks back into its card. A deleted list has no card, so it drops away.
  const out = dragged
    ? move($('view'), { transform: [`translateX(${dragged}px)`, 'translateX(105%)'] }, 240)
    : card
    ? move($('view'), { clipPath: ['inset(0px 0px 0px 0px round 0px)', cutout(card)], opacity: [1, 1, 0] }, 320)
    : move($('view'), { transform: ['none', 'translateY(40%) scale(.9)'], opacity: [1, 0] }, 260);
  out.onfinish = () => { if (atHome) $('view').hidden = true; $('view').classList.remove('sliding'); useNewVersion(); };
}
function createList(from) {
  const l = newList('New list', nextColor());
  state.lists.push(l);
  openList(l.id, from);
  makeRoom();
  $('title').focus({ preventScroll: true });
  $('title').select();
}
$('homeBtn').onclick = () => goHome();
$('cards').onclick = e => {
  const b = e.target.closest('button');
  if (swiped) swiped = false;
  else if (b) openList(b.dataset.id, b);
};
$('cards').addEventListener('pointerdown', e => {
  swiped = false;
  const slot = e.target.closest('.slot');
  if (!slot || !e.isPrimary || e.button) return;
  const l = state.lists.find(x => x.id === slot.firstElementChild.dataset.id);
  startSwipe(e, slot, { left: { hold: true, run: release => askDelete(l, release) } });
});

/* ---------- deleting a list ---------- */
// From a swipe, the card waits half open behind the popup; release lets it ease shut again.
let askFor = null, askRelease = null;
function askDelete(l, release) {
  if (document.activeElement) document.activeElement.blur();
  askFor = l;
  askRelease = release;
  const ask = $('ask'), box = ask.firstElementChild;
  ask.setAttribute('aria-label', `Delete ${l.name}?`);
  $('home').inert = $('view').inert = true;
  [ask, box, $('peek')].forEach(el => el.getAnimations().forEach(a => a.cancel()));
  ask.hidden = false;
  ask.style.pointerEvents = '';
  move(ask, { opacity: [0, 1] }, 260);
  move(box, { transform: ['translateY(26px) scale(.86)', 'translateY(-3px) scale(1.015)', 'none'] }, 460);
  // The bag ducks behind the card, then pops up to look.
  $('peek').animate({ transform: ['translateY(64px)', 'translateY(64px)', 'translateY(-5px)', 'none'], offset: [0, .3, .8, 1] }, { duration: calm.matches ? 0 : 640, easing: 'ease-out' });
  box.focus({ preventScroll: true });
}
function closeAsk(deleting) {
  const ask = $('ask');
  if (!askFor) return;
  if (askRelease && !deleting) askRelease();
  askFor = askRelease = null;
  $('view').inert = false;
  $('home').inert = !atHome;
  ask.style.pointerEvents = 'none';
  move($('peek'), { transform: ['none', 'translateY(64px)'] }, 160);
  move(ask.firstElementChild, { transform: ['none', 'translateY(14px) scale(.92)'] }, 240);
  move(ask, { opacity: [1, 0] }, 240).onfinish = () => { ask.hidden = true; useNewVersion(); };
}
function deleteList(l) {
  const at = state.lists.indexOf(l);
  if (at < 0) return;
  const card = $('cards').querySelector(`[data-id="${CSS.escape(l.id)}"]`);
  const finish = () => {
    state.lists.splice(state.lists.indexOf(l), 1);
    if (atHome) commit(); else goHome();
    toast('deleted', () => { state.lists.splice(at, 0, l); }, l.name);
  };
  if (!atHome || !card) return finish();
  // The card slides the rest of the way off, then the rows below close the gap.
  const slot = card.parentNode, ms = calm.matches ? 0 : 300;
  slot.classList.add('to-delete', 'armed');
  card.classList.add('settle');
  card.style.transform = 'translateX(-108%)';
  slot.style.setProperty('--w', '100%');
  setTimeout(() => {
    slot.style.minHeight = 0;
    card.style.position = 'absolute';
    move(slot, { height: [slot.offsetHeight + 'px', '0px'], marginBottom: ['0px', '-10px'], opacity: [1, 0] }, 240).onfinish = finish;
  }, ms);
}
$('askYes').onclick = () => { const l = askFor; closeAsk(true); if (l) deleteList(l); };
$('askNo').onclick = () => closeAsk();
$('ask').onclick = e => { if (e.target === $('ask')) closeAsk(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('ask').hidden) closeAsk(); });
$('newBtn').onclick = $('firstBtn').onclick = e => createList(e.currentTarget);
$('restore').onclick = () => $('file').click();

/* ---------- undo ---------- */
const UNDO_TIME = 6000;
let toastTimer, undoFn, countdown;
const [toastText, undoBtn, timeLeft] = $('toast').children;

// name, if given, is shown in bold ahead of the message: "Milk deleted".
function toast(msg, undo, name) {
  clearTimeout(toastTimer);
  undoFn = undo;
  const bold = document.createElement('b');
  bold.textContent = name || '';
  toastText.replaceChildren(...(name ? [bold, ' ' + msg] : [msg]));
  undoBtn.hidden = timeLeft.hidden = !undo;
  $('toast').getAnimations().forEach(a => a.cancel());
  $('toast').hidden = false;
  move($('toast'), { transform: ['translateY(24px) scale(.94)', 'none'], opacity: [0, 1] }, 300);
  if (countdown) countdown.cancel();
  countdown = timeLeft.animate({ transform: ['scaleX(1)', 'scaleX(0)'] }, { duration: UNDO_TIME, fill: 'forwards' });
  toastTimer = setTimeout(hideToast, UNDO_TIME);
}
function hideToast() {
  clearTimeout(toastTimer);
  undoFn = null;
  // A newer message cancels this animation, so it never hides the wrong one.
  move($('toast'), { transform: ['none', 'translateY(16px) scale(.96)'], opacity: [1, 0] }, 180).onfinish = () => { $('toast').hidden = true; useNewVersion(); };
}
undoBtn.onmousedown = e => e.preventDefault(); // keeps the keyboard, and so the layout, where it is
undoBtn.onclick = () => {
  const undo = undoFn;
  if (!undo) return;
  hideToast();
  undo();
  commit();
};
// Flick it down or sideways to dismiss it early.
$('toast').addEventListener('pointerdown', e => {
  addEventListener('pointerup', ev => {
    if (Math.max(ev.clientY - e.clientY, Math.abs(ev.clientX - e.clientX)) > 24) hideToast();
  }, { once: true });
});

/* ---------- items ---------- */
// Drops bullets and checkboxes that come along when pasting from another app.
const tidy = s => s.replace(/^\s*(?:[-*•◦]\s+)?(?:\[[ xX]?\]\s*)?/, '').replace(/\s+/g, ' ').trim();

function addItems(text) {
  const items = text.split(/\r?\n/).map(tidy).filter(Boolean).map(t => ({ id: uid(), text: t, doneAt: 0 }));
  if (!items.length) return;
  list().items.push(...items);
  popId = items[items.length - 1].id;
  commit();
  const last = $('active').lastElementChild;
  if (last) reveal(last, $('scroll'), 84);
}

function removeItem(id, l = list()) {
  const at = l.items.findIndex(i => i.id === id);
  if (at < 0) return;
  const [item] = l.items.splice(at, 1);
  commit();
  toast('deleted', () => { l.items.splice(at, 0, item); }, item.text);
}

function toggle(id, l = list()) {
  const item = l.items.find(i => i.id === id);
  if (!item) return;
  item.doneAt = item.doneAt ? 0 : Date.now();
  popId = id;
  commit();
}

// The plus swaps itself for the text field. Focusing in the same tap is what opens the iOS keyboard.
function openAdd() {
  $('view').classList.add('adding');
  makeRoom();
  $('add').focus({ preventScroll: true });
}
function closeAdd() {
  $('view').classList.remove('adding');
  $('add').value = '';
}
$('plus').onclick = openAdd;
$('add').onblur = () => setTimeout(() => {
  if (document.activeElement !== $('add') && !$('add').value.trim()) closeAdd(); // keeps half-typed text
}, 50);
$('add').onkeydown = e => { if (e.key === 'Escape') { closeAdd(); $('plus').focus(); } };

$('addForm').onsubmit = e => {
  e.preventDefault();
  addItems($('add').value);
  $('add').value = '';
  $('add').focus();
};
$('addBtn').onmousedown = e => e.preventDefault(); // keeps the keyboard open
$('add').onpaste = e => {
  const text = e.clipboardData.getData('text/plain');
  if (!/\n/.test(text.trim())) return;
  e.preventDefault();
  addItems($('add').value + text);
  $('add').value = '';
};

/* ---------- rename in place ---------- */
function edit(el, id) {
  if (el.isContentEditable) return;
  el.setAttribute('contenteditable', 'plaintext-only');
  if (!el.isContentEditable) el.setAttribute('contenteditable', 'true');
  makeRoom();
  reveal(el.closest('li'), $('scroll'), 20);
  el.focus({ preventScroll: true });
  const sel = getSelection();
  sel.selectAllChildren(el);
  sel.collapseToEnd();
  el.onkeydown = e => {
    if (e.isComposing) return;
    if (e.key === 'Enter') { e.preventDefault(); el.blur(); }
    if (e.key === 'Escape') { el.textContent = (list().items.find(i => i.id === id) || {}).text || ''; el.blur(); }
  };
  const l = list();
  el.onblur = () => {
    el.removeAttribute('contenteditable');
    el.onblur = el.onkeydown = null;
    const item = l.items.find(i => i.id === id);
    if (!item) return;
    const text = el.textContent.replace(/\s+/g, ' ').trim();
    if (!text) { if (l === list()) removeItem(id); return; }
    item.text = text;
    el.textContent = text;
    el.parentNode.querySelector('.check').setAttribute('aria-label', text);
    save();
  };
}

/* ---------- taps, swipe right to complete, swipe left to delete, drag to reorder ---------- */
let swiped = false;
$('scroll').addEventListener('click', e => {
  if (swiped) { swiped = false; return; }
  const li = e.target.closest('li');
  if (!li) { if (!e.target.closest('button')) $('add').blur(); return; }
  if (e.target.closest('.check')) toggle(li.dataset.id);
  else if (e.target.closest('.text')) edit(e.target.closest('.text'), li.dataset.id);
});

// Swipe right to go home: from the left edge, or anywhere that isn't an item.
const atEdge = e => e.clientX - $('view').getBoundingClientRect().left < 26;
$('view').addEventListener('pointerdown', e => {
  swiped = false;
  if (!e.isPrimary || e.button || atHome || e.target.closest('footer')) return;
  if (!atEdge(e) && e.target.closest('li')) return;
  if (document.activeElement === $('title') && e.target === $('title')) return;
  startBack(e);
}, true);
$('view').addEventListener('click', e => {
  if (swiped && !e.target.closest('#scroll')) { swiped = false; e.preventDefault(); e.stopPropagation(); }
}, true);

function startBack(e) {
  const view = $('view'), x0 = e.clientX, y0 = e.clientY;
  let on = false, dx = 0, lastX = x0, lastT = e.timeStamp, speed = 0;
  touching = true;
  const drag = ev => {
    if (ev.pointerId !== e.pointerId) return;
    dx = Math.max(0, ev.clientX - x0);
    if (!on) {
      if (Math.abs(ev.clientY - y0) > 10 || ev.clientX - x0 < -10) return drop(ev);
      if (dx < 10) return;
      on = swiped = true;
      renderHome();
      if (document.activeElement) document.activeElement.blur();
      view.classList.add('sliding');
      try { view.setPointerCapture(e.pointerId); } catch (err) {}
    }
    const dt = ev.timeStamp - lastT;
    if (dt > 0) { speed = (ev.clientX - lastX) / dt; lastX = ev.clientX; lastT = ev.timeStamp; }
    view.style.transform = `translateX(${dx}px)`;
  };
  const drop = ev => {
    if (ev.pointerId !== e.pointerId) return;
    removeEventListener('pointermove', drag);
    removeEventListener('pointerup', drop);
    removeEventListener('pointercancel', drop);
    touching = false;
    if (!on) { if (stale) setTimeout(render, 60); return; }
    if (ev.timeStamp - lastT > 80) speed = 0;
    view.style.transform = '';
    if (ev.type === 'pointerup' && (dx > view.offsetWidth * 0.35 || (dx > 40 && speed > 0.5))) return goHome(dx);
    move(view, { transform: [`translateX(${dx}px)`, 'none'] }, 220).onfinish = () => view.classList.remove('sliding');
    if (stale) render();
  };
  addEventListener('pointermove', drag);
  addEventListener('pointerup', drop);
  addEventListener('pointercancel', drop);
}

$('scroll').addEventListener('pointerdown', e => {
  if (atEdge(e)) return;
  if (!e.isPrimary || e.button) return;
  const li = e.target.closest('li');
  if (!li) return;
  const grip = e.target.closest('.grip');
  if (grip) fromGrip(e, li, grip);
  else if (!li.querySelector('[contenteditable]')) startSwipe(e, li, itemSwipes(li));
});

// On the handle, moving sideways swipes the item and moving up or down drags it.
function fromGrip(e, li, grip) {
  touching = true;
  const pick = ev => {
    if (ev.pointerId !== e.pointerId) return;
    const x = Math.abs(ev.clientX - e.clientX), y = Math.abs(ev.clientY - e.clientY);
    const moving = ev.type === 'pointermove';
    if (moving && y < 5 && x < 9) return;
    for (const t of ['pointermove', 'pointerup', 'pointercancel']) removeEventListener(t, pick);
    if (moving) return x > y ? startSwipe(e, li, itemSwipes(li)) : startDrag(e, li, grip);
    touching = false;
    if (stale) render();
  };
  for (const t of ['pointermove', 'pointerup', 'pointercancel']) addEventListener(t, pick);
}

function itemSwipes(li) {
  const id = li.dataset.id, l = list();
  return {
    right: { run() { state.learned.right = true; toggle(id, l); } },
    left: { away: true, run() { state.learned.left = true; removeItem(id, l); } },
  };
}

// acts.left and acts.right say what each direction does; "away" ones slide off and fold up.
const REACH = 0.4; // how much of the row a swipe must cover to count
const SLACK = 12;  // travel before a swipe starts; the row then moves from zero instead of jumping
function startSwipe(e, li, acts) {
  const row = li.firstElementChild, x0 = e.clientX, y0 = e.clientY;
  touching = true;
  let on = false, dx = 0;
  const reached = () => Math.abs(dx) >= row.offsetWidth * REACH;
  const move = ev => {
    if (ev.pointerId !== e.pointerId) return;
    dx = ev.clientX - x0;
    if (!on) {
      const dy = Math.abs(ev.clientY - y0);
      if (dy > 10) return end();
      if (Math.abs(dx) < SLACK || Math.abs(dx) < dy * 1.5) return; // clearly sideways, not a scroll
      swiped = true;
      if (!(dx < 0 ? acts.left : acts.right)) return end(); // nothing to do in this direction
      on = true;
      row.classList.remove('settle');
      try { row.setPointerCapture(e.pointerId); } catch (err) {}
    }
    if (!acts.right) dx = Math.min(0, dx);
    if (!acts.left) dx = Math.max(0, dx);
    const shown = Math.sign(dx) * Math.max(0, Math.abs(dx) - SLACK);
    li.classList.toggle('to-done', dx > 0);
    li.classList.toggle('to-delete', dx < 0 || !acts.right);
    li.style.setProperty('--w', Math.abs(shown) + 'px');
    li.style.setProperty('--p', Math.min(1, Math.abs(dx) / (row.offsetWidth * REACH)).toFixed(3));
    li.classList.toggle('armed', reached());
    row.style.transform = `translate3d(${shown}px, 0, 0)`;
  };
  const end = ev => {
    if (ev && ev.pointerId !== e.pointerId) return;
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', end);
    removeEventListener('pointercancel', end);
    touching = false;
    if (!on) { if (stale) setTimeout(render, 60); return; }
    const go = ev.type === 'pointerup' && reached();
    row.classList.add('settle');
    li.classList.toggle('armed', go);
    const act = dx < 0 ? acts.left : acts.right, away = go && act.away;
    li.style.setProperty('--w', away ? '100%' : '0px');
    if (!go) li.style.setProperty('--p', 0);
    row.style.transform = away ? 'translateX(-100%)' : 'translateX(0)';
    const quick = calm.matches, ms = quick ? 0 : li.classList.contains('slot') ? 420 : 180;
    const shut = () => {
      li.classList.remove('armed');
      li.style.setProperty('--w', '0px');
      li.style.setProperty('--p', 0);
      row.style.transform = 'translateX(0)';
      setTimeout(() => {
        li.classList.remove('to-done', 'to-delete');
        row.classList.remove('settle');
        row.style.transform = '';
      }, ms);
    };
    if (go && act.hold) {
      li.style.setProperty('--w', '84px');
      row.style.transform = 'translateX(-84px)';
      setTimeout(() => act.run(shut), ms / 3);
      return;
    }
    setTimeout(() => {
      if (!away) {
        li.classList.remove('to-done', 'to-delete');
        row.classList.remove('settle');
        row.style.transform = '';
        if (go) act.run();
        else if (stale) render();
        return;
      }
      li.style.overflow = 'hidden';
      li.animate({ height: [li.offsetHeight + 'px', '0px'] }, { duration: quick ? 0 : 140, easing: 'ease-out', fill: 'forwards' });
      setTimeout(act.run, quick ? 0 : 140);
    }, ms);
  };
  addEventListener('pointermove', move);
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
}

function startDrag(e, li, grip) {
  e.preventDefault();
  if (document.activeElement && document.activeElement.isContentEditable) document.activeElement.blur();
  if (!li.isConnected) return;
  touching = true;
  const ul = $('active'), box = $('scroll');
  let y = e.clientY, shift = 0, frame;
  const grab = y - li.getBoundingClientRect().top;
  try { grip.setPointerCapture(e.pointerId); } catch (err) {}
  ul.classList.add('dragging');
  li.classList.add('drag');

  // Neighbours move around the dragged row, so it never leaves the page mid-drag.
  const place = () => {
    const home = () => li.getBoundingClientRect().top - shift;
    const apply = () => { shift = y - grab - home(); li.style.transform = `translateY(${shift}px)`; };
    apply();
    for (;;) {
      const mid = y - grab + li.offsetHeight / 2;
      const prev = li.previousElementSibling, next = li.nextElementSibling;
      const centre = n => { const r = n.getBoundingClientRect(); return r.top + r.height / 2; };
      if (prev && mid < centre(prev)) li.after(prev);
      else if (next && mid > centre(next)) li.before(next);
      else break;
      apply();
    }
  };
  const tick = () => {
    const r = box.getBoundingClientRect();
    const floor = r.bottom - 90;
    const v = y < r.top + 60 ? -8 : y > floor - 60 ? 8 : 0;
    if (v) {
      const before = box.scrollTop;
      const limit = ul.getBoundingClientRect().bottom - floor + before + 16;
      box.scrollTop = v > 0 ? Math.max(before, Math.min(before + v, limit)) : before + v;
      if (box.scrollTop !== before) place();
    }
    frame = requestAnimationFrame(tick);
  };
  const move = ev => { if (ev.pointerId === e.pointerId) { y = ev.clientY; place(); } };
  const end = ev => {
    if (ev.pointerId !== e.pointerId) return;
    cancelAnimationFrame(frame);
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', end);
    removeEventListener('pointercancel', end);
    ul.classList.remove('dragging');
    touching = false;
    saveOrder();
  };
  addEventListener('pointermove', move);
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
  frame = requestAnimationFrame(tick);
}

function saveOrder() {
  const l = list();
  const order = [...$('active').children].map(n => l.items.find(i => i.id === n.dataset.id)).filter(Boolean);
  l.items = [...order, ...l.items.filter(i => !order.includes(i))];
  commit();
}

$('active').addEventListener('keydown', e => {
  const grip = e.target.closest('.grip');
  if (!grip || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
  e.preventDefault();
  const li = grip.closest('li'), id = li.dataset.id;
  if (e.key === 'ArrowUp' && li.previousElementSibling) li.previousElementSibling.before(li);
  if (e.key === 'ArrowDown' && li.nextElementSibling) li.nextElementSibling.after(li);
  saveOrder();
  $('active').querySelector(`[data-id="${CSS.escape(id)}"] .grip`).focus();
});

/* ---------- lists ---------- */
$('title').oninput = () => {
  list().name = $('title').value.trim() || 'Untitled';
  save();
};
$('title').onblur = () => { if (list()) $('title').value = list().name; };
$('title').onkeydown = e => {
  if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); openAdd(); }
};

$('clearDone').onclick = () => {
  const l = list(), before = l.items, gone = before.filter(i => i.doneAt);
  l.items = before.filter(i => !i.doneAt);
  commit();
  toast(`Cleared ${gone.length} done`, () => {
    const now = l.items; // back in their old spots, with anything added since at the end
    l.items = [...before.filter(i => gone.includes(i) || now.includes(i)), ...now.filter(i => !before.includes(i))];
  });
};

/* ---------- menu ---------- */
function menu(open) {
  $('menu').hidden = $('backdrop').hidden = !open;
  $('swatches').replaceChildren(...COLORS.map(([name, hex], i) => {
    const b = document.createElement('button');
    b.dataset.color = i;
    b.style.background = hex;
    b.setAttribute('aria-label', name);
    b.setAttribute('aria-pressed', String(list().color === i));
    return b;
  }));
  $('menuBtn').setAttribute('aria-expanded', String(open));
  if (open) $('menu').querySelector('[data-act=uncheck]').disabled = !list().items.some(i => i.doneAt);
}
$('menuBtn').onclick = () => menu($('menu').hidden);
$('backdrop').onclick = () => menu(false);
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('menu').hidden) { menu(false); $('menuBtn').focus(); } });

const actions = {
  uncheck() {
    const was = list().items.filter(i => i.doneAt).map(i => [i, i.doneAt]);
    if (!was.length) return;
    was.forEach(([i]) => { i.doneAt = 0; });
    commit();
    toast(`Unchecked ${was.length}`, () => was.forEach(([i, t]) => { i.doneAt = t; }));
  },
  delete() { askDelete(list()); },
  async export() {
    const day = new Date().toLocaleDateString('en-CA');
    const file = new File([JSON.stringify(state, null, 2)], `tote-${day}.json`, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  },
  import() { $('file').click(); },
};
$('menu').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  menu(false);
  if (b.dataset.color) { list().color = Number(b.dataset.color); return commit(); }
  actions[b.dataset.act]();
};
$('file').onchange = async () => {
  const file = $('file').files[0];
  $('file').value = '';
  if (!file) return;
  let added = null;
  try { added = cleanLists(JSON.parse(await file.text())); } catch (e) {}
  if (!added || !added.length) return toast("That file isn't a Tote backup.");
  // Import adds to what's here and never overwrites it.
  added.forEach(l => { l.id = uid(); l.items.forEach(i => { i.id = uid(); }); });
  state.lists.push(...added);
  if (atHome) commit(); else goHome();
  toast(`Imported ${added.length} ${added.length === 1 ? 'list' : 'lists'}`, () => {
    state.lists = state.lists.filter(l => !added.includes(l));
  });
};

/* ---------- updates ---------- */
// Switches to a downloaded version only on the home screen with nothing pending, so it never interrupts.
let newVersion = false;
function useNewVersion() {
  if (newVersion && atHome && $('toast').hidden && $('ask').hidden) location.reload();
}

/* ---------- phone behaviour ---------- */
// iOS slides the whole page up when the keyboard would cover the focused field. To keep the header
// still, the app shrinks to the space above the keyboard first, so nothing needs to slide.
const vv = window.visualViewport;
const KB_KEY = 'lists-app-keyboard';
const fullHeight = () => document.documentElement.clientHeight;
let expecting = 0; // set while a keyboard should be on its way

function setSpace(height, top) {
  document.body.classList.toggle('kb', height !== null);
  document.body.classList.toggle('tight', height !== null && height < 400); // small phones drop the count to fit items
  $('app').style.height = height === null ? '' : height + 'px';
  $('app').style.top = height === null ? '' : top + 'px';
}
function fit() {
  if (!vv || vv.scale > 1.01) return;
  if (window.scrollY || window.scrollX) window.scrollTo(0, 0);
  const keyboard = fullHeight() - vv.height;
  if (keyboard > 120) {
    clearTimeout(expecting);
    expecting = 0;
    setSpace(vv.height, vv.offsetTop);
    try { localStorage.setItem(KB_KEY, Math.round(keyboard)); } catch (e) {}
  } else if (!expecting) setSpace(null);
}
// Call just before focusing a field.
function makeRoom() {
  if (!vv || !matchMedia('(pointer: coarse)').matches || fullHeight() - vv.height > 120) return;
  let last = 0;
  try { last = Number(localStorage.getItem(KB_KEY)); } catch (e) {}
  const full = fullHeight();
  setSpace(full - (last > 120 && last < full * 0.7 ? last : Math.round(full * 0.48)), 0);
  clearTimeout(expecting);
  expecting = setTimeout(() => { expecting = 0; fit(); }, 900); // no keyboard came, such as with a Bluetooth one
}
if (vv) {
  vv.addEventListener('resize', fit);
  vv.addEventListener('scroll', fit);
  addEventListener('scroll', fit);
  // The keyboard animates without steady events, so follow it frame by frame for a moment.
  const follow = () => {
    const until = performance.now() + 700;
    const step = () => { fit(); if (performance.now() < until) requestAnimationFrame(step); };
    step();
  };
  addEventListener('focusin', follow);
  addEventListener('focusout', () => setTimeout(() => {
    const el = document.activeElement;
    if (!el || (el.tagName !== 'INPUT' && !el.isContentEditable)) { clearTimeout(expecting); expecting = 0; }
    follow();
  }, 150)); // late enough that a tap that closed the keyboard lands before anything moves
}

addEventListener('storage', e => { if (e.key === KEY && e.newValue) {
  state = load();
  if (!atHome && !state.lists.some(l => l.id === state.current)) goHome();
  else render();
} });

const iPhone = /iPhone|iPad|iPod/.test(navigator.userAgent);
$('hint').hidden = !(iPhone && !navigator.standalone);

render();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
$('version').textContent = 'v' + VERSION;
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker;
  const updating = !!sw.controller;
  sw.addEventListener('controllerchange', () => { newVersion = updating; useNewVersion(); });
  sw.register('sw.js').then(reg => {
    // iOS often resumes the app instead of reopening it, so look for updates on return too.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
}
