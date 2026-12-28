'use strict';
const KEY = 'lists-app-v1';
const $ = id => document.getElementById(id);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const CHECK = '<i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></i>';
const GRIP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h16M4 15h16"/></svg>';

/* ---------- data ---------- */
const newList = name => ({ id: uid(), name, items: [] });

// Accepts anything and returns clean lists, or null if it isn't list data.
function cleanLists(raw) {
  if (!raw || !Array.isArray(raw.lists)) return null;
  return raw.lists.filter(l => l && Array.isArray(l.items)).map(l => ({
    id: String(l.id || uid()),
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
    if (lists && lists.length) return { lists, current: data.current };
  } catch (e) { /* fall through to a fresh start */ }
  if (raw) try { localStorage.setItem(KEY + '-unreadable', raw); } catch (e) {}
  return { lists: [newList('Groceries')], current: null };
}

let state = load();
const list = () => state.lists.find(l => l.id === state.current) || state.lists[0];

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch (e) { toast("Couldn't save. Your phone may be out of storage."); }
}
function commit() { save(); render(); }

/* ---------- render ---------- */
function rowFor(item) {
  const li = document.createElement('li');
  li.dataset.id = item.id;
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
  if (!item.doneAt) {
    const grip = document.createElement('button');
    grip.className = 'grip';
    grip.setAttribute('aria-label', 'Reorder ' + item.text);
    grip.innerHTML = GRIP;
    row.append(grip);
  }
  li.append(row);
  return li;
}

function render() {
  const l = list();
  state.current = l.id;
  const active = l.items.filter(i => !i.doneAt);
  const done = l.items.filter(i => i.doneAt).sort((a, b) => b.doneAt - a.doneAt);
  $('active').replaceChildren(...active.map(rowFor));
  $('done').replaceChildren(...done.map(rowFor));
  $('doneWrap').hidden = !done.length;
  $('doneCount').textContent = `Done (${done.length})`;
  $('empty').hidden = !!active.length;
  $('empty').textContent = done.length ? 'Everything is checked off.' : 'Nothing here yet. Add your first item below.';
  if (document.activeElement !== $('title')) $('title').value = l.name;
  renderTabs();
}

function renderTabs() {
  const tabs = state.lists.map(l => {
    const b = document.createElement('button');
    b.dataset.id = l.id;
    b.textContent = l.name;
    if (l.id === state.current) b.setAttribute('aria-current', 'true');
    return b;
  });
  const add = document.createElement('button');
  add.className = 'new';
  add.textContent = '+';
  add.setAttribute('aria-label', 'New list');
  $('tabs').replaceChildren(...tabs, add);
}
function revealTab() {
  const t = $('tabs').querySelector('[aria-current]');
  if (t) $('tabs').scrollLeft = t.offsetLeft - ($('tabs').clientWidth - t.offsetWidth) / 2;
}

/* ---------- undo ---------- */
let toastTimer, undoFn;
function toast(msg, undo) {
  clearTimeout(toastTimer);
  undoFn = undo;
  $('toast').firstElementChild.textContent = msg;
  $('toast').lastElementChild.hidden = !undo;
  $('toast').hidden = false;
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 6000);
}
$('toast').lastElementChild.onclick = () => {
  $('toast').hidden = true;
  if (undoFn) undoFn();
  undoFn = null;
  commit();
};

/* ---------- items ---------- */
// Drops bullets and checkboxes that come along when pasting from another app.
const tidy = s => s.replace(/^\s*(?:[-*•◦]\s+)?(?:\[[ xX]?\]\s*)?/, '').replace(/\s+/g, ' ').trim();

function addItems(text) {
  const items = text.split(/\r?\n/).map(tidy).filter(Boolean).map(t => ({ id: uid(), text: t, doneAt: 0 }));
  if (!items.length) return;
  list().items.push(...items);
  commit();
  const last = $('active').lastElementChild;
  if (last) last.scrollIntoView({ block: 'nearest' });
}

function removeItem(id) {
  const l = list(), at = l.items.findIndex(i => i.id === id);
  if (at < 0) return;
  const [item] = l.items.splice(at, 1);
  commit();
  toast(`Deleted ${item.text}`, () => { l.items.splice(at, 0, item); });
}

function toggle(id) {
  const item = list().items.find(i => i.id === id);
  if (!item) return;
  item.doneAt = item.doneAt ? 0 : Date.now();
  commit();
}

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
  el.focus();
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

/* ---------- taps, swipe to delete, drag to reorder ---------- */
let swiped = false;
$('scroll').addEventListener('click', e => {
  if (swiped) { swiped = false; return; }
  const li = e.target.closest('li');
  if (!li) return;
  if (e.target.closest('.check')) toggle(li.dataset.id);
  else if (e.target.closest('.text')) edit(e.target.closest('.text'), li.dataset.id);
});

$('scroll').addEventListener('pointerdown', e => {
  swiped = false;
  if (!e.isPrimary || e.button) return;
  const li = e.target.closest('li');
  if (!li) return;
  const grip = e.target.closest('.grip');
  if (grip) startDrag(e, li, grip);
  else if (!li.querySelector('[contenteditable]')) startSwipe(e, li);
});

function startSwipe(e, li) {
  const row = li.firstElementChild, x0 = e.clientX, y0 = e.clientY, id = li.dataset.id;
  let on = false, dx = 0, lastX = x0, lastT = e.timeStamp, speed = 0;
  const move = ev => {
    if (ev.pointerId !== e.pointerId) return;
    dx = ev.clientX - x0;
    if (!on) {
      if (Math.abs(ev.clientY - y0) > 10) return end();
      if (dx > -10) return;
      on = swiped = true;
      li.classList.add('swiping');
      row.classList.remove('settle');
      try { row.setPointerCapture(e.pointerId); } catch (err) {}
    }
    const dt = ev.timeStamp - lastT;
    if (dt > 0) { speed = (ev.clientX - lastX) / dt; lastX = ev.clientX; lastT = ev.timeStamp; }
    row.style.transform = `translateX(${Math.min(0, dx)}px)`;
  };
  const end = ev => {
    if (ev && ev.pointerId !== e.pointerId) return;
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', end);
    removeEventListener('pointercancel', end);
    if (!on) return;
    if (ev.timeStamp - lastT > 80) speed = 0; // finger paused, so it's not a flick
    const go = ev.type === 'pointerup' && (dx < -row.offsetWidth * 0.35 || (dx < -40 && speed < -0.5));
    row.classList.add('settle');
    row.style.transform = go ? 'translateX(-100%)' : 'translateX(0)';
    setTimeout(() => {
      if (go) removeItem(id);
      else { li.classList.remove('swiping'); row.classList.remove('settle'); row.style.transform = ''; }
    }, 200);
  };
  addEventListener('pointermove', move);
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
}

function startDrag(e, li, grip) {
  e.preventDefault();
  if (document.activeElement && document.activeElement.isContentEditable) document.activeElement.blur();
  if (!li.isConnected) return;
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
    const v = y < r.top + 60 ? -8 : y > r.bottom - 60 ? 8 : 0;
    if (v) {
      const before = box.scrollTop;
      const limit = ul.getBoundingClientRect().bottom - r.bottom + before + 16;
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
    saveOrder();
  };
  addEventListener('pointermove', move);
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
  frame = requestAnimationFrame(tick);
}

// Puts active items in their on-screen order and leaves done items in their slots.
function saveOrder() {
  const l = list();
  const order = [...$('active').children].map(n => l.items.find(i => i.id === n.dataset.id));
  l.items = l.items.map(i => (i.doneAt ? i : order.shift()));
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
$('tabs').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  $('title').blur();
  if (b.classList.contains('new')) {
    const l = newList('New list');
    state.lists.push(l);
    state.current = l.id;
    commit();
    $('title').focus();
    $('title').select();
  } else {
    state.current = b.dataset.id;
    commit();
  }
  $('scroll').scrollTop = 0;
  revealTab();
};
$('title').oninput = () => {
  list().name = $('title').value.trim() || 'Untitled';
  save();
  renderTabs();
  revealTab();
};
$('title').onblur = () => { $('title').value = list().name; };
$('title').onkeydown = e => {
  if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); $('add').focus(); }
};

$('clearDone').onclick = () => {
  const l = list(), before = l.items, gone = before.filter(i => i.doneAt);
  l.items = before.filter(i => !i.doneAt);
  commit();
  toast(`Cleared ${gone.length} done`, () => { l.items.push(...gone); });
};

/* ---------- menu ---------- */
function menu(open) {
  $('menu').hidden = $('backdrop').hidden = !open;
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
  delete() {
    const l = list(), at = state.lists.indexOf(l);
    state.lists.splice(at, 1);
    let filler = null;
    if (!state.lists.length) state.lists.push(filler = newList('Groceries'));
    state.current = state.lists[Math.min(at, state.lists.length - 1)].id;
    commit();
    toast(`Deleted ${l.name}`, () => {
      if (filler && !filler.items.length) state.lists = state.lists.filter(x => x !== filler);
      state.lists.splice(at, 0, l);
      state.current = l.id;
    });
  },
  async export() {
    const day = new Date().toLocaleDateString('en-CA');
    const file = new File([JSON.stringify(state, null, 2)], `lists-${day}.json`, { type: 'application/json' });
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
  actions[b.dataset.act]();
};
$('file').onchange = async () => {
  const file = $('file').files[0];
  $('file').value = '';
  if (!file) return;
  let added = null;
  try { added = cleanLists(JSON.parse(await file.text())); } catch (e) {}
  if (!added || !added.length) return toast("That file isn't a Lists backup.");
  // Import adds to what's here and never overwrites it.
  added.forEach(l => { l.id = uid(); l.items.forEach(i => { i.id = uid(); }); });
  const back = state.current;
  state.lists.push(...added);
  state.current = added[0].id;
  commit();
  revealTab();
  toast(`Imported ${added.length} ${added.length === 1 ? 'list' : 'lists'}`, () => {
    state.lists = state.lists.filter(l => !added.includes(l));
    state.current = back;
  });
};

/* ---------- phone behaviour ---------- */
// Keeps the add field directly above the iOS keyboard.
const vv = window.visualViewport;
function fit() {
  if (vv.scale > 1.01) return;
  const kb = document.documentElement.clientHeight - vv.height > 120;
  document.body.classList.toggle('kb', kb);
  $('app').style.height = kb ? vv.height + 'px' : '';
  $('app').style.top = kb ? vv.offsetTop + 'px' : '';
}
if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }

addEventListener('storage', e => { if (e.key === KEY && e.newValue) { state = load(); render(); } });

const iPhone = /iPhone|iPad|iPod/.test(navigator.userAgent);
$('hint').hidden = !(iPhone && !navigator.standalone);

render();
revealTab();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
