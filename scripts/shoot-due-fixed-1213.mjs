import puppeteer from 'puppeteer';
const out = '/home/hatch/workspace/goals/multilingual-tools-website-15-tools-en-es-fr/hidden_files/claude-review/';
const base = 'http://localhost:8931';
const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
async function load(path, width, height, mobile) {
  await page.setViewport({ width, height, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1 });
  const resp = await page.goto(base + path, { waitUntil: 'networkidle0', timeout: 60000 });
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const sheetTop = await page.evaluate(() => { const s=document.querySelector('.sheet'); return s?Math.round(s.getBoundingClientRect().top+window.scrollY):null; });
  console.log(path, width, 'status', resp.status(), 'overflow', ov, 'sheetTop', sheetTop);
  await page.evaluate(async () => { const step=Math.floor(window.innerHeight*0.8); for(let y=0;y<document.body.scrollHeight;y+=step){window.scrollTo(0,y);await new Promise(r=>setTimeout(r,200));} window.scrollTo(0,0); await new Promise(r=>setTimeout(r,300)); });
}
async function shoot(name){ await page.screenshot({path:out+name+'.png',fullPage:true}); await page.screenshot({path:out+name+'-top.png'}); console.log(name, await page.evaluate(()=>document.getElementById('out')?.innerText.replace(/\s+/g,' ').trim())); }
async function calc(lmp,cycle){ await page.evaluate((lmp,cycle)=>{document.getElementById('lmp').value=lmp;document.getElementById('cycle').value=cycle;document.getElementById('calc').click();},lmp,cycle); await new Promise(r=>setTimeout(r,300)); }
await load('/due-date-calculator/',390,844,true); await calc('2026-09-20','28'); await shoot('2026-12-13-due-fixed-en-m390');
await load('/due-date-calculator/',1280,900,false); await calc('2026-09-20','28'); await shoot('2026-12-13-due-fixed-en-d1280');
await load('/due-date-calculator/',390,844,true); await calc('2026-05-01','28'); await shoot('2026-12-13-due-fixed-en-naegele-m390');
await load('/due-date-calculator/',390,844,true); await calc('2026-03-15','35'); await shoot('2026-12-13-due-fixed-en-cycle35-m390');
await load('/due-date-calculator/',390,844,true); await calc('2027-01-01','60'); await shoot('2026-12-13-due-fixed-en-future-m390');
await load('/es/calculadora-de-embarazo/',390,844,true); await calc('2026-09-20','28'); await shoot('2026-12-13-due-fixed-es-m390');
await load('/fr/calculateur-date-accouchement/',390,844,true); await calc('2026-09-20','28'); await shoot('2026-12-13-due-fixed-fr-m390');
await browser.close();
