// Verify Sleep Calculator logic in the built pages (EN/ES/FR) against pairs
// worked out independently by hand: bedtime = wake - cycles*90 - 15 (mod 24h).
import puppeteer from 'puppeteer';
const base = 'http://localhost:8931';
const pairs = [
  { wake: '06:30', expect: { 6: '21:15', 5: '22:45', 4: '00:15', 3: '01:45' } },
  { wake: '07:00', expect: { 6: '21:45', 5: '23:15', 4: '00:45', 3: '02:15' } },
  { wake: '05:00', expect: { 6: '19:45', 5: '21:15', 4: '22:45', 3: '00:15' } },
  { wake: '00:15', expect: { 6: '15:00', 5: '16:30', 4: '18:00', 3: '19:30' } },
  { wake: '23:30', expect: { 6: '14:15', 5: '15:45', 4: '17:15', 3: '18:45' } },
];
const langs = [
  { path: '/sleep-calculator/', tag: 'EN' },
  { path: '/es/calculadora-de-sueno/', tag: 'ES' },
  { path: '/fr/calculateur-de-sommeil/', tag: 'FR' },
];
const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
let fails = 0;
for (const lang of langs) {
  await page.goto(base + lang.path, { waitUntil: 'networkidle0' });
  for (const p of pairs) {
    const got = await page.evaluate((wake) => {
      document.getElementById('wake').value = wake;
      document.getElementById('calc').click();
      const rows = [...document.querySelectorAll('#out tbody tr')].map((tr) =>
        [...tr.querySelectorAll('td')].map((td) => td.textContent.trim()));
      const fig = document.querySelector('#out .result-figure')?.textContent.trim();
      return { rows, fig };
    }, p.wake);
    for (const cycles of [6, 5, 4, 3]) {
      const row = got.rows.find((r) => r[0].startsWith(String(cycles)));
      const bed = row ? row[2] : '(missing)';
      const ok = bed === p.expect[cycles];
      if (!ok) fails++;
      console.log(lang.tag, 'wake', p.wake, cycles + ' cycles:', 'got', bed, 'expected', p.expect[cycles], ok ? 'OK' : 'FAIL');
    }
    const headlineOk = got.fig && got.fig.includes(p.expect[5]);
    if (!headlineOk) fails++;
    console.log(lang.tag, 'wake', p.wake, 'headline contains 5-cycle bedtime', p.expect[5] + ':', headlineOk ? 'OK' : 'FAIL', '|', got.fig);
  }
  // invalid inputs must give the honest error note, not a table
  for (const bad of ['25:00', 'abc', '24:00', '06:60']) {
    const txt = await page.evaluate((v) => {
      document.getElementById('wake').value = v;
      document.getElementById('calc').click();
      return document.getElementById('out').innerText.replace(/\s+/g, ' ').trim();
    }, bad);
    const hasTable = txt.includes('cycles') || txt.includes('ciclos');
    console.log(lang.tag, 'invalid', JSON.stringify(bad), '->', JSON.stringify(txt), hasTable ? 'FAIL (table shown)' : 'OK (no table)');
    if (hasTable) fails++;
  }
  // lenient forms: single-digit hour, dot/comma/h separators, am/pm, hour only
  const lenient = [
    ['6:30', '22:45'], ['6.30', '22:45'], ['6,30', '22:45'], ['6h30', '22:45'],
    ['6:30 am', '22:45'], ['7am', '23:15'], ['6:30 pm', '10:45'], ['12:00 am', '16:15'],
    ['12:00 pm', '04:15'],
  ];
  for (const [form, bed] of lenient) {
    const txt = await page.evaluate((v) => {
      document.getElementById('wake').value = v;
      document.getElementById('calc').click();
      return document.querySelector('#out .result-figure')?.textContent.trim();
    }, form);
    const ok = txt && txt.includes(bed);
    console.log(lang.tag, 'lenient', JSON.stringify(form), '->', JSON.stringify(txt), 'expected bedtime', bed, ok ? 'OK' : 'FAIL');
    if (!ok) fails++;
  }
  // out-of-range input names the problem and marks the field invalid
  const errState = await page.evaluate(() => {
    const w = document.getElementById('wake');
    w.value = '25:00';
    document.getElementById('calc').click();
    const alert = document.querySelector('#out [role="alert"]');
    return { ariaInvalid: w.getAttribute('aria-invalid'), alert: alert ? alert.textContent.trim() : null };
  });
  const errOk = errState.ariaInvalid === 'true' && !!errState.alert;
  console.log(lang.tag, 'error state:', JSON.stringify(errState), errOk ? 'OK' : 'FAIL');
  if (!errOk) fails++;
}
await browser.close();
console.log(fails === 0 ? 'ALL PASS' : fails + ' FAILURES');
process.exit(fails === 0 ? 0 : 1);
