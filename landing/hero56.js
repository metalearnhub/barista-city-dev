const { createCanvas, loadImage } = require('/home/user/tools/node_modules/@napi-rs/canvas'); const fs = require('fs');
(async () => {
  const bar = await loadImage('/tmp/shot_bar56c.jpg'), shop = await loadImage('/tmp/shot_shop56c.jpg'), art = await loadImage('/tmp/art56_heart.png'), trio = await loadImage('/tmp/art56_trio.png');
  const rr = (x, X, Y, w, h, r) => { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); };
  const phone = (x, img, X, Y, w, crop, tilt) => { const h = w * 1.8;
    x.save(); x.translate(X + w / 2, Y + h / 2); x.rotate(tilt || 0); x.translate(-w / 2, -h / 2);
    x.shadowColor = 'rgba(0,0,0,0.55)'; x.shadowBlur = 40; x.shadowOffsetY = 18; x.fillStyle = '#0e0907'; rr(x, 0, 0, w, h, w * 0.12); x.fill(); x.shadowColor = 'transparent';
    const b = w * 0.04; rr(x, b, b, w - 2 * b, h - 2 * b, w * 0.09); x.save(); x.clip(); const [sx, sy, sw, sh] = crop; x.drawImage(img, sx, sy, sw, sh, b, b, w - 2 * b, h - 2 * b); x.restore();
    x.fillStyle = '#0e0907'; rr(x, w * 0.38, b + 6, w * 0.24, 10, 5); x.fill(); x.restore(); };
  // hero
  const W = 1200, H = 760, c = createCanvas(W, H), x = c.getContext('2d');
  const bg = x.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#3b2216'); bg.addColorStop(1, '#170d08'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(201,138,75,0.18)'; x.beginPath(); x.arc(W / 2, H * 0.55, 330, 0, 7); x.fill();
  phone(x, shop, 150, 120, 270, [0, 60, 500, 840], -0.08);
  phone(x, art, 780, 120, 270, [0, 120, 500, 780], 0.08);
  phone(x, bar, 450, 40, 310, [0, 0, 500, 900], 0);
  fs.writeFileSync('/home/user/barista-dev/landing/get/img/hero.jpg', c.toBuffer('image/jpeg', 86));
  // feature images (single phones)
  const one = (img, crop, file) => { const c2 = createCanvas(520, 760), y = c2.getContext('2d'); const g2 = y.createLinearGradient(0, 0, 0, 760); g2.addColorStop(0, '#3b2216'); g2.addColorStop(1, '#1d110b'); y.fillStyle = g2; y.fillRect(0, 0, 520, 760); phone(y, img, 90, 40, 340, crop, 0); fs.writeFileSync(file, c2.toBuffer('image/jpeg', 85)); };
  one(bar, [0, 0, 500, 900], '/home/user/barista-dev/landing/get/img/bar.jpg');
  one(art, [0, 120, 500, 780], '/home/user/barista-dev/landing/get/img/pour.jpg');
  one(shop, [0, 60, 500, 840], '/home/user/barista-dev/landing/get/img/upgrades.jpg');
  const t2 = createCanvas(900, 320), z = t2.getContext('2d'); z.drawImage(trio, 0, 0); fs.writeFileSync('/home/user/barista-dev/landing/get/img/arts.jpg', t2.toBuffer('image/jpeg', 86));
  // social preview 1200x630
  const s = createCanvas(1200, 630), q = s.getContext('2d'); q.drawImage(c, 0, 65, 1200, 630, 0, 0, 1200, 630);
  q.fillStyle = 'rgba(0,0,0,0.45)'; q.fillRect(0, 500, 1200, 130); q.fillStyle = '#fff6e6'; q.font = 'bold 54px sans-serif'; q.fillText('Barista City', 40, 572); q.font = '28px sans-serif'; q.fillStyle = '#f2c28a'; q.fillText('Free café game for coffee lovers', 40, 610);
  fs.writeFileSync('/home/user/barista-dev/landing/get/img/share.jpg', s.toBuffer('image/jpeg', 85));
  console.log('ok');
})();
