#!/usr/bin/env node
// 📸 그래픽 LEVEL 스크린샷 (1213v)
//
//   node screenshot.mjs 0          → level-0.png
//   node screenshot.mjs 0 3 9      → level-0.png · level-3.png · level-9.png (모두 같은 순간)
//
// 창을 띄우지 않는 크로미움으로 게임을 열고, 짧은 플레이(앞으로 걷기 → 옆으로 걷기 → 멈춤)를 재생한 뒤
// 정해진 순간에 멈춰서 원하는 LEVEL 로 게임 캔버스를 PNG 로 저장해요.
// 같은 순간은 언제나 같은 그림이 나오도록:
//   - Math.random · crypto 는 시드를 고정해요
//   - 시간(requestAnimationFrame · performance.now · Date · setTimeout/setInterval)은 한 번에 1/60초씩만 흘러요
//   - 날짜는 2026-12-30 14:00 (한국 시각)로 고정, 바깥 인터넷 요청은 모두 막아요 (로그인 서버 포함)
//   - 그림 · 글꼴을 불러오는 중이면 다 받을 때까지 시간을 멈추고 기다려요
// 이 고정은 스크린샷을 찍을 때만 켜져요. 평소 게임 속도 · 조작은 그대로예요.
//
// 옵션: --dir <게임 폴더> (기본: 이 파일이 있는 폴더) · --out <파일 앞글자> (기본 level-)
//       --size 1280x720 · --scale 1 · --seed 20261230 · --native (게임이 스스로 그린 마지막 프레임도 <앞글자>native.png 로)
// 글꼴: SHOT_FONTS=<폴더> (또는 이 파일 옆 .shot-fonts 폴더)가 있으면 그 google.css 와 node_modules/@fontsource 글꼴을 써요(없으면 기본 글꼴).
// 필요한 것: Node.js 18 이상 · playwright (npm i -D playwright && npx playwright install chromium)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch { console.error('playwright 가 없어요: npm i -D playwright && npx playwright install chromium'); process.exit(2); }

// ---------- 인자 ----------
const argv = process.argv.slice(2);
const opt = { dir: path.dirname(fileURLToPath(import.meta.url)), out: 'level-', size: '1280x720', scale: 1, seed: 20261230, native: false };
const levels = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--dir') opt.dir = path.resolve(argv[++i]);
  else if (a === '--out') opt.out = argv[++i];
  else if (a === '--size') opt.size = argv[++i];
  else if (a === '--scale') opt.scale = +argv[++i];
  else if (a === '--seed') opt.seed = +argv[++i];
  else if (a === '--native') opt.native = true;
  else if (/^[0-9]$/.test(a)) levels.push(+a);
  else { console.error(`모르는 인자: ${a}  (예: node screenshot.mjs 0 3)`); process.exit(2); }
}
if (!levels.length) levels.push(0);
const [W, H] = opt.size.split('x').map(Number);
const EPOCH = Date.parse('2026-12-30T14:00:00+09:00');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const FONTS = process.env.SHOT_FONTS || (fs.existsSync(path.join(HERE, '.shot-fonts', 'google.css')) ? path.join(HERE, '.shot-fonts') : '');

// ---------- 게임 폴더를 여는 작은 웹 서버 ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.glb': 'model/gltf-binary', '.txt': 'text/plain; charset=utf-8' };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const p = path.join(opt.dir, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  if (!p.startsWith(opt.dir) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(p).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const PORT = server.address().port;

// ---------- 페이지 안에서: 시드 고정 · 1/60초 시계 · 불러오는 중인 것 세기 ----------
function pageInit({ seed, epoch }) {
  let a = seed >>> 0;
  const rnd = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  Math.random = rnd;
  if (window.crypto) {
    crypto.getRandomValues = arr => { const b = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength); for (let i = 0; i < b.length; i++) b[i] = (rnd() * 256) | 0; return arr; };
    crypto.randomUUID = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = (rnd() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16); });
  }
  const STEP = 1000 / 60;
  let vt = 1000; const t0 = vt;
  const now = () => epoch + (vt - t0);
  performance.now = () => vt;
  const RealDate = Date;
  function FakeDate(...args) { if (!new.target) return new RealDate(now()).toString(); return args.length ? new RealDate(...args) : new RealDate(now()); }
  FakeDate.prototype = RealDate.prototype; FakeDate.now = now; FakeDate.parse = RealDate.parse; FakeDate.UTC = RealDate.UTC;
  window.Date = FakeDate;
  let seq = 1; const timers = new Map();
  const add = (fn, ms, args, every) => { const id = seq++; timers.set(id, { due: vt + Math.max(0, +ms || 0), fn, args, every, order: id }); return id; };
  window.setTimeout = (fn, ms, ...args) => add(fn, ms, args, 0);
  window.setInterval = (fn, ms, ...args) => add(fn, Math.max(1, +ms || 0), args, Math.max(1, +ms || 0));
  window.clearTimeout = window.clearInterval = id => { timers.delete(id); };
  let rafSeq = 1, raf = new Map();
  window.requestAnimationFrame = cb => { const id = rafSeq++; raf.set(id, cb); return id; };
  window.cancelAnimationFrame = id => { raf.delete(id); };
  const run = limit => {
    for (let guard = 0; guard < 20000; guard++) {
      let best = null, bid = 0;
      for (const [id, t] of timers) if (t.due <= limit && (!best || t.due < best.due || (t.due === best.due && t.order < best.order))) { best = t; bid = id; }
      if (!best) return;
      if (best.every) { best.due += best.every; best.order = seq++; } else timers.delete(bid);
      try { typeof best.fn === 'function' ? best.fn(...best.args) : (0, eval)(String(best.fn)); } catch (e) { console.error(e); }
    }
  };
  // 불러오는 중인 그림 · 비트맵 · 글꼴 세기 (다 받을 때까지 시간을 안 흘려요)
  let pend = 0; const busy = new WeakSet();
  const d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', { configurable: true, enumerable: d.enumerable, get: d.get, set(v) {
    if (!busy.has(this)) { busy.add(this); pend++; const done = () => { if (busy.delete(this)) pend--; this.removeEventListener('load', done); this.removeEventListener('error', done); }; this.addEventListener('load', done); this.addEventListener('error', done); }
    d.set.call(this, v);
  } });
  if (window.createImageBitmap) { const cib = window.createImageBitmap.bind(window); window.createImageBitmap = (...x) => { pend++; return cib(...x).finally(() => { pend--; }); }; }
  window.__shot = {
    step(n = 1) { for (let i = 0; i < n; i++) { vt += STEP; run(vt); const q = raf; raf = new Map(); for (const cb of q.values()) { try { cb(vt); } catch (e) { console.error(e); } } } return vt; },
    busy() { return pend + (document.fonts && document.fonts.status === 'loading' ? 1 : 0); },
    get now() { return vt; }
  };
}

// ---------- 브라우저 ----------
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--force-color-profile=srgb', '--font-render-hinting=none', '--disable-lcd-text'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: opt.scale, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
let inflight = 0, lastNet = Date.now();
await ctx.route('**/*', r => {
  const u = new URL(r.request().url());
  if (u.hostname === '127.0.0.1') return r.continue();
  if (FONTS && u.hostname === 'fonts.googleapis.com') return r.fulfill({ path: path.join(FONTS, 'google.css'), contentType: 'text/css', headers: { 'access-control-allow-origin': '*' } });
  if (FONTS && u.hostname === 'fonts.gstatic.com' && u.pathname.startsWith('/__local/')) {
    const [pkg, file] = u.pathname.slice(9).split('/');
    const f = path.join(FONTS, 'node_modules/@fontsource', pkg, 'files', file);
    if (fs.existsSync(f)) return r.fulfill({ path: f, contentType: 'font/woff2', headers: { 'access-control-allow-origin': '*' } });
  }
  return r.abort();   // 바깥 인터넷(로그인 서버 등)은 막아요
});
await ctx.addInitScript(pageInit, { seed: opt.seed, epoch: EPOCH });
const page = await ctx.newPage();
page.setDefaultTimeout(600000);
const errors = [];
page.on('pageerror', e => errors.push(String(e.message || e).slice(0, 300)));
page.on('request', () => { inflight++; lastNet = Date.now(); });
const netDone = () => { inflight = Math.max(0, inflight - 1); lastNet = Date.now(); };
page.on('requestfinished', netDone); page.on('requestfailed', netDone);
const sleep = ms => new Promise(r => setTimeout(r, ms));
// 네트워크와 그림 · 글꼴 불러오기가 모두 끝날 때까지 (시간은 멈춘 채로) 기다려요
let slowWarned = false;
async function settle() {
  const start = Date.now();
  for (let quiet = 0; quiet < 2;) {
    const busy = await page.evaluate(() => window.__shot ? window.__shot.busy() : 1);
    if (inflight === 0 && busy === 0 && Date.now() - lastNet >= 15) quiet++; else quiet = 0;
    if (Date.now() - start > 30000) {   // 끝나지 않는 불러오기가 있으면 멈추지 않도록 (이때는 같은 그림이 보장되지 않아요)
      if (!slowWarned) { slowWarned = true; console.warn(`⚠️ 불러오기가 30초 넘게 안 끝나서 그냥 진행해요 (요청 ${inflight} · 그림 ${busy})`); }
      return;
    }
    if (quiet < 2) await sleep(quiet ? 5 : 10);
  }
}
async function step(n = 1) { for (let i = 0; i < n; i++) { await settle(); await page.evaluate(() => window.__shot.step(1)); } }

const t0 = Date.now();
await page.goto(`http://127.0.0.1:${PORT}/index.html?autostart`, { waitUntil: 'load', timeout: 180000 });
// 게임 준비: 메인 렌더러가 첫 그림을 그릴 때까지 1/60초씩 (불러오기는 다 기다리면서)
let booted = false;
for (let i = 0; i < 20000 && !booted; i++) {
  await settle();
  booted = await page.evaluate(() => { const a = window.__app; return !!(a && a.renderer && a.scene && a.camera && a.renderer.info.render.frame > 0); });
  if (!booted) await page.evaluate(() => window.__shot.step(1));
}
if (!booted) { console.error('게임이 준비되지 않았어요'); await browser.close(); server.close(); process.exit(1); }
const startPos = await page.evaluate(() => { const p = window.__app.player; return p ? [+p.position.x.toFixed(3), +p.position.z.toFixed(3)] : null; });

// ---------- 짧은 플레이 (조작은 게임 그대로: W 앞으로 · D 옆으로) ----------
await step(45);                                  // 0.75초 서 있기
await page.keyboard.down('KeyW'); await step(60); // 1초 앞으로
await page.keyboard.down('KeyD'); await step(30); // 0.5초 앞+옆
await page.keyboard.up('KeyD'); await page.keyboard.up('KeyW');
let nativePng = null;
if (opt.native) {
  await step(29);
  await settle();
  nativePng = await page.evaluate(() => { window.__shot.step(1); return window.__app.renderer.domElement.toDataURL('image/png'); });
} else await step(30);                            // 0.5초 멈춤 → 정해진 순간 (시작 뒤 165프레임)
await settle();

// ---------- LEVEL 별로 같은 순간을 다시 그려서 저장 ----------
const saved = [];
for (const L of levels) {
  const url = await page.evaluate(L => {
    const a = window.__app, g = window.__gfx;
    if (L > 0 && !g) throw new Error('이 게임에는 아직 그래픽 LEVEL 스위치가 없어요');
    if (g) { g.setLevel(L); g.frame(a.renderer, a.scene, a.camera); } else a.renderer.render(a.scene, a.camera);
    return a.renderer.domElement.toDataURL('image/png');
  }, L);
  const file = path.resolve(`${opt.out}${L}.png`);
  fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
  saved.push(file);
}
if (nativePng) { const file = path.resolve(`${opt.out}native.png`); fs.writeFileSync(file, Buffer.from(nativePng.split(',')[1], 'base64')); saved.push(file); }
const info = await page.evaluate(() => ({ t: window.__shot.now, gfx: !!window.__gfx, player: window.__app.player ? [+window.__app.player.position.x.toFixed(3), +window.__app.player.position.z.toFixed(3)] : null }));
console.log(`저장: ${saved.map(f => path.basename(f)).join(' · ')}  (${W}x${H}@${opt.scale} · 플레이어 ${JSON.stringify(startPos)} → ${JSON.stringify(info.player)} · ${((Date.now() - t0) / 1000).toFixed(0)}초)`);
if (errors.length) { console.log('페이지 오류:'); for (const e of errors) console.log('  ' + e); }
await browser.close();
server.close();
process.exit(errors.length ? 1 : 0);
