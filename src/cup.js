// ---------------- The Golden Pitcher Cup: an invented latte art competition against invented rival baristas ----------------
// Phase 2 of the camps (same early access as the camps: featOn('camps')). Four cup levels, six rivals, three rounds,
// a judges' card, trophies, real-look plaques, latte cups you serve in, trophy milk pitchers and Fame.
var GP_READY = false;
const GP_LV = [
  { id: 'brgy', n: 'Barangay Cup', lv: 8, fee: 100, win: 300, trophy: 'Bronze', col: '#c98a4b', rivals: ['nena', 'mika'], skill: 0.70, fame: 10 },
  { id: 'city', n: 'City Cup', lv: 12, fee: 250, win: 700, trophy: 'Silver', col: '#b9c2c8', rivals: ['jun', 'karla'], skill: 0.78, fame: 25, plaque: 'city' },
  { id: 'reg', n: 'Regional Cup', lv: 16, fee: 500, win: 1500, trophy: 'Gold', col: '#f2b632', rivals: ['paolo'], skill: 0.85, fame: 50, plaque: 'reg' },
  { id: 'nat', n: 'National final', lv: 20, fee: 900, win: 3000, trophy: 'Golden Pitcher', col: '#ffd76a', rivals: ['teo'], skill: 0.91, fame: 100, plaque: 'nat' }
];
const GPL = Object.fromEntries(GP_LV.map(l => [l.id, l]));
const GP_RIV = [
  { k: 'nena', n: 'Nena Basa', city: 'Baguio', sig: 'heartin', q: 'A good heart is quiet. Pour slower, anak.', win: 'Your hearts are calm. That is rare. Here, my letter for Mika at Petal School.', lose: 'You rushed it. A heart forms when you let it.',
    gift: 'Petal School opens for you now, three levels early.' },
  { k: 'mika', n: 'Mika Lualhati', city: 'Lipa, Batangas', sig: 'tulip8', q: 'Seven layers or it didn\'t happen.', win: 'Fine, fine. You earned it. My friends at Baraco Hill will send you something.', lose: 'Count your layers. I counted mine.',
    gift: 'Baraco Hill sends you a free bag of Barako beans (300 coins if you don\'t have farm partners yet).' },
  { k: 'jun', n: 'Jun Salcedo', city: 'Davao', sig: 'leaf', q: 'Speed is part of the art. The guest is waiting.', win: 'Fast and clean. Take my pace tip: never stop moving between cups.', lose: 'Too slow. The judges noticed.',
    gift: 'His pace tip: your Pace score in the cup goes up for good.' },
  { k: 'karla', n: 'Karla Mendiola', city: 'Quezon City', sig: 'ripple', q: 'Milk is the canvas. The pick is the brush.', win: 'You have an artist\'s hand. Come draw with me at Etch Studio.', lose: 'Your lines wobbled. Steady the wrist.',
    gift: 'Her letter takes 10% off the Etch Studio fee.' },
  { k: 'paolo', n: 'Paolo Dagohoy', city: 'Cebu', sig: 'swan', q: 'Let the wing breathe before the neck.', win: 'That swan flew. Brevora asked me to pass you this.', lose: 'Your wing was crowded. Give it room.',
    gift: 'Brevora sponsors you with 1,000 coins.' },
  { k: 'teo', n: 'Teo Banaag', city: 'Iloilo', sig: 'crown', q: 'Every champion was once a nervous beginner.', win: 'Champion. I knew it the day you walked into my camp.', lose: 'Close. Come back stronger. I will be here.',
    gift: 'The Ember Dragon trophy pitcher is yours.' }
];
const GPR = Object.fromEntries(GP_RIV.map(r => [r.k, r]));
const GP_ROUNDS = ['', 'Set art', 'Free pour', 'Mirror pair'];
const GP_BARS = ['Shape', 'Symmetry', 'Contrast', 'Clean cup', 'Pace'];
const GP_DIFF = { Easy: 0, Medium: 8, Hard: 16, Master: 24 };
// plaques: milestone clubs (cups served) and cup plaques
const GP_PLQ = [
  { id: 'p1k', t: '1,000 POUR CLUB', s: 'for serving 1,000 cups', board: 'url(#gpPWal)', plate: 'url(#gpMSilv)', med: 'url(#gpMSilv)', ink: '#2b2f34', head: 'url(#gpMSilv)', panel: 'url(#gpPGlass)', how: 'Serve 1,000 cups', has: () => (S.stats.served || 0) >= 1000, need: () => [S.stats.served || 0, 1000] },
  { id: 'city', t: 'CITY CUP', s: 'City Cup Champion', board: 'url(#gpPWal)', plate: 'url(#gpMSilv)', med: 'url(#gpMSilv)', ink: '#2b2f34', head: 'url(#gpMSilv)', panel: 'url(#gpPGlass)', how: 'Win the City Cup', has: () => !!S.gpc.won.city },
  { id: 'reg', t: 'REGIONAL CUP', s: 'Regional Cup Champion', board: 'url(#gpPLac)', plate: 'url(#gpMGold)', med: 'url(#gpMGold)', ink: '#3a2606', head: 'url(#gpMGold)', panel: 'url(#gpPGlass)', how: 'Win the Regional Cup', has: () => !!S.gpc.won.reg },
  { id: 'p10k', t: '10,000 POUR CLUB', s: 'for serving 10,000 cups', board: 'url(#gpPLac)', plate: 'url(#gpMGold)', med: 'url(#gpMGold)', ink: '#3a2606', head: 'url(#gpMGold)', panel: 'url(#gpPGlass)', how: 'Serve 10,000 cups', has: () => (S.stats.served || 0) >= 10000, need: () => [S.stats.served || 0, 10000] },
  { id: 'nat', t: 'GOLDEN PITCHER', s: 'National Cup Champion', board: 'url(#gpPLac)', plate: 'url(#gpMGold)', med: 'url(#gpMGold)', ink: '#3a2606', head: 'url(#gpMGold)', panel: 'url(#gpPRed)', how: 'Win the National final', has: () => !!S.gpc.won.nat }
];
// trophy pitchers: pour like your best pitcher and leave their own sparks on the latte art screen
const GP_PITCH = {
  ember: { n: 'Ember Dragon', short: 'EMBER', pc: ['#4c4c58', '#141317', '#050507', '#000'], ink: '#ffb020', spark: ['#ff7a1a', '#ffcf4a'], trail: 'Fire sparks', how: 'Win the National final', has: () => !!S.gpc.won.nat || !!S.gpc.beat.teo },
  glaze: { n: 'Gold Glaze Sampaguita', short: 'GLAZE', pc: ['#fff1c0', '#d49b22', '#9a6612', '#6b4508'], ink: '#6b4508', spark: ['#ffe9a3', '#fff'], trail: 'Gold glitter', how: 'Gold in all six camps', has: () => campGradCount(3) >= CAMPS.length, need: () => [campGradCount(3), CAMPS.length] },
  moon: { n: 'Moon Phoenix', short: 'MOON', pc: ['#ffffff', '#a9b1b9', '#6d747c', '#4a5058'], ink: '#5b4bff', spark: ['#9ff0ff', '#5b4bff'], trail: 'Blue light', how: 'Beat all six rivals', has: () => GP_RIV.every(r => S.gpc.beat[r.k]), need: () => [GP_RIV.filter(r => S.gpc.beat[r.k]).length, 6] },
  copper: { n: 'Copper Barako', short: 'BARAKO', pc: ['#ffd2b0', '#b8582a', '#70321a', '#4a1e08'], ink: '#4a1e08', spark: ['#6b8f3a', '#b0281a'], trail: 'Coffee leaves', how: 'Join the 10,000 Pour Club', has: () => (S.stats.served || 0) >= 10000, need: () => [S.stats.served || 0, 10000] }
};
const GP_PIT_IDS = ['ember', 'glaze', 'moon', 'copper'];
// drawings from the approved preview: metal gradients, plaques and the four etched pitchers
const GP_DEFS=`<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="gpPWal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a4a2a"/><stop offset=".5" stop-color="#5a321b"/><stop offset="1" stop-color="#3e2112"/></linearGradient>
<linearGradient id="gpPLac" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2c2c30"/><stop offset="1" stop-color="#0b0b0d"/></linearGradient>
<linearGradient id="gpPRed" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a1022"/><stop offset="1" stop-color="#3a0610"/></linearGradient>
<linearGradient id="gpPGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#202226"/><stop offset="1" stop-color="#050506"/></linearGradient>
<linearGradient id="gpMGold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a5a10"/><stop offset=".25" stop-color="#ffe9a3"/><stop offset=".5" stop-color="#d49b22"/><stop offset=".75" stop-color="#fff1c0"/><stop offset="1" stop-color="#9a6612"/></linearGradient>
<linearGradient id="gpMSilv" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6d747c"/><stop offset=".25" stop-color="#f6f8fa"/><stop offset=".5" stop-color="#a9b1b9"/><stop offset=".75" stop-color="#ffffff"/><stop offset="1" stop-color="#737a82"/></linearGradient>
<linearGradient id="gpMBlack" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#050507"/><stop offset=".22" stop-color="#4c4c58"/><stop offset=".45" stop-color="#0e0e12"/><stop offset=".72" stop-color="#6a6a78"/><stop offset="1" stop-color="#060608"/></linearGradient>
<linearGradient id="gpMCop" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6a2e12"/><stop offset=".25" stop-color="#ffb98a"/><stop offset=".5" stop-color="#b8582a"/><stop offset=".75" stop-color="#ffd2b0"/><stop offset="1" stop-color="#70321a"/></linearGradient>
<linearGradient id="gpFire" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff4a12"/><stop offset=".5" stop-color="#ffb020"/><stop offset="1" stop-color="#fff2a0"/></linearGradient>
<linearGradient id="gpMoon" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#5b4bff"/><stop offset="1" stop-color="#9ff0ff"/></linearGradient>
<linearGradient id="gpGloss" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".45" stop-color="#fff" stop-opacity=".04"/><stop offset=".46" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="gpShine" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="gpPorc" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".0"/><stop offset=".3" stop-color="#fff" stop-opacity=".45"/><stop offset=".6" stop-color="#000" stop-opacity=".0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
</defs></svg>`;

const gpPitcherIcon=m=>`<g transform="scale(.14) translate(-115 -128)" fill="${m}"><path d="M160 48 L84 48 Q62 46 30 34 Q46 52 56 66 Q44 110 48 160 Q50 200 74 208 L148 208 Q170 200 172 160 Q176 110 160 48 Z"/><path d="M168 68 q42 0 38 46 q-4 40 -36 50" stroke="${m}" stroke-width="16" fill="none"/></g>`;
const gpPlaqueSVG=p=>`<svg viewBox="0 0 240 300" role="img" aria-label="${p.t} plaque">
<rect x="10" y="14" width="224" height="282" rx="12" fill="#000" opacity=".45"/>
<rect x="4" y="4" width="224" height="282" rx="12" fill="${p.board}"/>
<rect x="4" y="4" width="224" height="282" rx="12" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="2"/>
${[40,90,150,210,250].map(y=>`<path d="M10 ${y} q110 ${y%3?6:-6} 212 0" stroke="#000" stroke-opacity=".12" fill="none"/>`).join('')}
<rect x="22" y="22" width="188" height="246" rx="4" fill="${p.panel}"/>
<rect x="22" y="22" width="188" height="246" rx="4" fill="url(#gpGloss)"/>
${[[30,30],[202,30],[30,260],[202,260]].map(c=>`<circle cx="${c[0]}" cy="${c[1]}" r="6" fill="url(#gpMGold)"/><circle cx="${c[0]-1.5}" cy="${c[1]-1.5}" r="2" fill="#fff" opacity=".7"/>`).join('')}
<circle cx="116" cy="82" r="38" fill="${p.med}"/><circle cx="116" cy="82" r="31" fill="none" stroke="${p.ink}" stroke-opacity=".5" stroke-width="1.5"/>
<g transform="translate(116 84) scale(1.7)">${gpPitcherIcon(p.ink)}</g>
<text x="116" y="146" text-anchor="middle" font-family="system-ui" font-weight="800" font-size="19" fill="${p.head}" letter-spacing="1">${p.t}</text>
<text x="116" y="164" text-anchor="middle" font-family="system-ui" font-weight="700" font-size="11" fill="#d9c3b0">${p.s}</text>
<rect x="44" y="182" width="144" height="66" rx="4" fill="${p.plate}"/>
${[0,1,2,3,4,5,6,7,8,9,10].map(i=>`<path d="M44 ${186+i*6} h144" stroke="#fff" stroke-opacity=".12"/>`).join('')}
<text x="116" y="202" text-anchor="middle" font-family="system-ui" font-weight="700" font-size="9" fill="${p.ink}">PRESENTED TO</text>
<text x="116" y="220" text-anchor="middle" font-family="system-ui" font-weight="800" font-size="14" fill="${p.ink}">${p.who}</text>
<text x="116" y="238" text-anchor="middle" font-family="system-ui" font-weight="700" font-size="9" fill="${p.ink}">BARISTA CITY · ${p.yr}</text>
${[[50,188],[182,188],[50,242],[182,242]].map(c=>`<circle cx="${c[0]}" cy="${c[1]}" r="2" fill="#000" opacity=".35"/>`).join('')}
</svg>`;
// pitcher body (spout left, handle right)
const GP_BODY='M160 48 L84 48 Q62 46 30 34 Q46 52 56 66 Q44 110 48 160 Q50 200 74 208 L148 208 Q170 200 172 160 Q176 110 160 48 Z';
const GP_DRAGON=(()=>{const P=[[116,80],[90,90],[74,112],[88,134],[122,140],[150,154],[146,180],[116,190],[88,194],[70,202]];
const cr=(p0,p1,p2,p3,t)=>[0,1].map(k=>.5*((2*p1[k])+(-p0[k]+p2[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t*t+(-p0[k]+3*p1[k]-3*p2[k]+p3[k])*t*t*t));
let pts=[];for(let i=0;i<P.length-1;i++){const p0=P[Math.max(0,i-1)],p3=P[Math.min(P.length-1,i+2)];for(let t=0;t<1;t+=.125)pts.push(cr(p0,P[i],P[i+1],p3,t))}pts.push(P[P.length-1]);
const n=pts.length;let body='',spikes='',scales='';
pts.forEach((q,i)=>{const r=9-6.5*i/n;body+=`<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="${r.toFixed(1)}" fill="url(#gpFire)"/>`;
 if(i%2==0&&i<n-1){const nx=pts[i+1][0]-q[0],ny=pts[i+1][1]-q[1],L=Math.hypot(nx,ny)||1,ux=-ny/L,uy=nx/L;
  spikes+=`<path d="M${(q[0]+ux*r*.7-nx/L*3).toFixed(1)} ${(q[1]+uy*r*.7-ny/L*3).toFixed(1)} L${(q[0]+ux*(r+7)).toFixed(1)} ${(q[1]+uy*(r+7)).toFixed(1)} L${(q[0]+ux*r*.7+nx/L*3).toFixed(1)} ${(q[1]+uy*r*.7+ny/L*3).toFixed(1)}z" fill="#ffcf4a" stroke="#2a0a02" stroke-width=".8"/>`;
  scales+=`<path d="M${(q[0]-ux*r*.6).toFixed(1)} ${(q[1]-uy*r*.6).toFixed(1)} Q${(q[0]+nx/L*r*.6).toFixed(1)} ${(q[1]+ny/L*r*.6).toFixed(1)} ${(q[0]+ux*r*.6).toFixed(1)} ${(q[1]+uy*r*.6).toFixed(1)}" stroke="#5a1a04" stroke-width="1.2" fill="none"/>`}});
const claws=[[80,124,-1],[136,148,1]].map(c=>`<path d="M${c[0]} ${c[1]} l${-8*c[2]} 8 m0 0 l-3 4 m3 -4 l1 5 m-1 -5 l4 3" stroke="#ffcf4a" stroke-width="2.4" fill="none" stroke-linecap="round"/>`).join('');
const head=`<g transform="translate(116 80)"><path d="M-6 -8 Q8 -14 20 -6 L30 -4 Q26 2 18 2 L28 6 Q20 12 8 8 Q-4 8 -8 2z" fill="url(#gpFire)" stroke="#2a0a02" stroke-width="1.2"/>
<path d="M0 -10 q-4 -10 -12 -14 M8 -12 q0 -10 -6 -16" stroke="#ffcf4a" stroke-width="2.4" fill="none" stroke-linecap="round"/>
<path d="M-6 -4 q-10 -2 -16 4 M-6 2 q-10 4 -14 12" stroke="#ff7a1a" stroke-width="2.2" fill="none" stroke-linecap="round"/>
<circle cx="10" cy="-5" r="2" fill="#2a0a02"/><circle cx="10.6" cy="-5.6" r=".7" fill="#fff"/>
<path d="M30 2 q10 -6 18 -2 q-6 2 -4 8 q8 -2 10 4 q-10 0 -14 4 q-2 -8 -10 -8z" fill="url(#gpFire)" opacity=".95"/></g>`;
return `<g>${spikes}${body}${scales}${claws}${head}</g>`})();
const GP_FLORAL=`<g fill="none" stroke="#6b4508" stroke-width="2.2" stroke-linecap="round">
<path d="M70 196 C90 170 80 140 110 120 C140 100 150 80 140 60"/><path d="M94 160 q-18 -6 -22 -20 M118 118 q18 -2 26 10 M132 80 q-16 -4 -20 -16"/></g>
${[[72,140],[146,130],[112,64],[100,176],[150,92]].map(p=>`<g transform="translate(${p[0]} ${p[1]})">${[0,72,144,216,288].map(a=>`<ellipse rx="4" ry="9" cy="-8" transform="rotate(${a})" fill="#fff6d0" stroke="#6b4508" stroke-width="1.2"/>`).join('')}<circle r="3" fill="#6b4508"/></g>`).join('')}`;
const GP_PHOENIX=`<g fill="none" stroke="url(#gpMoon)" stroke-width="3" stroke-linecap="round">
<path d="M110 190 C104 160 120 140 112 112 C106 92 116 76 128 70"/>
${[0,1,2,3,4,5].map(i=>`<path d="M112 ${140-i*8} q${-30-i*4} ${-10-i*3} ${-40-i*2} ${-34}"/><path d="M114 ${140-i*8} q${30+i*4} ${-10-i*3} ${40+i*2} ${-34}"/>`).join('')}
<path d="M110 190 q-14 6 -24 -2 M110 190 q12 8 24 0 M110 190 q0 10 -4 14"/></g>
<path d="M126 70 l12 -2 -6 6z" fill="url(#gpMoon)"/><circle cx="124" cy="69" r="2" fill="url(#gpMoon)"/>`;
const GP_BRANCH=`<g stroke="#4a1e08" stroke-width="2.4" fill="none" stroke-linecap="round"><path d="M76 198 C96 160 120 150 124 110 C128 84 116 70 130 56"/></g>
${[[92,170,-40],[104,150,30],[118,128,-30],[124,100,35],[120,78,-35]].map(l=>`<ellipse cx="${l[0]}" cy="${l[1]}" rx="12" ry="5" transform="rotate(${l[2]} ${l[0]} ${l[1]})" fill="#ffd2b0" stroke="#4a1e08" stroke-width="1.4"/>`).join('')}
${[[100,162],[106,166],[126,116],[132,120]].map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="#b0281a" stroke="#4a1e08" stroke-width="1"/>`).join('')}`;
const GP_PIT0=[
 {id:'ember',n:'Ember Dragon',fin:'url(#gpMBlack)',et:GP_DRAGON,how:'Win the National final',trail:'Fire sparks',rim:'url(#gpMGold)'},
 {id:'glaze',n:'Gold Glaze Sampaguita',fin:'url(#gpMGold)',et:GP_FLORAL,how:'Gold in all six camps',trail:'Gold glitter',rim:'url(#gpMGold)'},
 {id:'moon',n:'Moon Phoenix',fin:'url(#gpMSilv)',et:GP_PHOENIX,how:'Beat all six rivals',trail:'Blue light',rim:'url(#gpMSilv)'},
 {id:'copper',n:'Copper Barako',fin:'url(#gpMCop)',et:GP_BRANCH,how:'Join the 10,000 Pour Club',trail:'Coffee leaves',rim:'url(#gpMCop)'}
];
const gpPitcherSVG=p=>`<svg viewBox="0 0 220 230" role="img" aria-label="${p.n} milk pitcher">
<defs><clipPath id="gpcl-${p.id}"><path d="${GP_BODY}"/></clipPath></defs>
<ellipse cx="110" cy="212" rx="70" ry="9" fill="#000" opacity=".5"/>
<path d="M168 68 q42 0 38 46 q-4 40 -36 50" stroke="${p.fin}" stroke-width="13" fill="none" stroke-linecap="round"/>
<path d="M168 68 q42 0 38 46 q-4 40 -36 50" stroke="#000" stroke-opacity=".25" stroke-width="4" fill="none" stroke-linecap="round" transform="translate(3 2)"/>
<path d="${GP_BODY}" fill="${p.fin}"/>
<g clip-path="url(#gpcl-${p.id})">${p.et}
<rect x="-60" y="20" width="40" height="220" fill="url(#gpShine)" transform="skewX(-18)"/></g>
<path d="M160 48 L84 48 Q62 46 30 34" stroke="${p.rim}" stroke-width="4" fill="none" stroke-linecap="round"/>
<path d="${GP_BODY}" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="1.5"/>
</svg>`;


// ---------- save ----------
function gpInit() {
  S.gpc = Object.assign({ v: 1, won: {}, beat: {}, tries: 0, rounds: 0, roundsWon: 0, wins: 0, fame: 0, pitcher: null, serve: null, inCup: 0, troph: [], seenPlq: {}, best: 0 }, S.gpc || {});
  return S.gpc;
}
gpInit();
function gpOn() { return GP_READY && featOn('camps'); }
function gpUnlocked() { return gpOn() && campsUnlocked() && campGradCount() >= 1; }
function gpArts() { return CART_IDS.filter(k => campPassed(k) && (S.camps.enr[CART[k].camp] || S.camps.grad[CART[k].camp])); }
function gpLvOpen(l) { const i = GP_LV.indexOf(l); return S.lvl >= l.lv && (i === 0 || !!S.gpc.won[GP_LV[i - 1].id]); }
function gpLvWhy(l) { const i = GP_LV.indexOf(l); if (i > 0 && !S.gpc.won[GP_LV[i - 1].id]) return `Win the ${GP_LV[i - 1].n} first`; if (S.lvl < l.lv) return `Opens at level ${l.lv}`; return ''; }
function gpPlaques() { return GP_PLQ.filter(p => p.has()); }
function gpPitchers() { return GP_PIT_IDS.filter(id => GP_PITCH[id].has()); }
function gpBonus() { const p = Math.min(15, gpPlaques().length * 5), f = Math.min(10, Math.floor((S.gpc.fame || 0) / 20)); return { plq: p, fame: f, all: p + f }; }
const gpWho = () => (S.settings && S.settings.name) || 'Our barista';
// new plaques and pitchers earned anywhere (cups served, camps, wins): announce once and add fame
function gpCheckNew(quiet) {
  if (!gpOn()) return []; const got = [];
  GP_PLQ.forEach(p => { if (p.has() && !S.gpc.seenPlq[p.id]) { S.gpc.seenPlq[p.id] = Date.now(); S.gpc.fame += 15; got.push(`${p.t.replace(/\b(\w)(\w*)/g, (m, a, b) => a + b.toLowerCase())} plaque`); } });
  GP_PIT_IDS.forEach(id => { if (GP_PITCH[id].has() && !S.gpc.seenPlq['pit-' + id]) { S.gpc.seenPlq['pit-' + id] = Date.now(); got.push(`${GP_PITCH[id].n} pitcher`); } });
  if (got.length) { save(); if (!quiet) toast(`New on your café wall: ${got.join(', ')}`, 'good'); }
  return got;
}
// the trophy pitcher in use on the latte art screen (null = your normal pitcher)
function gpPitcher() { if (!gpOn() || !S.gpc.pitcher) return null; const p = GP_PITCH[S.gpc.pitcher]; return p && p.has() ? p : null; }
// the latte cup you serve in (rim and handle colour on the latte art screen)
function gpCupLook() {
  const d = { body: '#fbf8f2', rim: '#d9cfbf', gold: false };
  if (!gpOn() || !S.gpc.serve) return d;
  if (S.gpc.serve === 'champ') return S.gpc.won.nat ? { body: '#1b1b1f', rim: '#d4a72c', gold: true } : d;
  if (String(S.gpc.serve).startsWith('star-')) { const k = S.gpc.serve.slice(5); return typeof starCups === 'function' && starCups().some(s => s.k === k) ? starCupLook(k) : d; }
  const c = CAMP[S.gpc.serve], t = c && S.camps.grad[c.id]; if (!t) return d;
  return { body: c.col, rim: t >= 3 ? '#d4a72c' : '#00000033', gold: t >= 3 };
}
// sparks behind the trophy pitcher's stream
function gpSparks(x, sx, sy, k, t) {
  const p = gpPitcher(); if (!p) return;
  for (let i = 0; i < 7; i++) { const a = i * 2.4 + t * 3, r = (8 + ((t * 40 + i * 13) % 26)) * k; x.fillStyle = p.spark[i % 2]; x.globalAlpha = 0.55 + 0.4 * Math.sin(t * 7 + i); x.beginPath(); x.arc(sx + Math.cos(a) * r, sy - 6 * k + Math.sin(a) * r * 0.6, (1.4 + (i % 3)) * k, 0, 7); x.fill(); }
  x.globalAlpha = 1;
}
// tips: plaques (+5% each, up to +15%) and fame (+1% per 20, up to +10%) on every tip; count drinks served in a latte cup
function gpTip(g, c, tip) {
  if (!gpOn()) return 0; let extra = 0;
  if (S.gpc.serve && c.drink && c.drink.art && gpCupLook().body !== '#fbf8f2') S.gpc.inCup = (S.gpc.inCup || 0) + 1;
  const b = gpBonus(); if (b.all && tip > 0) { extra = Math.round(tip * b.all / 100); if (extra > 0) addGFloat(g.slot, 70, `+${extra} fame tip`, '#ffd76a', 13); }
  if ((S.stats.served || 0) % 50 === 0) gpCheckNew(false);
  return extra;
}
function gpSnap() { const c = S.gpc; return c ? { won: Object.keys(c.won), beat: Object.keys(c.beat), tries: c.tries, wins: c.wins, rounds: c.rounds, roundsWon: c.roundsWon, fame: c.fame, pitcher: c.pitcher, serve: c.serve, inCup: c.inCup, plaques: gpPlaques().map(p => p.id) } : null; }

// ---------- a match ----------
const gpRand = () => Math.random();
function gpRivalFor(l) { return l.rivals.find(k => !S.gpc.beat[k]) || l.rivals[S.gpc.tries % l.rivals.length]; }
function gpEnter(id) {
  const l = GPL[id]; if (!gpUnlocked() || !gpLvOpen(l) || featInShift()) return;
  if (!gpArts().length) { toast('Pass a camp art test first: the cup uses your camp arts.'); return; }
  if (S.coins < l.fee) { toast(`You need ${l.fee} coins to enter.`); return; }
  S.coins -= l.fee; S.gpc.tries++; save(); updateTop(); if (SFX.play) SFX.play('register');
  const M = { lv: id, rival: gpRivalFor(l), round: 1, w: 0, l: 0, log: [] };
  gpRoundIntro(M);
}
function gpRoundIntro(M) {
  const l = GPL[M.lv], r = GPR[M.rival], arts = gpArts(), n = M.round;
  const head = `<div class="gpVs"><div><span class="gpMe">You</span><b>You</b><span>${M.w} won</span></div><span class="gpVsMid">Round ${n} of 3</span><div>${campFace(r.k)}<b>${r.n.split(' ')[0]}</b><span>${M.l} won</span></div></div>`;
  if (n === 1) {
    M.set = M.set || arts[Math.floor(gpRand() * arts.length)];
    openSheet(`<div class="gpRound"><span class="k">${l.n.toUpperCase()} · ROUND 1 · SET ART</span>${head}
      <div class="cpCoach">${campFace(r.k)}<p>“${r.q}”</p></div>
      <p>The judges name an art you've learned. Pour it once. ${r.n.split(' ')[0]} pours it too.</p>
      <div class="gpSet">${campIcon(M.set, 'cpIco')}<b>${CART[M.set].n}</b></div>
      <button class="big" id="gpGo">Pour the ${CART[M.set].n.toLowerCase()}</button></div>`, true);
    $('gpGo').onclick = () => gpPour(M, M.set);
    return;
  }
  const pick = arts.map(k => `<button class="gpPick" data-gp="${k}">${campIcon(k, 'cpMini')}<span><b>${CART[k].n}</b><small>${CART[k].diff}${GP_DIFF[CART[k].diff] ? ` · +${GP_DIFF[CART[k].diff]} bonus` : ''} · best ${S.camps.best[k] || 0}%</small></span></button>`).join('');
  openSheet(`<div class="gpRound"><span class="k">${l.n.toUpperCase()} · ROUND ${n} · ${GP_ROUNDS[n].toUpperCase()}</span>${head}
    <p>${n === 2 ? 'Pick your best art. Harder arts get a small bonus from the judges.' : 'Pick one art and pour it twice. The judges score how alike your two cups are.'}</p>
    <div class="gpPicks">${pick}</div></div>`, true);
  document.querySelectorAll('[data-gp]').forEach(b => b.onclick = () => { if (n === 3) M.mirror = { k: b.dataset.gp, s: [] }; gpPour(M, b.dataset.gp); });
}
function gpPour(M, k) { M.k = k; campPour(k, { cup: M, k }); }
function gpBarsFor(s, pace) { const j = () => (gpRand() - 0.5) * 12; return [s * 100 + j(), s * 100 + j(), s * 100 + j(), 62 + s * 34 + j(), pace].map(v => Math.round(clamp(v, 20, 100))); }
function gpRivalPour(M) {
  const l = GPL[M.lv], r = GPR[M.rival], n = M.round, k = n === 1 ? M.set : n === 3 ? M.mirror.k : r.sig;
  let s = clamp(l.skill + (gpRand() - 0.5) * 0.16, 0.3, 0.99);
  if (n === 3) { const s2 = clamp(l.skill + (gpRand() - 0.5) * 0.16, 0.3, 0.99); s = (s + s2) / 2 - Math.abs(s - s2) * 0.5; }
  const bars = gpBarsFor(s, Math.round(clamp(60 + l.skill * 38 + (gpRand() - 0.5) * 10, 30, 100)));
  const bonus = n === 2 ? GP_DIFF[CART[k].diff] || 0 : 0;
  return { k, s, bars, bonus, tot: bars.reduce((a, b) => a + b, 0) + bonus };
}
function gpMine(M, s, dur) {
  const d = CART[M.k], par = d.moves.length * 2.5 + 5, base = dur ? clamp(100 - Math.max(0, dur - par) * 4, 40, 100) : 60 + s * 35;
  const pace = Math.round(clamp(base + (S.gpc.beat.jun ? 6 : 0), 20, 100)), bars = gpBarsFor(s, pace), bonus = M.round === 2 ? GP_DIFF[d.diff] || 0 : 0;
  return { k: M.k, s, bars, bonus, tot: bars.reduce((a, b) => a + b, 0) + bonus };
}
// called from campResult (camps.js) when a cup pour finishes
function gpPoured(M, res, el) {
  const a = art, dur = a && a.camp ? a.camp.t : 0, s0 = res.art ? res.score : res.score * 0.5;
  const pic = `<div class="cpPic">${campSvg(CART[res.pattern].paint(res.res), true)}</div>`;
  if (M.round === 3 && M.mirror && M.mirror.s.length === 0) {
    M.mirror.s.push(s0); M.mirror.dur = dur;
    el.innerHTML = `<div class="artCard">${pic}<h2>First cup ${Math.round(s0 * 100)}%</h2><p>${res.why}</p><p class="note">Now pour its twin. The judges score how alike they are.</p><button class="big" id="gpTwin">Pour the second cup</button></div>`;
    $('gpTwin').onclick = () => gpPour(M, M.mirror.k); return;
  }
  let s = s0;
  if (M.round === 3 && M.mirror) { const s1 = M.mirror.s[0]; s = clamp((s1 + s0) / 2 - Math.abs(s1 - s0) * 0.5, 0.05, 1); }
  const me = gpMine(M, s, M.round === 3 && M.mirror ? (M.mirror.dur + dur) / 2 : dur), rv = gpRivalPour(M), won = me.tot >= rv.tot, r = GPR[M.rival];
  if (won) M.w++; else M.l++; M.log.push({ me, rv, won });
  S.gpc.rounds++; if (won) S.gpc.roundsWon++; save();
  const done = M.w >= 2 || M.l >= 2 || M.round >= 3;
  const rows = GP_BARS.map((b, i) => `<tr><td>${b}</td><td class="${me.bars[i] >= rv.bars[i] ? 'win' : ''}">${me.bars[i]}</td><td class="${rv.bars[i] > me.bars[i] ? 'win' : ''}">${rv.bars[i]}</td></tr>`).join('') + (me.bonus || rv.bonus ? `<tr><td>Art bonus</td><td>${me.bonus}</td><td>${rv.bonus}</td></tr>` : '');
  el.innerHTML = `<div class="artCard gpCard"><span class="k">ROUND ${M.round} · ${GP_ROUNDS[M.round].toUpperCase()}</span>
    <div class="gpSide"><figure>${pic}<figcaption>You · ${CART[me.k].n}</figcaption></figure><figure><div class="cpPic">${campSvg(CART[rv.k].paint(campPerfect(rv.k)), true)}</div><figcaption>${r.n.split(' ')[0]} · ${CART[rv.k].n}</figcaption></figure></div>
    <table class="gpJudge"><tr><th>Judges' card</th><th>You</th><th>${r.n.split(' ')[0]}</th></tr>${rows}<tr class="tot"><td>Total</td><td>${me.tot}</td><td>${rv.tot}</td></tr></table>
    <h2>${won ? 'You take the round' : `${r.n.split(' ')[0]} takes the round`}</h2><p class="note">Rounds: you ${M.w}, ${r.n.split(' ')[0]} ${M.l}.${M.round === 3 && M.mirror ? ` Your two cups: ${Math.round(M.mirror.s[0] * 100)}% and ${Math.round(s0 * 100)}%.` : ''}</p>
    <button class="big" id="gpNext">${done ? 'See the result' : `Round ${M.round + 1}: ${GP_ROUNDS[M.round + 1]}`}</button></div>`;
  if (SFX.play) SFX.play(won ? 'ding' : 'glass');
  $('gpNext').onclick = () => { campCloseBox(); if (done) gpFinish(M); else { M.round++; gpRoundIntro(M); } };
}
function gpFinish(M) {
  const l = GPL[M.lv], r = GPR[M.rival], won = M.w >= 2, first = won && !S.gpc.won[l.id], newRival = won && !S.gpc.beat[r.k];
  let coins = 0, fame = 2, gift = '';
  if (won) {
    coins = first ? l.win : Math.round(l.win / 2); fame = first ? l.fame : Math.max(3, Math.round(l.fame / 5));
    S.gpc.wins++; if (first) { S.gpc.won[l.id] = Date.now(); S.gpc.troph.push({ lv: l.id, at: Date.now(), rival: r.k }); }
    if (newRival) { S.gpc.beat[r.k] = Date.now(); gift = gpGift(r.k); }
    if (featOn('farms') && typeof farmPartners === 'function') { try { farmPartners().forEach(f => { S.farm.partners[f.id].pts = (S.farm.partners[f.id].pts || 0) + (first ? 3 : 1); }); } catch (e) {} }
  }
  S.coins += coins; S.gpc.fame += fame; save(); updateTop(); const extra = gpCheckNew(true); if (typeof bcStatsSync === 'function') bcStatsSync();
  if (SFX.play) SFX.play(won ? 'fanfare' : 'swoosh');
  const weak = !won && M.log.length ? GP_BARS[M.log.map(x => x.me.bars).reduce((acc, b) => acc.map((v, i) => v + b[i]), [0, 0, 0, 0, 0]).reduce((bi, v, i, arr) => v < arr[bi] ? i : bi, 0)] : '';
  openSheet(`<div class="gpRes ${won ? 'won' : ''}"><span class="k">${l.n.toUpperCase()}</span>
    ${won ? gpTrophySVG(l, 120) : campFace(r.k, 'gpBig')}
    <h2>${won ? (first ? `${l.trophy} trophy! You won the ${l.n}` : `You won the ${l.n} again`) : `${r.n} wins this time`}</h2>
    <div class="cpCoach">${campFace(r.k)}<p>“${won ? r.win : r.lose}”</p></div>
    ${won ? `<p><b>+${coins.toLocaleString()} coins</b> and <b>+${fame} fame</b>.${first && l.plaque ? ' A new plaque goes up on your café wall.' : ''}</p>` : `<p class="note">You still get +${fame} fame for entering. Rivals give advice: work on your ${weak.toLowerCase()} and drill your arts at camp.</p>`}
    ${gift ? `<div class="gpGift"><b>${r.n.split(' ')[0]}'s gift</b><p>${gift}</p></div>` : ''}
    ${extra.length ? `<p class="note">New on your café wall: ${extra.join(', ')}.</p>` : ''}
    <button class="big" id="gpBackCup">${won && first && l.id !== 'nat' ? `See the ${GP_LV[GP_LV.indexOf(l) + 1].n}` : 'Back to the cup'}</button><button class="ghost wide" id="gpWall">See your café wall</button></div>`, true);
  $('gpBackCup').onclick = () => { gpTab = 'cup'; openCup(); };
  $('gpWall').onclick = () => { gpTab = 'wall'; openCup(); };
}
function gpGift(k) {
  const r = GPR[k];
  if (k === 'mika') { let bag = false; try { if (featOn('farms') && S.farm && S.farm.partners && S.farm.partners.baraco) { addBag('baraco', BAG_G); farmRec('baraco'); bag = true; } } catch (e) {} if (!bag) S.coins += 300; return bag ? 'Baraco Hill sent a free 500 g bag of Barako to your pantry.' : 'Baraco Hill sent 300 coins, until you partner with a farm.'; }
  if (k === 'paolo') { S.coins += 1000; return 'Brevora sponsors you: +1,000 coins.'; }
  if (k === 'teo') { S.gpc.pitcher = S.gpc.pitcher || 'ember'; return 'The Ember Dragon trophy pitcher is yours, and it\'s in your hand on the latte art screen.'; }
  return r.gift;
}

// ---------- screens ----------
let gpTab = 'cup';
function gpTabs(on) { return `<div class="tabs">${[['cup', 'The cup'], ['rivals', 'Rivals'], ['wall', 'Café wall'], ['stars', 'Star guests']].map(([k, n]) => `<button class="tab${on === k ? ' on' : ''}" data-gtab="${k}">${n}</button>`).join('')}</div>`; }
function gpBindTabs() { document.querySelectorAll('[data-gtab]').forEach(b => b.onclick = () => { gpTab = b.dataset.gtab; openCup(); }); }
function gpFameBar() { const b = gpBonus(); return `<div class="gpFame"><b>${(S.gpc.fame || 0).toLocaleString()}</b><span>Fame</span><small>+${b.all}% on every tip (plaques +${b.plq}%, fame +${b.fame}%)</small></div>`; }
function openCup() {
  if (!gpOn()) { openHome(); return; }
  if (!campsUnlocked()) return openCampsLocked();
  if (!gpUnlocked()) {
    openSheet(`<h2>Golden Pitcher Cup</h2><div class="cpGate"><span class="k">LATTE ART COMPETITION</span><p>Pour against six rival baristas in four cup levels for trophies, plaques and trophy pitchers.</p>
      <p>The cup opens once you graduate from your first barista camp. You compete with the arts you learn at camp.</p><button class="big" id="gpCamps">Go to the camps</button></div>`, false);
    $('gpCamps').onclick = () => { campTab = 'camps'; openCamps(); }; return;
  }
  gpCheckNew(true);
  if (gpTab === 'rivals') return openCupRivals();
  if (gpTab === 'wall') return openCafeWall();
  if (gpTab === 'stars' && typeof openStars === 'function') return openStars();
  const run = featInShift();
  openSheet(`<h2>Golden Pitcher Cup</h2>${gpTabs('cup')}${gpFameBar()}
    <p class="note">Three rounds against a rival: a set art, a free pour and a mirror pair. Win 2 of 3 to take the level. You pour your camp arts.</p>
    <div class="gpLvls">${GP_LV.map(l => { const open = gpLvOpen(l), won = S.gpc.won[l.id], r = GPR[gpRivalFor(l)];
      return `<div class="gpLv ${won ? 'won' : ''} ${open ? '' : 'off'}" style="--tc:${l.col}">${gpTrophySVG(l, 54, !won)}<div class="gpLvT"><b>${l.n}</b>
        <small>${open ? `Rival: ${r.n} · ${l.fee} coins to enter` : gpLvWhy(l)}</small><small>Win: ${l.trophy} trophy${l.plaque ? ', plaque' : ''}, ${l.win.toLocaleString()} coins, +${l.fame} fame${l.id === 'nat' ? ', Ember Dragon pitcher' : ''}</small>
        ${open ? `<button class="${won ? 'ghost' : 'warm'}" data-gpe="${l.id}" ${run || S.coins < l.fee ? 'disabled' : ''}>${won ? 'Enter again' : 'Enter'}</button>` : ''}</div></div>`; }).join('')}</div>
    ${run ? '<p class="note">The cup opens between shifts.</p>' : ''}`, false);
  gpBindTabs();
  document.querySelectorAll('[data-gpe]').forEach(b => b.onclick = () => gpEnter(b.dataset.gpe));
}
function openCupRivals() {
  openSheet(`<h2>Golden Pitcher Cup</h2>${gpTabs('rivals')}<p class="note">Six rival baristas. Beat each one once to get their recommendation or gift.</p>
    <div class="gpRivals">${GP_RIV.map(r => { const lv = GP_LV.find(l => l.rivals.includes(r.k)), b = S.gpc.beat[r.k];
      return `<div class="gpRiv ${b ? 'won' : ''}">${campFace(r.k)}<div><span class="k">${lv.n.toUpperCase()}</span><b>${r.n}</b><small>${r.city} · signature ${CART[r.sig].n.toLowerCase()}</small><q>${r.q}</q>
        <p class="note">${b ? `✓ Beaten. ${r.gift}` : `Beat ${r.n.split(' ')[0]}: ${r.gift}`}</p></div></div>`; }).join('')}</div>`, false);
  gpBindTabs();
}
function gpTrophySVG(l, w, dim) {
  const id = 'gpt' + l.id + (dim ? 'd' : ''), c = l.col;
  return `<svg class="gpTro${dim ? ' dim' : ''}" viewBox="0 0 80 100" width="${w}" aria-label="${l.trophy} trophy"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".25"/><stop offset=".35" stop-color="#fff" stop-opacity=".55"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient></defs>
    <path d="M18 14 h44 v10 q0 26 -22 30 q-22 -4 -22 -30z" fill="${c}"/><path d="M18 14 h44 v10 q0 26 -22 30 q-22 -4 -22 -30z" fill="url(#${id})"/>
    <path d="M18 20 q-14 0 -12 12 q2 10 16 12" stroke="${c}" stroke-width="4" fill="none"/><path d="M62 20 q14 0 12 12 q-2 10 -16 12" stroke="${c}" stroke-width="4" fill="none"/>
    <rect x="35" y="54" width="10" height="16" fill="${c}"/><rect x="24" y="70" width="32" height="8" rx="2" fill="${c}"/><rect x="18" y="78" width="44" height="14" rx="3" fill="#3a2418"/><rect x="26" y="82" width="28" height="6" rx="1" fill="${c}" opacity=".8"/>
    ${l.id === 'nat' ? `<g transform="translate(40 32) scale(1.2)">${gpPitcherIcon('#7a4a10')}</g>` : `<text x="40" y="36" text-anchor="middle" font-size="12" font-weight="800" fill="#3a2418" font-family="system-ui">${l.trophy[0]}</text>`}</svg>`;
}
function openCafeWall() {
  const yr = new Date().getFullYear(), plq = GP_PLQ.map(p => p.has() ? `<figure>${gpPlaqueSVG(Object.assign({ who: gpWho(), yr }, p))}<figcaption><b>${p.t.replace(/\b(\w)(\w*)/g, (m, a, b) => a + b.toLowerCase())}</b></figcaption></figure>`
    : `<figure class="cpLock"><span>?</span><figcaption>${p.how}${p.need ? ` · ${Math.min(...p.need()).toLocaleString()} of ${p.need()[1].toLocaleString()}` : ''}</figcaption></figure>`).join('');
  const cups = [...CAMPS.map(c => ({ id: c.id, n: c.n, t: S.camps.grad[c.id], svg: S.camps.grad[c.id] ? campCup(c, S.camps.grad[c.id] >= 3) : '' })),
    { id: 'champ', n: 'Champion cup', t: S.gpc.won.nat ? 3 : 0, svg: S.gpc.won.nat ? campCup({ id: 'champx', col: '#1b1b1f', arts: ['crown'] }, true) : '', how: 'Win the National final' },
    ...(typeof STARS !== 'undefined' ? STARS.map(st => { const has = starCups().some(s => s.k === st.k); return { id: 'star-' + st.k, n: `${st.n.split(' ')[0]}'s signed cup`, t: has ? 3 : 0, svg: has ? campCup({ id: 'st' + st.k, col: st.col, arts: ['heartin'] }, true) : '', how: `Three 5-star visits from ${st.n.split(' ')[0]}` }; }) : [])];
  const pits = GP_PIT_IDS.map(id => { const p = GP_PITCH[id], has = p.has(), use = S.gpc.pitcher === id;
    return `<figure class="${has ? '' : 'cpLock'} ${use ? 'gpUse' : ''}">${has ? gpPitcherSVG(GP_PIT0.find(x => x.id === id)) : '<span>?</span>'}<figcaption><b>${p.n}</b><br><small>${has ? p.trail : p.how}${!has && p.need ? ` · ${Math.min(...p.need()).toLocaleString()} of ${p.need()[1].toLocaleString()}` : ''}</small>${has ? `<button class="${use ? 'warm' : 'ghost'}" data-gpp="${id}">${use ? 'In your hand' : 'Pour with it'}</button>` : ''}</figcaption></figure>`; }).join('');
  openSheet(`<h2>Golden Pitcher Cup</h2>${gpTabs('wall')}${gpFameBar()}${GP_DEFS}
    <h3>Trophies</h3><div class="gpShelf">${GP_LV.map(l => `<figure>${gpTrophySVG(l, 64, !S.gpc.won[l.id])}<figcaption>${S.gpc.won[l.id] ? l.n : '?'}</figcaption></figure>`).join('')}</div>
    <h3>Plaques</h3><p class="note">Every plaque on your wall adds 5% to your tips, up to 15%.</p><div class="gpPlaques">${plq}</div>
    <h3>Latte cups</h3><p class="note">Pick the cup you serve in. Guests see it, and it shows on the latte art screen.</p>
    <div class="cpCups">${cups.map(c => c.t ? `<figure class="${S.gpc.serve === c.id ? 'gpUse' : ''}">${c.svg}<figcaption>${c.n}<button class="${S.gpc.serve === c.id ? 'warm' : 'ghost'}" data-gps="${c.id}">${S.gpc.serve === c.id ? 'Serving in it' : 'Serve in it'}</button></figcaption></figure>` : `<figure class="cpLock"><span>?</span><figcaption>${c.how || c.n}</figcaption></figure>`).join('')}</div>
    ${S.gpc.serve ? '<button class="ghost wide" id="gpPlain">Serve in plain white cups</button>' : ''}
    <h3>Trophy pitchers</h3><p class="note">You win these, you can't buy them. Each pours like your best pitcher and leaves its own sparks.</p><div class="gpPits">${pits}</div>
    ${S.gpc.pitcher ? '<button class="ghost wide" id="gpPitOff">Use my normal pitcher</button>' : ''}`, false);
  gpBindTabs();
  document.querySelectorAll('[data-gps]').forEach(b => b.onclick = () => { S.gpc.serve = b.dataset.gps; save(); openCafeWall(); });
  document.querySelectorAll('[data-gpp]').forEach(b => b.onclick = () => { S.gpc.pitcher = b.dataset.gpp; save(); openCafeWall(); });
  if ($('gpPlain')) $('gpPlain').onclick = () => { S.gpc.serve = null; save(); openCafeWall(); };
  if ($('gpPitOff')) $('gpPitOff').onclick = () => { S.gpc.pitcher = null; save(); openCafeWall(); };
}
// a small card on the café home
function gpHome() {
  if (!gpOn() || !S.tutDone || !campsUnlocked()) return '';
  const next = GP_LV.find(l => !S.gpc.won[l.id]);
  return `<button class="cpHome gpHomeBtn" id="gpHomeBtn">${gpTrophySVG(next || GP_LV[3], 40, !!next && !S.gpc.won.brgy)}<span><b>Golden Pitcher Cup</b><small>${!gpUnlocked() ? 'Graduate from a camp to compete' : next ? `${gpLvOpen(next) ? 'Next' : 'Coming up'}: ${next.n} · fame ${S.gpc.fame}` : `Champion · fame ${S.gpc.fame}`}</small></span></button>`;
}
function gpBindHome() { const b = $('gpHomeBtn'); if (b) b.onclick = () => { gpTab = 'cup'; openCup(); }; }

// ---------- Barista Journey: two more stages (only with the early access) ----------
Object.assign(JM, {
  gpEnter: n => [S.gpc.tries || 0, n], gpRound: n => [S.gpc.roundsWon || 0, n], gpWon: id => [S.gpc.won[id] ? 1 : 0, 1],
  gpInCup: n => [S.gpc.inCup || 0, n], gpFame: n => [S.gpc.fame || 0, n]
});
if (featOn('camps')) {
  const n0 = JN.length, lv0 = JN[n0 - 1].lv;
  JN.push(
    { n: n0 + 1, name: 'Cup debut', lv: lv0 + 1, chest: 600, m: [['g1a', 'Enter the Golden Pitcher Cup', 80, 40, 'cup', 'gpEnter', 1], ['g1b', 'Win a cup round', 100, 50, 'cup', 'gpRound', 1], ['g1c', 'Win the Barangay Cup', 150, 70, 'cup', 'gpWon', 'brgy']],
      u: [{ k: 'rank', t: 'Cup competitor' }] },
    { n: n0 + 2, name: 'Plaque on the wall', lv: lv0 + 3, chest: 800, m: [['g2a', 'Win the City Cup', 200, 90, 'cup', 'gpWon', 'city'], ['g2b', 'Serve 30 latte art drinks in a latte cup', 120, 60, 'wall', 'gpInCup', 30], ['g2c', 'Reach 100 fame', 150, 70, 'cup', 'gpFame', 100]],
      u: [{ k: 'rank', t: 'Café of champions' }] }
  );
  if (S.jn && S.jn.stage === n0 && S.jn.cleared.includes(n0)) { S.jn.stage = n0 + 1; JN[n0].m.forEach(m => { if (jnDone(jnMis(m))) S.jn.seen[m[0]] = 1; }); save(); }
}
GP_READY = true;
document.querySelectorAll('[data-go="cup"]').forEach(b => { b.style.display = featOn('camps') ? '' : 'none'; });
function gpExpose() {
  Object.assign(window.__bc || (window.__bc = {}), { GP_LV, GP_RIV, GP_PLQ, GP_PITCH, gpInit, gpUnlocked, gpArts, gpLvOpen, gpEnter, gpRoundIntro, gpPoured, gpFinish, gpBonus, gpTip, gpCheckNew, gpPitcher, gpCupLook, gpSnap, gpPlaques, gpPitchers, openCup, openCafeWall, openCupRivals, gpHome, campOpen, campFee, GP_DEFS, GP_PIT0, gpPlaqueSVG, gpPitcherSVG, gpTrophySVG });
}
