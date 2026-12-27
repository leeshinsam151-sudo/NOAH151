// Paper Orchard, the long story's cut-paper pieces: the white pages' pests, the four bosses of the blank spots, Galpi the
// bookmark swallow, Bini the friend who was never coloured in, the pencil land inside the blank page, and the things the
// errands hand her. Each piece is [outline, paint]; feet on y = 0, beasts look right.
export function sagaPieces({ P2, D, curve, beastEye, band, C }) {
  const { shade } = P2, limb = P2.fillLimb, leaf = P2.fillLeaf, draw = P2.drawnPiece;
  const PAPER = '#f6f1e4', LEAD = '#6f6a66', INK = '#2c3350', INKD = '#1b2038', INKL = '#54608a';
  // a pencil line through points (printed on the white paper)
  const pen = (g, ink, pts, w = 0.05, col = LEAD) => { g.fillStyle = ink(col, 'print'); for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = pts[i], [c, d] = pts[i + 1]; limb(g, a, b, (a + c) / 2 + (d - b) * 0.03, (b + d) / 2 - (c - a) * 0.03, c, d, w, w); } };
  const ring = (g, ink, pts, w, col) => pen(g, ink, [...pts, pts[0]], w, col);
  const K = {};

  // ---- the pests -------------------------------------------------------------------------------------------------------
  const worm = (o = {}) => () => draw((g, ink) => {
    const body = o.body || '#d9d2c0', dk = o.dark || '#a89f8c', eye = o.eye || '#c8432f', q = o.queen;
    g.fillStyle = ink(dk); for (const x of [-1.0, -0.6, -0.2, 0.2, 0.6]) { limb(g, x, 0.4, x - 0.1, 0.24, x - 0.2, 0, 0.12, 0.05); limb(g, x + 0.12, 0.4, x + 0.24, 0.24, x + 0.2, 0, 0.12, 0.05); }
    g.fillStyle = ink(dk); limb(g, -1.3, 0.6, -1.8, 0.9, -2.2, 0.84, 0.1, 0.03); limb(g, -1.3, 0.5, -1.8, 0.5, -2.2, 0.3, 0.1, 0.03);
    limb(g, 1.1, 0.96, 1.4, 1.5, 1.86, 1.6, 0.08, 0.03); limb(g, 1.0, 1.0, 1.1, 1.6, 1.4, 1.9, 0.08, 0.03);
    g.fillStyle = ink(body); curve(g, [[-1.44, 0.5], [-1.2, 0.86], [-0.5, 1.12], [0.3, 1.16], [0.7, 0.9], [0.66, 0.4], [0.1, 0.22], [-0.9, 0.24]]);
    g.fillStyle = ink(shade(body, 0.12)); curve(g, [[0.56, 0.36], [0.52, 0.9], [0.84, 1.2], [1.26, 1.14], [1.5, 0.8], [1.36, 0.42], [0.96, 0.24]]);
    g.fillStyle = ink(dk, 'print'); for (const x of [-1.06, -0.72, -0.36, 0.0, 0.34]) limb(g, x, 0.3, x + 0.12, 0.66, x + 0.02, 1.04, 0.045, 0.04);
    if (q) { g.fillStyle = ink('#e0b23e'); curve(g, [[0.6, 1.14, 1], [0.5, 1.72, 1], [0.76, 1.44, 1], [0.92, 1.86, 1], [1.08, 1.42, 1], [1.36, 1.62, 1], [1.26, 1.08, 1]]); g.fillStyle = ink('#b8433a', 'print'); D.ell(g, 0.92, 1.4, 0.07, 0.08);
      g.fillStyle = ink('#c9a0a0', 'print'); for (const [x, y] of [[-0.9, 0.7], [-0.5, 0.86], [-0.1, 0.9], [-0.64, 0.5], [-0.2, 0.56]]) D.ell(g, x, y, 0.09, 0.07); }
    g.fillStyle = ink('#fff8ea', 'print'); D.ell(g, 1.12, 0.84, 0.17, 0.18); g.fillStyle = ink(eye, 'print'); D.ell(g, 1.16, 0.83, 0.09, 0.11); g.fillStyle = ink('#14100c', 'print'); D.ell(g, 1.18, 0.83, 0.045, 0.06);
    if (q) D.poly(g, [[0.92, 1.08], [1.34, 0.94], [1.34, 1.0], [0.94, 1.15]]);
    g.fillStyle = ink('#6a3a2a', 'print'); limb(g, 1.06, 0.5, 1.24, 0.42, 1.42, 0.54, 0.05, 0.04); g.fillStyle = ink('#fff8ea', 'print'); D.poly(g, [[1.18, 0.5], [1.3, 0.5], [1.24, 0.36]]);
  }, { w: 4.5, h: 2.1, name: q(o) });
  const q = (o) => (o.queen ? 'wormQueen' : 'worm');
  K.worm = worm(); K.wormQueen = worm({ body: '#c9a7b4', dark: '#7a5468', eye: '#e0a020', queen: true });
  K.moth = () => draw((g, ink) => {
    const w = '#eee8da', d = '#c2b9a6';
    g.fillStyle = ink(shade(w, -0.1)); curve(g, [[0, 0.9], [-0.5, 1.7], [-1.2, 2.1], [-1.5, 1.7], [-1.3, 1.1], [-0.6, 0.76]]); curve(g, [[0.1, 0.9], [0.6, 1.7], [1.2, 2.0], [1.46, 1.6], [1.2, 1.06], [0.5, 0.74]]);
    g.fillStyle = ink(w); curve(g, [[-0.04, 0.9], [-0.7, 0.96], [-1.2, 0.7], [-1.16, 0.3], [-0.7, 0.1, 1], [-0.3, 0.4]]); curve(g, [[0.1, 0.9], [0.7, 0.92], [1.16, 0.66], [1.1, 0.28], [0.64, 0.1, 1], [0.28, 0.4]]);
    g.fillStyle = ink(d, 'print'); for (const s of [-1, 1]) { D.ell(g, s * 1.02, 1.6, 0.2, 0.18); D.ell(g, s * 0.8, 0.56, 0.13, 0.12); limb(g, s * 0.1, 0.96, s * 0.5, 1.4, s * 0.8, 1.9, 0.04, 0.02); limb(g, s * 0.14, 0.9, s * 0.7, 1.1, s * 1.3, 1.3, 0.04, 0.02); }
    g.fillStyle = ink('#8a5a5a', 'print'); for (const s of [-1, 1]) D.ell(g, s * 1.02, 1.6, 0.08, 0.08);
    g.fillStyle = ink('#a89a84'); curve(g, [[-0.16, 1.1], [-0.18, 0.6], [0.0, 0.16], [0.18, 0.6], [0.2, 1.1], [0.02, 1.36]]); limb(g, -0.06, 1.3, -0.2, 1.6, -0.44, 1.72, 0.06, 0.03); limb(g, 0.1, 1.3, 0.24, 1.6, 0.48, 1.72, 0.06, 0.03);
    g.fillStyle = ink('#b8433a', 'print'); D.ell(g, -0.07, 1.14, 0.055, 0.07); D.ell(g, 0.11, 1.14, 0.055, 0.07);
  }, { w: 3.1, h: 2.2, name: 'moth' });
  K.inkblob = () => draw((g, ink) => {
    g.fillStyle = ink(INK); curve(g, [[-1.1, 0.06], [-1.0, 0.5], [-0.72, 0.9], [-0.3, 1.2], [0.1, 1.76, 1], [0.34, 1.24], [0.8, 0.9], [1.04, 0.46], [1.14, 0.06], [0.7, 0, 1], [0.3, 0.1], [-0.2, 0, 1], [-0.6, 0.1]]);
    g.fillStyle = ink(INKL, 'print'); D.ell(g, -0.44, 0.84, 0.16, 0.1); D.ell(g, 0.02, 1.36, 0.06, 0.14);
    g.fillStyle = ink('#f4f0e2', 'print'); D.ell(g, 0.2, 0.7, 0.19, 0.2); D.ell(g, 0.68, 0.66, 0.16, 0.18); g.fillStyle = ink('#10142a', 'print'); D.ell(g, 0.26, 0.69, 0.09, 0.11); D.ell(g, 0.73, 0.65, 0.08, 0.1); D.poly(g, [[-0.02, 0.98], [0.38, 0.84], [0.38, 0.9], [0, 1.05]]); D.poly(g, [[0.54, 0.82], [0.86, 0.92], [0.86, 0.99], [0.54, 0.89]]);
    g.fillStyle = ink('#f4f0e2', 'print'); limb(g, 0.3, 0.38, 0.5, 0.28, 0.72, 0.38, 0.05, 0.04);
  }, { w: 2.4, h: 1.9, name: 'inkblob' });
  const rubber = (o = {}) => () => draw((g, ink) => {     // an eraser that walks: a slanted block, its paper sleeve, a worn corner
    const pk = '#e8a7a0', bl = '#5f86a8', s = o.big ? 1 : 1;
    if (!o.tiny) { g.fillStyle = ink('#c97f7a'); for (const [x, w] of [[-0.8, 0.3], [0.7, 0.32]]) { curve(g, [[x - w, 0, 1], [x - w, 0.5], [x + w, 0.5], [x + w + 0.12, 0, 1]]); } }
    else { g.fillStyle = ink('#c97f7a'); for (const x of [-0.6, -0.3, 0.4, 0.7]) D.rect(g, x - 0.11, 0, 0.22, 0.34, 0.08); }
    const y0 = o.tiny ? 0.22 : 0.36, y1 = o.tiny ? 1.3 : 2.3;
    if (o.arms) { g.fillStyle = ink('#c97f7a'); limb(g, -1.2, 1.5, -1.8, 1.3, -1.9, 0.6, 0.42, 0.36); limb(g, 1.3, 1.5, 1.94, 1.3, 2.0, 0.6, 0.42, 0.36); }
    if (o.tiny) { g.fillStyle = ink(pk); limb(g, -0.86, 0.9, -1.2, 1.2, -1.14, 1.5, 0.18, 0.08); }
    g.fillStyle = ink(pk); curve(g, [[-1.2 * s, y0, 1], [-1.3, (y0 + y1) / 2], [-1.14, y1 - 0.24], [-0.9, y1], [0.7, y1 + 0.06], [1.2, y1 - 0.2], [1.36, (y0 + y1) / 2], [1.24, y0, 1]]);
    g.fillStyle = ink(bl); const sy = y0 + (y1 - y0) * 0.02, sh = (y1 - y0) * 0.4; curve(g, [[-1.26, sy, 1], [-1.34, sy + sh, 1], [1.4, sy + sh, 1], [1.32, sy, 1]]);
    g.fillStyle = ink('#f3ead2', 'print'); D.rect(g, -1.27, sy + sh * 0.36, 2.6, sh * 0.26, 0.02);
    const ey = y0 + (y1 - y0) * (o.tiny ? 0.72 : 0.72), er = o.tiny ? 0.13 : 0.18;
    if (o.tiny) { beastEye(g, ink, 0.34, ey, er); beastEye(g, ink, 0.86, ey, er); g.fillStyle = ink('#8a3a4a', 'print'); limb(g, 0.5, ey - 0.16, 0.6, ey - 0.24, 0.72, ey - 0.16, 0.04, 0.03); D.ell(g, 0.16, ey - 0.12, 0.08, 0.05); }
    else { g.fillStyle = ink('#fff6ea', 'print'); D.ell(g, 0.1, ey, er, er); D.ell(g, 0.78, ey, er, er); g.fillStyle = ink('#3a1f28', 'print'); D.ell(g, 0.15, ey - 0.02, er * 0.5, er * 0.6); D.ell(g, 0.83, ey - 0.02, er * 0.5, er * 0.6); D.poly(g, [[-0.16, ey + er * 1.7], [0.3, ey + er * 0.9], [0.3, ey + er * 1.25], [-0.14, ey + er * 2.05]]); D.poly(g, [[0.6, ey + er * 0.9], [1.04, ey + er * 1.7], [1.02, ey + er * 2.05], [0.6, ey + er * 1.25]]);
      limb(g, 0.24, ey - er * 2, 0.46, ey - er * 1.6, 0.7, ey - er * 2, 0.06, 0.05); }
    g.fillStyle = ink(shade(pk, 0.16), 'print'); D.ell(g, -0.7, y1 - 0.2, 0.24, 0.08); g.fillStyle = ink('#9a6a68', 'print'); for (const [x, y] of [[-0.9, y1 - 0.5], [-0.4, y1 - 0.34], [-0.7, y1 - 0.62]]) if (!o.tiny) D.ell(g, x, y, 0.07, 0.05);
  }, { w: 4.4, h: o.tiny ? 1.6 : 2.5, name: o.tiny ? 'eraserPup' : o.arms ? 'eraserGolem' : 'eraserling' });
  K.eraserling = rubber(); K.eraserGolem = rubber({ arms: true }); K.eraserPup = rubber({ tiny: true });

  // ---- the bosses ------------------------------------------------------------------------------------------------------
  const octo = (calm) => () => draw((g, ink) => {
    g.fillStyle = ink(shade(INK, -0.12)); for (const [x, k] of [[-1.7, -2.6], [-0.9, -1.4], [0.9, 1.4], [1.7, 2.6]]) limb(g, x * 0.7, 1.0, x * 1.1, 0.7, k, 0.1, 0.7, 0.22);
    g.fillStyle = ink(INK); curve(g, [[-1.7, 0.6], [-1.9, 1.5], [-1.76, 2.6], [-2.0, 3.6], [-1.5, 4.8], [-0.4, 5.5], [0.8, 5.44], [1.8, 4.6], [2.06, 3.5], [1.8, 2.5], [1.9, 1.4], [1.7, 0.6], [0.9, 0.3], [0, 0.5], [-0.9, 0.3]]);
    g.fillStyle = ink(INKL, 'print'); for (const [x, y, r] of [[-1.0, 4.7, 0.3], [-1.4, 4.0, 0.16], [0.9, 4.9, 0.2], [1.5, 4.1, 0.14], [-0.2, 5.0, 0.13]]) D.ell(g, x, y, r, r * 0.7);
    g.fillStyle = ink('#f4e6b8', 'print'); D.ell(g, -0.62, 2.6, 0.5, 0.52); D.ell(g, 0.8, 2.6, 0.5, 0.52); g.fillStyle = ink(INKD, 'print');
    if (calm) { limb(g, -0.98, 2.56, -0.62, 2.9, -0.26, 2.56, 0.12, 0.12); limb(g, 0.44, 2.56, 0.8, 2.9, 1.16, 2.56, 0.12, 0.12); limb(g, -0.24, 1.7, 0.1, 1.46, 0.44, 1.7, 0.09, 0.08); g.fillStyle = ink('#c98a9a', 'print'); D.ell(g, -1.2, 2.06, 0.22, 0.13); D.ell(g, 1.4, 2.06, 0.22, 0.13); }
    else { D.rect(g, -1.0, 2.5, 0.76, 0.2, 0.08); D.rect(g, 0.42, 2.5, 0.76, 0.2, 0.08); D.poly(g, [[-1.24, 3.4], [-0.2, 2.96], [-0.2, 3.16], [-1.22, 3.66]]); D.poly(g, [[1.42, 3.4], [0.38, 2.96], [0.38, 3.16], [1.4, 3.66]]); D.ell(g, 0.1, 1.56, 0.3, 0.24); }
    g.fillStyle = ink('#c9a07a'); D.rect(g, -0.5, 5.3, 1.3, 0.5, 0.1); g.fillStyle = ink('#8a5f36', 'print'); D.rect(g, -0.46, 5.4, 1.2, 0.08, 0.02); D.rect(g, -0.46, 5.62, 1.2, 0.06, 0.02);
  }, { w: 5.6, h: 6.0, name: calm ? 'octoCalm' : 'octoHead' });
  K.octoHead = octo(false); K.octoCalm = octo(true);
  K.octoArm = () => draw((g, ink) => {
    g.fillStyle = ink(INK); curve(g, [[-0.6, 0, 1], [-0.54, 1.4], [-0.7, 2.8], [-0.5, 4.0], [0.1, 4.9], [0.9, 5.2], [1.4, 4.8], [1.34, 4.3], [0.94, 4.44], [0.5, 4.1], [0.34, 3.0], [0.5, 1.6], [0.66, 0, 1]]);
    g.fillStyle = ink('#c9a0b0', 'print'); for (const [x, y, r] of [[0.34, 0.6, 0.2], [0.3, 1.3, 0.19], [0.18, 2.0, 0.18], [0.12, 2.7, 0.16], [0.2, 3.4, 0.14], [0.44, 4.0, 0.12], [0.8, 4.62, 0.1]]) { D.ell(g, x, y, r, r * 0.8); }
    g.fillStyle = ink(INK, 'print'); for (const [x, y, r] of [[0.34, 0.6, 0.08], [0.3, 1.3, 0.08], [0.18, 2.0, 0.07], [0.12, 2.7, 0.06]]) D.ell(g, x, y, r, r * 0.8); g.fillStyle = ink(INKL, 'print'); limb(g, -0.4, 0.6, -0.46, 1.8, -0.44, 3.2, 0.08, 0.05);
  }, { w: 3.4, h: 5.4, name: 'octoArm' });
  const snips = (open, calm) => () => draw((g, ink) => {     // a pair of scissors that stands on its points, the finger loops for ears
    const st = '#a9a49c', rust = '#a8623a', a = open ? 1.5 : 0.36;
    g.fillStyle = ink(rust); for (const s of [-1, 1]) { D.poly(g, band(s * (open ? 1.9 : 1.02), 6.7, 0.52, 0.94, 0, 6.283, 26)); limb(g, s * 0.12, 4.5, s * 0.5, 5.2, s * (open ? 1.45 : 0.76), 6.0, 0.62, 0.5); }
    g.fillStyle = ink(shade(st, -0.16)); curve(g, [[0.34, 4.7, 1], [-0.4, 4.5, 1], [-a - 0.1, 1.6], [-a - 0.28, 0, 1], [-a + 0.46, 1.4], [0.5, 4.2, 1]]);
    g.fillStyle = ink(st); curve(g, [[-0.34, 4.7, 1], [0.4, 4.5, 1], [a + 0.1, 1.6], [a + 0.28, 0, 1], [a - 0.46, 1.4], [-0.5, 4.2, 1]]);
    g.fillStyle = ink(shade(st, 0.22), 'print'); limb(g, 0.14, 4.0, (a + 0.1) * 0.6, 2.4, a + 0.1, 0.7, 0.1, 0.03); g.fillStyle = ink(rust, 'print'); for (const [x, y, r] of [[0.06, 3.6, 0.16], [a * 0.5, 2.6, 0.14], [-a * 0.6, 2.2, 0.15], [a * 0.8, 1.6, 0.1], [-a * 0.9, 1.2, 0.1]]) D.ell(g, x, y, r, r * 1.3);
    g.fillStyle = ink('#8a5a3a'); D.ell(g, 0, 4.7, 0.98, 0.86); g.fillStyle = ink('#c9b48a', 'print'); D.rect(g, -0.26, 4.06, 0.52, 0.09, 0.03);
    g.fillStyle = ink('#f8efd8', 'print'); D.ell(g, -0.36, 4.80, 0.25, 0.26); D.ell(g, 0.42, 4.80, 0.25, 0.26); g.fillStyle = ink('#1c120c', 'print');
    if (calm) { limb(g, -0.54, 4.78, -0.36, 4.94, -0.18, 4.78, 0.07, 0.07); limb(g, 0.24, 4.78, 0.42, 4.94, 0.6, 4.78, 0.07, 0.07); }
    else { D.ell(g, -0.3, 4.78, 0.11, 0.13); D.ell(g, 0.48, 4.78, 0.11, 0.13); D.poly(g, [[-0.72, 5.24], [-0.1, 5.00], [-0.1, 5.10], [-0.7, 5.38]]); D.poly(g, [[0.78, 5.24], [0.16, 5.00], [0.16, 5.10], [0.76, 5.38]]); }
  }, { w: 6.0, h: 7.8, name: calm ? 'snipsCalm' : open ? 'snipsOpen' : 'snipsShut' });
  K.snipsOpen = snips(true); K.snipsShut = snips(false); K.snipsCalm = snips(false, true);

  // ---- the friends -----------------------------------------------------------------------------------------------------
  K.galpi = () => draw((g, ink) => {      // the bookmark swallow: a navy back, a red ribbon for a tail
    g.fillStyle = ink('#c8432f'); curve(g, [[-0.5, 0.9, 1], [-1.2, 1.06], [-1.9, 0.8], [-2.7, 0.94, 1], [-2.4, 0.66, 1], [-2.72, 0.42, 1], [-1.9, 0.4], [-1.2, 0.62], [-0.5, 0.62, 1]]);
    g.fillStyle = ink('#24345c'); curve(g, [[0.2, 0.9], [-0.1, 1.5], [-0.8, 2.3, 1], [-0.2, 2.06], [0.3, 1.6], [0.56, 0.96]]);
    g.fillStyle = ink('#2f4678'); curve(g, [[-0.7, 0.76], [-0.3, 1.04], [0.3, 1.14], [0.7, 1.22], [1.06, 1.1], [1.16, 0.86], [0.9, 0.6], [0.2, 0.42], [-0.4, 0.5]]);
    g.fillStyle = ink('#f3e7cb'); curve(g, [[-0.4, 0.58], [0.1, 0.76], [0.7, 0.74], [0.92, 0.6], [0.4, 0.38], [-0.1, 0.42]]);
    g.fillStyle = ink('#c8632f'); curve(g, [[0.72, 0.8], [0.9, 0.92], [1.12, 0.86], [1.04, 0.66], [0.84, 0.6]]);
    g.fillStyle = ink('#3b5590'); curve(g, [[0.36, 0.9], [-0.1, 1.24], [-0.7, 1.9], [-1.3, 2.4, 1], [-1.0, 1.7], [-0.6, 1.0], [-0.06, 0.66]]);
    g.fillStyle = ink('#2a2018'); curve(g, [[1.1, 0.98], [1.42, 0.88, 1], [1.1, 0.82]]); beastEye(g, ink, 0.92, 1.02, 0.07); g.fillStyle = ink('#f3cfa8', 'print'); for (const x of [-1.0, -1.5, -2.0]) D.rect(g, x, 0.56, 0.05, 0.3, 0.02);
    g.fillStyle = ink('#7f9ad0', 'print'); limb(g, 0.1, 0.94, -0.4, 1.4, -1.0, 2.1, 0.05, 0.02);
  }, { w: 5.5, h: 2.5, name: 'galpi' });
  // Bini: a child cut out of white card with only pencil lines; k of the ten colours are filled in
  const BC = { hair: '#8a4a26', ribbon: '#c8432f', skin: '#efc9a2', cheek: '#e8907a', dress: '#f0b93a', apron: '#6f9a45', trim: '#e3883a', sock: '#5b78b0', shoe: '#7a3a6c', star: '#d8d4e8', eye: '#3a2614' };
  const bini = (k = 0, mood = 'shy') => () => draw((g, ink) => {
    const on = (n, c) => ink(k >= n ? c : PAPER), W = (n) => k >= n;
    g.fillStyle = on(8, BC.shoe); for (const x of [-0.24, 0.24]) curve(g, [[x - 0.17, 0, 1], [x - 0.17, 0.2], [x + 0.12, 0.24], [x + 0.25, 0.1], [x + 0.25, 0, 1]]);
    g.fillStyle = on(7, BC.sock); for (const x of [-0.24, 0.22]) D.rect(g, x - 0.1, 0.16, 0.2, 0.5, 0.05);
    g.fillStyle = on(3, BC.skin); limb(g, -0.4, 1.5, -0.8, 1.24, -0.86, 0.92, 0.22, 0.16); limb(g, 0.4, 1.5, 0.84, 1.3, 0.98, 1.6, 0.22, 0.16);
    g.fillStyle = on(4, BC.dress); curve(g, [[-0.34, 1.72, 1], [-0.56, 1.1], [-0.84, 0.5, 1], [-0.4, 0.42], [0, 0.5], [0.4, 0.42], [0.84, 0.5, 1], [0.56, 1.1], [0.34, 1.72, 1]]);
    g.fillStyle = on(3, BC.skin); D.rect(g, -0.15, 1.56, 0.3, 0.4, 0.05);
    g.fillStyle = on(5, BC.apron); curve(g, [[-0.22, 1.5, 1], [0.22, 1.5, 1], [0.34, 0.9], [0.32, 0.56], [0, 0.6], [-0.32, 0.56], [-0.34, 0.9]]);
    g.fillStyle = on(1, BC.hair); curve(g, [[-0.72, 1.7], [-0.86, 2.3], [-0.6, 2.9], [0, 3.1], [0.6, 2.9], [0.86, 2.3], [0.72, 1.7], [0.4, 1.86], [-0.4, 1.86]]);
    g.fillStyle = on(3, BC.skin); D.ell(g, 0, 2.26, 0.56, 0.52);
    g.fillStyle = on(1, BC.hair); curve(g, [[-0.6, 2.2], [-0.56, 2.72], [0, 2.94], [0.56, 2.72], [0.6, 2.2], [0.44, 2.5, 1], [0.24, 2.62], [0.02, 2.44, 1], [-0.24, 2.62], [-0.44, 2.48, 1]]);
    g.fillStyle = on(2, BC.ribbon); curve(g, [[0.0, 2.98], [-0.42, 3.3], [-0.5, 2.94], [-0.06, 2.92]]); curve(g, [[0.0, 2.98], [0.42, 3.3], [0.5, 2.94], [0.06, 2.92]]); D.ell(g, 0, 2.98, 0.11, 0.11);
    const lc = k >= 10 ? '#6a4a34' : LEAD;                                                    // the pencil under the colours
    ring(g, ink, [[-0.34, 1.72], [-0.56, 1.1], [-0.8, 0.52], [0, 0.52], [0.8, 0.52], [0.56, 1.1], [0.34, 1.72]], 0.04, lc); pen(g, ink, [[-0.22, 1.5], [-0.33, 0.62], [0.33, 0.62], [0.22, 1.5]], 0.03, lc);
    ring(g, ink, Array.from({ length: 14 }, (_, i) => [Math.cos(i / 14 * 6.283) * 0.54, 2.26 + Math.sin(i / 14 * 6.283) * 0.5]), 0.035, lc); pen(g, ink, [[-0.56, 2.3], [-0.44, 2.52], [-0.2, 2.6], [0.02, 2.46], [0.24, 2.6], [0.44, 2.5], [0.56, 2.3]], 0.035, lc); pen(g, ink, [[-0.7, 1.76], [-0.82, 2.3], [-0.58, 2.86], [0, 3.06], [0.58, 2.86], [0.82, 2.3], [0.7, 1.76]], 0.035, lc);
    ring(g, ink, [[0, 2.98], [-0.42, 3.24], [-0.46, 2.96]], 0.03, lc); ring(g, ink, [[0, 2.98], [0.42, 3.24], [0.46, 2.96]], 0.03, lc);
    if (W(6)) { g.fillStyle = ink(BC.trim, 'print'); for (const x of [-0.6, -0.36, -0.12, 0.12, 0.36, 0.6]) D.ell(g, x, 0.56, 0.08, 0.06); D.ell(g, 0, 1.6, 0.1, 0.07); }
    if (W(9)) { g.fillStyle = ink(BC.cheek, 'print'); D.ell(g, -0.32, 2.08, 0.11, 0.07); D.ell(g, 0.32, 2.08, 0.11, 0.07); }
    if (W(10)) { g.fillStyle = ink('#fdf6ff', 'print'); D.poly(g, Array.from({ length: 10 }, (_, i) => { const a = i / 10 * 6.283 + 1.57, r = i % 2 ? 0.07 : 0.16; return [Math.cos(a) * r, 1.06 + Math.sin(a) * r]; })); }
    g.fillStyle = ink(W(3) ? BC.eye : LEAD, 'print');
    if (mood === 'happy') { limb(g, -0.3, 2.22, -0.2, 2.34, -0.1, 2.22, 0.05, 0.05); limb(g, 0.1, 2.22, 0.2, 2.34, 0.3, 2.22, 0.05, 0.05); limb(g, -0.16, 2.04, 0, 1.9, 0.16, 2.04, 0.045, 0.04); }
    else { D.ell(g, -0.2, 2.26, 0.065, 0.09); D.ell(g, 0.2, 2.26, 0.065, 0.09); if (mood === 'sad') { limb(g, -0.12, 1.96, 0, 2.04, 0.12, 1.96, 0.035, 0.03); limb(g, -0.34, 2.46, -0.22, 2.44, -0.12, 2.5, 0.03, 0.03); limb(g, 0.34, 2.46, 0.22, 2.44, 0.12, 2.5, 0.03, 0.03); g.fillStyle = ink('#9cc4dc', 'print'); D.ell(g, 0.28, 2.08, 0.045, 0.09); } else limb(g, -0.09, 2.02, 0, 1.98, 0.09, 2.02, 0.035, 0.03); }
  }, { w: 2.2, h: 3.5, name: 'bini' + k + mood });
  K.bini0 = bini(0); K.bini0sad = bini(0, 'sad'); K.bini3 = bini(3, 'sad'); K.bini6 = bini(6, 'shy'); K.bini10 = bini(10, 'happy');
  K.stub = () => draw((g, ink) => {     // the old pencil stub: a short yellow pencil with a beard of shavings and a cane
    g.fillStyle = ink('#2a1f18'); for (const x of [-0.24, 0.26]) curve(g, [[x - 0.16, 0, 1], [x - 0.14, 0.2], [x + 0.14, 0.2], [x + 0.22, 0, 1]]);
    g.fillStyle = ink('#8a5f36'); limb(g, 1.0, 0, 0.98, 1.0, 1.02, 1.7, 0.1, 0.1); limb(g, 1.02, 1.66, 1.16, 1.86, 1.3, 1.66, 0.1, 0.08);
    g.fillStyle = ink('#e0a93a'); D.rect(g, -0.6, 0.14, 1.2, 1.9, 0.06); g.fillStyle = ink('#c98f28'); D.rect(g, 0.2, 0.14, 0.4, 1.9, 0.04);
    g.fillStyle = ink('#d98a86'); D.rect(g, -0.56, 0.1, 1.12, 0.3, 0.08); g.fillStyle = ink('#a9a9a4', 'print'); D.rect(g, -0.6, 0.4, 1.2, 0.18, 0.02);
    g.fillStyle = ink('#ecd3a4'); curve(g, [[-0.62, 2.0, 1], [-0.4, 2.12], [-0.2, 2.0], [0, 2.12], [0.2, 2.0], [0.4, 2.12], [0.62, 2.0, 1], [0.14, 3.0, 1], [-0.14, 3.0, 1]]); g.fillStyle = ink('#3b3632'); curve(g, [[-0.2, 2.84, 1], [0.2, 2.84, 1], [0.05, 3.24, 1], [-0.05, 3.2, 1]]);
    g.fillStyle = ink('#f3ead8'); curve(g, [[-0.44, 1.34], [-0.2, 1.42], [0.06, 1.36], [0.32, 1.42], [0.5, 1.32], [0.44, 0.94], [0.2, 0.66, 1], [0.06, 0.84], [-0.1, 0.62, 1], [-0.34, 0.9]]);
    g.fillStyle = ink('#e0a93a'); limb(g, 0.5, 1.3, 0.8, 1.2, 1.0, 1.36, 0.2, 0.16); beastEye(g, ink, -0.2, 1.68, 0.07); beastEye(g, ink, 0.26, 1.68, 0.07);
    g.fillStyle = ink('#f3ead8', 'print'); limb(g, -0.32, 1.84, -0.2, 1.9, -0.08, 1.84, 0.06, 0.04); limb(g, 0.14, 1.84, 0.26, 1.9, 0.38, 1.84, 0.06, 0.04); g.fillStyle = ink('#c9704a', 'print'); D.ell(g, 0.03, 1.5, 0.1, 0.08); g.fillStyle = ink('#cfc2a6', 'print'); for (const x of [-0.26, 0.0, 0.26]) limb(g, x, 1.26, x + 0.03, 1.06, x, 0.86, 0.03, 0.02);
  }, { w: 2.7, h: 3.4, name: 'stub' });
  const doll = (col, hair) => () => draw((g, ink) => {     // one of the three paper-chain sisters: arms out, hands ready to hold
    g.fillStyle = ink('#efc9a2'); limb(g, -0.3, 1.3, -0.7, 1.36, -1.0, 1.24, 0.18, 0.15); limb(g, 0.3, 1.3, 0.7, 1.36, 1.0, 1.24, 0.18, 0.15); for (const x of [-0.2, 0.2]) D.rect(g, x - 0.08, 0, 0.16, 0.5, 0.05);
    g.fillStyle = ink(col); curve(g, [[-0.24, 1.44, 1], [-0.4, 0.9], [-0.7, 0.36, 1], [0, 0.42], [0.7, 0.36, 1], [0.4, 0.9], [0.24, 1.44, 1]]); g.fillStyle = ink(hair); curve(g, [[-0.5, 1.6], [-0.56, 2.1], [0, 2.44], [0.56, 2.1], [0.5, 1.6]]); D.ell(g, -0.56, 1.8, 0.18, 0.2); D.ell(g, 0.56, 1.8, 0.18, 0.2);
    g.fillStyle = ink('#efc9a2'); D.rect(g, -0.13, 1.3, 0.26, 0.4, 0.04); D.ell(g, 0, 1.84, 0.38, 0.38); g.fillStyle = ink(hair); curve(g, [[-0.4, 1.9], [-0.3, 2.2], [0, 2.28], [0.3, 2.2], [0.4, 1.9], [0, 2.06]]);
    g.fillStyle = ink('#2a1608', 'print'); D.ell(g, -0.14, 1.84, 0.045, 0.06); D.ell(g, 0.14, 1.84, 0.045, 0.06); limb(g, -0.08, 1.68, 0, 1.63, 0.08, 1.68, 0.03, 0.03); g.fillStyle = ink('#e8907a', 'print'); D.ell(g, -0.24, 1.73, 0.06, 0.04); D.ell(g, 0.24, 1.73, 0.06, 0.04);
    g.fillStyle = ink('#f8efd8', 'print'); for (const x of [-0.4, -0.13, 0.14, 0.41]) D.ell(g, x, 0.52, 0.06, 0.06); D.ell(g, 0, 1.1, 0.05, 0.05);
  }, { w: 2.3, h: 2.5, name: 'doll' });
  K.doll1 = doll('#c8432f', '#3a2010'); K.doll2 = doll('#3f7f86', '#a8622a'); K.doll3 = doll('#d9a02e', '#6a3a5c');

  // ---- the white page's scenery: white card with pencil lines only ---------------------------------------------------------
  const sketch = (pts, name, w, h, more) => draw((g, ink) => { g.fillStyle = ink(PAPER); curve(g, pts); ring(g, ink, pts.map(([x, y]) => [x * 0.95, 0.06 + y * 0.96]), 0.05); more?.(g, ink); }, { w, h, name });
  K.pTree = (i = 0) => draw((g, ink) => {
    const h = 5.6 + (i % 3) * 0.9; g.fillStyle = ink(PAPER); D.rect(g, -0.34, 0, 0.68, h * 0.5, 0.08);
    const c = i % 2 ? [[0, h * 0.68, h * 0.27]] : [[-0.9, h * 0.6, 1.3], [0.9, h * 0.62, 1.34], [0, h * 0.78, 1.4]];
    for (const [x, y, r] of c) D.ell(g, x, y, r, r * (i % 2 ? 1.16 : 0.92));
    for (const [x, y, r] of c) ring(g, ink, Array.from({ length: 16 }, (_, k) => [x + Math.cos(k / 16 * 6.283) * r * 0.9, y + Math.sin(k / 16 * 6.283) * r * (i % 2 ? 1.06 : 0.83)]), 0.05);
    for (const s of [-0.24, 0.24]) pen(g, ink, [[s, 0.05], [s * 0.9, h * 0.24], [s, h * 0.4]], 0.045); for (let k = 0; k < 7; k++) { const a = k * 2.4, r = 0.3 + (k % 3) * 0.28; pen(g, ink, [[Math.cos(a) * r, h * 0.68 + Math.sin(a) * r], [Math.cos(a) * r + 0.3, h * 0.68 + Math.sin(a) * r + 0.12]], 0.035); }
  }, { w: 5.2, h: 8.2, name: 'pTree' });
  K.pHouse = () => draw((g, ink) => {
    g.fillStyle = ink(PAPER); D.rect(g, -1.9, 0, 3.8, 2.7, 0.03); D.poly(g, [[-2.4, 2.5], [2.4, 2.5], [0.9, 4.5], [-0.9, 4.5]]); D.rect(g, 0.9, 3.6, 0.6, 1.5, 0.04);
    ring(g, ink, [[-1.82, 0.06], [-1.82, 2.5], [1.82, 2.5], [1.82, 0.06]], 0.06); ring(g, ink, [[-2.28, 2.56], [2.28, 2.56], [0.84, 4.4], [-0.84, 4.4]], 0.06); pen(g, ink, [[1.0, 4.4], [1.0, 5.0], [1.42, 5.0], [1.42, 3.8]], 0.05); ring(g, ink, [[-0.4, 0.06], [-0.4, 1.7], [0.4, 1.7], [0.4, 0.06]], 0.05); for (const x of [-1.2, 1.2]) { ring(g, ink, [[x - 0.34, 1.2], [x - 0.34, 1.9], [x + 0.34, 1.9], [x + 0.34, 1.2]], 0.045); pen(g, ink, [[x, 1.2], [x, 1.9]], 0.035); pen(g, ink, [[x - 0.34, 1.55], [x + 0.34, 1.55]], 0.035); }
    for (const y of [3.0, 3.5, 4.0]) pen(g, ink, [[-1.8 + (y - 2.6) * 0.7, y], [0, y - 0.04], [1.8 - (y - 2.6) * 0.7, y]], 0.035); g.fillStyle = ink(LEAD, 'print'); D.ell(g, 0.24, 0.84, 0.05, 0.05);
  }, { w: 5.0, h: 5.3, name: 'pHouse' });
  K.pBush = () => sketch([[-1.6, 0, 1], [-1.7, 0.7], [-1.1, 1.3], [-0.3, 1.5], [0.6, 1.6], [1.4, 1.1], [1.7, 0.5], [1.6, 0, 1]], 'pBush', 3.6, 1.8, (g, ink) => { pen(g, ink, [[-0.8, 0.5], [-0.5, 0.8], [-0.2, 0.5]], 0.04); pen(g, ink, [[0.3, 0.8], [0.6, 1.1], [0.9, 0.8]], 0.04); });
  K.pBall = () => draw((g, ink) => { g.fillStyle = ink('#ece6d6'); D.poly(g, [[-1.0, 0.1], [-1.24, 0.8], [-0.8, 1.6], [0.1, 1.94], [0.9, 1.6], [1.24, 0.9], [0.9, 0.16], [0, 0]]); g.fillStyle = ink('#fbf8ee'); D.poly(g, [[-0.8, 1.5], [0.1, 1.84], [0.3, 1.0], [-0.5, 0.7]]); D.poly(g, [[0.4, 0.9], [1.1, 0.9], [0.8, 0.24], [0.1, 0.3]]); g.fillStyle = ink('#c9c1ae', 'print'); D.poly(g, [[0.2, 1.76], [0.8, 1.5], [0.4, 1.0]]); D.poly(g, [[-1.1, 0.8], [-0.5, 0.66], [-0.8, 0.2]]); pen(g, ink, [[-0.4, 1.3], [-0.1, 1.4], [0, 1.2]], 0.035); }, { w: 2.6, h: 2.0, name: 'pBall' });
  K.pMount = (i = 0) => draw((g, ink) => { const w = 5.2 + i, h = 6.4 + i * 1.4; g.fillStyle = ink(PAPER); D.poly(g, [[-w, 0], [-w * 0.5, h * 0.62], [-w * 0.3, h * 0.55], [0, h], [w * 0.34, h * 0.5], [w * 0.5, h * 0.58], [w, 0]]); pen(g, ink, [[-w * 0.94, 0.1], [-w * 0.5, h * 0.59], [-w * 0.3, h * 0.52], [0, h * 0.95], [w * 0.34, h * 0.47], [w * 0.5, h * 0.55], [w * 0.94, 0.1]], 0.08); for (const [x, y] of [[-0.4, 0.7], [0.3, 0.6], [-0.2, 0.42], [-w * 0.09, 0.3], [w * 0.09, 0.24]]) pen(g, ink, [[x, h * y], [x + 0.5, h * y - 0.8], [x + 0.3, h * y - 1.5]], 0.05); }, { w: 15, h: 9.4, name: 'pMount' });
  K.pCloud = () => sketch([[-1.8, 0.2], [-2.0, 0.8], [-1.3, 1.2], [-0.8, 1.7], [0.2, 1.8], [0.8, 1.4], [1.6, 1.3], [2.0, 0.7], [1.6, 0.2], [0, 0.1]], 'pCloud', 4.2, 2.0);
  const crayon = (col) => () => draw((g, ink) => { const on = !!col, c = col || PAPER; g.fillStyle = ink(c); D.rect(g, -0.6, 0, 1.2, 3.8, 0.06); curve(g, [[-0.56, 3.7, 1], [-0.24, 4.6], [0, 4.76], [0.24, 4.6], [0.56, 3.7, 1]]); g.fillStyle = ink(on ? shade(c, -0.24) : '#e9e2d0', 'print'); D.rect(g, -0.6, 0.5, 1.2, 0.14, 0.01); D.rect(g, -0.6, 3.1, 1.2, 0.14, 0.01); for (let k = 0; k < 5; k++) D.poly(g, [[-0.5 + k * 0.22, 1.6], [-0.4 + k * 0.22, 2.1], [-0.3 + k * 0.22, 1.6]]); if (!on) { ring(g, ink, [[-0.54, 0.05], [-0.54, 3.7], [-0.2, 4.5], [0.2, 4.5], [0.54, 3.7], [0.54, 0.05]], 0.05); } }, { w: 1.4, h: 4.9, name: 'crayon' });
  K.crayon0 = crayon(null);
  const TEN = { oak: '#c8432f', farm: '#e3883a', frog: '#e8c23a', gob: '#6f9a45', tale: '#4f7fb6', rock: '#33427a', mine: '#7f55a0', crane: '#e58aa0', giant: '#8a5a34', mam: '#c9ccd6' };
  for (const [k, c] of Object.entries(TEN)) K['crayon_' + k] = crayon(c);
  K.sand = () => draw((g, ink) => { g.fillStyle = ink('#a8845a'); curve(g, [[-1.3, 0, 1], [-1.4, 1.2], [-0.9, 2.3], [0.2, 2.6], [1.1, 2.1], [1.4, 1.0], [1.3, 0, 1]]); g.fillStyle = ink('#7d5e3c', 'print'); for (let i = 0; i < 46; i++) D.ell(g, -1.1 + (i * 0.37) % 2.2, 0.2 + (i * 0.61) % 1.9, 0.05, 0.05); g.fillStyle = ink('#dcc49a', 'print'); for (let i = 0; i < 30; i++) D.ell(g, -1.0 + (i * 0.53) % 2.0, 0.3 + (i * 0.47) % 1.8, 0.035, 0.035); }, { w: 3.0, h: 2.8, name: 'sand' });
  K.mirror = () => draw((g, ink) => { g.fillStyle = ink('#c9c3b4'); curve(g, [[-1.9, 0, 1], [-1.6, 0.4], [-1.8, 2.6], [-1.3, 4.6], [0, 5.6], [1.3, 4.6], [1.8, 2.6], [1.6, 0.4], [1.9, 0, 1]]); g.fillStyle = ink('#dfe9ee'); curve(g, [[-1.2, 0.6, 1], [-1.36, 2.6], [-0.96, 4.3], [0, 5.06], [0.96, 4.3], [1.36, 2.6], [1.2, 0.6, 1]]); g.fillStyle = ink('#ffffff', 'print'); D.poly(g, [[-0.8, 1.4], [-0.4, 1.2], [0.5, 4.0], [0.2, 4.3]]); D.poly(g, [[0.2, 1.2], [0.36, 1.1], [0.9, 2.8], [0.8, 3.1]]); pen(g, ink, [[-1.7, 2.6], [-1.24, 4.4], [0, 5.4], [1.24, 4.4], [1.7, 2.6]], 0.05); }, { w: 4.0, h: 5.8, name: 'mirror' });
  K.desk = () => draw((g, ink) => { const w = '#b98a56'; g.fillStyle = ink(shade(w, -0.2)); for (const x of [-4.4, 4.0]) D.rect(g, x, 0, 0.6, 3.4, 0.05); g.fillStyle = ink(w); D.rect(g, -5.0, 3.2, 10.2, 0.6, 0.08); D.rect(g, 1.0, 1.9, 3.0, 1.3, 0.05); g.fillStyle = ink('#6e4a28', 'print'); D.ell(g, 2.5, 2.5, 0.16, 0.16); D.rect(g, 1.1, 2.0, 2.8, 0.05, 0.01); D.rect(g, -4.8, 3.4, 9.8, 0.05, 0.01);
    g.fillStyle = ink('#d86a4a'); D.rect(g, -3.8, 3.8, 1.5, 1.4, 0.06); for (const [x, c, h] of [[-3.6, '#e8c23a', 1.0], [-3.2, '#4f7fb6', 1.3], [-2.8, '#6f9a45', 0.9]]) { g.fillStyle = ink(c); D.rect(g, x - 0.12, 5.0, 0.3, h, 0.05); D.poly(g, [[x - 0.12, 5.0 + h], [x + 0.18, 5.0 + h], [x + 0.03, 5.4 + h]]); }
    g.fillStyle = ink('#f6f1e4'); D.poly(g, [[-1.6, 3.8], [1.4, 3.8], [1.1, 4.5], [-1.3, 4.5]]); pen(g, ink, [[-0.9, 4.0], [-0.4, 4.3], [0.1, 4.0], [0.7, 4.24]], 0.05); g.fillStyle = ink('#5b78b0'); D.rect(g, 2.4, 3.8, 1.9, 0.3, 0.03); g.fillStyle = ink('#c9902e'); D.rect(g, 2.6, 4.1, 1.6, 0.28, 0.03); }, { w: 10.6, h: 6.9, name: 'desk' });

  // ---- the errands' things ---------------------------------------------------------------------------------------------------
  const item = (name, w, h, fn) => { K[name] = () => draw((g, ink) => fn(g, ink), { w, h, name }); };
  item('scrap', 1.4, 1.2, (g, ink) => { g.fillStyle = ink('#f3e6c8'); D.poly(g, [[-0.6, 0.2], [-0.5, 0.9], [-0.1, 0.8], [0.2, 1.1], [0.62, 0.86], [0.5, 0.3], [0.16, 0.36], [-0.14, 0.08]]); g.fillStyle = ink('#c8632f', 'print'); D.ell(g, -0.14, 0.56, 0.16, 0.13); g.fillStyle = ink('#6f9a45', 'print'); leaf(g, 0.02, 0.5, 0.4, 0.5, 0.3); });
  item('paste', 1.4, 1.5, (g, ink) => { g.fillStyle = ink('#6f8f45'); for (const a of [1.1, 1.57, 2.1]) limb(g, 0, 0, Math.cos(a) * 0.3, 0.5, Math.cos(a) * 0.7, 0.9, 0.1, 0.06); g.fillStyle = ink('#fbf3dc'); for (const [x, y] of [[-0.36, 0.96], [0, 1.14], [0.36, 0.96]]) for (let k = 0; k < 5; k++) D.ell(g, x + Math.cos(k * 1.257) * 0.14, y + Math.sin(k * 1.257) * 0.14, 0.1, 0.1); g.fillStyle = ink('#e0a93a', 'print'); for (const [x, y] of [[-0.36, 0.96], [0, 1.14], [0.36, 0.96]]) D.ell(g, x, y, 0.08, 0.08); });
  item('log', 1.9, 0.9, (g, ink) => { g.fillStyle = ink('#8a5a34'); D.rect(g, -0.8, 0.06, 1.5, 0.6, 0.12); g.fillStyle = ink('#dcbc8a'); D.ell(g, 0.68, 0.36, 0.2, 0.3); g.fillStyle = ink('#5e3a20', 'print'); limb(g, -0.7, 0.44, 0, 0.5, 0.4, 0.44, 0.04, 0.03); limb(g, -0.6, 0.2, 0, 0.24, 0.4, 0.2, 0.04, 0.03); D.poly(g, band(0.68, 0.36, 0.08, 0.11, 0, 6.28, 14)); });
  item('dew', 0.9, 1.3, (g, ink) => { g.fillStyle = ink('#a8d4e6'); curve(g, [[0, 1.2, 1], [0.26, 0.74], [0.4, 0.4], [0.24, 0.1], [0, 0.02], [-0.24, 0.1], [-0.4, 0.4], [-0.26, 0.74]]); g.fillStyle = ink('#f4fbff', 'print'); D.ell(g, -0.12, 0.44, 0.08, 0.16); });
  item('petal', 1.4, 1.3, (g, ink) => { g.fillStyle = ink('#e58aa0'); for (let k = 0; k < 5; k++) D.ell(g, Math.cos(k * 1.257 + 0.3) * 0.32, 0.62 + Math.sin(k * 1.257 + 0.3) * 0.3, 0.24, 0.22); g.fillStyle = ink('#e8c23a', 'print'); D.ell(g, 0, 0.62, 0.14, 0.14); g.fillStyle = ink('#6f9a45'); leaf(g, 0.1, 0.24, 0.5, -0.3, 0.3); });
  item('sap', 1.0, 1.2, (g, ink) => { g.fillStyle = ink('#c98a2e'); curve(g, [[-0.3, 0.2], [-0.4, 0.7], [-0.16, 1.1], [0.2, 1.06], [0.42, 0.66], [0.28, 0.16], [0, 0.04]]); g.fillStyle = ink('#f6dc9a', 'print'); D.ell(g, -0.12, 0.76, 0.08, 0.14); });
  item('page', 1.5, 1.5, (g, ink) => { g.fillStyle = ink('#f4ecd4'); D.poly(g, [[-0.6, 0.1], [-0.5, 1.4], [0.6, 1.3], [0.52, 0.02]]); g.fillStyle = ink('#8a6a4a', 'print'); for (const y of [1.1, 0.92, 0.74]) D.rect(g, -0.36, y, 0.7, 0.05, 0.01); g.fillStyle = ink('#c8432f', 'print'); D.ell(g, 0, 0.42, 0.14, 0.14); });
  item('crayonS', 1.3, 1.2, (g, ink) => { g.fillStyle = ink('#4f7fb6'); limb(g, -0.5, 0.2, 0, 0.6, 0.3, 0.86, 0.26, 0.26); g.fillStyle = ink('#2f5a8a'); D.poly(g, [[0.2, 0.96], [0.42, 0.74], [0.58, 1.1]]); g.fillStyle = ink('#c8432f'); limb(g, -0.2, 0.12, 0.2, 0.3, 0.5, 0.4, 0.22, 0.22); });
  item('drop', 1.0, 1.3, (g, ink) => { g.fillStyle = ink('#e3883a'); curve(g, [[0, 1.2, 1], [0.28, 0.74], [0.42, 0.4], [0.24, 0.08], [0, 0.02], [-0.24, 0.08], [-0.42, 0.4], [-0.28, 0.74]]); g.fillStyle = ink('#4f7fb6', 'print'); D.ell(g, 0.12, 0.34, 0.16, 0.16); g.fillStyle = ink('#e8c23a', 'print'); D.ell(g, -0.16, 0.5, 0.11, 0.14); g.fillStyle = ink('#fff6e0', 'print'); D.ell(g, 0, 0.86, 0.05, 0.1); });
  item('crumb', 1.2, 0.8, (g, ink) => { g.fillStyle = ink('#c9a0a0'); limb(g, -0.4, 0.14, 0, 0.3, 0.4, 0.2, 0.18, 0.12); g.fillStyle = ink('#a88088'); limb(g, -0.2, 0.4, 0.1, 0.6, 0.36, 0.5, 0.14, 0.08); });
  item('ribbon', 1.4, 1.2, (g, ink) => { g.fillStyle = ink('#c8432f'); curve(g, [[-0.6, 0.9, 1], [-0.1, 0.8], [0.2, 0.4], [0.6, 0.3, 1], [0.44, 0.12, 1], [0.6, 0, 1], [0.1, 0.1], [-0.2, 0.5], [-0.6, 0.6, 1]]); g.fillStyle = ink('#f3cfa8', 'print'); limb(g, -0.5, 0.78, 0, 0.6, 0.4, 0.2, 0.04, 0.03); });
  item('letter', 1.5, 1.1, (g, ink) => { g.fillStyle = ink('#f6edd6'); D.rect(g, -0.6, 0.1, 1.2, 0.8, 0.03); g.fillStyle = ink('#c9b48a', 'print'); limb(g, -0.56, 0.86, -0.2, 0.6, 0, 0.44, 0.04, 0.04); limb(g, 0.56, 0.86, 0.2, 0.6, 0, 0.44, 0.04, 0.04); g.fillStyle = ink('#b8433a', 'print'); D.ell(g, 0, 0.44, 0.13, 0.13); });
  item('hourglass', 1.2, 1.6, (g, ink) => { g.fillStyle = ink('#8a5f36'); D.rect(g, -0.5, 0, 1.0, 0.18, 0.05); D.rect(g, -0.5, 1.34, 1.0, 0.18, 0.05); g.fillStyle = ink('#dfe9ee'); D.poly(g, [[-0.4, 0.16], [0.4, 0.16], [0.08, 0.76], [0.4, 1.36], [-0.4, 1.36], [-0.08, 0.76]]); g.fillStyle = ink('#e0b23e', 'print'); D.poly(g, [[-0.3, 0.18], [0.3, 0.18], [0, 0.5]]); D.poly(g, [[-0.2, 1.1], [0.2, 1.1], [0, 0.8]]); });
  item('stake', 1.6, 1.9, (g, ink) => { g.fillStyle = ink('#7a4f30'); D.rect(g, -0.55, 0, 1.1, 1.4, 0.06); g.fillStyle = ink('#d8b886'); D.ell(g, 0, 1.42, 0.55, 0.2); g.fillStyle = ink('#c8432f'); D.poly(g, [[-0.6, 0.9], [0.6, 0.9], [0.6, 0.66], [-0.6, 0.66]]); g.fillStyle = ink('#5e3a20', 'print'); limb(g, -0.3, 0.1, -0.34, 0.4, -0.3, 0.6, 0.05, 0.03); limb(g, 0.2, 0.1, 0.24, 0.4, 0.2, 0.6, 0.05, 0.03); });
  item('bell', 1.6, 2.6, (g, ink) => { g.fillStyle = ink('#8a5f36'); D.rect(g, -0.09, 0, 0.18, 1.3, 0.04); g.fillStyle = ink('#e0b23e'); curve(g, [[-0.64, 1.1, 1], [-0.4, 1.4], [-0.36, 1.9], [0, 2.3], [0.36, 1.9], [0.4, 1.4], [0.64, 1.1, 1]]); g.fillStyle = ink('#a87a1e', 'print'); D.rect(g, -0.46, 1.3, 0.92, 0.07, 0.02); D.ell(g, 0.0, 1.12, 0.12, 0.1); g.fillStyle = ink('#fbe9a8', 'print'); limb(g, -0.2, 1.5, -0.2, 1.8, -0.06, 2.06, 0.06, 0.03); });
  const lampPost = (on) => (g, ink) => { g.fillStyle = ink('#6e4a28'); D.rect(g, -0.1, 0, 0.2, 2.8, 0.04); limb(g, 0, 2.7, 0.4, 2.96, 0.72, 2.7, 0.12, 0.1); g.fillStyle = ink(on ? '#ffd76a' : '#b9ae98'); D.ell(g, 0.72, 2.16, 0.42, 0.46); g.fillStyle = ink('#b8433a'); D.rect(g, 0.44, 2.54, 0.56, 0.14, 0.04); D.rect(g, 0.44, 1.64, 0.56, 0.14, 0.04); g.fillStyle = ink(on ? '#fff3c0' : '#9a907c', 'print'); D.ell(g, 0.72, 2.12, 0.16, 0.24); };
  item('lampOff', 2.8, 3.1, lampPost(false)); item('lampOn', 2.8, 3.1, lampPost(true));
  item('tin', 1.7, 1.4, (g, ink) => { g.fillStyle = ink('#8fa0a8'); D.rect(g, -0.7, 0, 1.4, 0.9, 0.08); g.fillStyle = ink('#6f8088'); D.rect(g, -0.76, 0.8, 1.52, 0.28, 0.08); g.fillStyle = ink('#c8432f', 'print'); D.ell(g, 0, 0.42, 0.24, 0.2); g.fillStyle = ink('#f3e7cb', 'print'); D.rect(g, -0.4, 0.16, 0.8, 0.05, 0.01); });
  item('mound', 2.0, 0.9, (g, ink) => { g.fillStyle = ink('#8f6a44'); curve(g, [[-0.9, 0, 1], [-0.6, 0.4], [0, 0.66], [0.6, 0.42], [0.9, 0, 1]]); g.fillStyle = ink('#6a4a2c', 'print'); for (const [x, y] of [[-0.4, 0.2], [0.1, 0.4], [0.42, 0.18], [-0.1, 0.14]]) D.ell(g, x, y, 0.09, 0.06); });
  item('inkpot', 1.5, 1.7, (g, ink) => { g.fillStyle = ink('#54608a'); curve(g, [[-0.6, 0, 1], [-0.64, 0.6], [-0.3, 1.0], [-0.26, 1.3, 1], [0.26, 1.3, 1], [0.3, 1.0], [0.64, 0.6], [0.6, 0, 1]]); g.fillStyle = ink('#c9a07a'); D.rect(g, -0.22, 1.24, 0.44, 0.34, 0.06); g.fillStyle = ink('#f3ead2', 'print'); D.rect(g, -0.36, 0.26, 0.72, 0.36, 0.03); });
  const bucket = (c) => (g, ink) => { g.fillStyle = ink('#8d8a84'); D.poly(g, band(0, 1.0, 0.56, 0.64, 0, Math.PI, 16)); D.poly(g, [[-0.66, 1.1], [0.66, 1.1], [0.5, 0], [-0.5, 0]]); g.fillStyle = ink(c); D.ell(g, 0, 1.1, 0.64, 0.17); curve(g, [[-0.4, 1.1, 1], [-0.42, 0.66], [-0.28, 0.56], [-0.16, 0.8], [-0.02, 1.06, 1]]); };
  item('bucketR', 1.5, 1.8, bucket('#c8432f')); item('bucketB', 1.5, 1.8, bucket('#4f7fb6')); item('bucketY', 1.5, 1.8, bucket('#e8c23a'));
  item('table', 9.4, 3.4, (g, ink) => { g.fillStyle = ink('#7a5230'); for (const x of [-4.0, -0.2, 3.6]) D.rect(g, x, 0, 0.4, 1.4, 0.05); g.fillStyle = ink('#f3e9d4'); curve(g, [[-4.5, 1.7, 1], [4.5, 1.7, 1], [4.6, 0.9, 1], [3.4, 1.1], [2.2, 0.86], [1.1, 1.1], [0, 0.86], [-1.1, 1.1], [-2.2, 0.86], [-3.4, 1.1], [-4.6, 0.9, 1]]); g.fillStyle = ink('#c8432f', 'print'); for (let x = -4.2; x <= 4.2; x += 0.6) D.ell(g, x, 1.4, 0.07, 0.07);
    g.fillStyle = ink('#c98a3a'); curve(g, [[-3.6, 1.7, 1], [-3.7, 2.1], [-2.9, 2.5], [-2.1, 2.1], [-2.2, 1.7, 1]]); g.fillStyle = ink('#8a4a1e', 'print'); for (const x of [-3.2, -2.9, -2.6]) limb(g, x, 1.9, x + 0.04, 2.1, x, 2.3, 0.05, 0.04); g.fillStyle = ink('#7a3a6c'); D.rect(g, -1.5, 1.7, 0.5, 0.8, 0.08); g.fillStyle = ink('#f3e7cb', 'print'); D.rect(g, -1.44, 1.9, 0.38, 0.26, 0.02); g.fillStyle = ink('#e3883a'); for (const [x, y] of [[0, 1.9], [0.44, 1.9], [0.22, 2.24]]) D.ell(g, x, y, 0.24, 0.24); g.fillStyle = ink('#8fa0a8'); curve(g, [[1.4, 1.7, 1], [1.2, 2.2], [1.6, 2.8], [2.2, 2.8], [2.6, 2.2], [2.4, 1.7, 1]]); g.fillStyle = ink('#fbf3e0'); for (const [x, y] of [[1.6, 3.0], [2.1, 3.16]]) D.ell(g, x, y, 0.16, 0.12); g.fillStyle = ink('#c23b2e'); D.ell(g, 3.4, 1.96, 0.28, 0.27); D.ell(g, 3.9, 1.94, 0.26, 0.25); });
  item('snowfl', 1.2, 1.2, (g, ink) => { g.fillStyle = ink('#dfeaf2'); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; limb(g, 0, 0.6, Math.cos(a) * 0.26, 0.6 + Math.sin(a) * 0.26, Math.cos(a) * 0.54, 0.6 + Math.sin(a) * 0.54, 0.14, 0.1); limb(g, Math.cos(a) * 0.3, 0.6 + Math.sin(a) * 0.3, Math.cos(a + 0.4) * 0.4, 0.6 + Math.sin(a + 0.4) * 0.4, Math.cos(a + 0.5) * 0.5, 0.6 + Math.sin(a + 0.5) * 0.5, 0.08, 0.05); } });
  item('garland', 6.4, 3.6, (g, ink) => { g.fillStyle = ink('#8a5f36'); for (const x of [-2.9, 2.7]) D.rect(g, x, 0, 0.2, 3.4, 0.04); for (let i = 0; i < 12; i++) { const x0 = -2.8 + i * 0.467, x1 = x0 + 0.467, y = (x) => 2.5 + 0.09 * x * x; limb(g, x0, y(x0), (x0 + x1) / 2, y((x0 + x1) / 2), x1, y(x1), 0.09, 0.09); } ['#c8432f', '#e8c23a', '#4f7fb6', '#6f9a45', '#e58aa0', '#7f55a0'].forEach((c, i) => { const x = -2.35 + i * 0.94, y = 2.5 + 0.09 * x * x; g.fillStyle = ink(c); D.poly(g, [[x - 0.3, y], [x + 0.3, y], [x, y - 0.66]]); }); });
  item('gift', 1.6, 1.7, (g, ink) => { g.fillStyle = ink('#4f7fb6'); D.rect(g, -0.6, 0, 1.2, 0.96, 0.03); g.fillStyle = ink('#3d679a'); D.rect(g, -0.68, 0.84, 1.36, 0.3, 0.03); g.fillStyle = ink('#f0c83e'); D.rect(g, -0.12, 0, 0.24, 1.14, 0.01); curve(g, [[0, 1.1], [-0.5, 1.5], [-0.5, 1.1]]); curve(g, [[0, 1.1], [0.5, 1.5], [0.5, 1.1]]); });
  item('flagGoal', 3.0, 3.4, (g, ink) => { g.fillStyle = ink('#8a5f36'); D.rect(g, -0.1, 0, 0.2, 3.2, 0.04); g.fillStyle = ink('#c8432f'); curve(g, [[0.08, 3.1, 1], [0.7, 3.0], [1.3, 3.06, 1], [1.1, 2.6, 1], [1.3, 2.14, 1], [0.7, 2.06], [0.08, 2.16, 1]]); });
  item('eyeball', 2.2, 3.2, (g, ink) => { g.fillStyle = ink('#c97f7a'); D.rect(g, -0.14, 0, 0.28, 1.6, 0.05); g.fillStyle = ink('#e8a7a0'); D.rect(g, -0.8, 1.4, 1.6, 1.4, 0.2); g.fillStyle = ink('#fff6ea'); D.ell(g, 0, 2.1, 0.56, 0.48); g.fillStyle = ink('#5f86a8', 'print'); D.ell(g, 0, 2.1, 0.28, 0.3); g.fillStyle = ink('#1c1410', 'print'); D.ell(g, 0, 2.1, 0.13, 0.15); });
  item('bed', 4.2, 2.6, (g, ink) => { g.fillStyle = ink('#8a5f36'); D.rect(g, -1.9, 0, 0.26, 2.2, 0.05); D.rect(g, 1.7, 0, 0.24, 1.3, 0.05); D.rect(g, -1.7, 0.4, 3.5, 0.4, 0.04); g.fillStyle = ink('#f3ead8'); curve(g, [[-1.62, 0.8, 1], [-1.6, 1.4], [-0.9, 1.46], [-0.7, 0.8, 1]]); g.fillStyle = ink('#c98a7a'); curve(g, [[-0.9, 0.7, 1], [-0.7, 1.4], [0.3, 1.6], [1.4, 1.34], [1.7, 0.7, 1]]); g.fillStyle = ink('#efe8dc'); D.ell(g, -1.1, 1.66, 0.42, 0.38); g.fillStyle = ink('#d8d2c6'); D.ell(g, -1.36, 1.86, 0.32, 0.26); g.fillStyle = ink('#8a8078', 'print'); limb(g, -1.12, 1.66, -1.02, 1.6, -0.92, 1.66, 0.04, 0.04); limb(g, -1.0, 1.44, -0.94, 1.42, -0.88, 1.46, 0.03, 0.03); g.fillStyle = ink('#e8c23a', 'print'); for (const [x, y] of [[-0.3, 1.1], [0.3, 1.3], [0.8, 1.06], [1.2, 1.2]]) D.ell(g, x, y, 0.1, 0.1); });
  return K;
}
export const PAPER_COL = { oak: '#c8432f', farm: '#e3883a', frog: '#e8c23a', gob: '#6f9a45', tale: '#4f7fb6', rock: '#33427a', mine: '#7f55a0', crane: '#e58aa0', giant: '#8a5a34', mam: '#c9ccd6' };
