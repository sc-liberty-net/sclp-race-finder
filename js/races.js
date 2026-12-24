// The rules for sorting races, and the words written about them. No page code here, so it can be tested.
import { DATA } from './data/races.js';

export const RACES = DATA.races;
export const LIST_DATE = DATA.listDate;
export const LIST_SOURCE = DATA.listSource;
export const COUNTIES = Object.keys(DATA.offices).sort();
export const office = county => DATA.offices[county];
export const raceById = id => RACES.find(r => r.id === id) || null;

const DAY = 86400000;
const noon = iso => new Date(iso + 'T12:00:00');
export const todayISO = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// The moment a status is judged at: the day and the hour, like 2026-12-28T11.
export const nowISO = (d = new Date()) => `${todayISO(d)}T${String(d.getHours()).padStart(2, '0')}`;
export const daysBetween = (a, b) => Math.round((noon(b) - noon(a)) / DAY);
export const nice = (iso, year = false) => noon(iso).toLocaleDateString('en-US',
  { weekday: 'short', month: 'short', day: 'numeric', ...(year ? { year: 'numeric' } : {}) });
const days = n => `${n} Day${n === 1 ? '' : 's'}`;

// Every race falls in one group, listed here in the order the page shows them.
export const GROUPS = [
  ['open', 'Filing Open Now'],
  ['call', 'Call Now: The Deadline May Be Close'],
  ['soon', 'Filing Opens Soon'],
  ['ask', 'Call To Confirm If Seats Are Up'],
  ['later', 'Later In 2027'],
  ['none', 'No Regular Election Expected In 2027'],
  ['closed', 'Filing Closed'],
];
const SOON = 45, CLOSE = 90;
const ASK = { group: 'ask', badge: 'plain', label: 'Call To Confirm', sort: '9' };
export const oneDay = r => Boolean(r.closes) && r.opens === r.closes; // the state's list has a likely typo like this
export const limitsLeft = (r, at = nowISO()) => r.limits.filter(d => d >= at.slice(0, 10));

// `at` is a day, or a day and hour. On the last day filing ends at noon where we know it does, otherwise at 5.
export function status(r, at = nowISO()) {
  const today = at.slice(0, 10), hour = Number(at.slice(11, 13)) || 0;
  if (r.when === 'none') return { group: 'none', badge: 'plain', label: 'Not Up In 2027', sort: '9' };
  if (r.when === 'unclear') return ASK;
  if (oneDay(r) && today >= r.opens) return ASK;
  if (r.closes) {
    if (today > r.closes || (today === r.closes && hour >= (r.noon ? 12 : 17))) return { group: 'closed', badge: 'plain', label: 'Filing Closed', sort: r.closes };
    if (today >= r.opens) {
      const n = daysBetween(today, r.closes);
      return { group: 'open', badge: n <= 7 ? 'warn' : 'gold', label: n ? `Open: ${days(n)} Left` : r.noon ? 'Closes Today At Noon' : 'Closes Today', sort: r.closes };
    }
    const n = daysBetween(today, r.opens);
    return { group: n <= SOON ? 'soon' : 'later', badge: n <= SOON ? 'ok' : 'plain', label: `Opens In ${days(n)}`, sort: r.opens };
  }
  // No window published: the state's outside deadlines are all there is to go on.
  const next = limitsLeft(r, at)[0];
  // An unconfirmed April date that has gone by doesn't close the race: the town may be voting in November.
  if (!next && r.sure !== 'Confirmed' && r.sure !== 'Set by law' && today < '2027-09-04') return ASK;
  if (!next) return { group: 'closed', badge: 'plain', label: 'Deadline Passed', sort: r.limits.at(-1) || '9' };
  const n = daysBetween(today, next);
  if (n <= CLOSE) return { group: 'call', badge: 'warn', label: n ? `${days(n)} Left At Most` : 'Last Possible Day', sort: next };
  return { group: 'later', badge: 'plain', label: 'Dates Not Set Yet', sort: next };
}

const fold = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, '');
export function find(races, county, query) {
  const q = fold(query || '').trim();
  return races.filter(r => (!county || r.counties.includes(county))
    && (!q || fold(`${r.title} ${r.seats} ${r.counties.join(' ')}`).includes(q)));
}

export function grouped(races, today = nowISO()) {
  const by = Object.fromEntries(GROUPS.map(([k]) => [k, []]));
  for (const r of races) { const st = status(r, today); by[st.group].push({ r, st }); }
  for (const list of Object.values(by)) list.sort((a, b) => a.st.sort.localeCompare(b.st.sort) || a.r.title.localeCompare(b.r.title));
  return GROUPS.map(([k, title]) => ({ k, title, list: by[k] })).filter(g => g.list.length);
}

export const fullTitle = r => (r.kind === 'town' ? `${r.title} Town Election` : r.title);
export const countyText = r => `${r.counties.join(', ')} ${r.counties.length > 1 ? 'Counties' : 'County'}`;
export const electionText = (r, at) => (r.date ? nice(r.date, true) + (r.sure === 'Likely' ? ' (likely, not confirmed)' : '')
  : r.when === 'either' ? (limitsLeft(r, at).length > 1 ? 'April 6 or November 2, 2027' : 'November 2, 2027, unless the town chose April 6') : r.when === 'none' ? 'None expected in 2027' : 'Not settled');

export function filingText(r, at = nowISO()) {
  if (oneDay(r)) return `The state lists only ${nice(r.opens, true)}, which may be a typo. Call to confirm.`;
  if (r.closes) return `${nice(r.opens)} to ${r.noon ? 'noon ' : ''}${nice(r.closes, true)}`;
  const left = limitsLeft(r, at);
  if (r.limits.length === 2) {
    if (left.length === 2) return `If the election is April 6, by ${nice(left[0])} at the latest. If it is November 2, by ${nice(left[1])} at the latest.`;
    if (left.length) return `By ${nice(left[0], true)} at the latest for November. The deadline for an April election has passed.`;
    return 'The last possible deadline has passed';
  }
  if (r.limits.length && !left.length) return status(r, at).group === 'ask'
    ? 'The deadline for an April election has passed. Call to ask whether the town is voting in November.' : `The last possible day was ${nice(r.limits[0], true)}`;
  if (r.limits.length) return `By ${nice(r.limits[0], true)} at the latest. The town sets its own dates, and they may be earlier.`;
  return 'Not known yet';
}

export const howText = r => ({
  statement: 'Statement of Candidacy',
  party: 'Party candidate filing',
  petition: 'Petition signed by at least 5% of the town\'s voters',
}[r.how] || 'Ask the elections office');

export const SURE = {
  Confirmed: 'Confirmed by an official notice, the state\'s list or a council vote',
  'Set by law': 'Date set by state law',
  Likely: 'Likely, not confirmed',
  Unsettled: 'Not settled',
};

// One race as a bullet in the recruiting message.
export function bullet(r, today = nowISO(), base = '') {
  const st = status(r, today);
  const head = `${fullTitle(r)} (${countyText(r)})${r.seats && r.kind !== 'special' ? `, ${r.seats}` : ''}`;
  let when;
  const noon = r.noon ? 'at noon ' : '';
  if (oneDay(r)) when = filingText(r, today);
  else if (st.group === 'open') when = `Filing is open now and closes ${noon}${nice(r.closes, true)}.`;
  else if (r.closes && st.group !== 'closed') when = `Filing opens ${nice(r.opens)} and closes ${noon}${nice(r.closes, true)}.`;
  else if (st.group === 'closed') when = 'Filing has closed.';
  else if (r.when === 'none') when = 'No regular election is expected in 2027.';
  else if (r.when === 'unclear') when = `Call to confirm whether seats are up in 2027. Filing: ${filingText(r, today)}`;
  else if (r.limits.length > 1) when = `Filing: ${filingText(r, today)}`;
  else if (st.group === 'ask') when = filingText(r, today);
  else when = `Filing dates aren't published yet. The last possible day is ${nice(limitsLeft(r, today)[0], true)}, and the town's own deadline may be earlier.`;
  const passed = st.group === 'ask' && !limitsLeft(r, today).length && !r.closes;
  const vote = passed || r.when === 'unclear' || r.when === 'none' ? '' : ` The election is ${r.date ? nice(r.date, true) : electionText(r, today)}.`;
  const maybe = r.sure === 'Likely' && r.date && !passed ? ' The date is likely but not confirmed.' : '';
  const tell = r.note && (r.noon || r.kind !== 'town') ? ` ${r.note}` : '';
  const calls = r.counties.map(c => `${r.counties.length > 1 ? c + ' ' : ''}${office(c).phone}`).join(', ');
  return `• ${head}: ${when}${vote}${maybe}${tell} County elections office: ${calls}.${base ? `\n  ${base}#race=${r.id}` : ''}`;
}

export function message(races, me, today = nowISO(), base = '') {
  if (!races.length) return '';
  const list = [...races].sort((a, b) => status(a, today).sort.localeCompare(status(b, today).sort));
  const contact = [me.name, me.contact].filter(Boolean).join(', ');
  return `${races.length === 1 ? 'A local seat near you is' : 'Local seats near you are'} up for election. Do you know anyone who might run?\n\n`
    + list.map(r => bullet(r, today, base)).join('\n\n')
    + '\n\nCandidates generally need to be registered voters living in the town, or in the district for a district seat. '
    + 'Call the elections office first to confirm the dates, the fee, and the hours. Many offices stop taking filings at noon on the last day.'
    + `\n\nIf someone comes to mind, please contact them today and let me know.${contact ? `\n\n${contact}` : ''}\n`;
}

const FORMS = 'https://scvotes.gov/wp-content/uploads/';
export function checklist(r) {
  const where = r.counties.map(c => `${c} County: ${office(c).phone}, ${office(c).address}`);
  const form = {
    statement: ['Fill In The Statement Of Candidacy', 'This is the state\'s form for nonpartisan town offices. Ask whether the town uses its own.',
      [['State Form ↗', FORMS + '2025/08/SEC-FRM-6210-202508-Statement-of-Intention-of-Candidacy-Nonpartisan.pdf']]],
    party: ['Fill In The Party Statement Of Candidacy', 'This town\'s elections have been partisan. Ask the state party how it is choosing its candidate before you file.',
      [['State Form ↗', FORMS + '2024/03/SEC-FRM-1009-202312-Statement-of-Intention-of-Candidacy-Pledge-1.pdf']]],
    petition: ['Collect Petition Signatures', 'You need signatures from at least 5% of the voters in the town or district. Ask for the exact number, then collect extra in case some are rejected.',
      [['Petition Form ↗', FORMS + '2022/08/SEC-FRM-1000-200910-Petition-Form.pdf']]],
  }[r.how] || ['Get The Right Form', 'Ask the elections office which form this race uses.', []];
  return [
    { id: 'call', title: 'Call The Elections Office', text: `Confirm which seats are up, the filing dates and hours, the fee, and where to file. ${where.join('. ')}.`, links: [] },
    { id: 'live', title: 'Check You Can Run', text: 'Candidates generally need to be registered to vote at an address inside the town, or inside the district for a district seat. Some towns also require you to have lived there for a set time. Ask.', links: [['Check Your Registration ↗', 'https://vrems.scvotes.sc.gov/Voter/Login?PageMode=VoterInformation']] },
    { id: 'form', title: form[0], text: form[1], links: form[2] },
    { id: 'ethics', title: 'File The Ethics Forms Online', text: 'Candidates file a Statement of Economic Interests with the State Ethics Commission when they file to run, and a campaign disclosure. You can be fined for filing late. Ask the Commission which apply to you.', links: [['State Ethics Commission ↗', 'https://ethics.sc.gov']] },
    { id: 'file', title: 'File Before The Deadline', text: `Filing: ${filingText(r).replace(/\.?$/, ".")} ${r.noon ? r.note : 'Many offices stop at noon on the last day.'} Bring the fee and ask for a dated copy of what you filed.`, links: [] },
    { id: 'tell', title: 'Tell Your County Leader', text: 'Let them know you have filed, so the party can help.', links: [] },
  ];
}
