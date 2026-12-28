// renders latte art frames for the download page
const src = require('fs').readFileSync(__dirname + '/dev_art35.js', 'utf8'), head = src.split('const SC = {')[0];
eval(head + `
const tilt = deg => { const s = bc().artSensor; s.has = true; s.rg = deg; s.rb = 0; s.tx = Math.max(-1, Math.min(1, deg / 30)); s.ty = 0; };
(async () => {
  await sleep(20); const S = bc().S; S.tutDone = true; S.lvl = 14; S.settings.mode = 'barista'; S.gear.pitcher = 2; S.gear.thermo = 2;
  const W = 500, H = 900;
  const frame = (file, hudTxt) => { const c = createCanvas(W, H), x0 = c.getContext('2d'); x0.fillStyle = '#1b100b'; x0.fillRect(0, 0, W, H);
    const art = createCanvas(W, 760); A.cv = art; A.dpr = 1; bc().artDraw(); x0.drawImage(art, 0, 70);
    x0.fillStyle = '#fff6e6'; x0.font = 'bold 22px sans-serif'; x0.fillText(hudTxt[0], 20, 40); x0.font = '18px sans-serif'; x0.fillStyle = '#e8d0ac'; x0.fillText(hudTxt[1], 20, 66);
    fs.writeFileSync(file, c.toBuffer('image/png')); };
  tilt(18); bc().openArtPractice(); d.querySelector('[data-pat="heart"]').click(); d.getElementById('artGo').click(); await sleep(5); A = bc().art;
  run(2.4, press); lift(); run(0.3); run(1.6, () => press(0.05, 0)); run(0.12, t => press(0.05 - t * 3, 0)); tilt(9);
  A.px = 250 + A.sx * bc().art.cv.width * 0, 0; // keep pitcher where artDown put it
  const g = { cx: W / 2, cy: 760 / 2, R: Math.min(W * 0.34, 760 * 0.32) }; A.px = g.cx + A.sx * g.R; A.py = g.cy + A.sy * g.R - 44;
  frame('/tmp/art56_heart.png', ['Heart', 'Keep holding and drag left, level the phone…']);
  A.final = { kind: 'heart', cx: 0, cy: 0, size: 0.56, rot: Math.PI / 2, pull: true }; A.reveal = 1; frame('/tmp/art56_reveal.png', ['Heart', 'Served']);
  A.reveal = 0.5; frame('/tmp/art56_reveal_mid.png', ['Heart', 'Turning to serve']);
  bc().artClose(null, true);
  // finished arts
  const out = createCanvas(900, 320), o = out.getContext('2d'); o.fillStyle = '#1b100b'; o.fillRect(0, 0, 900, 320);
  [['heart', { kind: 'heart', size: 0.56 }], ['tulip', { kind: 'tulip', size: 0.55, layers: 3 }], ['rosetta', { kind: 'rosetta', size: 0.42, leaves: 11 }]].forEach(([k, sp], i) => {
    const cx = 150 + i * 300, cy = 150, R = 110, gg = { w: 900, h: 320, R, cx, cy };
    o.fillStyle = '#efe6d6'; o.beginPath(); o.arc(cx, cy, R * 1.3, 0, 7); o.fill(); o.fillStyle = '#fbf8f2'; o.beginPath(); o.arc(cx, cy, R * 1.1, 0, 7); o.fill();
    o.fillStyle = '#fbf8f2'; o.beginPath(); o.ellipse(cx + R * 1.22, cy, R * 0.16, R * 0.3, 0, 0, 7); o.fill();
    o.save(); o.beginPath(); o.arc(cx, cy, R, 0, 7); o.clip(); const cg = o.createRadialGradient(cx, cy, 20, cx, cy, R); cg.addColorStop(0, '#8e5530'); cg.addColorStop(0.75, '#a46a3c'); cg.addColorStop(1, '#c49a6c'); o.fillStyle = cg; o.fillRect(cx - R, cy - R, R * 2, R * 2);
    bc().artPaint(o, gg, Object.assign({ cx: 0, cy: 0, pull: true, rot: 0 }, sp), 1); o.restore();
    o.fillStyle = '#fff6e6'; o.font = 'bold 24px sans-serif'; o.textAlign = 'center'; o.fillText(k[0].toUpperCase() + k.slice(1), cx, 312); });
  fs.writeFileSync('/tmp/art56_trio.png', out.toBuffer('image/png'));
  console.log('ERRORS', JSON.stringify(errs.slice(0, 3))); process.exit(0);
})();`);
