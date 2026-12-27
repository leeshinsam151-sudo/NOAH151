// Paper Orchard's music and sound effects.
// Music: four small scores, composed here and played by WebAudio synth voices (a music box, a wooden flute, a plucked
// lute, pizzicato bass, a soft pad, low strings, a horn, hand drums), scheduled a little ahead of the clock so they
// loop without a seam. Effects: short recordings in sfx/ (made for this game), decoded once the page may play sound.
// One AudioContext, shared with the harness's paper sounds: it exists after the first key or click (browsers ask so).

const SFX_NAMES = ['swing', 'hit', 'boar_alert', 'boar_hurt', 'wolf_alert', 'wolf_hurt', 'chief_roar', 'lunge', 'defeat',
  'fox_alert', 'fox_hurt', 'badger_alert', 'badger_hurt', 'bear_roar', 'bear_hurt', 'pick', 'catch', 'eat', 'hurt', 'page', 'click', 'ambience',
  'carrot_pull', 'hen_cluck', 'munch', 'giant_snore', 'giant_roar', 'giant_stomp', 'giant_groan', 'giant_laugh', 'rock_crash', 'rumble', 'bat_screech', 'bat_hurt', 'thorn_pop',
  'cave_air', 'spider_hiss', 'spider_hurt', 'chest_open', 'crystal_chime', 'witch_cackle', 'witch_hurt', 'potion_smash', 'poof', 'ice_shatter', 'icicle_fall', 'spirit_wail', 'spirit_calm', 'cauldron',
  'goblin_giggle', 'goblin_hurt', 'goblin_boss', 'bush_rustle', 'acorn_bonk', 'eagle_screech', 'eagle_hurt', 'wing_whoosh', 'crane_call', 'chick_peep', 'owl_hoot', 'owl_hurt', 'snow_gust', 'bird_whistle', 'frog_croak', 'toad_croak', 'firefly_twinkle', 'lantern_glow', 'catfish_splash', 'mud_spit', 'catfish_groan', 'bubbles', 'stone_chime', 'stone_buzz', 'goat_bleat', 'pangolin_roll', 'pangolin_bonk', 'pangolin_grunt', 'ground_rumble', 'goat_bell', 'squirrel_chatter', 'jay_squawk', 'beetle_buzz', 'beetle_snap', 'mushroom_boing', 'tree_creak', 'paper_tear', 'worm_squeak', 'worm_gnaw', 'queen_screech', 'scissors_snip', 'scissors_scrape', 'ink_gurgle', 'ink_splat', 'pencil_scribble', 'eraser_rub', 'eraser_groan', 'swallow_chirp', 'child_giggle', 'child_sniffle', 'puppy_bark', 'brass_bell', 'crowd_cheer', 'mirror_chime', 'match_light', 'wind_white',
  'mammoth_trumpet', 'mammoth_groan', 'snow_crunch', 'snowball_thud', 'hare_squeak'];

// ---- notation: "C5:1.5 A4:.5 r:1 | ..." (note or rest : beats; bars only for reading) ---------------------------------
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (n) => { const m = /^([A-G])([#b]?)(-?\d)$/.exec(n); return 12 * (+m[3] + 1) + PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
function line(src, vel = 1) {
  const out = []; let t = 0;
  for (const tok of src.replace(/\|/g, ' ').trim().split(/\s+/)) {
    const [n, d] = tok.split(':'); const dur = +d;
    if (n !== 'r') out.push([t, midi(n), dur, vel]);
    t += dur;
  }
  return out;
}
// chords by bar: "F Dm Bb C" (a bar may hold two: "Bb/C" splits it in half)
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10] };
function chords(src, beats) {
  const out = [];
  src.trim().split(/\s+/).forEach((bar, i) => {
    const parts = bar.split('/');
    parts.forEach((c, k) => {
      const m = /^([A-G][#b]?)(m7|m|7)?$/.exec(c);
      const root = midi(m[1] + '3') % 12, q = QUAL[m[2] || ''];
      out.push({ at: i * beats + k * beats / parts.length, len: beats / parts.length, root, tones: q.map((x) => root + x) });
    });
  });
  return out;
}
const near = (pc, lo) => { let m = lo - ((lo - pc) % 12 + 12) % 12; if (m < lo) m += 12; return m; };   // the pitch class pc at or above lo

// ---- the scores ---------------------------------------------------------------------------------------------------------
// title: a music-box waltz in F, the book still closed
function scoreTitle() {
  const beats = 3, ch = chords('F Dm Bb C F Am Bb/C F Dm Bb F C Bb C F F', beats);
  const mel = line(`C5:2 A4:1 | D5:1.5 C5:.5 A4:1 | Bb4:2 D5:1 | C5:3 | A4:1 C5:1 F5:1 | E5:2 C5:1 | D5:1 Bb4:1 G4:1 | A4:3 |
    F5:2 D5:1 | D5:1.5 C5:.5 Bb4:1 | A4:1 C5:1 A4:1 | G4:3 | Bb4:1 D5:1 F5:1 | E5:1.5 D5:.5 C5:1 | G4:1 Bb4:1 E5:1 | F5:3`, 0.9);
  const ev = mel.map(([t, m, d, v]) => ({ t, inst: 'box', m: m + 12, d, v }));
  for (const c of ch) {
    ev.push({ t: c.at, inst: 'bass', m: near(c.root, 41), d: 1.2, v: 0.55 });
    for (const b of [1, 2]) if (b < c.len + 0.01) c.tones.slice(1, 3).forEach((p) => ev.push({ t: c.at + b, inst: 'harp', m: near(p, 60), d: 0.8, v: 0.28 }));
    ev.push({ t: c.at, inst: 'pad', m: near(c.tones[1], 57), d: c.len, v: 0.18 }, { t: c.at, inst: 'pad', m: near(c.tones[2], 60), d: c.len, v: 0.16 });
  }
  return { bpm: 78, len: 16 * beats, ev };
}
// the orchard: a walking tune in G, a wooden flute over a plucked lute and pizzicato bass, a brush on the off-beats
function scoreField() {
  const beats = 4, ch = chords('G C G D Em C D G C G Am D G Em C/D G', beats);
  const mel = line(`D5:1 B4:.5 G4:.5 B4:1 D5:1 | E5:1.5 D5:.5 C5:1 E5:1 | D5:1 B4:1 G4:1 B4:1 | A4:3 r:1 |
    B4:1 E5:.5 D5:.5 B4:1 G4:1 | C5:1 E5:1 G5:1.5 E5:.5 | F#5:1 E5:.5 D5:.5 C5:1 A4:1 | G4:3 r:1 |
    E5:1 G5:1 E5:1 C5:1 | D5:1.5 B4:.5 G4:2 | C5:1 E5:1 A5:1.5 G5:.5 | F#5:2 D5:2 |
    G5:1 F#5:.5 E5:.5 D5:1 B4:1 | E5:1 D5:1 B4:1 G4:1 | E5:1 C5:1 F#5:1 A4:1 | B4:1 D5:1 G5:2`, 0.8);
  const ev = mel.map(([t, m, d, v]) => ({ t, inst: 'flute', m, d, v }));
  for (const c of ch) {
    const r = near(c.root, 40), f = near(c.tones[2], 45);
    ev.push({ t: c.at, inst: 'pizz', m: r, d: 0.6, v: 0.7 });
    if (c.len > 2) ev.push({ t: c.at + 2, inst: 'pizz', m: f, d: 0.6, v: 0.55 });
    for (let b = 1; b < c.len; b += 2) c.tones.slice(0, 3).forEach((p, k) => ev.push({ t: c.at + b + k * 0.02, inst: 'lute', m: near(p, 55), d: 0.5, v: 0.3 }));
    for (let b = 0.5; b < c.len; b += 1) ev.push({ t: c.at + b, inst: 'brush', d: 0.1, v: b % 2 > 1 ? 0.35 : 0.22 });
  }
  // a second voice on the repeat: the lute answers the flute's long notes
  [[3.5, 'A4'], [7, 'D5'], [15.5, 'F#4'], [31, 'D5'], [47.5, 'A4'], [63, 'G4']].forEach(([t, n]) => ev.push({ t: t * 1, inst: 'lute', m: midi(n), d: 0.5, v: 0.32 }));
  return { bpm: 104, len: 16 * beats, ev };
}
// the chief: D minor, low strings driving eighths, a horn, hand drums
function scoreBattle() {
  const beats = 4, ch = chords('Dm Dm Bb C Dm Dm Gm A', beats);
  const mel = line(`D5:1.5 A4:.5 D5:1 E5:1 | F5:2 E5:1 D5:1 | D5:1.5 Bb4:.5 F4:1 Bb4:1 | C5:2 E5:2 |
    A5:1.5 F5:.5 D5:1 A4:1 | F5:1 E5:1 D5:1 F5:1 | G5:1.5 F5:.5 D5:1 Bb4:1 | C#5:2 E5:1 A5:1`, 0.75);
  const ev = mel.map(([t, m, d, v]) => ({ t, inst: 'horn', m: m - 12, d, v }));
  for (const c of ch) {
    const r = near(c.root, 38), pat = [0, 0, 12, 0, 0, 12, 7, 12];
    for (let k = 0; k < 8; k++) ev.push({ t: c.at + k * 0.5, inst: 'strings', m: r + pat[k], d: 0.42, v: k % 4 === 0 ? 0.75 : 0.5 });
    ev.push({ t: c.at, inst: 'pad', m: near(c.tones[1], 57), d: c.len, v: 0.16 });
    for (const [b, kind, v] of [[0, 'taiko', 1], [1.5, 'taiko', 0.6], [2, 'taiko', 0.85], [1, 'snare', 0.4], [3, 'snare', 0.5], [3.5, 'snare', 0.25]]) ev.push({ t: c.at + b, inst: kind, d: 0.3, v });
  }
  return { bpm: 138, len: 8 * beats, ev };
}
// the crystal mine: A minor, slow and hushed; a harp's broken chords in the dark, a music box answering far off, a
// low pad, now and then a drop of water (a high box note alone)
function scoreCave() {
  const beats = 4, ch = chords('Am Am F E Am Dm E Am', beats);
  const mel = line(`r:2 E5:1 C5:1 | B4:3 r:1 | r:1 A4:1 C5:1 F5:1 | E5:3 r:1 | r:2 C5:1 E5:1 | D5:2 F5:1 E5:1 | B4:2 G#4:1 B4:1 | A4:4`, 0.55);
  const ev = mel.map(([t, m, d, v]) => ({ t, inst: 'box', m, d, v }));
  for (const c of ch) {
    ev.push({ t: c.at, inst: 'bass', m: near(c.root, 33), d: 3, v: 0.5 });
    ev.push({ t: c.at, inst: 'pad', m: near(c.tones[1], 52), d: c.len, v: 0.14 }, { t: c.at, inst: 'pad', m: near(c.tones[2], 55), d: c.len, v: 0.12 });
    c.tones.slice(0, 3).forEach((p, k) => ev.push({ t: c.at + 0.5 + k * 0.5, inst: 'harp', m: near(p, 57), d: 1, v: 0.22 }));
  }
  [[6.5, 'E7'], [17.5, 'A6'], [26, 'C7'], [30.5, 'E7']].forEach(([t, n]) => ev.push({ t, inst: 'box', m: midi(n), d: 0.5, v: 0.18 }));
  return { bpm: 64, len: 8 * beats, ev };
}
// the end: the waltz again, slower, the box alone with the pad (after the orchard is saved)
function scoreEnd() { const s = scoreTitle(); return { ...s, bpm: 70, ev: s.ev.filter((e) => e.inst !== 'harp') }; }

const JINGLES = {   // [beat, note, beats, instrument, velocity], at a fixed tempo
  quest: { bpm: 220, ev: [[0, 'G5', 1, 'box', 0.8], [1, 'B5', 1, 'box', 0.8], [2, 'D6', 1, 'box', 0.8], [3, 'G6', 3, 'box', 0.9], [3, 'G4', 3, 'pad', 0.3], [3, 'D5', 3, 'pad', 0.25]] },
  win: { bpm: 150, ev: [[0, 'C5', 0.5, 'horn', 0.8], [0.5, 'E5', 0.5, 'horn', 0.8], [1, 'G5', 0.5, 'horn', 0.85], [1.5, 'C6', 2.5, 'horn', 0.9], [1.5, 'C6', 2, 'box', 0.7], [1.5, 'G5', 2, 'box', 0.5], [1.5, 'C3', 2.5, 'pizz', 0.8], [1.5, 'E4', 2.5, 'pad', 0.3], [1.5, 'G4', 2.5, 'pad', 0.3], [0, 'C3', 0.3, 'taiko', 0.7], [1.5, 'C3', 0.3, 'taiko', 0.9]] },
  faint: { bpm: 90, ev: [[0, 'E5', 1, 'box', 0.7], [1, 'D5', 1, 'box', 0.6], [2, 'C5', 1, 'box', 0.55], [3, 'G4', 2.5, 'box', 0.5], [3, 'C3', 2.5, 'pad', 0.3], [3, 'Eb4', 2.5, 'pad', 0.25]] },
  chime: { bpm: 300, ev: [[0, 'E6', 1, 'box', 0.45], [1, 'B6', 2, 'box', 0.4]] },
  wake: { bpm: 120, ev: [[0, 'D3', 0.3, 'taiko', 1], [0.75, 'D3', 0.3, 'taiko', 0.8], [1, 'D3', 2, 'strings', 0.8], [1, 'A3', 2, 'strings', 0.7], [1, 'F4', 2, 'horn', 0.6]] },
};

export function createAudio(H) {
  let ctx = null, out = null, musicBus = null, sfxBus = null, ambBus = null, verb = null;
  const raw = new Map(), bufs = new Map();
  let music = { on: true, vol: 0.8, muted: false, duck: 1 };
  // fetch the recordings now; decode them once there is a context
  for (const n of SFX_NAMES) fetch(`./sfx/${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => { if (b) { raw.set(n, b); if (ctx) decode(n); } }).catch(() => {});
  function decode(n) {
    const b = raw.get(n); if (!b || bufs.has(n)) return; raw.delete(n); bufs.set(n, null);
    ctx.decodeAudioData(b).then((d) => { bufs.set(n, d); if (n === 'ambience' || n === 'cave_air') ambience(); }).catch(() => bufs.delete(n));
  }
  function impulse(sec = 2.2) {
    const len = Math.floor(ctx.sampleRate * sec), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
    return ir;
  }
  function boot() {
    if (ctx) return true;
    const c = H.sound?.unlock?.(); if (!c) return false;
    ctx = c;
    out = ctx.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 3; out.attack.value = 0.005; out.release.value = 0.2;
    const master = ctx.createGain(); master.gain.value = 1; out.connect(master); master.connect(ctx.destination);
    verb = ctx.createConvolver(); verb.buffer = impulse(); const vg = ctx.createGain(); vg.gain.value = 0.32; verb.connect(vg); vg.connect(out);
    musicBus = ctx.createGain(); sfxBus = ctx.createGain(); ambBus = ctx.createGain();
    for (const b of [musicBus, sfxBus, ambBus]) b.connect(out);
    musicBus.connect(verb);
    levels(true);
    for (const n of [...raw.keys()]) decode(n);
    return true;
  }
  function levels(now = false) {
    if (!ctx) return;
    const m = music.muted ? 0 : music.vol, t = ctx.currentTime, k = now ? 0.01 : 0.25;
    musicBus.gain.setTargetAtTime(music.on ? m * 0.5 * music.duck : 0, t, k);
    sfxBus.gain.setTargetAtTime(m * 0.9, t, 0.02);
    ambBus.gain.setTargetAtTime(m * (amb.on ? 0.2 : 0), t, 0.6);
  }

  // ---- the synth voices ----------------------------------------------------------------------------------------------
  let noiseBuf = null;
  const noise = () => { if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return noiseBuf; };
  // an envelope: a quick rise, an exponential fall, and a fast close just before the source stops (a source cut while
  // its gain is open pops; reading g.gain.value here would give the default 1, not the level then)
  function env(t, a, peak, decay, end, bus) {
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setTargetAtTime(0.0001, t + a, decay); g.gain.setTargetAtTime(0, Math.max(t + a, end - 0.04), 0.008); g.connect(bus); return g;
  }
  function osc(type, f, t, end, to, detune = 0) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune; o.connect(to); o.start(t); o.stop(end); return o; }
  const voice = {
    box(t, m, d, v, bus) {   // a music box: a bright tine with a struck overtone, ringing out
      const f = hz(m), end = t + 2.4, g = env(t, 0.004, 0.4 * v, 0.55, end, bus);
      osc('sine', f, t, end, g); const h = env(t, 0.002, 0.13 * v, 0.08, end, bus); osc('sine', f * 4.02, t, end, h); osc('triangle', f * 2, t, end, env(t, 0.003, 0.03 * v, 0.25, end, bus));
    },
    harp(t, m, d, v, bus) { const f = hz(m), end = t + 1.6, g = env(t, 0.005, 0.24 * v, 0.35, end, bus); osc('triangle', f, t, end, g); osc('sine', f * 2, t, end, env(t, 0.003, 0.04 * v, 0.12, end, bus)); },
    lute(t, m, d, v, bus) {   // a plucked string: a bright saw closing through a low-pass
      const f = hz(m), end = t + 1.0, lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 2;
      lp.frequency.setValueAtTime(f * 8, t); lp.frequency.setTargetAtTime(f * 1.5, t, 0.08);
      const g = env(t, 0.003, 0.14 * v, 0.22, end, bus); lp.connect(g); osc('sawtooth', f, t, end, lp); osc('triangle', f, t, end, lp, 6);
    },
    pizz(t, m, d, v, bus) { const f = hz(m), end = t + 0.9, lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; const g = env(t, 0.004, 0.32 * v, 0.16, end, bus); lp.connect(g); osc('triangle', f, t, end, lp); osc('sine', f, t, end, g); },
    bass(t, m, d, v, bus) { const f = hz(m), end = t + d * 1.4 + 0.5, g = env(t, 0.01, 0.22 * v, 0.5, end, bus); osc('sine', f, t, end, g); osc('triangle', f, t, end, env(t, 0.01, 0.06 * v, 0.2, end, bus)); },
    pad(t, m, d, v, bus, spb) {   // a soft bowed pad under the harmony, swelling in
      const f = hz(m), len = d * spb, end = t + len + 0.8, lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09 * v, t + Math.min(0.6, len * 0.4)); g.gain.setValueAtTime(0.09 * v, t + len); g.gain.linearRampToValueAtTime(0.0001, end);
      lp.connect(g); g.connect(bus); osc('sawtooth', f, t, end, lp, -7); osc('sawtooth', f, t, end, lp, 7);
    },
    flute(t, m, d, v, bus, spb) {   // a wooden flute: a sine with breath and a late vibrato
      const f = hz(m), len = Math.max(0.12, d * spb * 0.92), end = t + len + 0.25;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.2 * v, t + 0.05); g.gain.setValueAtTime(0.17 * v, t + len); g.gain.linearRampToValueAtTime(0.0001, end); g.connect(bus);
      const o = osc('sine', f, t, end, g), o2 = osc('triangle', f * 2, t, end, env(t, 0.05, 0.02 * v, 0.3, end, bus));
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(len > 0.5 ? f * 0.006 : 0, t + Math.min(len, 0.5));
      lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(end); void o2;
      const n = ctx.createBufferSource(); n.buffer = noise(); const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 1.5;
      n.connect(bp); bp.connect(env(t, 0.02, 0.025 * v, 0.06, end, bus)); n.start(t); n.stop(end);
    },
    strings(t, m, d, v, bus, spb) { const f = hz(m), len = d * spb, end = t + len + 0.15, lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 750; lp.Q.value = 1; const g = env(t, 0.012, 0.12 * v, len * 0.6, end, bus); lp.connect(g); osc('sawtooth', f, t, end, lp, -5); osc('sawtooth', f, t, end, lp, 5); },
    horn(t, m, d, v, bus, spb) {
      const f = hz(m), len = Math.max(0.15, d * spb * 0.95), end = t + len + 0.2, lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.8;
      lp.frequency.setValueAtTime(400, t); lp.frequency.linearRampToValueAtTime(2200, t + 0.08); lp.frequency.setTargetAtTime(1300, t + 0.1, 0.2);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.15 * v, t + 0.04); g.gain.setValueAtTime(0.13 * v, t + len); g.gain.linearRampToValueAtTime(0.0001, end);
      lp.connect(g); g.connect(bus); osc('sawtooth', f, t, end, lp); osc('square', f, t, end, lp, 4);
    },
    taiko(t, m, d, v, bus) { const end = t + 0.7, g = env(t, 0.002, 0.55 * v, 0.14, end, bus), o = osc('sine', 110, t, end, g); o.frequency.exponentialRampToValueAtTime(48, t + 0.25); const n = ctx.createBufferSource(); n.buffer = noise(); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; n.connect(lp); lp.connect(env(t, 0.001, 0.25 * v, 0.04, end, bus)); n.start(t); n.stop(end); },
    snare(t, m, d, v, bus) { const end = t + 0.3, n = ctx.createBufferSource(); n.buffer = noise(); const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 0.7; n.connect(bp); bp.connect(env(t, 0.001, 0.2 * v, 0.05, end, bus)); n.start(t); n.stop(end); },
    brush(t, m, d, v, bus) { const end = t + 0.15, n = ctx.createBufferSource(); n.buffer = noise(); const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 4200; bp.Q.value = 0.9; n.connect(bp); bp.connect(env(t, 0.01, 0.05 * v, 0.03, end, bus)); n.start(t); n.stop(end); },   // a soft shaker, not a hiss
  };

  // ---- the music player: a lookahead scheduler, crossfading between scores -------------------------------------------------
  const SCORES = { title: scoreTitle(), field: scoreField(), battle: scoreBattle(), cave: scoreCave(), end: scoreEnd() };
  let cur = null, want = null, timer = 0;
  function startScore(name) {
    const s = SCORES[name]; if (!s) return;
    const bus = ctx.createGain(); bus.gain.setValueAtTime(0.0001, ctx.currentTime); bus.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.2); bus.connect(musicBus);
    const ev = [...s.ev].sort((a, b) => a.t - b.t);
    cur = { name, s, ev, bus, spb: 60 / s.bpm, t0: ctx.currentTime + 0.1, i: 0, loop: 0 };
  }
  function stopScore(fade = 1.2) {
    if (!cur) return; const b = cur.bus, t = ctx.currentTime; b.gain.cancelScheduledValues(t); b.gain.setValueAtTime(b.gain.value, t); b.gain.linearRampToValueAtTime(0.0001, t + fade);
    setTimeout(() => b.disconnect(), fade * 1000 + 3000); cur = null;
  }
  function tick() {
    if (!ctx || ctx.state !== 'running') return;
    if (want !== (cur?.name ?? null)) { stopScore(); if (want) startScore(want); }
    if (!cur) return;
    const now = ctx.currentTime, ahead = now + 0.6, c = cur;
    for (;;) {
      if (c.i >= c.ev.length) { c.i = 0; c.loop++; }
      const e = c.ev[c.i], at = c.t0 + (c.loop * c.s.len + e.t) * c.spb;
      if (at < now - 0.03) { c.t0 += now + 0.05 - at; continue; }   // the page stalled (a hidden tab, a long frame): the tune waits, it never skips
      if (at > ahead) break;
      voice[e.inst](at, e.m, e.d, e.v, c.bus, c.spb);
      c.i++;
    }
  }
  timer = setInterval(tick, 80);

  function jingle(name, duck = true) {
    if (!boot()) return; const j = JINGLES[name]; if (!j) return;
    const spb = 60 / j.bpm, t0 = ctx.currentTime + 0.03, bus = ctx.createGain(); bus.gain.value = 1.25; bus.connect(musicBus);
    let last = 0;
    for (const [b, n, d, inst, v] of j.ev) { voice[inst](t0 + b * spb, midi(n), d, v, bus, spb); last = Math.max(last, (b + d) * spb); }
    if (duck && cur) { const g = cur.bus.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0.25, t + 0.1); g.setValueAtTime(0.25, t + last); g.linearRampToValueAtTime(1, t + last + 1.2); }
    setTimeout(() => bus.disconnect(), (last + 3) * 1000);
  }

  // ---- effects ---------------------------------------------------------------------------------------------------------
  function sfx(name, { vol = 1, rate = 1, pan = 0, jitter = 0.06 } = {}) {
    if (!boot() || ctx.state !== 'running' || music.muted) return;
    const b = bufs.get(name); if (!b) return;
    const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * jitter);
    const g = ctx.createGain(); g.gain.value = vol; const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan));
    s.connect(g); g.connect(p); p.connect(sfxBus); s.start();
  }
  // talk: a few soft pips in a pentatonic, pitched by who speaks
  function blips(n = 4, base = 72) {
    if (!boot() || ctx.state !== 'running' || music.muted) return;
    const PENT = [0, 2, 4, 7, 9];
    for (let i = 0; i < n; i++) {
      const t = ctx.currentTime + 0.02 + i * 0.075, m = base + PENT[Math.floor(Math.random() * 5)], f = hz(m);
      const g = env(t, 0.004, 0.07, 0.025, t + 0.12, sfxBus), o = osc('triangle', f, t, t + 0.12, g); o.frequency.linearRampToValueAtTime(f * 1.06, t + 0.05);
    }
  }
  // the air under everything while she is out: the orchard's, or the mine's (each loop on its own gain, crossfaded)
  const AMB = { field: 'ambience', cave: 'cave_air' };
  const amb = { on: false, kind: 'field', src: {}, gain: {}, dirty: true };
  function ambience() {
    if (!ctx) return;
    for (const [kind, name] of Object.entries(AMB)) {
      if (amb.src[kind] || !bufs.get(name)) continue;
      const g = ctx.createGain(); g.gain.value = kind === amb.kind ? 1 : 0; g.connect(ambBus);
      const s = ctx.createBufferSource(); s.buffer = bufs.get(name); s.loop = true; s.connect(g); s.start(); amb.src[kind] = s; amb.gain[kind] = g;
    }
  }

  return {
    boot,
    music(name) { want = name; boot(); },
    get track() { return want; },
    jingle, sfx, blips,
    setAmbience(on, kind = 'field') {
      if (on !== amb.on || kind !== amb.kind) amb.dirty = true; amb.on = on; amb.kind = kind;
      if (!boot()) return; ambience(); if (!amb.dirty) return; amb.dirty = false; levels();
      for (const [k, g] of Object.entries(amb.gain)) g.gain.setTargetAtTime(k === kind ? (k === 'cave' ? 2.2 : 1) : 0, ctx.currentTime, 0.7);
    },
    set({ on = music.on, vol = music.vol, muted = music.muted } = {}) { Object.assign(music, { on, vol, muted }); levels(); },
    duck(k) { music.duck = k; levels(); },
    stop() { clearInterval(timer); },
    get output() { return out; },   // the mix before the speakers (a test can record it)
    get ctx() { return ctx; },
  };
}
