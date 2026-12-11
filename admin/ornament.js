/* Ornaments drawn in code: wall crenellations, a door-paint band, and an escarpment landscape with a mud town and palms. */
window.DH = (function () {
  const N = { clay: '#B4623A', ochre: '#D39B2A', red: '#A8402B', indigo: '#2D4A72', mud: '#C9A57B' };

  function shurfat(color, w, h, flip) {
    const u = 22, step = h / 4;
    let p = '';
    for (let x = 0; x < w + u; x += u) p += `M${x + 3} ${h - step} h16 v${-step} h-3 v${-step} h-3 v${-step} h-4 v${step} h-3 v${step} h-3 Z`;
    return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" style="display:block;width:100%;height:100%${flip ? ';transform:scaleY(-1)' : ''}">` +
      `<rect y="${h - step}" width="${w}" height="${step}" fill="${color}"/><path d="${p}" fill="${color}"/></svg>`;
  }

  function doorBand(w, h) {
    const cols = [N.ochre, N.red, N.indigo, N.red];
    let s = ''; const t = h * 0.9;
    for (let i = 0, x = 0; x < w; i++, x += t) {
      const c = cols[i % 4];
      s += i % 2 ? `<path d="M${x} 0 L${x + t} 0 L${x + t / 2} ${h}Z" fill="${c}"/>` : `<path d="M${x} ${h} L${x + t} ${h} L${x + t / 2} 0Z" fill="${c}"/>`;
    }
    return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" style="display:block;width:100%;height:100%">${s}</svg>`;
  }

  function landscape(opts) {
    const o = Object.assign({ w: 1200, h: 260, far: '#24473D', far2: '#1F3F36', mid: '#1B3830', lit: '#3A6155', town: N.clay, palm: '#8E4A2D', ground: N.clay, sign: false }, opts || {});
    const W = o.w, H = o.h, f = (n) => n.toFixed(1);
    let seed = 11; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const base = H * .86;

    // --- Tuwaiq escarpment: irregular caprock, steep face with gullies, talus apron ---
    let top = [], x = 0, y = H * .27;
    while (x < W * .60) { top.push([x, y]); x += W * (.012 + r() * .02); y = H * .27 + (r() - .5) * H * .025 + Math.sin(x / W * 9) * H * .012; }
    const faceX = W * .60;
    let face = [[faceX, H * .28]];
    for (let k = 1; k <= 10; k++) { const t = k / 10; face.push([faceX + t * W * .05 + (r() - .5) * W * .006, H * (.28 + t * .26) + (r() - .5) * H * .015]); }
    const talus = `L${f(W * .68)} ${f(H * .60)} Q${f(W * .74)} ${f(H * .66)} ${f(W * .84)} ${f(H * .67)} L${W} ${f(H * .66)} L${W} ${H} L0 ${H}Z`;
    const cliff = 'M0 ' + f(H) + ' ' + top.map(p => `L${f(p[0])} ${f(p[1])}`).join(' ') + ' ' + face.map(p => `L${f(p[0])} ${f(p[1])}`).join(' ') + ' ' + talus;
    // the caprock catches the light: a thin band under the top edge
    const lit = 'M' + top.map(p => `${f(p[0])} ${f(p[1])}`).join(' L') + ` L${f(faceX)} ${f(H * .28)} L${f(faceX - W * .004)} ${f(H * .31)} ` + top.slice().reverse().map(p => `L${f(p[0])} ${f(p[1] + H * .028)}`).join(' ') + 'Z';
    // gullies on the face: darker wedges
    let gul = '';
    for (let g = 0; g < 7; g++) { const gx = W * (.05 + g * .08 + r() * .03), gy = H * .29; gul += `<path d="M${f(gx)} ${f(gy)} l${f(W * .006)} ${f(H * .03)} l${f(-W * .012)} ${f(H * .03)}Z" fill="${o.far2}" opacity=".7"/>`; }
    // a farther ridge on the right for depth
    const far2 = `M${f(W * .55)} ${H} L${f(W * .62)} ${f(H * .50)} Q${f(W * .78)} ${f(H * .44)} ${f(W * .92)} ${f(H * .47)} L${W} ${f(H * .46)} L${W} ${H}Z`;
    const mid = `M0 ${f(H * .62)} C${f(W * .15)} ${f(H * .58)} ${f(W * .30)} ${f(H * .64)} ${f(W * .45)} ${f(H * .63)} S${f(W * .75)} ${f(H * .70)} ${W} ${f(H * .73)} L${W} ${H} L0 ${H}Z`;

    // --- rock detail (opts.rock): a sheer upper face with fluting, a bench, and talus fans below,
    //     so the escarpment reads as Tuwaiq rock rather than a tree line ---
    let rock = '';
    if (o.rock) {
      const R = o.rock, y1 = H * .43, capT = H * .03;
      let lower = [];
      for (let xx = 0; xx <= faceX; xx += W * .02) lower.push([xx, y1 + (r() - .5) * H * .018]);
      const faceBand = 'M' + top.map(p => `${f(p[0])} ${f(p[1] + capT)}`).join(' L') + ` L${f(faceX)} ${f(H * .28 + capT)} ` + lower.slice().reverse().map(p => `L${f(p[0])} ${f(p[1])}`).join(' ') + 'Z';
      rock += `<path d="${faceBand}" fill="${R.face}"/>`;
      // the promontory's end face, in shadow
      rock += `<path d="M${f(faceX)} ${f(H * .28)} ${face.map(p => `L${f(p[0])} ${f(p[1])}`).join(' ')} L${f(faceX - W * .02)} ${f(H * .56)} L${f(faceX - W * .006)} ${f(y1)}Z" fill="${R.flute}" opacity=".55"/>`;
      // vertical fluting on the sheer face
      for (let xx = W * .012; xx < faceX - W * .01; xx += W * (.016 + r() * .014)) {
        const yt = H * (.27 + (r() - .5) * .02) + capT, yb = y1 - r() * H * .03;
        rock += `<path d="M${f(xx)} ${f(yt)} L${f(xx + (r() - .5) * W * .004)} ${f(yb)}" stroke="${R.flute}" stroke-width="${f(Math.max(1, W * .0025))}" opacity="${(.35 + r() * .3).toFixed(2)}"/>`;
      }
      // the bench, catching light
      rock += `<path d="M0 ${f(y1)} ${lower.map(p => `L${f(p[0])} ${f(p[1])}`).join(' ')} L${f(faceX)} ${f(y1 + H * .012)} L0 ${f(y1 + H * .012)}Z" fill="${o.lit}" opacity=".7"/>`;
      // talus fans spilling from the gullies
      for (let xx = W * .03; xx < faceX - W * .03; xx += W * (.05 + r() * .04)) {
        const wv = W * (.025 + r() * .025);
        rock += `<path d="M${f(xx)} ${f(y1 + H * .01)} L${f(xx + wv)} ${f(H * .6)} L${f(xx - wv)} ${f(H * .6)}Z" fill="${R.talus}" opacity=".55"/>`;
      }
    }

    // --- mud town with crenellated parapets and a tapering watchtower ---
    let town = '';
    const x0 = W * .05, x1 = W * .40;
    for (let xx = x0; xx < x1;) {
      const bw = W * (.03 + r() * .04), bh = H * (.10 + r() * .12);
      town += `<rect x="${f(xx)}" y="${f(base - bh)}" width="${f(bw)}" height="${f(bh + 2)}" fill="${o.town}"/>`;
      for (let m = xx + 2; m < xx + bw - 6; m += 9) town += `<path d="M${f(m)} ${f(base - bh)} h6 v-2 h-1.5 v-2 h-3 v2 h-1.5Z" fill="${o.town}"/>`;
      for (let k = 0; k < Math.floor(bw / 14); k++) town += `<path d="M${f(xx + 6 + k * 14)} ${f(base - bh + 10)} l3 -5 l3 5Z" fill="${o.hole || '#15302A'}"/>`;
      xx += bw + W * .004;
    }
    const tx = W * .27, th = H * .42, tw = W * .028;
    town += `<path d="M${f(tx - tw / 2)} ${f(base)} L${f(tx - tw / 3)} ${f(base - th)} L${f(tx + tw / 3)} ${f(base - th)} L${f(tx + tw / 2)} ${f(base)}Z" fill="${o.town}"/>`;
    for (let m = tx - tw / 3; m < tx + tw / 3 - 4; m += 7) town += `<path d="M${f(m)} ${f(base - th)} h5 v-3 h-1.2 v-2 h-2.6 v2 h-1.2Z" fill="${o.town}"/>`;
    for (let k = 0; k < 3; k++) town += `<path d="M${f(tx - 3)} ${f(base - th + 18 + k * 22)} l3 -6 l3 6Z" fill="${o.hole || '#15302A'}"/>`;

    // entrance letters on a mud plinth with the roundabout curb in front (only when opts.sign is a string)
    let sign = '';
    if (typeof o.sign === 'string' && o.sign) {
      const cx = W * .47, lh = H * (o.signSize || .13), pw = H * .62, ph = H * .045, py = base - ph;
      sign = `<ellipse cx="${f(cx)}" cy="${f(base + H * .02)}" rx="${f(pw * .78)}" ry="${f(H * .035)}" fill="#C97B50"/>` +
        `<ellipse cx="${f(cx)}" cy="${f(base + H * .02)}" rx="${f(pw * .74)}" ry="${f(H * .024)}" fill="${o.ground}"/>` +
        `<rect x="${f(cx - pw / 2)}" y="${f(py)}" width="${f(pw)}" height="${f(ph + 2)}" fill="#C98A5E"/>` +
        `<rect x="${f(cx - pw / 2)}" y="${f(py)}" width="${f(pw)}" height="${f(H * .008)}" fill="#E0A77F"/>` +
        `<text x="${f(cx)}" y="${f(py - H * .008)}" text-anchor="middle" font-family="'IBM Plex Sans',sans-serif" font-weight="700" font-size="${f(lh)}" letter-spacing="${f(lh * .06)}" fill="#F3EDE2">${o.sign}</text>`;
    }

    // --- date palms: curved tapering trunks, drooping leaf-shaped fronds, a dry skirt ---
    let palms = '';
    const palm = (px, ph, lean) => {
      const tw0 = Math.max(3, ph * .07), tw1 = tw0 * .6, topx = px + lean * ph * .12, topy = base - ph;
      let g = `<path d="M${f(px - tw0 / 2)} ${f(base)} Q${f(px + lean * ph * .02 - tw0 / 2)} ${f(base - ph * .5)} ${f(topx - tw1 / 2)} ${f(topy)} L${f(topx + tw1 / 2)} ${f(topy)} Q${f(px + lean * ph * .02 + tw0 / 2)} ${f(base - ph * .5)} ${f(px + tw0 / 2)} ${f(base)}Z" fill="${o.palm}"/>`;
      // trunk rings
      for (let k = 1; k < 7; k++) { const t = k / 7, yy = base - ph * t, xx = px + (topx - px) * t * t; g += `<path d="M${f(xx - tw0 * .45)} ${f(yy)} l${f(tw0 * .9)} ${f(-tw0 * .25)}" stroke="#6E3A22" stroke-width="1" opacity=".6"/>`; }
      // dry skirt under the crown
      for (let k = 0; k < 6; k++) { const a = Math.PI * (.35 + k * .06), L = ph * .16; g += `<path d="M${f(topx)} ${f(topy + 4)} q${f(Math.cos(a) * L * (k % 2 ? 1 : -1) * .6)} ${f(L * .4)} ${f(Math.cos(a) * L * (k % 2 ? 1 : -1))} ${f(L)}" stroke="#6E3A22" stroke-width="${f(Math.max(1.4, ph * .018))}" fill="none"/>`; }
      // fronds: tapered leaf shapes that rise then droop
      const n = 11;
      for (let k = 0; k < n; k++) {
        const ang = (-170 + k * (160 / (n - 1)) + (r() - .5) * 10) * Math.PI / 180;
        const L = ph * (.34 + r() * .12), droop = Math.abs(Math.cos(ang)) * L * .55;
        const tipx = topx + Math.cos(ang) * L, tipy = topy + Math.sin(ang) * L * .55 + droop;
        const cx = topx + Math.cos(ang) * L * .55, cy = topy + Math.sin(ang) * L * .75 - L * .12;
        const w = Math.max(1.6, ph * .03);
        g += `<path d="M${f(topx)} ${f(topy)} Q${f(cx)} ${f(cy - w)} ${f(tipx)} ${f(tipy)} Q${f(cx)} ${f(cy + w)} ${f(topx)} ${f(topy)}Z" fill="${o.palm}"/>`;
      }
      return g;
    };
    const spots = [];
    for (let i = 0; i < 20; i++) spots.push([W * (.53 + r() * .45), H * (.26 + r() * .22), (r() - .5) * 1.2]);
    spots.sort((a, b) => a[1] - b[1]);
    for (const [px, ph, l] of spots) palms += palm(px, ph, l);
    // young offshoots at the foot
    for (let i = 0; i < 9; i++) { const px = W * (.52 + r() * .46), L = H * (.06 + r() * .05); for (let k = 0; k < 5; k++) { const a = (-160 + k * 35) * Math.PI / 180; palms += `<path d="M${f(px)} ${f(base)} q${f(Math.cos(a) * L * .5)} ${f(-L * .9)} ${f(Math.cos(a) * L)} ${f(Math.sin(a) * L * .4)}" stroke="${o.palm}" stroke-width="2" fill="none"/>`; } }

    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" style="display:block;width:100%;height:100%">` +
      `<path d="${far2}" fill="${o.far2}"/><path d="${cliff}" fill="${o.far}"/>${rock}<path d="${lit}" fill="${o.lit}"/><path d="${mid}" fill="${o.mid}"/>` +
      `${palms}${town}${sign}<rect y="${f(base)}" width="${W}" height="${f(H - base)}" fill="${o.ground}"/></svg>`;
  }
  return { N, shurfat, doorBand, landscape };
})();
