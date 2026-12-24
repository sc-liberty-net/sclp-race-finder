// My People tab: a private list of who's been asked, kept only on this device.
import { h, field, button, download } from '../dom.js';
import { RACES, fullTitle, raceById, status } from '../races.js';
import { PERSON_STATUS, exportJson, importJson, newPerson, newState } from '../store.js';

function pick(label, value, options, onChange, k) {
  const id = 'sel-' + k;
  return h('div', { class: 'field' }, h('label', { for: id, text: label }),
    h('select', { id, k, onchange: e => onChange(e.target.value) }, options.map(([v, t]) => h('option', { value: v, text: t, selected: v === value }))));
}

export function render(root, s, { update, replaceState }) {
  const edit = (id, key) => v => update(x => { const p = x.people.find(q => q.id === id); if (p) p[key] = v; });
  const open = RACES.filter(r => !['none', 'closed'].includes(status(r).group)).sort((a, b) => fullTitle(a).localeCompare(fullTitle(b)));
  const options = p => {
    const known = raceById(p.raceId), extra = p.raceId && !open.some(r => r.id === p.raceId);
    return [['', 'No Race Yet'], ...(extra ? [[p.raceId, known ? `${fullTitle(known)} (Closed)` : 'A Race No Longer Listed']] : []), ...open.map(r => [r.id, fullTitle(r)])];
  };
  const file = h('input', { type: 'file', accept: '.json,application/json', class: 'visually-hidden', tabindex: '-1', 'aria-hidden': 'true', onchange: async e => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const next = importJson(await f.text());
      if (confirm('Replace everything on this device with the backup?')) replaceState(next);
    } catch (err) { alert(err.message); }
  } });
  root.append(h('div', { class: 'page narrow' },
    h('section', { class: 'panel' },
      h('h1', { text: 'My People' }),
      h('p', { text: 'Keep track of who you\'ve asked. This list stays on this device: nobody else can see it, and it isn\'t sent anywhere.' }),
      h('div', { class: 'row' }, button('Add A Person', () => { navigator.storage?.persist?.().catch(() => {}); update(x => { x.people.unshift(newPerson()); }); }, 'primary'))),
    s.people.map((p, i) => h('section', { class: 'person', 'aria-label': p.name || `Person ${i + 1}` },
      h('div', { class: 'grid' },
        field('Name', p.name, edit(p.id, 'name'), { k: `n-${p.id}` }),
        field('Phone Or Email', p.contact, edit(p.id, 'contact'), { k: `c-${p.id}` }),
        pick('Race', p.raceId, options(p), edit(p.id, 'raceId'), `r-${p.id}`),
        pick('Status', p.status, PERSON_STATUS.map(x => [x, x]), edit(p.id, 'status'), `s-${p.id}`),
        field('Notes', p.notes, edit(p.id, 'notes'), { k: `o-${p.id}`, multiline: true, rows: 2, wide: true })),
      button('Remove', () => { if ((!p.name && !p.contact && !p.notes) || confirm(`Remove ${p.name || 'this person'}?`)) update(x => { x.people = x.people.filter(q => q.id !== p.id); }); }, 'small', { 'aria-label': `Remove ${p.name || 'This Person'}` }))),
    h('section', { class: 'panel' },
      h('h2', { text: 'Backup' }),
      h('p', { class: 'muted', text: 'Clearing your browser erases this list, and an iPhone may erase it if you don\'t open this page for a week. Keep a backup, or add this page to your Home Screen. The backup file holds the names and numbers you typed: keep it private.' }),
      h('div', { class: 'row' },
        button('Download Backup File', () => download('sclp-races-backup.json', exportJson(s))),
        button('Restore A Backup', () => file.click()), file,
        button('Clear Everything', () => { if (confirm('Erase your people, message and checklists from this device?')) replaceState(newState()); })))));
}
