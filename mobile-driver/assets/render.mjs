// renders the icon SVGs to the PNGs @capacitor/assets reads (headless Chrome; no SVG tools needed)
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from '/Users/aishwarya/Desktop/Jatta M Kom/Realestate CRM/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
const dir = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
const jobs = [['icon-only', 1024], ['icon-foreground', 1024], ['icon-background', 1024], ['splash', 2732]];
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const p = await b.newPage();
for (const [name, size] of jobs) {
  await p.setViewport({ width: size, height: size });
  await p.setContent(`<html><body style="margin:0;background:transparent">${fs.readFileSync(`${dir}/${name}.svg`, 'utf8')}</body></html>`);
  await p.screenshot({ path: `${dir}/${name}.png`, omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
}
fs.copyFileSync(`${dir}/splash.png`, `${dir}/splash-dark.png`);
await b.close();
console.log('rendered');
