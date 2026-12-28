// ---------------- People ----------------
const HAIR = [
  c => `<path d="M-17 -62 q0 -19 17 -19 q17 0 17 19 q-6 -9 -17 -9 q-11 0 -17 9z" fill="${c}"/>`,
  c => `<path d="M-17 -60 q0 -21 17 -21 q17 0 17 21 q-5 -10 -17 -10 q-12 0 -17 10z" fill="${c}"/><circle cx="0" cy="-84" r="8" fill="${c}"/>`,
  c => `<path d="M-19 -40 v-22 q0 -20 19 -20 q19 0 19 20 v22 h-6 v-24 q-13 -6 -26 0 v24z" fill="${c}"/>`,
  c => [-14, -7, 0, 7, 14].map((cx, i) => `<circle cx="${cx}" cy="${-74 - (i % 2) * 4}" r="7.5" fill="${c}"/>`).join(''),
  c => `<path d="M-17 -64 q2 -16 17 -16 q15 0 17 16 z" fill="${c}"/>`,
  c => `<path d="M-16 -66 q4 -14 16 -14 q12 0 16 14 q-8 -5 -16 -5 q-8 0 -16 5z" fill="${c}"/>`
];
const ACC = [() => '', () => `<g fill="none" stroke="#1a1a1a" stroke-width="2"><circle cx="-6.5" cy="-60" r="4.5"/><circle cx="6.5" cy="-60" r="4.5"/><path d="M-2 -60h4"/></g>`,
  () => `<path d="M-19 -62 q0 -23 19 -23 q19 0 19 23" fill="none" stroke="#2b2b2b" stroke-width="3"/><rect x="-22" y="-66" width="7" height="12" rx="3" fill="#2b2b2b"/><rect x="15" y="-66" width="7" height="12" rx="3" fill="#2b2b2b"/>`,
  L => `<path d="M-18 -66 q0 -18 18 -18 q18 0 18 18 z" fill="${L.hat}"/><rect x="-19" y="-69" width="38" height="5" rx="2.5" fill="rgba(0,0,0,.25)"/>`, () => '', () => ''];
const FACE = ['M-6 -49 q6 -5 12 0', 'M-5 -51 h10', 'M-6.5 -53 q6.5 7 13 0'];
const BARISTA_LOOK = { skin: '#e5b48f', hair: '#3a2116', style: 4, shirt: '#f7efe2', acc: 0 };
function person(L, o = {}) {
  const walking = o.walk != null, sw = walking ? Math.sin(o.walk) * 4.5 : 0, bob = walking ? -Math.abs(Math.cos(o.walk)) * 2 : 0;
  const by = o.sit ? 9 : 0, pants = o.barista ? '#2f2622' : L.pants || '#3b3350';
  let s = `<ellipse cx="0" cy="0" rx="13" ry="4" fill="rgba(0,0,0,.22)"/><g transform="translate(0,${bob})${o.flip ? ' scale(-1,1)' : ''}">`;
  if (!o.sit) s += `<rect x="${-7 + sw * 0.5}" y="-18" width="6" height="17" rx="3" fill="${pants}"/><rect x="${1 - sw * 0.5}" y="-18" width="6" height="17" rx="3" fill="${pants}"/>`;
  s += `<path d="M-12 ${-14 + by} q0 -21 12 -21 q12 0 12 21z" fill="${L.shirt}"/>`;
  if (o.barista) s += `<path d="M-8 ${-30 + by} h16 v15 q-8 3 -16 0z" fill="#2aa392"/><path d="M-6 ${-31 + by} l6 -4 l6 4" stroke="#2aa392" stroke-width="2" fill="none"/>`;
  const arm = o.work ? Math.sin(G.t * 18) * 3 : walking ? -sw * 0.6 : 0;
  s += `<rect x="-15" y="${-31 + by + arm}" width="5" height="13" rx="2.5" fill="${L.skin}"/><rect x="10" y="${-31 + by - arm}" width="5" height="13" rx="2.5" fill="${L.skin}"/>`;
  s += `<g transform="translate(0,${-46 + by}) scale(.62) translate(0,60)">
    <circle cx="0" cy="-60" r="17" fill="${L.skin}"/>${HAIR[L.style](L.hair)}
    <circle cx="-6.5" cy="-60" r="2.3" fill="#2a1a12"/><circle cx="6.5" cy="-60" r="2.3" fill="#2a1a12"/>
    <circle cx="-11" cy="-53" r="3" fill="#e98a8a" opacity=".4"/><circle cx="11" cy="-53" r="3" fill="#e98a8a" opacity=".4"/>
    <path d="${FACE[o.mood == null ? 2 : o.mood]}" stroke="#5a2a1a" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    ${ACC[L.acc || 0](L)}${o.barista ? `<path d="M-17 -70 q17 -12 34 0 v-6 q-17 -10 -34 0z" fill="#2aa392"/><rect x="-19" y="-71" width="40" height="5" rx="2.5" fill="#1d7a6d"/>` : ''}</g>`;
  if (o.carry) s += `<g transform="translate(${o.flip ? -16 : 16},${-30 + by})"><ellipse cx="0" cy="6" rx="11" ry="3" fill="#c9b9a0"/>${miniCup(o.carry, 0, -10, 16)}</g>`;
  return s + '</g>';
}
const HEART = 'M0 2.2 C-3.4 -1 -1.6 -4.2 0 -2.2 C1.6 -4.2 3.4 -1 0 2.2z';
function hearts(x, y, h) {
  let s = '';
  for (let i = 0; i < 5; i++) { const f = clamp(h - i, 0, 1); s += `<g transform="translate(${x - 16 + i * 8},${y}) scale(1.35)"><path d="${HEART}" fill="rgba(0,0,0,.35)"/>${f > 0 ? `<path d="${HEART}" fill="#ff5a6e" transform="scale(${0.45 + f * 0.55})"/>` : ''}</g>`; }
  return s;
}
