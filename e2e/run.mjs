// End-to-end pass over the on-device build: add a place, pin it, check it off, attach three photos.
// Run: npm run build && npm run e2e
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const out = new URL('./out/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'ignore' });
const fail = (m) => { throw new Error(m); };
let code = 0;
const browser = await chromium.launch();
try {
  await new Promise((r) => setTimeout(r, 2500));
  const page = await browser.newPage({ viewport: { width: 400, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://localhost:4173/');

  // add a place with pasted coordinates
  await page.click('text=הוספת מקום');
  await page.fill('#add-name', 'מקום בדיקה');
  await page.selectOption('#add-category', 'trip');
  await page.fill('#add-area', 'צפון');
  await page.click('text=הוספת מיקום במפה');
  await page.fill('#add-loc', 'https://www.google.com/maps/place/X/@32.9,35.4,15z/data=!8m2!3d32.966!4d35.496');
  await page.click('text=חיפוש');
  await page.waitForSelector('.hint.ok');
  await page.click('button[type=submit]');
  await page.waitForSelector('.ticket >> text=מקום בדיקה');

  // check it off, open the memory, add three photos and a note
  await page.click('.ticket .check');
  await page.click('.tabs button:has-text("היינו")'); // a checked place moves to the visited tab
  await page.waitForSelector('.ticket.done .stamp');
  await page.click('.ticket a.name');
  await page.waitForSelector('#p-photos', { state: 'attached' });
  await page.setInputFiles('#p-photos', [1, 2, 3].map((i) => ({ name: `p${i}.png`, mimeType: 'image/png', buffer: PNG })));
  await page.waitForFunction(() => document.querySelectorAll('.gallery figure').length === 3);
  await page.fill('#p-memory', 'זיכרון לבדיקה');
  await page.locator('#p-memory').blur();
  await page.locator('.stars button').nth(3).click();
  await page.screenshot({ path: out + 'place.png', fullPage: true });

  // everything survives a reload
  await page.reload();
  await page.waitForFunction(() => document.querySelectorAll('.gallery figure').length === 3);
  if ((await page.inputValue('#p-memory')) !== 'זיכרון לבדיקה') fail('memory text was not saved');

  // the pin on the map carries the first photo; pinning a new place from the map works
  await page.goto('http://localhost:4173/#/map');
  await page.waitForSelector('.pin.done.has-photo img');
  await page.click('text=נעיצת מקום חדש במפה');
  await page.mouse.click(200, 620);
  await page.fill('#add-name', 'נעוץ מהמפה');
  await page.click('button[type=submit]');
  await page.waitForFunction(() => document.querySelectorAll('.pin').length === 2);
  await page.click('.pin.has-photo');
  await page.waitForSelector('.list .ticket >> text=מקום בדיקה');
  await page.screenshot({ path: out + 'map.png', fullPage: true });

  await page.goto('http://localhost:4173/#/');
  await page.click('.tabs button:has-text("הכול")');
  await page.waitForFunction(() => document.querySelectorAll('.list .ticket').length === 2);
  await page.screenshot({ path: out + 'list.png', fullPage: true });
  if (errors.length) fail('page errors: ' + errors.join(' | '));
  console.log('e2e passed');
} catch (e) {
  code = 1; console.error('e2e FAILED:', e.message);
} finally {
  await browser.close(); server.kill();
}
process.exit(code);
