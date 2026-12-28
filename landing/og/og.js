// Barista City share image (1200x630). node og.js <dev repo> <out.jpg>
const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas');
const fs = require('fs'), path = require('path');
const DEV = process.argv[2], OUT = process.argv[3] || '/tmp/og.png';
GlobalFonts.registerFromPath(path.join(__dirname, 'fonts/Baloo2.ttf'), 'Baloo 2');
const src = fs.readFileSync(path.join(DEV, 'src/art.js'), 'utf8');
const artPaintSrc = src.slice(src.indexOf('function artPaint'), src.indexOf('// a pixel mask'));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ART_WHITE = '#fdf8ee';
const artPaint = eval('(' + artPaintSrc + ')');

const W = 1200, H = 630, c = createCanvas(W, H), x = c.getContext('2d');
const F = (w, s) => `${w} ${s}px 'Baloo 2'`;
const rr = (X, Y, w, h, r) => { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); };

(async () => {
  // ---- background: warm café at night
  const bg = x.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#3b2214'); bg.addColorStop(0.5, '#2a170d'); bg.addColorStop(1, '#170c06'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
  // glow behind the right scene
  let g = x.createRadialGradient(860, 300, 40, 860, 300, 520); g.addColorStop(0, 'rgba(242,170,90,0.55)'); g.addColorStop(0.45, 'rgba(200,120,60,0.18)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  // bokeh lights
  const bk = [[640, 70, 26], [700, 150, 14], [1150, 90, 30], [1100, 230, 12], [600, 260, 10], [1170, 380, 18], [560, 120, 8], [980, 40, 12], [450, 40, 10]];
  for (const [bx, by, br] of bk) { const gg = x.createRadialGradient(bx, by, 0, bx, by, br); gg.addColorStop(0, 'rgba(255,214,150,0.45)'); gg.addColorStop(1, 'rgba(255,214,150,0)'); x.fillStyle = gg; x.beginPath(); x.arc(bx, by, br, 0, 7); x.fill(); }
  // crema rings bottom left
  for (let i = 0; i < 4; i++) { x.strokeStyle = `rgba(201,138,75,${0.10 - i * 0.022})`; x.lineWidth = 26; x.beginPath(); x.arc(-40, 690, 200 + i * 70, 0, 7); x.stroke(); }

  // ---- phone demo (tilted), behind the barista
  const bar = await loadImage(path.join(DEV, 'landing/get/img/bar.jpg'));
  x.save(); x.translate(1032, 312); x.rotate(0.08);
  const PW = 282, PH = 560;
  x.shadowColor = 'rgba(0,0,0,0.55)'; x.shadowBlur = 40; x.shadowOffsetY = 18;
  rr(-PW / 2, -PH / 2, PW, PH, 44); x.fillStyle = '#121212'; x.fill(); x.shadowColor = 'transparent';
  rr(-PW / 2 + 2, -PH / 2 + 2, PW - 4, PH - 4, 42); x.strokeStyle = '#3a3a3a'; x.lineWidth = 2; x.stroke();
  const sx = 104, sy = 54, sw = 312, sh = 584; // screen in bar.jpg
  const iw = PW - 22, ih = iw * sh / sw;
  x.save(); rr(-iw / 2, -PH / 2 + 12, iw, PH - 24, 34); x.clip();
  x.fillStyle = '#1b1210'; x.fillRect(-iw / 2, -PH / 2, iw, PH);
  x.drawImage(bar, sx, sy, sw, sh, -iw / 2, -PH / 2 + 12 + (PH - 24 - ih) / 2, iw, ih);
  x.restore();
  rr(-34, -PH / 2 + 16, 68, 14, 7); x.fillStyle = '#0c0c0c'; x.fill();
  // glass shine
  x.save(); rr(-iw / 2, -PH / 2 + 12, iw, PH - 24, 34); x.clip(); const sh2 = x.createLinearGradient(-PW / 2, -PH / 2, PW / 2, PH / 4); sh2.addColorStop(0, 'rgba(255,255,255,0.16)'); sh2.addColorStop(0.35, 'rgba(255,255,255,0)'); x.fillStyle = sh2; x.fillRect(-PW / 2, -PH / 2, PW, PH); x.restore();
  x.restore();

  // ---- barista character (original, the game's own barista look: teal cap and apron)
  const bsvg = await loadImage(Buffer.from(fs.readFileSync(path.join(__dirname, 'barista.svg'), 'utf8')));
  x.drawImage(bsvg, 0, 0, W, H);

  // ---- counter
  const ct = x.createLinearGradient(0, 520, 0, 630); ct.addColorStop(0, '#8a5a36'); ct.addColorStop(0.12, '#6e4428'); ct.addColorStop(1, '#3a2213');
  x.fillStyle = ct; x.beginPath(); x.moveTo(560, 532); x.lineTo(W, 520); x.lineTo(W, H); x.lineTo(540, H); x.closePath(); x.fill();
  x.fillStyle = 'rgba(255,220,170,0.35)'; x.fillRect(560, 528, W - 560, 3);

  // ---- cup on the counter, art seen at an angle
  const cx = 742, cy = 466, R = 96, ry = 0.5;
  x.fillStyle = 'rgba(0,0,0,0.35)'; x.beginPath(); x.ellipse(cx + 6, 560, 120, 18, 0, 0, 7); x.fill();
  // saucer
  x.fillStyle = '#efe6d6'; x.beginPath(); x.ellipse(cx, 548, 128, 24, 0, 0, 7); x.fill(); x.fillStyle = '#d9ccb6'; x.beginPath(); x.ellipse(cx, 548, 90, 14, 0, 0, 7); x.fill();
  // body
  const cb = x.createLinearGradient(cx - R, 0, cx + R, 0); cb.addColorStop(0, '#e9dfcf'); cb.addColorStop(0.35, '#fffaf0'); cb.addColorStop(1, '#d6c8b2');
  x.fillStyle = cb; x.beginPath(); x.moveTo(cx - R, cy); x.bezierCurveTo(cx - R, cy + 70, cx - R * 0.55, cy + 78, cx - R * 0.42, cy + 78); x.lineTo(cx + R * 0.42, cy + 78); x.bezierCurveTo(cx + R * 0.55, cy + 78, cx + R, cy + 70, cx + R, cy); x.closePath(); x.fill();
  // handle (left)
  x.strokeStyle = '#efe5d4'; x.lineWidth = 15; x.beginPath(); x.ellipse(cx - R - 6, cy + 30, 22, 26, 0, Math.PI * 0.45, Math.PI * 1.55); x.stroke();
  // rim + coffee + art
  x.fillStyle = '#fbf6ec'; x.beginPath(); x.ellipse(cx, cy, R, R * ry, 0, 0, 7); x.fill();
  x.save(); x.translate(cx, cy); x.scale(1, ry); x.beginPath(); x.arc(0, 0, R - 9, 0, 7); x.clip();
  const cg = x.createRadialGradient(0, 0, 10, 0, 0, R); cg.addColorStop(0, '#b77a48'); cg.addColorStop(0.75, '#9a5f34'); cg.addColorStop(1, '#6e3f20'); x.fillStyle = cg; x.fillRect(-R, -R, 2 * R, 2 * R);
  artPaint(x, { w: 0, h: 0, R: R - 9, cx: 0, cy: 0 }, { kind: 'rosetta', cx: 0.04, cy: 0, size: 0.5, leaves: 12, pull: true, rot: Math.PI / 2 }, 1);
  x.restore();

  { const hg = x.createLinearGradient(630, 480, 660, 520); hg.addColorStop(0, '#f0c4a0'); hg.addColorStop(1, '#d9a07a'); x.fillStyle = hg; x.beginPath(); x.ellipse(642, 500, 19, 16, 0.3, 0, 7); x.fill();
    x.strokeStyle = 'rgba(160,100,70,0.5)'; x.lineWidth = 2; x.beginPath(); x.moveTo(648, 490); x.lineTo(656, 500); x.moveTo(642, 496); x.lineTo(652, 508); x.stroke(); }
  // ---- pitcher pouring (copper, invented brand), held by the barista's right hand
  x.save(); x.translate(842, 372); x.rotate(-0.62);
  // milk stream
  x.restore();
  x.strokeStyle = '#fdf8ee'; x.lineWidth = 7; x.lineCap = 'round'; x.beginPath(); x.moveTo(800, 392); x.quadraticCurveTo(770, 420, 760, 462); x.stroke();
  x.save(); x.translate(842, 372); x.rotate(-0.62);
  const pg = x.createLinearGradient(-50, 0, 50, 0); pg.addColorStop(0, '#8e4a2a'); pg.addColorStop(0.3, '#e7a074'); pg.addColorStop(0.55, '#c87a4c'); pg.addColorStop(1, '#7a3c1f');
  x.fillStyle = pg; x.beginPath(); x.moveTo(-42, -52); x.lineTo(42, -52); x.lineTo(52, 58); x.quadraticCurveTo(0, 70, -52, 58); x.closePath(); x.fill();
  x.beginPath(); x.moveTo(-42, -52); x.lineTo(-70, -66); x.lineTo(-38, -40); x.fill();   // spout
  x.fillStyle = '#f6c9a3'; x.beginPath(); x.ellipse(0, -52, 42, 7, 0, 0, 7); x.fill();
  x.strokeStyle = '#a8603a'; x.lineWidth = 11; x.beginPath(); x.moveTo(44, -30); x.quadraticCurveTo(84, -20, 50, 36); x.stroke();
  x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(-28, -40, 8, 86);
  x.restore();
  // the barista's hand on the pitcher handle
  const hg = x.createLinearGradient(890, 320, 930, 360); hg.addColorStop(0, '#f0c4a0'); hg.addColorStop(1, '#d9a07a'); x.fillStyle = hg;
  x.beginPath(); x.ellipse(906, 338, 20, 17, -0.5, 0, 7); x.fill();
  x.strokeStyle = 'rgba(160,100,70,0.5)'; x.lineWidth = 2; x.beginPath(); x.moveTo(896, 330); x.lineTo(914, 324); x.moveTo(898, 340); x.lineTo(918, 334); x.stroke();

  // ---- "PERFECT" pop near the cup
  x.save(); x.translate(588, 352); x.rotate(-0.12);
  rr(-74, -24, 148, 48, 24); x.fillStyle = '#ffc44d'; x.shadowColor = 'rgba(0,0,0,0.4)'; x.shadowBlur = 12; x.fill(); x.shadowColor = 'transparent';
  x.fillStyle = '#3b1d0c'; x.font = F(800, 30); x.textAlign = 'center'; x.fillText('PERFECT!', 0, 11); x.restore();
  x.save(); x.translate(584, 398); x.rotate(-0.12); x.fillStyle = '#fff6e6'; x.font = F(800, 24); x.textAlign = 'center'; x.fillText('★★★★★', 0, 0); x.restore();

  // ---- left: logo + hook
  const icon = await loadImage(path.join(DEV, 'icons/icon-512.png'));
  x.save(); rr(56, 48, 84, 84, 22); x.clip(); x.drawImage(icon, 56, 48, 84, 84); x.restore();
  x.textAlign = 'left'; x.fillStyle = '#fff6e6'; x.font = F(800, 50); x.fillText('BARISTA CITY', 158, 104);
  x.fillStyle = '#f2c28a'; x.font = F(700, 22); x.fillText('the café game for coffee lovers', 160, 128);

  x.fillStyle = '#fff6e6'; x.font = F(800, 82);
  x.fillText('Can you pour', 52, 262);
  x.fillText('the perfect', 52, 340);
  x.fillStyle = '#ffc44d'; x.fillText('latte?', 52, 418);
  x.fillStyle = '#e9d6bf'; x.font = F(600, 27);
  x.fillText('Run the bar of a busy café. Pull shots,', 56, 470);
  x.fillText('steam milk and pour your own latte art.', 56, 504);
  // pills
  let px = 56; const pills = [['FREE TO PLAY', '#2aa392', '#fff'], ['ON YOUR PHONE', 'rgba(255,246,230,0.12)', '#fff6e6'], ['NO APP STORE', 'rgba(255,246,230,0.12)', '#fff6e6']];
  x.font = F(800, 21);
  for (const [t, bgc, fg] of pills) { const w = x.measureText(t).width + 34; rr(px, 540, w, 44, 22); x.fillStyle = bgc; x.fill(); if (bgc[0] === 'r') { x.strokeStyle = 'rgba(242,194,138,0.35)'; x.lineWidth = 2; x.stroke(); } x.fillStyle = fg; x.fillText(t, px + 17, 569); px += w + 12; }

  const buf = OUT.endsWith('.jpg') ? await c.encode('jpeg', 88) : await c.encode('png');
  fs.writeFileSync(OUT, buf); console.log('wrote', OUT, buf.length);
})();
