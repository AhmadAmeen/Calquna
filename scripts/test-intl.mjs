import puppeteer from 'puppeteer';

const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
const results = [];
const check = (name, got, want) => results.push([name, got.includes(want), got.slice(0, 130)]);

// ES age: born 14 Mar 1990 -> 36 años, total days from birth to today.
// The total-days figure drifts by one every day, so compute it instead of hardcoding it.
const birthUTC = Date.UTC(1990, 2, 14);
const nowD = new Date();
const todayUTC = Date.UTC(nowD.getFullYear(), nowD.getMonth(), nowD.getDate());
const totalDays = Math.round((todayUTC - birthUTC) / 86400000).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
await page.goto('http://localhost:8931/es/calculadora-de-edad/', { waitUntil: 'networkidle0' });
await page.evaluate(() => {
  const d = document.getElementById('dob');
  d.value = '1990-03-14';
  d.dispatchEvent(new Event('change', { bubbles: true }));
});
await new Promise((r) => setTimeout(r, 300));
check('es age', await page.$eval('#out', (e) => e.textContent), '36 años');
check('es age days', await page.$eval('#out', (e) => e.textContent), totalDays);

// ES promedio: prefilled rows -> Nota media 8,11
await page.goto('http://localhost:8931/es/calculadora-de-promedio/', { waitUntil: 'networkidle0' });
const calcBtn = await page.$('#calc');
if (calcBtn) await calcBtn.click();
await new Promise((r) => setTimeout(r, 300));
check('es promedio', await page.$eval('#out', (e) => e.textContent), '8,11');

// ES embarazo: FUR 84 days ago -> due in 196 days, 12 semanas y 0 días
await page.goto('http://localhost:8931/es/calculadora-de-embarazo/', { waitUntil: 'networkidle0' });
const partoLmp = new Date(Date.now() - 84 * 86400000).toISOString().slice(0, 10);
const partoExpected = new Date(Date.now() + 196 * 86400000).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
await page.evaluate((v) => {
  const l = document.getElementById('lmp');
  l.value = v;
  l.dispatchEvent(new Event('change', { bubbles: true }));
}, partoLmp);
await new Promise((r) => setTimeout(r, 300));
check('es parto', await page.$eval('#out', (e) => e.textContent), 'Parto previsto hacia el ' + partoExpected + 'Hoy estás de 12 semanas y 0 días');

// FR salaire: default should compute; set 2500 non-cadre -> 1 925
await page.goto('http://localhost:8931/fr/salaire-brut-net/', { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 300));
check('fr salaire', await page.$eval('body', (e) => e.textContent), '1 925');

// FR moyenne: prefilled -> 13,55
await page.goto('http://localhost:8931/fr/calculateur-de-moyenne/', { waitUntil: 'networkidle0' });
const frCalc = await page.$('#calc');
if (frCalc) await frCalc.click();
await new Promise((r) => setTimeout(r, 300));
check('fr moyenne', await page.$eval('#out', (e) => e.textContent), '13,55');

// FR age: hreflang + lang
await page.goto('http://localhost:8931/fr/calculateur-age/', { waitUntil: 'networkidle0' });
check('fr lang', await page.$eval('html', (e) => e.getAttribute('lang')), 'fr');
const hreflangCount = await page.evaluate(() => document.querySelectorAll('link[hreflang]').length);
results.push(['hreflang links', hreflangCount >= 4, 'count=' + hreflangCount]);

// ES compound: decimal comma rate 7,5 accepted; default shape still computes.
await page.goto('http://localhost:8931/es/calculadora-interes-compuesto/', { waitUntil: 'networkidle0' });
await page.evaluate(() => { document.getElementById('rate').value = '7,5'; document.getElementById('calc').click(); });
await new Promise((r) => setTimeout(r, 300));
check('es compound decimal comma', await page.$eval('#out', (e) => e.textContent), 'Después de 10 años');
// ES compound invalid: 0 years rejected honestly.
await page.evaluate(() => { document.getElementById('years').value = '0'; document.getElementById('calc').click(); });
await new Promise((r) => setTimeout(r, 300));
check('es compound zero years', await page.$eval('#out', (e) => e.textContent), 'número entero de años');
// FR compound: decimal comma + invalid rate error in French.
await page.goto('http://localhost:8931/fr/calculateur-interets-composes/', { waitUntil: 'networkidle0' });
await page.evaluate(() => { document.getElementById('rate').value = '7,5'; document.getElementById('calc').click(); });
await new Promise((r) => setTimeout(r, 300));
check('fr compound decimal comma', await page.$eval('#out', (e) => e.textContent), 'Au bout de 10 ans');
await page.evaluate(() => { document.getElementById('rate').value = '-7'; document.getElementById('calc').click(); });
await new Promise((r) => setTimeout(r, 300));
check('fr compound invalid rate', await page.$eval('#out', (e) => e.textContent), 'taux annuel compris entre 0 et 100');

await browser.close();
let fail = 0;
for (const [name, ok, got] of results) {
  console.log(ok ? 'PASS' : 'FAIL', name, '|', got.replace(/\s+/g, ' ').trim());
  if (!ok) fail++;
}
process.exit(fail ? 1 : 0);
