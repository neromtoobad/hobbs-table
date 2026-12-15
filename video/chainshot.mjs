// A still of the settlement's decoded Settled event on Blockscout (the contract source is verified there).
import { createRequire } from 'node:module';
const require = createRequire('/Users/mac/Documents/Hacks/graveyard-video/package.json');
const puppeteer = require('puppeteer-core');
const tx = process.argv[2];
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', defaultViewport: { width: 1920, height: 1080 } });
const p = await b.newPage();
await p.goto(`https://eth-sepolia.blockscout.com/tx/${tx}?tab=logs`, { waitUntil: 'networkidle2', timeout: 90_000 }).catch(() => {});
await new Promise((r) => setTimeout(r, 6000));
console.log((await p.evaluate(() => document.body.innerText)).match(/Settled[^\n]*|pending[^\n]*/gi)?.slice(0, 4));
await p.screenshot({ path: 'chain1.png' });
await p.evaluate(() => { const el = [...document.querySelectorAll('*')].filter((e) => e.children.length === 0 && /^Settled\(address/.test(e.textContent)).pop(); if (el) { el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -170); } }); await new Promise((r) => setTimeout(r, 1500));
await p.screenshot({ path: 'chain2.png' });
await b.close();
