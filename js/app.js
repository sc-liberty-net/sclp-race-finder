// Boot: load what's saved, draw the active tab, save after every change.
// The redraw loop is the Agenda Builder's (js/app.js there), trimmed.
import { load, save, exportJson, newState, KEY } from './store.js';
import { h, live, download, button } from './dom.js';
import { LIST_DATE, daysBetween, nice, nowISO, raceById, todayISO } from './races.js';
import * as races from './views/races.js';
import * as message from './views/message.js';
import * as people from './views/people.js';
import * as check from './views/check.js';

const VIEWS = { races, message, people, check };
const TABS = [['races', 'Races'], ['message', 'Message'], ['people', 'My People'], ['check', 'Checklist']];

// With cookies blocked, just touching localStorage throws. The page still has to work.
let storage = null;
try { storage = window.localStorage; } catch { /* nothing will be saved; the header says so */ }
let state = storage ? load(storage) : newState();
let saveFailed = !storage;
const keep = () => {
  try { save(storage, state); saveFailed = false; } catch { saveFailed = true; }
};

// Typing saves at once but does not redraw (live.quiet), so phone keyboards are never
// interrupted. A redraw asked for while a finger is down waits for the tap to end.
let pointerDown = false, dirty = false, scheduled = false;
function requestRender() {
  if (pointerDown) { dirty = true; return; }
  if (scheduled) return;
  scheduled = true;
  setTimeout(() => { scheduled = false; dirty = false; render(); }, 0);
}
function flush() { pointerDown = false; if (dirty) requestRender(); }
document.addEventListener('pointerdown', () => { pointerDown = true; }, true);
document.addEventListener('click', () => setTimeout(flush, 0));
document.addEventListener('pointerup', () => setTimeout(flush, 120));
document.addEventListener('pointercancel', () => setTimeout(flush, 0));

function update(fn) {
  fn(state);
  keep();
  if (!live.quiet || saveFailed) requestRender();
}
function go(tab) {
  update(s => { s.tab = tab; });
  window.scrollTo(0, 0);
}
const replaceState = next => { state = next; keep(); render(); };
const api = { update, go, replaceState, getState: () => state };

window.addEventListener('storage', e => {
  if (e.key !== KEY && e.key !== null) return;
  const { tab, raceId } = state; // another tab changed the lists; this one stays where it is
  state = { ...load(storage), tab, raceId };
  requestRender();
});

// A page left open must not keep yesterday's deadlines on screen.
let drawnAt = '', lastLook = Date.now();
function freshen() {
  if (document.hidden) return;
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
  if (nowISO() !== drawnAt && !typing) requestRender();
  if (Date.now() - lastLook > 1800000) { lastLook = Date.now(); navigator.serviceWorker?.getRegistration().then(r => r?.update()).catch(() => {}); }
}
document.addEventListener('visibilitychange', freshen);
window.addEventListener('pageshow', freshen);
document.addEventListener('focusout', () => setTimeout(freshen, 300));
setInterval(freshen, 30000);

// A link like …/#race=n22798 opens that race's checklist: what a leader sends a candidate.
function openLink() {
  const id = new URLSearchParams(location.hash.slice(1)).get('race');
  if (!id) return false;
  state.raceId = id;
  state.tab = 'check';
  keep();
  history.replaceState(null, '', location.pathname + location.search); // so a reload stays on the tab you moved to
  return true;
}
window.addEventListener('hashchange', () => { if (openLink()) render(); });

function renderHeader() {
  document.getElementById('event').replaceChildren('SC Local Races 2027', h('b', { text: state.county ? `${state.county} County` : 'All Counties' }));
  document.getElementById('tabs').replaceChildren(...TABS.map(([key, label]) => h('button', {
    type: 'button', k: `tab-${key}`, class: state.tab === key ? 'on' : '', 'aria-current': state.tab === key ? 'page' : null, onclick: () => go(key),
  }, key === 'message' && state.picked.some(raceById) ? `${label} (${state.picked.filter(raceById).length})` : label)));
  const age = daysBetween(LIST_DATE, todayISO());
  document.getElementById('checked').replaceChildren(
    h('div', { class: 'checked' + (age > 14 ? ' old' : '') },
      age > 14 ? `These dates were last checked ${nice(LIST_DATE, true)}, ${age} days ago. Call to confirm every deadline.`
        : `Dates checked against the state's list of ${nice(LIST_DATE, true)}.`,
      saveFailed ? h('strong', { text: ' This device isn\'t saving your changes. Download a backup from My People.' }) : null));
}

export function render() {
  const active = document.activeElement;
  const k = active?.dataset?.k;
  const caret = k && 'selectionStart' in active ? [active.selectionStart, active.selectionEnd] : null;
  const root = document.getElementById('view');
  const folds = [...root.querySelectorAll('details[data-k]')].map(d => [d.dataset.k, d.open]);
  drawnAt = nowISO();
  try {
    renderHeader();
    live.drawing = true;
    try { root.replaceChildren(); } finally { live.drawing = false; }
    (VIEWS[state.tab] || races).render(root, state, api);
  } catch (err) {
    console.error(err);
    root.replaceChildren(h('div', { class: 'page narrow' }, h('section', { class: 'panel' },
      h('h1', { text: 'Something Went Wrong Drawing This Screen' }),
      h('p', { text: 'Your list is still saved on this device. Download a backup first, then try another tab.' }),
      h('p', { class: 'hint', text: String(err?.message || err) }),
      h('div', { class: 'row' },
        button('Download Backup File', () => download('sclp-races-backup.json', exportJson(state)), 'primary'),
        button('Go To Races', () => go('races')),
        button('Start Over', () => { if (confirm('Clear everything on this device? Download a backup first.')) replaceState(newState()); })))));
    return;
  }
  for (const [key, open] of folds) {
    const d = root.querySelector(`details[data-k="${CSS.escape(key)}"]`);
    if (d) d.open = open;
  }
  const el = k && document.querySelector(`[data-k="${CSS.escape(k)}"]`);
  if (el) {
    el.focus({ preventScroll: true });
    if (caret && caret[0] !== null) { try { el.setSelectionRange(caret[0], caret[1]); } catch { /* not a text box */ } }
  }
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const hadOld = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => {
    document.getElementById('offline').textContent = 'Ready to work offline ✓';
  }).catch(() => {});
  // New dates arrived while an older copy was on screen: say so, never leave old deadlines up.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadOld) document.getElementById('fresh').replaceChildren(h('div', { class: 'checked old', role: 'status' }, 'Newer dates are ready. ', button('Show Them', () => location.reload(), 'small')));
  });
}

if (!openLink() && state.raceId && !raceById(state.raceId)) state.raceId = '';
render();
