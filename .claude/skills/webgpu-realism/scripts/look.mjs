#!/usr/bin/env node
/**
 * 화면을 찍고 숫자로 잰다.
 *   node look.mjs shoot <html|url> <출력폴더> [--size 900x1100] [--wait 90] [--q "yaw=0" --q "yaw=60&h=120" …]
 *   node look.mjs measure <이미지> [기준 이미지]     밝기 분포, 질감 세기, 기준과의 색 차이(ΔE00)
 * shoot은 페이지가 <html data-ready="1">을 달 때까지 기다리고(실패는 "error"), window.capture()가 있으면 그것으로 찍는다. 그래픽카드가 없으면 소프트웨어로 그린다(느림, 속도 측정에는 쓰지 말 것).
 */
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join, extname } from 'node:path';
import { pathToFileURL } from 'node:url';
const req = createRequire(import.meta.url), A = process.argv.slice(2), cmd = A.shift();
let pw; try { pw = req('playwright'); } catch { try { pw = createRequire(join(process.cwd(), 'x.js'))('playwright'); } catch { console.error('playwright가 필요합니다: npm i -D playwright'); process.exit(2); } }
const opt = (k, d) => { const i = A.indexOf(k); return i < 0 ? d : A.splice(i, 2)[1]; }, all = (k) => { const o = []; let v; while ((v = opt(k)) !== undefined) o.push(v); return o; };
const open = (args = []) => pw.chromium.launch({ args });

if (cmd === 'shoot') {
  const [w, h] = opt('--size', '900x1100').split('x').map(Number), wait = Number(opt('--wait', 90)) * 1000, qs = all('--q'), [page, out] = A; if (!page || !out) { console.error('사용법: shoot <html|url> <출력폴더>'); process.exit(2); }
  mkdirSync(out, { recursive: true }); const base = /^https?:/.test(page) ? page : pathToFileURL(resolve(page)).href; let bad = 0;
  const soft = process.platform === 'linux' && !existsSync('/dev/dri'); /* 이 조합이 아니면 GPU 없는 리눅스에서 "Instance reference no longer exists"로 끊긴다 */
  const b = await open(['--enable-unsafe-webgpu', ...(soft ? ['--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=vulkan', '--use-webgpu-adapter=swiftshader', '--ignore-gpu-blocklist'] : [])]); if (soft) console.log('그래픽카드 없음: 소프트웨어로 그립니다');
  for (const [i, q] of (qs.length ? qs : ['']).entries()) {
    const p = await b.newPage({ viewport: { width: w, height: h } }), err = []; p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => m.type() === 'error' && err.push(m.text()));
    const f = join(out, `${String(i + 1).padStart(2, '0')}-${(q || 'default').replace(/[^\w.=-]+/g, '_')}.png`), u = new URL(base); for (const [k, v] of new URLSearchParams(`still=1&${q}`)) u.searchParams.set(k, v);
    try { await p.goto(u.href); await p.waitForFunction(() => document.documentElement.dataset.ready, null, { timeout: wait }); if (await p.evaluate(() => document.documentElement.dataset.ready === 'error')) throw new Error('페이지가 준비에 실패함');
      if (await p.evaluate(() => typeof window.capture === 'function')) writeFileSync(f, Buffer.from((await p.evaluate(() => window.capture())).split(',')[1], 'base64')); else await p.screenshot({ path: f, timeout: wait }); console.log('찍음', f); } catch (e) { bad++; console.log('실패', q, e.message.split('\n')[0]); }
    if (err.length) { bad++; console.log('  페이지 오류:', err.slice(0, 3).join(' | ').slice(0, 900)); } await p.close();
  }
  await b.close(); process.exit(bad ? 1 : 0);
} else if (cmd === 'measure') {
  if (!A[0]) { console.error('사용법: measure <이미지> [기준]'); process.exit(2); }
  const uri = (f) => `data:image/${extname(f).slice(1).replace('jpg', 'jpeg')};base64,${readFileSync(f).toString('base64')}`, b = await open(), p = await b.newPage();
  const r = await p.evaluate(async (src) => {
    const load = async (s) => { const i = new Image(); i.src = s; await i.decode(); return i; }, I = await Promise.all(src.map(load)), w = Math.min(...I.map((i) => i.width), 1000), h = Math.round(w * I[0].height / I[0].width);
    const L = (i) => { const c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; /* 비율이 다르면 가운데를 맞춰 자른다 */ const k = Math.max(w / i.width, h / i.height); g.drawImage(i, (w - i.width * k) / 2, (h - i.height * k) / 2, i.width * k, i.height * k);
      const d = g.getImageData(0, 0, w, h).data, o = new Float32Array(3 * w * h), lin = Float32Array.from({ length: 256 }, (_, v) => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), f = (t) => t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116;
      for (let n = 0; n < w * h; n++) { const R = lin[d[4 * n]], G = lin[d[4 * n + 1]], B = lin[d[4 * n + 2]], x = f((.4124564 * R + .3575761 * G + .1804375 * B) / .95047), y = f(.2126729 * R + .7151522 * G + .072175 * B), z = f((.0193339 * R + .119192 * G + .9503041 * B) / 1.08883); o.set([116 * y - 16, 500 * (x - y), 200 * (y - z)], 3 * n); } return o; };
    const de = (p, q) => { const D = Math.PI / 180, C = (Math.hypot(p[1], p[2]) + Math.hypot(q[1], q[2])) / 2, G = .5 * (1 - Math.sqrt(C ** 7 / (C ** 7 + 25 ** 7))), a1 = p[1] * (1 + G), a2 = q[1] * (1 + G), C1 = Math.hypot(a1, p[2]), C2 = Math.hypot(a2, q[2]), hh = (b, a) => a || b ? (Math.atan2(b, a) / D + 360) % 360 : 0, h1 = hh(p[2], a1), h2 = hh(q[2], a2); let dh = C1 * C2 ? h2 - h1 : 0; if (dh > 180) dh -= 360; if (dh < -180) dh += 360;
      const dL = q[0] - p[0], dC = C2 - C1, dH = 2 * Math.sqrt(C1 * C2) * Math.sin(dh * D / 2), Lm = (p[0] + q[0]) / 2, Cm = (C1 + C2) / 2, hm = !(C1 * C2) ? h1 + h2 : Math.abs(h1 - h2) <= 180 ? (h1 + h2) / 2 : (h1 + h2 + (h1 + h2 < 360 ? 360 : -360)) / 2, T = 1 - .17 * Math.cos((hm - 30) * D) + .24 * Math.cos(2 * hm * D) + .32 * Math.cos((3 * hm + 6) * D) - .2 * Math.cos((4 * hm - 63) * D), Sl = 1 + .015 * (Lm - 50) ** 2 / Math.sqrt(20 + (Lm - 50) ** 2), Sc = 1 + .045 * Cm, Sh = 1 + .015 * Cm * T, R = -2 * Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7)) * Math.sin(60 * Math.exp(-(((hm - 275) / 25) ** 2)) * D); return Math.sqrt((dL / Sl) ** 2 + (dC / Sc) ** 2 + (dH / Sh) ** 2 + R * dC * dH / (Sc * Sh)); };
    const blur = (s, r) => { let a = s; for (let n = 0; n < 2; n++) for (const v of [0, 1]) { const o = new Float32Array(w * h), N = v ? h : w, M = v ? w : h, at = (i, j) => v ? i * w + j : j * w + i; for (let j = 0; j < M; j++) { let t = 0; for (let i = -r; i <= r; i++) t += a[at(Math.min(N - 1, Math.max(0, i)), j)]; for (let i = 0; i < N; i++) { o[at(i, j)] = t / (2 * r + 1); t += a[at(Math.min(N - 1, i + r + 1), j)] - a[at(Math.max(0, i - r), j)]; } } a = o; } return a; };
    /** 피부로 볼 화소: 붉고 누런 중간 밝기 */ const isSkin = (o, n) => o[3 * n] > 25 && o[3 * n + 1] > 4 && o[3 * n + 2] > 4, one = (o) => { const l = new Float32Array(w * h); for (let n = 0; n < w * h; n++) l[n] = o[3 * n]; const s = Float32Array.from(l).sort(), q = (x) => +s[Math.floor(x * (s.length - 1))].toFixed(1); let m = [0, 0, 0], c = 0; const S = []; for (let n = 0; n < w * h; n++) if (isSkin(o, n)) { c++; S.push(n); for (let k = 0; k < 3; k++) m[k] += o[3 * n + k]; }
      const B = [l, blur(l, 1), blur(l, 3), blur(l, 8)], band = [0, 1, 2].map((k) => +Math.sqrt(S.reduce((t, n) => t + (B[k][n] - B[k + 1][n]) ** 2, 0) / (c || 1)).toFixed(2)); return { L: { p1: q(.01), p50: q(.5), p99: q(.99) }, skinShare: +(c / w / h).toFixed(3), skinLab: m.map((v) => +(v / (c || 1)).toFixed(1)), chromaOverL: +(Math.hypot(m[1], m[2]) / (m[0] || 1)).toFixed(2), band }; };
    const O = I.map(L), out = { boy: [w, h], img: O.map(one) }; if (O[1]) { const N = 6, g = []; let t = 0; for (let j = 0; j < N; j++) { const row = []; for (let i = 0; i < N; i++) { const a = [0, 0, 0], e = [0, 0, 0]; let c = 0; for (let y = Math.floor(j * h / N); y < Math.floor((j + 1) * h / N); y += 2) for (let x = Math.floor(i * w / N); x < Math.floor((i + 1) * w / N); x += 2) { c++; for (let k = 0; k < 3; k++) { a[k] += O[0][3 * (y * w + x) + k]; e[k] += O[1][3 * (y * w + x) + k]; } } const A = a.map((v) => v / c), E = e.map((v) => v / c), d = de(A, E); t += d; row.push({ d, dL: A[0] - E[0] }); } g.push(row); } out.grid = g; out.mean = t / N / N; }
    return out;
  }, A.slice(0, 2).map(uri)); await b.close();
  r.img.forEach((m, i) => console.log(`${i ? '기준' : '결과'}  ${A[i]}\n  L* 어두운 1% ${m.L.p1} · 중앙 ${m.L.p50} · 밝은 1% ${m.L.p99}\n  피부 평균 L*a*b* ${m.skinLab.join(' / ')} (화면의 ${Math.round(100 * m.skinShare)}%) · 채도/밝기 ${m.chromaOverL}\n  질감 세기(가는·중간·굵은) ${m.band.join(' / ')}`));
  if (r.grid) { console.log(`\n칸별 색 차이 ΔE00 (밝기 차 L*, +면 결과가 밝음) · 평균 ${r.mean.toFixed(1)}`); for (const row of r.grid) console.log('  ' + row.map((c) => `${c.d.toFixed(1).padStart(5)}(${(c.dL >= 0 ? '+' : '') + c.dL.toFixed(0)})`.padEnd(12)).join('')); }
} else { console.error('명령: shoot | measure'); process.exit(2); }
