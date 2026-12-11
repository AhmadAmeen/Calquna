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
async function metric(kg,cm){ await page.evaluate((kg,cm)=>{document.getElementById('kg').value=kg;document.getElementById('cm').value=cm;document.getElementById('calc').click();},kg,cm); await new Promise(r=>setTimeout(r,300)); }
await load('/bmi-calculator/',390,844,true); await metric(70,175); await shoot('2026-12-11-bmi-fixed-en-m390');
await load('/bmi-calculator/',1280,900,false); await metric(70,175); await shoot('2026-12-11-bmi-fixed-en-d1280');
await load('/bmi-calculator/',390,844,true); await metric(76.5,175); await shoot('2026-12-11-bmi-fixed-en-boundary-m390');
await load('/bmi-calculator/',390,844,true); await page.evaluate(()=>{const u=document.getElementById('unit');u.value='imperial';u.dispatchEvent(new Event('change'));document.getElementById('lb').value=154;document.getElementById('ft').value=5;document.getElementById('inch').value=9;document.getElementById('calc').click();}); await new Promise(r=>setTimeout(r,300)); await shoot('2026-12-11-bmi-fixed-en-imperial-m390');
await load('/bmi-calculator/',390,844,true); await metric(1,300); await shoot('2026-12-11-bmi-fixed-en-absurd-m390');
await load('/es/calculadora-imc/',390,844,true); await metric(70,175); await shoot('2026-12-11-bmi-fixed-es-m390');
await load('/fr/calculateur-imc/',390,844,true); await metric(70,175); await shoot('2026-12-11-bmi-fixed-fr-m390');
await browser.close();
