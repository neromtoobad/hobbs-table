// Records one real round of Hobb's Table on Sepolia from the dev server, as screencast frames with timestamps.
// The wallet is the dev-only test hook (window.__zamaTestWallet), given the deployer's Sepolia key from
// contracts/.env; the key never leaves this process and the page only uses it to sign.
// Run: node video/record.mjs   (dev server on :5208)
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const require = createRequire('/Users/mac/Documents/Hacks/graveyard-video/package.json');
const puppeteer = require('puppeteer-core');

const OUT = new URL('./frames-walk/', import.meta.url).pathname;
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
const key = readFileSync(new URL('../contracts/.env', import.meta.url), 'utf8').match(/SEPOLIA_PRIVATE_KEY=(\S+)/)[1];

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: false,
  defaultViewport: { width: 1920, height: 1080, deviceScaleFactor: 1 },
  args: ['--window-size=1920,1160', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', '--disable-infobars',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'],
});
const page = (await browser.pages())[0];
const cdp = await page.createCDPSession();
const frames = []; let t0;
cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
  const t = metadata.timestamp; if (t0 === undefined) t0 = t;
  const name = `f${String(frames.length).padStart(5, '0')}.jpg`;
  writeFileSync(OUT + name, Buffer.from(data, 'base64'));
  frames.push({ name, t: t - t0 });
  cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});
const marks = {};
const now = () => (frames.length ? frames[frames.length - 1].t : 0);
const mark = (k) => { marks[k] = now(); console.log(`${k} @ ${marks[k].toFixed(1)}s`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const text = () => page.evaluate(() => document.body.innerText);
const until = async (re, ms = 300_000) => { const end = Date.now() + ms; while (Date.now() < end) { if (re.test(await text())) return; await sleep(400); } throw new Error(`timeout waiting for ${re}`); };
const key1 = async (k) => { await page.keyboard.press(k); await sleep(900); };

await page.goto('http://localhost:5208/', { waitUntil: 'domcontentloaded' });
await page.bringToFront();
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
await until(/Take your seat/); await sleep(7000);
mark('map');
await sleep(6000);
await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /Take your seat/.test(b.textContent))?.click());
await sleep(3500);
mark('seat');
await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /Ride under/.test(b.textContent))?.click());
await sleep(4000);
for (let i = 0; i < 4; i++) await key1('e');
mark('walk');
// A real walk to Quillon's Library: start 42 m out along the door's line, steer the camera so "forward" points at the
// door (the player walks away from the camera), hold W, and step through the door with E.
const route = await page.evaluate(() => {
  const d = window.__rooms.libDoor(), m = window.__me;
  const ux = (d.out[0] - d.x) / 3.9, uz = (d.out[1] - d.z) / 3.9;
  // A start 24-36 m from the door step with a clear straight line to it (checked against the realm's colliders).
  const C = window.__collide, T = [d.out[0] + ux * 1.2, d.out[1] + uz * 1.2];
  const clear = (x, z) => { const L = Math.hypot(T[0] - x, T[1] - z); for (let s = 0; s <= L - 1.5; s += 0.6) if (!C.free(x + (T[0] - x) * s / L, z + (T[1] - z) * s / L, 0.7)) return false; return true; };
  let best = null;
  for (const r of [36, 32, 28, 24]) {
    for (let k = 0; k < 36 && !best; k++) {
      const a = Math.atan2(ux, uz) + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 36);
      const x = T[0] + Math.sin(a) * r, z = T[1] + Math.cos(a) * r;
      if (clear(x, z)) best = [x, z, r];
    }
    if (best) break;
  }
  const far = best ? best[2] : 0;
  if (best) { m.x = best[0]; m.z = best[1]; }
  m.yaw = Math.atan2(T[0] - m.x, T[1] - m.z); m.camYaw = m.yaw + Math.PI; m.cut = true;
  window.__steerTo = T;
  window.__steer = setInterval(() => { const [tx, tz] = window.__steerTo, dx = tx - m.x, dz = tz - m.z; m.camYaw = Math.atan2(-dx, -dz); }, 30);
  return { door: [d.x, d.z], far };
});
console.log('walk from', route.far, 'm');
await sleep(2500);
await page.keyboard.down('w');
const t0w = Date.now();
while (Date.now() - t0w < 40_000) {
  const left = await page.evaluate(() => { const m = window.__me, [tx, tz] = window.__steerTo; return Math.hypot(tx - m.x, tz - m.z); });
  if (left < 0.6) break;
  await sleep(150);
}
await page.keyboard.up('w');
await page.evaluate(() => clearInterval(window.__steer));
mark('door');
await sleep(600);
await page.keyboard.press('e');
await sleep(3500);
await page.evaluate((k) => window.__zamaTestWallet(k), key);
mark('inside');
await sleep(3000);
mark('end');
await cdp.send('Page.stopScreencast');
await sleep(500);
writeFileSync(new URL('./frames-walk.json', import.meta.url), JSON.stringify({ frames, marks }, null, 1));
await browser.close();
process.exit(0);
mark('button');
await sleep(1500);
await page.evaluate(() => document.querySelector('.sealed-table-btn').click());
await until(/Your five dice/); await sleep(1500);
mark('card');
await sleep(7000);
await page.keyboard.press('e');
mark('roll');
await until(/decrypted for you alone/);
mark('peek');
await sleep(3500);
await page.keyboard.press('w'); await sleep(1200); await page.keyboard.press('s'); await sleep(2500);
mark('bid');
await page.keyboard.press('e');
await until(/Hobb’s cup, revealed/);
mark('reveal');
await until(/Play again/, 90_000);
mark('result');
await sleep(9000);
mark('chain');
const tx = await page.evaluate(() => [...document.querySelectorAll('a')].filter((a) => /Settlement/.test(a.textContent)).map((a) => a.href).pop());
console.log('settle tx', tx);
if (tx) {
  await page.goto(`https://eth-sepolia.blockscout.com/tx/${tx.split('/tx/')[1]}?tab=logs`, { waitUntil: 'networkidle2', timeout: 60_000 }).catch(() => {});
  await sleep(6000);
  await page.mouse.wheel({ deltaY: 500 }); await sleep(5000);
}
mark('others');
await page.goto('http://localhost:5208/', { waitUntil: 'domcontentloaded' });
await until(/Take your seat/); await sleep(3000);
await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /Take your seat/.test(b.textContent))?.click());
await sleep(3000);
await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /Ride under/.test(b.textContent))?.click());
await sleep(3500);
for (let i = 0; i < 4; i++) await key1('e');
for (const h of [0, 2, 4]) {
  await page.evaluate((h) => { window.__rooms.enterRoom(h); }, h);
  await sleep(2500);
  await page.evaluate((h) => window.__games.startGame(h), h);
  await sleep(2500);
  mark(`game${h}`);
  await page.keyboard.press('e');
  await sleep(1500);
  for (let j = 0; j < 8; j++) { await page.keyboard.press(['a', 'd', ' ', 'w'][j % 4]); await sleep(450); }
  await page.evaluate(() => window.__games.quitGame?.());
  await sleep(800);
}
mark('end');
await cdp.send('Page.stopScreencast');
await sleep(500);
writeFileSync(new URL('./frames.json', import.meta.url), JSON.stringify({ frames, marks }, null, 1));
await browser.close();
