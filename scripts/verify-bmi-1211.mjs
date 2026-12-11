import puppeteer from 'puppeteer';
const base='http://localhost:8931';
const browser=await puppeteer.launch({headless:true,args:['--no-sandbox']});
const page=await browser.newPage(); let fails=0;
const check=(name,cond,extra='')=>{console.log(name,cond?'OK':'FAIL',extra); if(!cond)fails++;};
async function metric(path,kg,cm){await page.goto(base+path,{waitUntil:'networkidle0'});return page.evaluate((kg,cm)=>{document.getElementById('kg').value=kg;document.getElementById('cm').value=cm;document.getElementById('calc').click();return document.getElementById('out').innerText.replace(/\s+/g,' ');},kg,cm);}
let t=await metric('/bmi-calculator/',70,175); check('en 70/175',t.includes('BMI 22.9')&&t.includes('healthy')&&t.includes('56.7 kg to 76.3 kg'),t);
t=await metric('/bmi-calculator/',50,165); check('en 50/165 under+low',t.includes('BMI 18.4')&&t.includes('underweight')&&t.includes('50.4 kg to 67.8 kg')&&t.includes('many possible causes'),t);
t=await metric('/bmi-calculator/',90,170); check('en 90/170 obese+nudge',t.includes('BMI 31.1')&&t.includes('obese band')&&t.includes('53.5 kg to 72.0 kg')&&t.includes('NHS counts 23'),t);
for(const [kg,shown,band] of [[56.5,'18.4','underweight'],[56.6,'18.5','healthy'],[76.4,'24.9','healthy'],[76.5,'25.0','overweight'],[91.7,'29.9','overweight'],[91.8,'30.0','obese']]){
 t=await metric('/bmi-calculator/',kg,175); check(`boundary ${kg}`,t.includes('BMI '+shown)&&t.includes(band),t);}
t=await metric('/bmi-calculator/',1,300); check('absurd rejected',!t.includes('BMI 0.1')&&t.includes('outside what this calculator'),t);
t=await metric('/bmi-calculator/',70,1.75); check('1.75cm rejected',t.includes('175 rather than 1.75'),t);
t=await metric('/bmi-calculator/',40,175); check('very low',t.includes('serious undernutrition'),t);
// imperial
await page.goto(base+'/bmi-calculator/',{waitUntil:'networkidle0'});
t=await page.evaluate(()=>{const u=document.getElementById('unit');u.value='imperial';u.dispatchEvent(new Event('change'));document.getElementById('lb').value=154;document.getElementById('ft').value=5;document.getElementById('inch').value=9;document.getElementById('calc').click();return document.getElementById('out').innerText.replace(/\s+/g,' ');});
check('imperial inward range',t.includes('BMI 22.7')&&t.includes('126 lb to 168 lb'),t);
t=await metric('/es/calculadora-imc/',76.5,175); check('es boundary',t.includes('IMC 25,0')&&t.includes('sobrepeso'),t);
t=await metric('/fr/calculateur-imc/',76.5,175); check('fr boundary',t.includes('IMC 25,0')&&t.includes('surpoids'),t);
t=await metric('/es/calculadora-imc/',1,300); check('es absurd',t.includes('fuera del rango'),t);
t=await metric('/fr/calculateur-imc/',70,1.75); check('fr 1,75',t.includes('175 et non 1,75'),t);
await browser.close(); console.log(fails?fails+' FAILS':'ALL PASS'); process.exit(fails?1:0);
