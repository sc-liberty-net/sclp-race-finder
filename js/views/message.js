// Message tab: the recruiting text for the races picked, ready to send.
import { h, field, button } from '../dom.js';
import { fullTitle, message, raceById, status } from '../races.js';

// Links only make sense once the page is on the web, not on someone's own computer.
export const siteBase = () => (location.protocol === 'https:' ? location.origin + location.pathname.replace(/index\.html$/, '') : '');

export async function copyText(text, btn) {
  const was = btn.textContent;
  try { await navigator.clipboard.writeText(text); btn.textContent = 'Copied ✓'; }
  catch { btn.textContent = 'Select The Text To Copy'; }
  setTimeout(() => { btn.textContent = was; }, 2000);
}

export function render(root, s, { update, go }) {
  const races = s.picked.map(raceById).filter(Boolean);
  if (!races.length) {
    root.append(h('div', { class: 'page narrow' }, h('section', { class: 'panel' },
      h('h1', { text: 'Your Message' }), h('p', { text: 'Choose at least one race first, and the message is written for you.' }),
      button('Choose Races', () => go('races'), 'primary'))));
    return;
  }
  const closed = races.filter(r => status(r).group === 'closed');
  const written = () => message(races, s.me, undefined, siteBase());
  const current = () => s.messageOverride ?? written();
  const subject = 'Local seats up for election';
  // An edited message goes stale as days pass; a fresh one always has today's facts.
  const box = field('Message', current(), v => update(x => { if (x.messageOverride === null) x.messageFor = x.picked.join(); x.messageOverride = v; }), { k: 'message', multiline: true, rows: 18, wide: true });
  const refresh = () => { if (s.messageOverride === null) box.querySelector('textarea').value = written(); };
  const me = (label, key, opts) => {
    const f = field(label, s.me[key], v => { update(x => { x.me[key] = v; }); refresh(); }, opts);
    return f;
  };
  root.append(h('div', { class: 'page narrow' }, h('section', { class: 'panel' },
    h('h1', { text: 'Your Message' }),
    h('ul', { class: 'chips' }, races.map(r => h('li', {}, fullTitle(r),
      button('✕', () => update(x => { x.picked = x.picked.filter(i => i !== r.id); }), 'chip', { 'aria-label': `Remove ${fullTitle(r)}` })))),
    closed.length ? h('p', { class: 'note', text: `Filing has closed for ${closed.map(fullTitle).join(', ')}. Remove ${closed.length > 1 ? 'them' : 'it'} before you send this.` }) : null,
    h('div', { class: 'grid' },
      me('Your Name', 'name', { k: 'me-name', autocomplete: 'name' }),
      me('Your Phone Or Email', 'contact', { k: 'me-contact', hint: 'Added at the end so people can reach you.' })),
    box,
    s.messageOverride !== null ? h('div', { class: 'row' }, h('span', { class: 'hint', text: s.messageFor === s.picked.join() ? 'You edited this message, so it no longer updates by itself.' : 'You changed the races after editing this message. Fix it by hand, or write it fresh.' }),
      button('Write It Fresh', () => { if (confirm('Replace your edited message with a new one?')) update(x => { x.messageOverride = null; }); }, 'small')) : null,
    h('div', { class: 'row' },
      button('Copy', e => copyText(current(), e.currentTarget), 'primary'),
      navigator.share ? button('Share', () => navigator.share({ text: current() }).catch(() => {})) : null,
      h('a', { class: 'btn', href: '#', onclick: e => { e.currentTarget.href = `sms:?&body=${encodeURIComponent(current())}`; } }, 'Text It'),
      h('a', { class: 'btn', href: '#', onclick: e => { e.currentTarget.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(current())}`; } }, 'Email It')),
    h('p', { class: 'hint', text: 'Text It and Email It open your own app with the message filled in. If your app cuts a long message short, use Copy.' }))));
}
