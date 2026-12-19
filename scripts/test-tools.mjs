import puppeteer from 'puppeteer';

const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
const results = [];
const check = (name, got, want) => results.push([name, got.includes(want), got.slice(0, 110)]);

// Age calculator: born 14 Mar 1990, on 13 Nov 2026 -> 36 years, 7 months, 30 days, 13,393 days.
// Both dates are set explicitly so the check never drifts with "today".
async function setAge(dob, on) {
  await page.evaluate((dob, on) => {
    const d = document.getElementById('dob');
    const o = document.getElementById('ondate');
    d.value = dob; o.value = on;
    d.dispatchEvent(new Event('change', { bubbles: true }));
    o.dispatchEvent(new Event('change', { bubbles: true }));
  }, dob, on);
  await new Promise((r) => setTimeout(r, 300));
}
await page.goto('http://localhost:8931/age-calculator/', { waitUntil: 'networkidle0' });
await setAge('1990-03-14', '2026-11-13');
check('age', await page.$eval('#out', (e) => e.textContent), '36 years, 7 months, 30 days');
check('age days', await page.$eval('#out', (e) => e.textContent), '13,393');
// Leap birthday: 29 Feb 2000 -> 1 Mar 2025 is 25 years exactly.
await setAge('2000-02-29', '2025-03-01');
check('age leap', await page.$eval('#out', (e) => e.textContent), '25 years, 0 months, 0 days');
// Month-end borrow bug (Claude day 6): 31 Jan 2000 -> 1 Mar 2000 is 1 month, 1 day, never -1 days.
await setAge('2000-01-31', '2000-03-01');
check('age month end', await page.$eval('#out', (e) => e.textContent), '0 years, 1 month, 1 day');
// Same day twice is 0 days and still shows a result.
await setAge('2026-12-08', '2026-12-08');
check('age same day', await page.$eval('#out', (e) => e.textContent), 'Same day: 0 days in total.');
// Second date before the birth date is an honest error, not a wrong answer.
await setAge('2026-12-08', '2020-01-01');
check('age reversed', await page.$eval('#out', (e) => e.textContent), 'before the birth date');

// Days between dates: 1 Jan 2026 -> 13 Nov 2026 = 316 days
await page.goto('http://localhost:8931/days-between-dates/', { waitUntil: 'networkidle0' });
await page.evaluate(() => {
  const s = document.getElementById('start');
  s.value = '2026-01-01';
  const e = document.getElementById('end');
  e.value = '2026-11-13';
  e.dispatchEvent(new Event('change', { bubbles: true }));
});
await new Promise((r) => setTimeout(r, 300));
check('days', await page.$eval('#out', (e) => e.textContent), '316 days');

// Days between dates, Claude day 7: singular forms, swapped note, two-digit years.
// "1 working dayThe" (no space in textContent) only matches the singular.
await page.evaluate(() => {
  const s = document.getElementById('start');
  s.value = '2026-01-02';
  const e = document.getElementById('end');
  e.value = '2026-01-05';
  const w = document.getElementById('workdays');
  w.checked = true;
  e.dispatchEvent(new Event('change', { bubbles: true }));
});
await new Promise((r) => setTimeout(r, 300));
check('days singular', await page.$eval('#out', (e) => e.textContent), '1 working dayThe');
check('days singular verb', await page.$eval('#out', (e) => e.textContent), '1 falls on');
// Reversed dates show the swapped note.
await page.evaluate(() => {
  const s = document.getElementById('start');
  s.value = '2026-11-13';
  const e = document.getElementById('end');
  e.value = '2026-01-01';
  const w = document.getElementById('workdays');
  w.checked = false;
  e.dispatchEvent(new Event('change', { bubbles: true }));
});
await new Promise((r) => setTimeout(r, 300));
check('days swapped', await page.$eval('#out', (e) => e.textContent), 'dates were swapped');
// Two-digit year: 0099-03-01 -> 0100-03-01 is 365 days (year 100 is not a
// leap year; the old Date.UTC code read it as 2000 and gave 366).
await page.evaluate(() => {
  const s = document.getElementById('start');
  s.value = '0099-03-01';
  const e = document.getElementById('end');
  e.value = '0100-03-01';
  e.dispatchEvent(new Event('change', { bubbles: true }));
});
await new Promise((r) => setTimeout(r, 300));
check('days 2-digit year', await page.$eval('#out', (e) => e.textContent), '365 days');

// BMI: 70 kg, 175 cm -> BMI 22.9
await page.goto('http://localhost:8931/bmi-calculator/', { waitUntil: 'networkidle0' });
await page.type('#kg', '70');
await page.type('#cm', '175');
await page.click('#calc');
await new Promise((r) => setTimeout(r, 300));
check('bmi', await page.$eval('#out', (e) => e.textContent), 'BMI 22.9');
// BMI boundary: 76.5 kg, 175 cm -> shows 25.0, band must say overweight
await page.evaluate(() => { document.getElementById('kg').value = '76.5'; document.getElementById('calc').click(); });
await new Promise((r) => setTimeout(r, 300));
check('bmi boundary band', await page.$eval('#out', (e) => e.textContent), 'BMI 25.0That puts you in the overweight band');
// BMI absurd input must be rejected, not answered
await page.evaluate(() => { document.getElementById('kg').value = '1'; document.getElementById('cm').value = '300'; document.getElementById('calc').click(); });
await new Promise((r) => setTimeout(r, 300));
check('bmi absurd rejected', await page.$eval('#out', (e) => e.textContent), 'outside what this calculator is built for');

// Due date: LMP 84 days ago, cycle 28 -> 12 weeks 0 days, due in 196 days
await page.goto('http://localhost:8931/due-date-calculator/', { waitUntil: 'networkidle0' });
const dueLmp = new Date(Date.now() - 84 * 86400000).toISOString().slice(0, 10);
const dueExpected = new Date(Date.now() + 196 * 86400000).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
await page.evaluate((v) => {
  const l = document.getElementById('lmp');
  l.value = v;
  l.dispatchEvent(new Event('change', { bubbles: true }));
}, dueLmp);
await new Promise((r) => setTimeout(r, 300));
check('due', await page.$eval('#out', (e) => e.textContent), 'Due around ' + dueExpected + 'Today you are 12 weeks and 0 days pregnant');
// Due cycle 35: LMP 273 days ago -> adjusted 38 weeks 0 days, not 39
const due35Lmp = new Date(Date.now() - 273 * 86400000).toISOString().slice(0, 10);
await page.evaluate((v) => {
  document.getElementById('lmp').value = v;
  document.getElementById('cycle').value = '35';
  document.getElementById('calc').click();
}, due35Lmp);
await new Promise((r) => setTimeout(r, 300));
check('due cycle35 weeks', await page.$eval('#out', (e) => e.textContent), 'Allowing for your 35 day cycle, today you are 38 weeks and 0 days pregnant');
// Due future LMP and out-of-range cycle are honest errors, no dates
await page.evaluate(() => {
  document.getElementById('lmp').value = '2099-01-01';
  document.getElementById('cycle').value = '28';
  document.getElementById('calc').click();
});
await new Promise((r) => setTimeout(r, 300));
check('due future rejected', await page.$eval('#out', (e) => e.textContent), 'That date is in the future');
await page.evaluate((v) => {
  document.getElementById('lmp').value = v;
  document.getElementById('cycle').value = '60';
  document.getElementById('calc').click();
}, dueLmp);
await new Promise((r) => setTimeout(r, 300));
check('due cycle60 rejected', await page.$eval('#out', (e) => e.textContent), 'Cycle length should be between 20 and 45 days');

// Sleep: wake 06:30 -> in bed by 22:45
await page.goto('http://localhost:8931/sleep-calculator/', { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 300));
check('sleep', await page.$eval('#out', (e) => e.textContent), 'In bed by 22:45');
// Sleep lenient entry: 6:30 pm is 18:30 -> 5 cycles back is 10:45
await page.evaluate(() => {
  document.getElementById('wake').value = '6:30 pm';
  document.getElementById('calc').click();
});
await new Promise((r) => setTimeout(r, 300));
check('sleep pm', await page.$eval('#out', (e) => e.textContent), 'In bed by 10:45');
// Sleep lenient entry: 6h30 is 06:30 -> in bed by 22:45
await page.evaluate(() => {
  document.getElementById('wake').value = '6h30';
  document.getElementById('calc').click();
});
await new Promise((r) => setTimeout(r, 300));
check('sleep 6h30', await page.$eval('#out', (e) => e.textContent), 'In bed by 22:45');
// Sleep invalid entry: 25:00 -> honest error, no bedtime
await page.evaluate(() => {
  document.getElementById('wake').value = '25:00';
  document.getElementById('calc').click();
});
await new Promise((r) => setTimeout(r, 300));
check('sleep invalid', await page.$eval('#out', (e) => e.textContent), 'hours run 00 to 23');

// Word counter
await page.goto('http://localhost:8931/word-counter/', { waitUntil: 'networkidle0' });
await page.type('#text', 'One two three. Four five!');
await new Promise((r) => setTimeout(r, 300));
check('words', await page.$eval('#words', (e) => e.textContent), '5');

// Compound interest: defaults 10000 + 200/mo at 7% for 10y -> 54,713.58
await page.goto('http://localhost:8931/compound-interest-calculator/', { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 300));
check('compound', await page.$eval('#out', (e) => e.textContent), '54,713.58');
// Compound APY mode: 7% APY is nominal 6.79%, so the same inputs give 53,881.86.
await page.evaluate(() => { document.getElementById('ratemode').value = 'apy'; document.getElementById('calc').click(); });
await new Promise((r) => setTimeout(r, 300));
check('compound apy', await page.$eval('#out', (e) => e.textContent), '53,881.86');
// Compound invalid: fractional years must be rejected, never truncated to 2.
await page.evaluate(() => { document.getElementById('ratemode').value = 'nominal'; document.getElementById('years').value = '2.5'; document.getElementById('calc').click(); });
await new Promise((r) => setTimeout(r, 300));
check('compound fractional years', await page.$eval('#out', (e) => e.textContent), 'whole number of years from 1 to 60');
// Compound invalid: negative start rejected with no result figure.
await page.evaluate(() => { document.getElementById('principal').value = '-10000'; document.getElementById('years').value = '10'; document.getElementById('calc').click(); });
await new Promise((r) => setTimeout(r, 300));
check('compound negative', await page.$eval('#out', (e) => e.textContent), "can't be negative");

// Salary: default 60000 -> 28.85 an hour
await page.goto('http://localhost:8931/salary-to-hourly-calculator/', { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 300));
check('salary', await page.$eval('#out', (e) => e.textContent), '28.85 an hour');

// Percentage: defaults -> 36, 25%, +25% increase
await page.goto('http://localhost:8931/percentage-calculator/', { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 300));
check('pct of', await page.$eval('#out-a', (e) => e.textContent), 'is 36');
check('pct change', await page.$eval('#out-c', (e) => e.textContent), '25% increase');

// GPA: prefilled rows -> GPA 3.51
await page.goto('http://localhost:8931/gpa-calculator/', { waitUntil: 'networkidle0' });
await page.click('#calc');
await new Promise((r) => setTimeout(r, 300));
check('gpa', await page.$eval('#out', (e) => e.textContent), 'GPA 3.51');

// Password generator: default 16 chars, ~102 bits
await page.goto('http://localhost:8931/password-generator/', { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 300));
const pw = await page.$eval('#password', (e) => e.textContent);
results.push(['password length', pw.trim().length === 16, 'len=' + pw.trim().length]);
check('password bits', await page.$eval('#strength', (e) => e.textContent), '102 bits');

// QR generator: canvas should be drawn (non-white pixels)
await page.goto('http://localhost:8931/qr-code-generator/', { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 500));
const dark = await page.evaluate(() => {
  const c = document.getElementById('qr');
  const ctx = c.getContext('2d');
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i] < 60) n++;
  return n;
});
results.push(['qr drawn', dark > 1000, 'dark px=' + dark]);

// YouTube money: default 100k views tech -> About $550 a month
await page.goto('http://localhost:8931/youtube-money-calculator/', { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 300));
check('youtube', await page.$eval('#out', (e) => e.textContent), '$550 a month');

// TikTok money: defaults -> About $840 a month, 12.0% engagement
await page.goto('http://localhost:8931/tiktok-money-calculator/', { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 300));
check('tiktok', await page.$eval('#out', (e) => e.textContent), '$840 a month');
check('tiktok eng', await page.$eval('#out', (e) => e.textContent), '12.0%');

// Unfollowers: feed the test ZIP -> 1 does not follow back (dave), fans alice
await page.goto('http://localhost:8931/instagram-unfollowers-checker/', { waitUntil: 'networkidle0' });
const input = await page.$('#zip');
await input.uploadFile('/tmp/ig-test.zip');
await new Promise((r) => setTimeout(r, 800));
check('unfollowers headline', await page.$eval('#out', (e) => e.textContent), '1 do not follow you back');
check('unfollowers dave', await page.$eval('#out', (e) => e.textContent), '@dave');
check('unfollowers fans', await page.$eval('#out', (e) => e.textContent), '@alice');

await browser.close();
let fail = 0;
for (const [name, ok, got] of results) {
  console.log(ok ? 'PASS' : 'FAIL', name, '|', got.replace(/\s+/g, ' ').trim());
  if (!ok) fail++;
}
process.exit(fail ? 1 : 0);
