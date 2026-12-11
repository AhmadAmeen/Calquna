import puppeteer from 'puppeteer';
const out = '/home/hatch/workspace/goals/multilingual-tools-website-15-tools-en-es-fr/hidden_files/claude-review/';
const base = 'http://localhost:8931';
const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();

async function load(path, width, height, mobile) {
  await page.setViewport({ width, height, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1 });
  const resp = await page.goto(base + path, { waitUntil: 'networkidle0', timeout: 60000 });
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  console.log(path, width, 'status', resp.status(), 'overflow px:', ov);
  await page.evaluate(async () => {
    const step = Math.floor(window.innerHeight * 0.8);
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise(r => setTimeout(r, 250));
    }
    window.scrollTo(0, 0);
    await new Promise(r => setTimeout(r, 400));
  });
  return resp;
}

async function setWake(v) {
  await page.evaluate((v) => {
    const w = document.getElementById('wake');
    w.value = v;
    document.getElementById('calc').click();
  }, v);
  await new Promise(r => setTimeout(r, 400));
}

async function shoot(name) {
  await page.screenshot({ path: out + name + '.png', fullPage: true });
  await page.screenshot({ path: out + name + '-top.png' });
  const txt = await page.evaluate(() => {
    const o = document.getElementById('out');
    return o ? o.innerText.replace(/\s+/g, ' ').trim() : '(no #out)';
  });
  console.log(name, '-> result text:', txt);
  const fold = await page.evaluate(() => {
    const s = document.querySelector('.sheet');
    const r = s ? s.getBoundingClientRect() : null;
    return r ? { sheetTop: Math.round(r.top + window.scrollY), viewport: window.innerHeight, width: window.innerWidth } : null;
  });
  // Claude's standing check (2026-12-10): calculator must start high on the page
  const limit = fold && fold.width <= 500 ? 600 : 700;
  console.log(name, 'sheet top px:', JSON.stringify(fold), fold && fold.sheetTop <= limit ? 'OK' : 'FAIL sheet below ' + limit + 'px');
}

// EN default view (06:30)
await load('/sleep-calculator/', 390, 844, true);
await shoot('2026-12-10-sleep-fixed-en-m390');
await load('/sleep-calculator/', 1280, 900, false);
await shoot('2026-12-10-sleep-fixed-en-d1280');

// EN edge: late wake 23:30 (bedtimes fall in the afternoon)
await load('/sleep-calculator/', 390, 844, true);
await setWake('23:30');
await shoot('2026-12-10-sleep-fixed-en-late-m390');

// EN edge: midnight wake 00:15
await load('/sleep-calculator/', 390, 844, true);
await setWake('00:15');
await shoot('2026-12-10-sleep-fixed-en-midnight-m390');

// EN invalid input
await load('/sleep-calculator/', 390, 844, true);
await setWake('25:00');
await shoot('2026-12-10-sleep-fixed-en-invalid-m390');

// ES + FR spot check, mobile
await load('/es/calculadora-de-sueno/', 390, 844, true);
await shoot('2026-12-10-sleep-fixed-es-m390');
await load('/fr/calculateur-de-sommeil/', 390, 844, true);
await shoot('2026-12-10-sleep-fixed-fr-m390');

await browser.close();
console.log('done');
