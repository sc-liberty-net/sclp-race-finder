// Everything a leader types lives in one plain object, saved to their device after every change.
export const KEY = 'sclp-races-v1';

export const newState = () => ({
  v: 1, tab: 'races',
  county: '', query: '',
  picked: [],
  me: { name: '', contact: '' },
  messageOverride: null, messageFor: '',
  people: [],
  raceId: '', ticks: {},
});

export const PERSON_STATUS = ['To Ask', 'Asked', 'Interested', 'Running', 'Said No'];
export const newPerson = (raceId = '') => ({
  id: `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: '', contact: '', raceId, status: 'To Ask', notes: '',
});

const isPlain = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const text = x => (typeof x === 'string' ? x : '');

// Take what is usable from a saved or restored file and fill in the rest, so a damaged
// or older file can never break the page.
function clean(x) {
  const d = newState();
  return {
    ...d,
    tab: text(x.tab) || d.tab, county: text(x.county), query: text(x.query), raceId: text(x.raceId),
    picked: Array.isArray(x.picked) ? x.picked.filter(i => typeof i === 'string') : [],
    me: { name: text(x.me?.name), contact: text(x.me?.contact) },
    messageOverride: typeof x.messageOverride === 'string' ? x.messageOverride : null,
    messageFor: text(x.messageFor),
    people: Array.isArray(x.people) ? x.people.filter(isPlain).map(p => ({
      ...newPerson(), id: text(p.id) || newPerson().id, name: text(p.name), contact: text(p.contact), raceId: text(p.raceId),
      status: PERSON_STATUS.includes(p.status) ? p.status : PERSON_STATUS[0], notes: text(p.notes),
    })) : [],
    ticks: isPlain(x.ticks) ? x.ticks : {},
  };
}

const looksRight = x => isPlain(x) && x.v === 1 && Array.isArray(x.people) && Array.isArray(x.picked);

export function load(storage) {
  let saved = null;
  try { saved = storage.getItem(KEY); } catch { return newState(); }
  if (saved === null) return newState();
  try {
    const parsed = JSON.parse(saved);
    if (!looksRight(parsed)) throw new Error('shape');
    return clean(parsed);
  } catch {
    try { storage.setItem(KEY + '-corrupt', saved); } catch { /* full: nothing more to do */ }
    return newState();
  }
}

export const save = (storage, state) => storage.setItem(KEY, JSON.stringify(state));
export const exportJson = state => JSON.stringify(state, null, 2);

export function importJson(body) {
  let parsed;
  try { parsed = JSON.parse(body); } catch { parsed = null; }
  if (!looksRight(parsed)) throw new Error('That is not a Race Finder backup file.');
  return clean(parsed);
}
