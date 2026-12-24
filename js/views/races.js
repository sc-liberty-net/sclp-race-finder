// Races tab: pick a county, see what's up, soonest deadline first.
import { h, field, button, badge, linkButton } from '../dom.js';
import { RACES, COUNTIES, SURE, find, grouped, fullTitle, countyText, electionText, filingText, howText, office } from '../races.js';
import { newPerson } from '../store.js';

const tel = n => `tel:+1${n.replace(/\D/g, '')}`;

export function phones(r) {
  return r.counties.map(c => h('a', { class: 'btn small', href: tel(office(c).phone) }, `Call ${c} Elections: ${office(c).phone}`));
}

export function facts(r) {
  const row = (k, v) => (v ? [h('dt', { text: k }), h('dd', {}, v)] : null);
  return h('dl', { class: 'facts' },
    row('Election', electionText(r)), row('Filing', filingText(r)), row('Seats', r.seats || 'Not known yet. Ask the elections office.'),
    row('How To File', howText(r)), row('How Sure', SURE[r.sure] || r.sure),
    row('Good To Know', r.note),
    row('Source', h('a', { href: r.source, target: '_blank', rel: 'noopener' }, new URL(r.source).hostname + ' ↗')));
}

function card({ r, st }, s, { update, go }) {
  const on = s.picked.includes(r.id), mine = s.people.filter(p => p.raceId === r.id && p.status !== 'Said No').length;
  const line = r.when === 'none' ? r.note : r.when === 'unclear' ? `${r.note} ${filingText(r)}` : `Election ${electionText(r)}. Filing: ${filingText(r)}`;
  return h('article', { class: 'race' + (on ? ' on' : ''), id: r.id },
    h('div', { class: 'race-top' },
      h('div', {}, h('h3', { text: fullTitle(r) }), h('div', { class: 'muted', text: countyText(r) })),
      badge(st.badge, st.label)),
    h('p', { text: line }),
    r.noon && st.group !== 'closed' ? h('p', { text: r.note }) : null,
    mine ? h('p', { class: 'muted', text: `${mine} on your people list for this race.` }) : null,
    h('details', { k: 'd-' + r.id }, h('summary', { text: 'Details' }), facts(r), h('div', { class: 'row' }, phones(r))),
    st.group === 'none' || st.group === 'closed' ? null : h('div', { class: 'row' },
      button(on ? 'In Your Message ✓' : 'Add To Message', () => update(x => {
        x.picked = on ? x.picked.filter(i => i !== r.id) : [...x.picked, r.id];
      }), 'small', { 'aria-pressed': String(on), 'aria-label': `${on ? 'Remove From' : 'Add To'} Message: ${fullTitle(r)}`, k: 'pick-' + r.id }),
      button('Add A Person', () => { update(x => { x.people.unshift(newPerson(r.id)); }); go('people'); }, 'small', { 'aria-label': `Add A Person For ${fullTitle(r)}` }),
      button('Checklist', () => { update(x => { x.raceId = r.id; }); go('check'); }, 'small', { 'aria-label': `Checklist For ${fullTitle(r)}` })));
}

export function render(root, s, api) {
  const { update, go } = api;
  const picked = RACES.filter(r => s.picked.includes(r.id)).length;
  const list = find(RACES, s.county, s.query), groups = grouped(list);
  // Every group folds. Statewide, only the open ones start unfolded; a county or a search shows its races at once.
  // The two cases keep separate fold keys, so a group folded statewide doesn't stay folded over a search result.
  const narrowed = Boolean(s.county || s.query);
  const search = field('Search By Town', s.query, v => update(x => { x.query = v; }), { k: 'query', type: 'search', placeholder: 'Easley' });
  search.querySelector('input').addEventListener('input', () => update(() => {}));
  root.append(h('div', { class: 'page' },
    h('section', { class: 'panel' },
      h('h1', { text: 'Find Local Races & Recruit For Them' }),
      h('p', { class: 'lead', text: 'Pick your county to see which town seats are up in 2027, soonest deadline first.' }),
      h('div', { class: 'grid' },
        h('div', { class: 'field' }, h('label', { for: 'county', text: 'County' }),
          h('select', { id: 'county', k: 'county', onchange: e => update(x => { x.county = e.target.value; }) },
            h('option', { value: '', text: 'All Counties' }),
            COUNTIES.map(c => h('option', { value: c, text: c, selected: c === s.county })))),
        search)),
    groups.length ? groups.map(g => {
      const cards = h('div', { class: 'races' }, g.list.map(x => card(x, s, api)));
      return h('details', { class: 'group', k: (narrowed ? 'n-' : 'g-') + g.k, open: narrowed ? !['none', 'closed'].includes(g.k) : g.k === 'open' },
        h('summary', {}, h('h2', { text: `${g.title} (${g.list.length})` })), cards);
    }) : h('section', { class: 'panel' }, h('p', { text: 'No race matches that. Try another spelling, or choose All Counties.' }),
      button('Clear Search', () => update(x => { x.query = ''; x.county = ''; }))),
    h('section', { class: 'panel' }, h('p', { class: 'muted', text: 'This covers city and town elections, special elections and some school boards. County council seats are on the map.' }),
      linkButton('SC County Councils Map ↗', 'https://sc-liberty-net.github.io/county-councils/')),
    picked ? h('div', { class: 'tray' }, button(`Write My Message (${picked})`, () => go('message'), 'primary')) : null));
}
