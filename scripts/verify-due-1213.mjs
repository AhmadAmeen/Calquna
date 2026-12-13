import puppeteer from 'puppeteer';
const base = 'http://localhost:8931';
const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
let fails = 0;
function check(name, text, needle) {
  const ok = text.includes(needle);
  console.log((ok ? 'PASS' : 'FAIL'), name, '|', text.replace(/\s+/g, ' ').trim().slice(0, 220));
  if (!ok) fails++;
}
async function run(path, lmp, cycle) {
  await page.goto(base + path, { waitUntil: 'networkidle0' });
  await page.evaluate((lmp, cycle) => {
    document.getElementById('lmp').value = lmp;
    document.getElementById('cycle').value = cycle;
    document.getElementById('calc').click();
  }, lmp, cycle);
  await new Promise((r) => setTimeout(r, 250));
  return page.$eval('#out', (e) => e.textContent);
}
// Today is the run date; pairs are anchored to 2026-12-13 expectations via relative checks where possible,
// plus fixed-date due dates which do not depend on today.
check('en pair1 due', await run('/due-date-calculator/', '2026-09-20', '28'), 'Due around 27 June 2027');
check('en pair2 naegele gap', await run('/due-date-calculator/', '2026-05-01', '28'), 'Due around 5 February 2027');
check('en future', await run('/due-date-calculator/', '2027-01-01', '60'), 'That date is in the future');
check('en cycle60', await run('/due-date-calculator/', '2026-09-20', '60'), 'Cycle length should be between 20 and 45 days');
check('en blank cycle', await run('/due-date-calculator/', '2026-09-20', ''), 'Using a 28 day cycle');
check('en old', await run('/due-date-calculator/', '2025-01-01', '28'), 'more than 44 weeks ago');
check('en two-digit year', await run('/due-date-calculator/', '0099-03-01', '28'), 'more than 44 weeks ago');
const c35 = await run('/due-date-calculator/', '2026-03-15', '35');
check('en cycle35 due', c35, 'Due around 27 December 2026');
check('fr pair1 SA', await run('/fr/calculateur-date-accouchement/', '2026-09-20', '28'), 'SA +');
const fr = await run('/fr/calculateur-date-accouchement/', '2026-09-20', '28');
check('fr DPA 41', fr, 'En France, la DPA est fixée à 41 SA : 4 juillet 2027');
check('es pair1', await run('/es/calculadora-de-embarazo/', '2026-09-20', '28'), '27 de junio de 2027');
check('es future', await run('/es/calculadora-de-embarazo/', '2027-01-01', '28'), 'Esa fecha es futura');
check('fr cycle error', await run('/fr/calculateur-date-accouchement/', '2026-09-20', '10'), 'comprise entre 20 et 45 jours');
await browser.close();
console.log(fails ? fails + ' FAILURES' : 'ALL PASS');
process.exit(fails ? 1 : 0);
