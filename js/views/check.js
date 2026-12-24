// Checklist tab: one race, step by step. This is the page a leader's link opens for a candidate.
import { h, button, badge, linkButton } from '../dom.js';
import { RACES, checklist, countyText, filingText, electionText, fullTitle, raceById, status } from '../races.js';
import { copyText, siteBase } from './message.js';
import { facts, phones } from './races.js';

export function render(root, s, { update, go }) {
  const r = raceById(s.raceId);
  const races = RACES.filter(x => status(x).group !== 'none').sort((a, b) => fullTitle(a).localeCompare(fullTitle(b)));
  const chooser = h('div', { class: 'field' }, h('label', { for: 'race', text: 'Race' }),
    h('select', { id: 'race', k: 'race', onchange: e => update(x => { x.raceId = e.target.value; }) },
      h('option', { value: '', text: 'Choose A Race' }), races.map(x => h('option', { value: x.id, text: `${fullTitle(x)} (${x.counties.join(', ')})`, selected: x.id === s.raceId }))));
  if (!r) {
    root.append(h('div', { class: 'page narrow' }, h('section', { class: 'panel' }, h('h1', { text: 'Candidate Checklist' }),
      h('p', { text: s.raceId ? 'That race isn\'t on the list any more. It may be over, or the state may have changed it.' : 'Choose a race to see the steps to get on the ballot.' }), chooser)));
    return;
  }
  const st = status(r), steps = checklist(r), done = s.ticks[r.id] || {};
  const asText = () => `${fullTitle(r)} (${countyText(r)})\nElection: ${electionText(r)}\nFiling: ${filingText(r)}\n\n`
    + steps.map((x, i) => `${i + 1}. ${x.title}\n${x.text}${x.links.map(l => `\n${l[1]}`).join('')}`).join('\n\n') + (siteBase() ? `\n\n${siteBase()}#race=${r.id}` : '') + '\n';
  root.append(h('div', { class: 'page narrow' },
    h('section', { class: 'panel' },
      h('div', { class: 'kicker', text: 'Candidate Checklist' }),
      h('div', { class: 'race-top' }, h('h1', { text: fullTitle(r) }), badge(st.badge, st.label)),
      st.group === 'closed' ? h('p', { class: 'note', text: 'Filing for this race has closed. Call the elections office if you think that\'s wrong.' }) : null,
      facts(r), h('div', { class: 'row' }, phones(r))),
    h('section', { class: 'panel' },
      h('h2', { text: `Steps (${steps.filter(x => done[x.id]).length} Of ${steps.length} Done)` }),
      h('ul', { class: 'list' }, steps.map((x, i) => h('li', {},
        h('input', { class: 'tick', type: 'checkbox', k: `t-${r.id}-${x.id}`, checked: done[x.id], 'aria-label': `Done: ${x.title}`,
          onchange: e => update(y => { y.ticks[r.id] = { ...y.ticks[r.id], [x.id]: e.target.checked }; }) }),
        h('div', { class: 'what' }, h('strong', { text: `${i + 1}. ${x.title}` }), h('div', { text: x.text }),
          x.links.length ? h('div', { class: 'row' }, x.links.map(([t, u]) => linkButton(t, u, 'small'))) : null)))),
      h('div', { class: 'row no-print' },
        button('Copy Checklist', e => copyText(asText(), e.currentTarget)),
        siteBase() ? button('Copy Link For A Candidate', e => copyText(`${siteBase()}#race=${r.id}`, e.currentTarget)) : null,
        button('Print', () => window.print()))),
    h('section', { class: 'panel no-print' }, chooser, h('div', { class: 'row' }, button('Back To Races', () => go('races'))))));
}
