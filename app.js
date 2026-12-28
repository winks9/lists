'use strict';
const VERSION = '0.17.0';
const KEY = 'lists-app-v1';
const DEMO = /[?&]demo\b/.test(location.search); // the homepage's preview: sample lists, never saved
const $ = id => document.getElementById(id);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const CHECK = '<i><svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="100" d="M5 12.5l4.5 4.5L19 7.5"/></svg></i>';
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
const KINDS = ['food', 'trip', 'todo'];
function cleanLists(raw) {
  if (!raw || !Array.isArray(raw.lists)) return null;
  return raw.lists.filter(l => l && Array.isArray(l.items)).map((l, n) => ({
    id: String(l.id || uid()),
    color: COLORS[l.color] ? l.color : n % COLORS.length,
    name: String(l.name || 'Untitled'),
    ...(KINDS.includes(l.kind) && { kind: l.kind }),
    items: l.items.filter(i => i && typeof i.text === 'string' && i.text.trim())
      .map(i => ({ id: String(i.id || uid()), text: i.text, doneAt: Number(i.doneAt) || 0 })),
  }));
}

// "Eggs x2" and "2x eggs" are still eggs.
const base = text => text.replace(/^\d+\s*[x×]\s+(?=\S)/i, '').replace(/(\S)\s+(?:[x×]\s*\d+|\d+\s*[x×])$/i, '$1');
const key = text => base(text).toLowerCase();

// What you've added before, for suggestions: [{ text, n: times added, t: last time, in: { list id: times } }]
function cleanHistory(raw, lists) {
  const out = [], ids = new Set(lists.map(l => l.id));
  if (!Array.isArray(raw)) {
    lists.forEach(l => l.items.forEach(i => remember(i.text, l.id, out)));
    return out;
  }
  for (const h of raw) {
    if (!h || typeof h.text !== 'string' || !h.text) continue;
    const used = h.in && typeof h.in === 'object'
      ? Object.fromEntries(Object.entries(h.in).filter(([id, n]) => ids.has(id) && Number(n) > 0))
      : Object.fromEntries(lists.filter(l => l.items.some(i => key(i.text) === key(h.text))).map(l => [l.id, 1]));
    const same = out.find(o => key(o.text) === key(h.text));
    if (same) { same.n += Number(h.n) || 1; Object.assign(same.in, used); }
    else out.push({ text: base(h.text), n: Number(h.n) || 1, t: Number(h.t) || 0, in: used });
  }
  return out;
}
function remember(text, id, log = state.history) {
  const at = log.findIndex(h => key(h.text) === key(text));
  const old = at < 0 ? { n: 0 } : log.splice(at, 1)[0], used = { ...old.in };
  used[id] = (used[id] || 0) + 1;
  log.unshift({ text: base(text), n: old.n + 1, t: Date.now(), in: used });
  log.length = Math.min(log.length, 300); // newest first, so the oldest fall off
}
// A renamed item was probably a typo, so don't suggest the old spelling unless it's been used before.
function forget(text) {
  const at = state.history.findIndex(h => key(h.text) === key(text));
  if (at >= 0 && --state.history[at].n < 1) state.history.splice(at, 1);
}

function sample() {
  const make = (name, color, all, done) => ({ ...newList(name, color), items: all.map((text, i) => ({ id: uid(), text, doneAt: i < done ? 1 : 0 })) });
  return {
    lists: [make('Groceries', 0, ['Eggs', 'Sourdough', 'Olive oil', 'Bananas'], 2), make('Weekend trip', 1, ['Passport', 'Charger', 'Sunscreen', 'Socks', 'Book'], 3), make('Party', 2, ['Candles', 'Ice', 'Balloons'], 0)],
    current: null, learned: { left: true, right: true }, history: ['Milk', 'Mild salsa', 'Oat milk'].map((text, i) => ({ text, n: 3 - i, t: 0 })),
  };
}

function load() {
  if (DEMO) return sample();
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
    const data = JSON.parse(raw);
    const lists = cleanLists(data);
    if (lists) return { lists, current: data.current, learned: { ...data.learned }, open: data.open === true, seen: Number(data.seen) || 0, history: cleanHistory(data.history, lists) };
  } catch (e) { /* fall through to a fresh start */ }
  if (raw) try { localStorage.setItem(KEY + '-unreadable', raw); } catch (e) {}
  return { lists: [], current: null, learned: {}, history: [] };
}

let state = load();
const list = () => state.lists.find(l => l.id === state.current) || state.lists[0];

const NOT_SAVED = "Couldn't save. Your phone may be out of storage.";
let unsaved = false;
function save() {
  if (DEMO) return;
  state.open = !atHome;
  state.seen = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(state)); unsaved = false; }
  catch (e) { unsaved = true; toast(NOT_SAVED); }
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
const arriving = new Set(), glowing = new Set(); // ids of items that should slide in, or just glow, on the next redraw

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
  $('clearDone').lastElementChild.textContent = `Clear ${done} done`;
  $('empty').hidden = $('again').hidden = !all;
  $('view').classList.toggle('is-empty', !total);
  showKinds();
  $('learn').hidden = !total || (state.learned.right && state.learned.left);
  $('count').hidden = $('track').hidden = !total;
  $('count').textContent = `${done} of ${total} done`;
  $('mini').textContent = total ? `${done}/${total}` : '';
  $('track').firstElementChild.style.width = (total ? done / total * 100 : 0) + '%';
  const pop = popId && document.querySelector(`li[data-id="${CSS.escape(popId)}"]`);
  if (pop) {
    pop.classList.add('pop');
    const text = pop.querySelector('.text'), range = document.createRange();
    range.selectNodeContents(text);
    text.style.setProperty('--sweep', (range.getClientRects().length === 1 ? range.getBoundingClientRect().width : 0) + 'px');
  }
  popId = null;
  let nth = 0;
  for (const li of $('active').children) {
    const id = li.dataset.id;
    if (arriving.has(id) || glowing.has(id)) li.classList.add('fresh');
    if (!arriving.has(id)) continue;
    li.animate({ transform: ['translateY(22px) scale(.96)', 'none'], opacity: [0, 1] },
      { duration: calm.matches ? 0 : 340, delay: calm.matches ? 0 : Math.min(nth++, 10) * 45, easing: 'cubic-bezier(.2, .9, .3, 1.15)', fill: 'backwards' });
  }
  arriving.clear();
  glowing.clear();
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
    note.classList.toggle('none', !total);
    b.append(name, note);
    if (total) b.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="12"/><circle class="arc" cx="14" cy="14" r="12" pathLength="100" stroke-dasharray="${done / total * 100} 100"/><path d="M9 14.5l3.4 3.4L19 11"/></svg>`);
    if (state.lists.length > 1) b.insertAdjacentHTML('beforeend', `<i class="grip">${GRIP}</i>`);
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
  const r = el.getBoundingClientRect(), b = box.getBoundingClientRect(), from = box.scrollTop;
  if (r.bottom > b.bottom - below) box.scrollTop += r.bottom - b.bottom + below;
  else if (r.top < b.top + 12) box.scrollTop -= b.top + 12 - r.top;
  return box.scrollTop - from;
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
  $('view').classList.remove('slim');
  $('home').inert = true;
  commit();
  stayAwake();
  $('scroll').scrollTop = 0;
  move($('view'), { clipPath: [cutout(from), 'inset(0px 0px 0px 0px round 0px)'] }, 380).onfinish = () => { $('first').hidden = !!state.lists.length; }; // rests the welcome bag
  move($('content'), { opacity: [0, 0, 1] }, 380);
}
// dragged: how far a back swipe has already moved the list, in pixels.
function goHome(dragged = 0) {
  if (!atHome) addTyped();
  if (document.activeElement) document.activeElement.blur();
  const id = state.current;
  atHome = true;
  brandNew = null;
  $('home').inert = false;
  commit();
  stayAwake();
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
let brandNew; // the list just made, which can still change type
function createList(from) {
  const l = newList('New list', nextColor());
  brandNew = l.id;
  state.lists.push(l);
  openList(l.id, from);
  makeRoom();
  $('title').focus({ preventScroll: true });
  $('title').select();
}
// One tap makes a named list, opened with the text field ready.
$('starters').onclick = e => {
  const b = e.target.closest('button');
  if (!b || !atHome) return;
  const l = { ...newList(b.textContent.trim(), [...$('starters').children].indexOf(b)), kind: b.dataset.kind };
  state.lists.push(l);
  openList(l.id, b);
  openAdd();
};
[...$('starters').children].forEach((b, i) => b.style.setProperty('--card', COLORS[i][1]));

// The same choices on a new list, until it has an item. Picking one is optional.
$('kinds').append(...[...$('starters').children].map(b => b.cloneNode(true)));
const kindNames = [...$('kinds').children].map(b => b.textContent.trim());
function showKinds() {
  const l = list(), kind = kindOf(l);
  $('kinds').hidden = l.items.length > 0 || (!!kind && brandNew !== l.id);
  for (const b of $('kinds').children) b.setAttribute('aria-pressed', String(b.dataset.kind === kind));
}
$('kinds').onmousedown = e => e.preventDefault(); // keeps the keyboard open
$('kinds').onclick = e => {
  const b = e.target.closest('button'), l = list();
  if (!b) return;
  l.kind = b.dataset.kind;
  if (['New list', 'Untitled', ...kindNames].includes(l.name)) l.name = $('title').value = b.textContent.trim(); // a name you typed stays
  commit();
  openAdd();
};
$('welcome').addEventListener('pointerdown', e => {
  if (e.target.closest('button') && !calm.matches) $('hello').animate({ transform: ['none', 'scale(1.08, .9)', 'translateY(-26px) scale(.95, 1.06)', 'scale(1.05, .95)', 'none'] }, { duration: 480, easing: 'ease-out' });
});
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
  const acts = { left: { hold: true, run: release => askDelete(l, release) } }, grip = e.target.closest('.grip');
  if (grip) fromGrip(e, slot, grip, acts, $('home'), saveCards);
  else startSwipe(e, slot, acts);
});
function saveCards() {
  const order = [...$('cards').children].map(s => state.lists.find(l => l.id === s.firstElementChild.dataset.id)).filter(Boolean);
  state.lists = [...order, ...state.lists.filter(l => !order.includes(l))];
  commit();
  useNewVersion();
}
// With a keyboard, the arrow keys move the focused list.
$('cards').addEventListener('keydown', e => {
  const slot = e.target.closest('.slot'), up = e.key === 'ArrowUp';
  if (!slot || !(up || e.key === 'ArrowDown')) return;
  e.preventDefault();
  const by = up ? slot.previousElementSibling : slot.nextElementSibling, id = slot.firstElementChild.dataset.id;
  if (!by) return;
  if (up) by.before(slot); else by.after(slot);
  saveCards();
  $('cards').querySelector(`[data-id="${CSS.escape(id)}"]`).focus();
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
  const at = state.lists.indexOf(l), fromHome = atHome;
  if (at < 0) return;
  const card = $('cards').querySelector(`[data-id="${CSS.escape(l.id)}"]`);
  state.lists.splice(at, 1);
  save(); // before any animation, so nothing can interrupt it
  if (!fromHome) goHome();
  toast('deleted', () => { state.lists.splice(at, 0, l); }, l.name);
  if (!fromHome) return;
  if (!card) return render();
  // The card slides the rest of the way off, then the rows below close the gap.
  const slot = card.parentNode, ms = calm.matches ? 0 : 300;
  slot.inert = true;
  slot.classList.add('to-delete', 'armed');
  card.classList.add('settle');
  card.style.transform = 'translateX(-108%)';
  slot.style.setProperty('--w', '100%');
  setTimeout(() => {
    if (!slot.isConnected) return; // something else already redrew the screen
    slot.style.minHeight = 0;
    card.style.position = 'absolute';
    move(slot, { height: [slot.offsetHeight + 'px', '0px'], marginBottom: ['0px', '-10px'], opacity: [1, 0] }, 240).onfinish = () => { if (slot.isConnected) renderHome(); };
  }, ms);
}
$('askYes').onclick = () => { const l = askFor; closeAsk(true); if (l) deleteList(l); };
$('askNo').onclick = () => closeAsk();
$('ask').onclick = e => { if (e.target === $('ask')) closeAsk(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('ask').hidden) closeAsk(); });
$('newBtn').onclick = $('firstBtn').onclick = e => createList(e.currentTarget);
$('restore').onclick = () => $('file').click();

// On a long list, scrolling tucks the title and progress into one slim line. It never changes while the
// keyboard is up, and needs enough to scroll that the extra room can't undo it.
function slim() {
  if (document.body.classList.contains('kb') || atHome) return;
  const box = $('scroll'), view = $('view'), on = view.classList.contains('slim');
  if (on ? box.scrollTop < 6 : box.scrollTop > 44 && box.scrollHeight - box.clientHeight > 150) view.classList.toggle('slim', !on);
}
$('scroll').addEventListener('scroll', slim, { passive: true });

/* ---------- undo ---------- */
const UNDO_TIME = 6000;
let toastTimer, undoFn, countdown;
const [toastText, undoBtn, timeLeft] = $('toast').children;

// name, if given, is shown in bold ahead of the message: "Milk deleted".
function toast(msg, undo, name) {
  clearTimeout(toastTimer);
  if (unsaved) { msg = NOT_SAVED; name = ''; } // matters more than whatever was just done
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
  if (!atHome && !state.lists.some(l => l.id === state.current)) goHome(); // the open list is what was undone
  else commit();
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
  const names = text.split(/\r?\n/).map(tidy).filter(Boolean), all = list().items;
  if (!names.length) return;
  // Already on the list? Then it glows, and comes back if it was done, instead of being added twice.
  const same = names.length === 1 ? all.filter(i => key(i.text) === key(names[0])) : [];
  const twin = same.find(i => !i.doneAt) || same[0];
  if (twin) {
    // A new amount replaces the old one. Leaving it out keeps the amount on an item that's still waiting.
    if (twin.text.toLowerCase() !== names[0].toLowerCase() && (twin.doneAt || base(names[0]) !== names[0])) twin.text = names[0];
    if (twin.doneAt) { twin.doneAt = 0; remember(twin.text, list().id); }
    glowing.add(twin.id);
  } else names.forEach(t => {
    const item = { id: uid(), text: t, doneAt: 0 };
    all.push(item);
    arriving.add(item.id);
    remember(t, list().id);
  });
  commit();
  const last = twin ? $('active').querySelector(`[data-id="${CSS.escape(twin.id)}"]`) : $('active').lastElementChild;
  // The list glides up to make room instead of jumping.
  const moved = last ? reveal(last, $('scroll'), $('chips').hidden ? 84 : 136) : 0;
  if (moved) move($('active'), { transform: [`translateY(${Math.max(-320, Math.min(moved, 320))}px)`, 'none'] }, 300);
}

let batch = null; // deletes made while the last one can still be undone are undone together
function removeItem(id, l = list()) {
  const at = l.items.findIndex(i => i.id === id);
  if (at < 0) return;
  const [item] = l.items.splice(at, 1);
  commit();
  if (!batch || undoFn !== batch.undo || batch.l !== l) {
    const back = [];
    batch = { l, back, undo: () => back.reverse().forEach(put => put()) };
  }
  batch.back.push(() => { l.items.splice(at, 0, item); arriving.add(item.id); });
  const n = batch.back.length;
  if (n > 1) toast(`${n} deleted`, batch.undo);
  else toast('deleted', batch.undo, item.text);
}

function toggle(id, l = list()) {
  const item = l.items.find(i => i.id === id);
  if (!item) return;
  item.doneAt = item.doneAt ? 0 : Date.now();
  popId = id;
  commit();
  if (!item.doneAt || l !== list() || atHome) return;
  const track = $('track');
  track.animate({ boxShadow: ['0 0 0 0 transparent', '0 0 16px 3px color-mix(in srgb, var(--c) 45%, #fff)', '0 0 0 0 transparent'] }, calm.matches ? 0 : 700);
  if (l.items.every(i => i.doneAt)) cheer();
}

// The last item is checked off: the bag hops up and throws confetti in the list's color.
let cheering;
function cheer() {
  if (calm.matches) return;
  const box = $('cheer'), bag = box.querySelector('svg');
  clearTimeout(cheering);
  box.querySelectorAll('i').forEach(i => i.remove());
  box.hidden = false;
  bag.getAnimations().forEach(a => a.cancel());
  bag.animate([
    { transform: 'translateY(260px) scale(1, 1)', offset: 0 },
    { transform: 'translateY(-46px) scale(.94, 1.08)', offset: .13, easing: 'ease-in' },
    { transform: 'translateY(0) scale(1.1, .88)', offset: .22, easing: 'ease-out' },
    { transform: 'translateY(-26px) scale(.97, 1.04) rotate(-7deg)', offset: .32, easing: 'ease-in' },
    { transform: 'translateY(0) scale(1.07, .92)', offset: .41, easing: 'ease-out' },
    { transform: 'translateY(-16px) rotate(7deg)', offset: .5, easing: 'ease-in' },
    { transform: 'translateY(0) scale(1.03, .97)', offset: .58 },
    { transform: 'none', offset: .8, easing: 'ease-in' },
    { transform: 'translateY(260px)', offset: 1 },
  ], { duration: 2700, easing: 'ease-out', fill: 'both' });
  const colors = ['var(--c)', 'color-mix(in srgb, var(--c) 55%, #fff)', '#fff', '#f4cf4a', '#4fe0a0'];
  for (let n = 0; n < 44; n++) {
    const bit = document.createElement('i');
    const x = (Math.random() - .5) * 380, up = 150 + Math.random() * 290, spin = (Math.random() - .5) * 1100;
    bit.style.cssText = `background:${colors[n % 5]};width:${6 + Math.random() * 6}px;height:${n % 3 ? 11 : 7}px;border-radius:${n % 3 ? 2 : 6}px`;
    box.prepend(bit);
    bit.animate([
      { transform: 'translate(0, 0) scale(.3)', opacity: 1, easing: 'cubic-bezier(.1, .7, .4, 1)' },
      { transform: `translate(${x * .75}px, ${-up}px) rotate(${spin * .5}deg)`, opacity: 1, offset: .35, easing: 'cubic-bezier(.5, 0, .9, .7)' },
      { transform: `translate(${x}px, 160px) rotate(${spin}deg)`, opacity: .2 },
    ], { duration: 1700 + Math.random() * 700, delay: 260, fill: 'both' });
  }
  cheering = setTimeout(() => {
    box.hidden = true;
    box.querySelectorAll('i').forEach(i => i.remove());
  }, 2750);
}

// The plus swaps itself for the text field. Focusing in the same tap is what opens the iOS keyboard.
function openAdd() {
  $('view').classList.add('adding');
  $('title').tabIndex = -1; // so the arrows above the iOS keyboard don't jump to the list's name
  showChips();
  makeRoom();
  $('add').focus({ preventScroll: true });
}
// What fits what's typed: your own items first, then common ones. With nothing typed, the ones you add
// most, and the basics for that type of list.
const stem = text => key(text).replace(/e?s$/, '').replace(/e$/, ''); // Banana and Bananas are one thing
// A list's type is the one picked for it, or else a guess from its name.
function kindOf(l) {
  if (l.kind) return l.kind;
  if (/to.?do|task|chore|errand|work/i.test(l.name)) return 'todo';
  if (/pack|trip|travel|camp|vacation|holiday|flight|luggage/i.test(l.name)) return 'trip';
  return /grocer|food|market|costco|trader|whole ?foods|safeway|walmart|target|kitchen|pantry/i.test(l.name) ? 'food' : '';
}
function ideas(typing) {
  const kind = kindOf(list()), of = k => IDEAS[k] || [];
  if (kind === 'todo' || !typing) return of(kind);
  return kind === 'trip' ? [...of('trip'), ...of('food')] : [...of('food'), ...of('trip')];
}
function suggestions() {
  const q = tidy($('add').value).toLowerCase(), l = list();
  const taken = new Set(l.items.filter(i => !i.doneAt).map(i => stem(i.text)));
  const mine = h => !!(h.in && h.in[l.id]); // this list's own items come first
  // Before you type, a packing list shouldn't offer your groceries.
  const kind = kindOf(l), belongs = h => {
    const used = state.lists.filter(o => h.in && h.in[o.id]);
    return !kind || mine(h) || (used.length ? used.some(o => kindOf(o) === kind) : kind === 'food');
  };
  const starts = text => text.toLowerCase().startsWith(q), fits = text => starts(text) || text.toLowerCase().includes(' ' + q);
  const own = state.history
    .filter(h => q ? fits(h.text) : h.n > 1 && belongs(h))
    .sort((a, b) => starts(b.text) - starts(a.text) || mine(b) - mine(a) || b.n - a.n || b.t - a.t)
    .map(h => h.text);
  const common = ideas(!!q).filter(fits).sort((a, b) => starts(b) - starts(a)); // otherwise stays in order of how common they are
  const found = [];
  for (const text of [...own, ...common]) {
    if (taken.has(stem(text))) continue;
    taken.add(stem(text));
    found.push(text);
    if (found.length === 8) break;
  }
  return found;
}
function showChips() {
  const typed = !!tidy($('add').value); // the button adds what's typed, or finishes when there's nothing to add
  $('addForm').classList.toggle('typed', typed);
  $('addBtn').setAttribute('aria-label', typed ? 'Add' : 'Finish adding');
  const found = suggestions();
  $('chips').replaceChildren(...found.map(text => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    return b;
  }));
  $('chips').scrollLeft = 0;
  $('chips').hidden = !found.length;
}
$('chips').onmousedown = e => e.preventDefault(); // keeps the keyboard open
$('chips').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  $('add').value = '';
  addItems(b.textContent);
  showChips();
};
$('add').oninput = showChips;

function closeAdd() {
  $('title').tabIndex = 0;
  $('view').classList.remove('adding');
  $('add').value = '';
}
$('plus').onclick = openAdd;
$('add').onblur = () => setTimeout(() => {
  const el = document.activeElement;
  if (el === $('add')) return;
  // Switching apps, or tapping another item to edit it, leaves the text waiting in the field.
  if (tidy($('add').value) && (document.hidden || !document.hasFocus() || (el && el.isContentEditable))) return;
  addTyped();
  closeAdd();
}, 50);
// Closing the keyboard or leaving the list adds what's been typed, so nothing is lost.
function addTyped() {
  const text = $('add').value;
  $('add').value = '';
  if (tidy(text) && state.lists.some(l => l.id === state.current)) addItems(text);
}
$('add').onkeydown = e => { if (e.key === 'Escape') { closeAdd(); $('plus').focus(); } };

let addedAt = 0;
$('addForm').onsubmit = e => {
  e.preventDefault();
  const text = $('add').value;
  if (!tidy(text)) {
    if (e.timeStamp - addedAt < 350) return; // a double tap on + shouldn't also finish
    $('add').blur();
    return closeAdd();
  }
  addedAt = e.timeStamp;
  $('add').value = '';
  showChips();
  addItems(text);
  showChips();
  $('add').focus();
};
$('addBtn').onmousedown = e => e.preventDefault(); // keeps the keyboard open
$('add').onpaste = e => {
  const text = e.clipboardData.getData('text/plain');
  if (!/\n/.test(text.trim())) return;
  e.preventDefault();
  addItems($('add').value + text);
  $('add').value = '';
  showChips();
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
    if (key(text) !== key(item.text)) { forget(item.text); remember(text, l.id); }
    item.text = text;
    el.textContent = text;
    el.parentNode.querySelector('.check').setAttribute('aria-label', text);
    save();
  };
}

// Keeps a rename that's under way if iOS closes the app in the background.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  if (document.activeElement && document.activeElement.isContentEditable) document.activeElement.blur();
  if (!atHome) save(); // notes the time, for coming back to the same list
});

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
  if (grip) fromGrip(e, li, grip, itemSwipes(li), $('scroll'), saveOrder);
  else if (!li.querySelector('[contenteditable]')) startSwipe(e, li, itemSwipes(li));
});

// On the handle, moving sideways swipes the item and moving up or down drags it.
function fromGrip(e, li, grip, acts, box, done) {
  touching = true;
  const pick = ev => {
    if (ev.pointerId !== e.pointerId) return;
    const x = Math.abs(ev.clientX - e.clientX), y = Math.abs(ev.clientY - e.clientY);
    const moving = ev.type === 'pointermove';
    if (moving && y < 5 && x < 9) return;
    for (const t of ['pointermove', 'pointerup', 'pointercancel']) removeEventListener(t, pick);
    if (moving) return x > y ? startSwipe(e, li, acts) : startDrag(e, li, grip, box, done);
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

function startDrag(e, li, grip, box, done) {
  e.preventDefault();
  if (document.activeElement && document.activeElement.isContentEditable) document.activeElement.blur();
  if (!li.isConnected) return;
  touching = true;
  const ul = li.parentNode;
  li.getAnimations().forEach(a => a.cancel()); // caught while still landing
  swiped = true; // so letting go doesn't also count as a tap
  let y = e.clientY, shift = 0, frame;
  const grab = y - li.getBoundingClientRect().top;
  try { grip.setPointerCapture(e.pointerId); } catch (err) {}
  ul.classList.add('dragging');
  li.classList.add('drag');

  // Swaps a neighbour past the dragged row, then lets it glide from where it was.
  const slide = (n, swap) => {
    const from = n.offsetTop + new DOMMatrix(getComputedStyle(n).transform).m42;
    n.getAnimations().forEach(a => a.cancel());
    swap();
    move(n, { transform: [`translateY(${from - n.offsetTop}px)`, 'none'] }, 220);
  };
  // Neighbours move around the dragged row, so it never leaves the page mid-drag.
  const place = () => {
    const home = () => li.getBoundingClientRect().top - shift;
    const apply = () => { shift = y - grab - home(); li.style.transform = `translateY(${shift}px)`; };
    apply();
    for (;;) {
      const mid = y - grab + li.offsetHeight / 2;
      const prev = li.previousElementSibling, next = li.nextElementSibling;
      // Measured from the layout, because neighbours may still be sliding.
      const centre = n => home() + n.offsetTop - li.offsetTop + n.offsetHeight / 2;
      if (prev && mid < centre(prev)) slide(prev, () => li.after(prev));
      else if (next && mid > centre(next)) slide(next, () => li.before(next));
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
  const follow = ev => { if (ev.pointerId === e.pointerId) { y = ev.clientY; place(); } };
  const end = ev => {
    if (ev.pointerId !== e.pointerId) return;
    cancelAnimationFrame(frame);
    removeEventListener('pointermove', follow);
    removeEventListener('pointerup', end);
    removeEventListener('pointercancel', end);
    ul.classList.remove('dragging');
    touching = false;
    done(); // saved first, then the row settles into place
    const id = li.dataset.id || li.firstElementChild.dataset.id, now = ul.querySelector(`[data-id="${CSS.escape(id)}"]`);
    if (!now) return;
    const row = now.closest('li, .slot');
    ul.classList.add('landing');
    row.classList.add('land');
    move(row, { transform: [`translateY(${shift}px)`, 'none'] }, 240).onfinish = () => { ul.classList.remove('landing'); row.classList.remove('land'); };
  };
  addEventListener('pointermove', follow);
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
  showKinds();
  save();
};
$('title').onblur = () => { if (list()) $('title').value = list().name; };
$('title').onkeydown = e => {
  if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); openAdd(); }
};

$('clearDone').onclick = () => {
  const l = list(), rows = [...$('active').querySelectorAll('.is-done')], ids = new Set(rows.map(r => r.dataset.id));
  $('clearDone').disabled = true;
  // Rows slide off and fold up one after another.
  const step = rows.length > 1 ? Math.min(60, 360 / rows.length) : 0, ms = calm.matches ? 0 : 300;
  rows.forEach((li, n) => {
    li.style.overflow = 'hidden';
    li.animate([
      { height: li.offsetHeight + 'px', opacity: 1, transform: 'none' },
      { height: li.offsetHeight + 'px', opacity: 0, transform: 'translateX(60px)', offset: .5 },
      { height: '0px', opacity: 0, transform: 'translateX(60px)' },
    ], { duration: ms, delay: ms && n * step, easing: 'ease-in-out', fill: 'forwards' });
  });
  setTimeout(() => {
    const before = l.items, gone = before.filter(i => ids.has(i.id));
    l.items = before.filter(i => !gone.includes(i));
    $('clearDone').disabled = false;
    commit();
    toast(`Cleared ${gone.length} done`, () => {
      const now = l.items; // back in their old spots, with anything added since at the end
      l.items = [...before.filter(i => gone.includes(i) || now.includes(i)), ...now.filter(i => !before.includes(i))];
      gone.forEach(i => arriving.add(i.id));
    });
  }, ms && ms + step * (rows.length - 1));
};

/* ---------- menu ---------- */
let menuOpen = false;
function menu(open) {
  if (open === menuOpen) return;
  menuOpen = open;
  const m = $('menu');
  $('backdrop').hidden = !open;
  $('menuBtn').setAttribute('aria-expanded', String(open));
  m.getAnimations().forEach(a => a.cancel());
  m.inert = !open;
  if (!open) {
    move(m, { transform: ['none', 'scale(.92) translateY(-6px)'], opacity: [1, 0] }, 150).onfinish = () => { m.hidden = true; };
    return;
  }
  m.hidden = false;
  move(m, { transform: ['scale(.86) translateY(-8px)', 'none'], opacity: [0, 1] }, 240);
  $('swatches').replaceChildren(...COLORS.map(([name, hex], i) => {
    const b = document.createElement('button');
    b.dataset.color = i;
    b.style.background = hex;
    b.setAttribute('aria-label', name);
    b.setAttribute('aria-pressed', String(list().color === i));
    return b;
  }));
  m.querySelector('[data-act=forget]').disabled = !state.history.length;
  m.querySelector('[data-act=uncheck]').disabled = !list().items.some(i => i.doneAt);
}
$('menuBtn').onclick = () => menu(!menuOpen);
$('backdrop').onclick = () => menu(false);
addEventListener('keydown', e => { if (e.key === 'Escape' && menuOpen) { menu(false); $('menuBtn').focus(); } });

const actions = {
  uncheck() {
    const was = list().items.filter(i => i.doneAt).map(i => [i, i.doneAt]);
    if (!was.length) return;
    was.forEach(([i]) => { i.doneAt = 0; });
    commit();
    toast(`Unchecked ${was.length}`, () => was.forEach(([i, t]) => { i.doneAt = t; }));
  },
  delete() { askDelete(list()); },
  // Forgets what was learned from use. Lists and the built-in items stay.
  forget() {
    const was = state.history;
    if (!was.length) return;
    state.history = [];
    commit();
    toast('Suggestions cleared', () => { state.history = cleanHistory([...state.history, ...was], state.lists); });
  },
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
$('again').onclick = () => { actions.uncheck(); $('scroll').scrollTop = 0; };
$('file').onchange = async () => {
  const file = $('file').files[0];
  $('file').value = '';
  if (!file) return;
  let added = null;
  try { added = cleanLists(JSON.parse(await file.text())); } catch (e) {}
  if (!added || !added.length) return toast("That file isn't a Tote backup.");
  // Import adds to what's here and never overwrites it.
  added.forEach(l => { l.id = uid(); l.items.forEach(i => { i.id = uid(); remember(i.text, l.id); }); });
  state.lists.push(...added);
  if (atHome) commit(); else goHome();
  toast(`Imported ${added.length} ${added.length === 1 ? 'list' : 'lists'}`, () => {
    state.lists = state.lists.filter(l => !added.includes(l));
  });
};

document.addEventListener('touchstart', () => {}, { passive: true }); // iOS shows pressed buttons only if someone listens

/* ---------- updates ---------- */
// Switches to a downloaded version only on the home screen with nothing pending, so it never interrupts.
let newVersion = false;
function useNewVersion() {
  if (newVersion && atHome && !touching && $('toast').hidden && $('ask').hidden) location.reload();
}

/* ---------- keeping the screen on ---------- */
// An open list keeps the phone from locking, until ten minutes pass without a touch.
const AWAKE_TIME = 10 * 60000;
let awake = null, asking = false, awakeTimer;
const canWake = () => !atHome && !document.hidden && !DEMO && 'wakeLock' in navigator;
function letSleep() {
  clearTimeout(awakeTimer);
  if (awake) awake.release().catch(() => {});
  awake = null;
}
async function stayAwake() {
  if (!canWake()) return letSleep();
  clearTimeout(awakeTimer);
  awakeTimer = setTimeout(letSleep, AWAKE_TIME);
  if (awake || asking) return;
  asking = true;
  try {
    const lock = await navigator.wakeLock.request('screen');
    if (!canWake()) lock.release().catch(() => {});
    else {
      awake = lock;
      lock.addEventListener('release', () => { if (awake === lock) awake = null; });
    }
  } catch (e) { /* refused, such as in Low Power Mode */ }
  asking = false;
}
document.addEventListener('visibilitychange', stayAwake);
addEventListener('pointerdown', stayAwake);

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

addEventListener('storage', e => { if (e.key === KEY && e.newValue && !DEMO) {
  state = load();
  if (!atHome && !state.lists.some(l => l.id === state.current)) goHome();
  else render();
} });

// iPhones put their own tick above the keyboard, which no web app can hide, so ours steps aside there.
document.documentElement.classList.toggle('ios-bar', /iPhone|iPod/.test(navigator.userAgent) && !DEMO);

const iPhone = /iPhone|iPad|iPod/.test(navigator.userAgent);
$('hint').hidden = !(iPhone && !navigator.standalone) || DEMO;

// If iOS closed the app while a list was in use, pick up where you were.
const RETURN_TIME = 3 * 3600000;
if (!DEMO && state.open && Date.now() - state.seen < RETURN_TIME && state.lists.some(l => l.id === state.current)) {
  atHome = false;
  $('view').hidden = false;
  $('home').inert = true;
}
render();
stayAwake();
if (navigator.standalone && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
$('version').textContent = 'v' + VERSION;
if (DEMO) {
  document.documentElement.classList.add('demo');
  const s = document.createElement('script');
  s.src = 'demo.js';
  document.body.append(s);
} else if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker;
  let running = !!sw.controller; // the first one is just the offline copy arriving
  sw.addEventListener('controllerchange', () => { newVersion = running; running = true; useNewVersion(); });
  sw.register('sw.js').then(reg => {
    // iOS often resumes the app instead of reopening it, so look for updates on return too.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      useNewVersion();
      reg.update().catch(() => {});
    });
  }).catch(() => {});
}
