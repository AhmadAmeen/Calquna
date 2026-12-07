import puppeteer from 'puppeteer';

const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
let fails = 0;
const check = (name, ok, extra = '') => {
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + name + (extra ? ' — ' + extra : ''));
  if (!ok) fails++;
};

// ---------- mobile 390px: drawer ----------
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
await page.goto('http://localhost:8931/', { waitUntil: 'networkidle0', timeout: 30000 });

let s = await page.evaluate(() => {
  const btn = document.querySelector('[data-menubtn]');
  const drawer = document.querySelector('.drawer');
  const r = drawer.getBoundingClientRect();
  return {
    btnVisible: btn && btn.offsetParent !== null,
    drawerOffscreen: r.left >= window.innerWidth - 5,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  };
});
check('mobile: menu button visible', s.btnVisible);
check('mobile: drawer starts off-canvas', s.drawerOffscreen);
check('mobile: no horizontal overflow (closed)', s.overflow === 0, 'overflow=' + s.overflow);

await page.tap('[data-menubtn]');
await new Promise((r) => setTimeout(r, 450));
s = await page.evaluate(() => {
  const drawer = document.querySelector('.drawer');
  const r = drawer.getBoundingClientRect();
  const links = [...drawer.querySelectorAll('nav a')].map((a) => a.textContent.trim());
  return {
    drawerOnscreen: r.left >= 0 && r.right <= window.innerWidth + 1,
    expanded: document.querySelector('[data-menubtn]').getAttribute('aria-expanded'),
    links,
    langVisible: !!drawer.querySelector('[data-langsel]') && drawer.querySelector('[data-langsel]').offsetParent !== null,
  };
});
check('mobile: drawer slides in on tap', s.drawerOnscreen);
check('mobile: aria-expanded=true', s.expanded === 'true');
check('mobile: drawer has 8 nav links', s.links.length === 8, s.links.join(','));
check('mobile: language select inside drawer', s.langVisible);
await page.screenshot({ path: 'shots/drawer-open-mobile.png' });

// language switch from inside the drawer -> French age page equivalent is home here
await page.select('[data-langsel]', '/fr/');
await page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 30000 }).catch(() => {});
check('mobile: language switch from drawer lands on /fr/', page.url().endsWith('/fr/'), page.url());

// close via the x button on a tool page (drawer exists on every page)
await page.goto('http://localhost:8931/fr/calculateur-age/', { waitUntil: 'networkidle0', timeout: 30000 });
await page.tap('[data-menubtn]');
await new Promise((r) => setTimeout(r, 450));
await page.tap('[data-menuclose]');
await new Promise((r) => setTimeout(r, 450));
s = await page.evaluate(() => {
  const drawer = document.querySelector('.drawer');
  const cs = getComputedStyle(drawer);
  // a closed drawer must not be tabbable: visibility hidden takes its links
  // out of the tab order, and its shadow must not bleed onto the page
  const link = document.querySelector('.drawer nav a');
  const linkVisible = getComputedStyle(link).visibility;
  return { visibility: cs.visibility, boxShadow: cs.boxShadow, linkVisibility: linkVisible };
});
check('fix: closed drawer hidden, no shadow, links not tabbable', s.visibility === 'hidden' && s.boxShadow === 'none' && s.linkVisibility === 'hidden', JSON.stringify(s));
s = await page.evaluate(() => {
  const r = document.querySelector('.drawer').getBoundingClientRect();
  return { off: r.left >= window.innerWidth - 5, expanded: document.querySelector('[data-menubtn]').getAttribute('aria-expanded') };
});
check('mobile: close button hides drawer', s.off && s.expanded === 'false');

// ---------- mobile: search dropdown ----------
await page.goto('http://localhost:8931/', { waitUntil: 'networkidle0', timeout: 30000 });
await page.tap('[data-toolfilter]');
await page.keyboard.type('salary', { delay: 50 });
await new Promise((r) => setTimeout(r, 400));
s = await page.evaluate(() => {
  const list = document.querySelector('[data-suggestions]');
  const items = [...list.querySelectorAll('a')];
  const rows = [...document.querySelectorAll('table.catalogue tbody tr')];
  return {
    listVisible: !list.hidden,
    itemCount: items.length,
    firstName: items.length ? items[0].querySelector('.suggest-name').textContent : '',
    firstHref: items.length ? items[0].getAttribute('href') : '',
    rowsStillVisible: rows.filter((tr) => tr.style.display !== 'none').length,
    heroStillVisible: document.querySelector('.hero-band').style.display !== 'none',
  };
});
check('dropdown: opens while typing', s.listVisible);
check('dropdown: "salary" gives exactly 1 suggestion', s.itemCount === 1, 'n=' + s.itemCount);
check('dropdown: suggestion is the salary tool', /Salary to hourly/.test(s.firstName) && s.firstHref === '/salary-to-hourly-calculator/', s.firstName + ' -> ' + s.firstHref);
check('dropdown: page below does NOT filter or hide', s.rowsStillVisible === 15 && s.heroStillVisible, 'rows=' + s.rowsStillVisible);
await page.screenshot({ path: 'shots/search-dropdown-mobile.png' });

// tapping the suggestion goes straight to the tool
await page.tap('[data-suggestions] a');
await page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 30000 }).catch(() => {});
check('dropdown: tap takes you straight to the tool page', page.url().endsWith('/salary-to-hourly-calculator/'), page.url());

// keyboard: type bmi, Enter picks the first suggestion
await page.goto('http://localhost:8931/', { waitUntil: 'networkidle0', timeout: 30000 });
await page.tap('[data-toolfilter]');
await page.keyboard.type('bmi', { delay: 50 });
await new Promise((r) => setTimeout(r, 300));
await page.keyboard.press('Enter');
await page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 30000 }).catch(() => {});
check('dropdown: Enter picks the first suggestion', page.url().endsWith('/bmi-calculator/'), page.url());

// Spanish homepage: suggestions are the Spanish tools with Spanish URLs
await page.goto('http://localhost:8931/es/', { waitUntil: 'networkidle0', timeout: 30000 });
await page.tap('[data-toolfilter]');
await page.keyboard.type('salario', { delay: 50 });
await new Promise((r) => setTimeout(r, 300));
s = await page.evaluate(() => {
  const a = document.querySelector('[data-suggestions] a');
  return { href: a ? a.getAttribute('href') : '', name: a ? a.querySelector('.suggest-name').textContent : '' };
});
check('dropdown: ES suggestions link to ES tools', s.href === '/es/salario-por-hora/', s.name + ' -> ' + s.href);

// no-match state: one plain row inside the dropdown, page untouched
await page.evaluate(() => {
  const i = document.querySelector('[data-toolfilter]');
  i.value = 'zzzz';
  i.dispatchEvent(new Event('input', { bubbles: true }));
});
await new Promise((r) => setTimeout(r, 200));
s = await page.evaluate(() => ({
  noneRow: !!document.querySelector('.suggest-none'),
  links: document.querySelectorAll('[data-suggestions] a').length,
  rows: [...document.querySelectorAll('table.catalogue tbody tr')].filter((tr) => tr.style.display !== 'none').length,
}));
check('dropdown: nonsense shows a no-match row and no links', s.noneRow && s.links === 0 && s.rows === 15);

// ---------- mobile 390px: Claude day-3 fixes ----------
// focus scrolls the low search input to the top (keyboard must not cover results)
await page.goto('http://localhost:8931/', { waitUntil: 'networkidle0', timeout: 30000 });
await page.tap('[data-toolfilter]');
await new Promise((r) => setTimeout(r, 900));
s = await page.evaluate(() => {
  const i = document.querySelector('[data-toolfilter]');
  return { top: Math.round(i.getBoundingClientRect().top) };
});
check('fix: focus scrolls search input near top on mobile', s.top < 120, 'top=' + s.top);

// "calc" now shows every match (10), and the long list scrolls inside 60vh
await page.keyboard.type('calc', { delay: 40 });
await new Promise((r) => setTimeout(r, 400));
s = await page.evaluate(() => {
  const list = document.querySelector('[data-suggestions]');
  return { n: list.querySelectorAll('a').length, scrollable: list.scrollHeight > list.clientHeight + 1 };
});
check('fix: "calc" shows all 10 matches, no cap', s.n === 10, 'n=' + s.n);
check('fix: long dropdown scrolls (60vh cap)', s.scrollable);

// Enter with several matches and none highlighted must NOT jump anywhere
await page.keyboard.press('Enter');
await new Promise((r) => setTimeout(r, 500));
check('fix: Enter with many matches stays put', page.url().endsWith('/'), page.url());

// ArrowDown twice highlights BMI; Enter then goes to the highlighted one
await page.keyboard.press('ArrowDown');
await page.keyboard.press('ArrowDown');
await new Promise((r) => setTimeout(r, 200));
s = await page.evaluate(() => ({
  active: document.querySelector('[data-toolfilter]').getAttribute('aria-activedescendant'),
}));
await page.keyboard.press('Enter');
await page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 30000 }).catch(() => {});
check('fix: ArrowDown+Enter goes to the highlighted suggestion', page.url().endsWith('/bmi-calculator/') && s.active === 'suggest-1', page.url() + ' active=' + s.active);

// clear button: appears with text, 44px, clears the input and closes the list
await page.goto('http://localhost:8931/', { waitUntil: 'networkidle0', timeout: 30000 });
await page.tap('[data-toolfilter]');
await page.keyboard.type('salary', { delay: 50 });
await new Promise((r) => setTimeout(r, 400));
s = await page.evaluate(() => {
  const b = document.querySelector('[data-clear]');
  const r = b.getBoundingClientRect();
  return { visible: !b.hidden, w: Math.round(r.width), h: Math.round(r.height) };
});
check('fix: clear button shows at 44px', s.visible && s.w === 44 && s.h === 44, JSON.stringify(s));
await page.tap('[data-clear]');
await new Promise((r) => setTimeout(r, 300));
s = await page.evaluate(() => ({
  value: document.querySelector('[data-toolfilter]').value,
  listHidden: document.querySelector('[data-suggestions]').hidden,
  clearHidden: document.querySelector('[data-clear]').hidden,
}));
check('fix: clear button empties input and closes list', s.value === '' && s.listHidden && s.clearHidden, JSON.stringify(s));

// drawer: links >= 44px, close button 44px, link text aligns with wordmark
await page.tap('[data-menubtn]');
await new Promise((r) => setTimeout(r, 450));
s = await page.evaluate(() => {
  const links = [...document.querySelectorAll('.drawer nav a')];
  const closeBtn = document.querySelector('[data-menuclose]');
  const cr = closeBtn.getBoundingClientRect();
  const word = document.querySelector('.drawer-head .wordmark').getBoundingClientRect();
  return {
    linkH: Math.min(...links.map((a) => Math.round(a.getBoundingClientRect().height))),
    closeW: Math.round(cr.width), closeH: Math.round(cr.height),
    alignDiff: Math.abs(Math.round(links[0].getBoundingClientRect().left) - Math.round(word.left)),
  };
});
check('fix: drawer links >= 44px tall', s.linkH >= 44, 'min=' + s.linkH);
check('fix: drawer close button is 44px', s.closeW === 44 && s.closeH === 44, s.closeW + 'x' + s.closeH);
check('fix: drawer link text aligns with wordmark', s.alignDiff <= 1, 'diff=' + s.alignDiff);
await page.tap('[data-menuclose]');
await new Promise((r) => setTimeout(r, 450));

// breadcrumb "Home" aligns with the H1 on a tool page
await page.goto('http://localhost:8931/age-calculator/', { waitUntil: 'networkidle0', timeout: 30000 });
s = await page.evaluate(() => {
  const a = document.querySelector('.crumbs a');
  // measure the "Home" text itself, not the link's padded box
  const range = document.createRange();
  range.selectNodeContents(a);
  const textLeft = range.getBoundingClientRect().left;
  const h1 = document.querySelector('h1').getBoundingClientRect();
  return { diff: Math.abs(Math.round(textLeft) - Math.round(h1.left)) };
});
check('fix: breadcrumb aligns with H1', s.diff <= 1, 'diff=' + s.diff);

// language select: arrowing to Español must NOT navigate; leaving it does.
// The select lives inside the mobile drawer, and the closed drawer is
// visibility:hidden (its links are not tabbable), so open it first.
await page.goto('http://localhost:8931/', { waitUntil: 'networkidle0', timeout: 30000 });
await page.tap('[data-menubtn]');
await new Promise((r) => setTimeout(r, 450));
await page.focus('[data-langsel]');
await page.keyboard.press('ArrowDown');
await new Promise((r) => setTimeout(r, 400));
s = await page.evaluate(() => ({ url: location.pathname, value: document.querySelector('[data-langsel]').value }));
check('fix: arrowing the language select does not navigate', s.url === '/' && s.value === '/es/', JSON.stringify(s));
await page.keyboard.press('Tab');
await page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 30000 }).catch(() => {});
check('fix: leaving the select navigates to the picked language', page.url().endsWith('/es/'), page.url());

// ---------- desktop 1280px ----------
const d = await browser.newPage();
await d.setViewport({ width: 1280, height: 900 });
await d.goto('http://localhost:8931/', { waitUntil: 'networkidle0', timeout: 30000 });
s = await d.evaluate(() => {
  const nav = document.querySelector('.drawer nav');
  return {
    btnHidden: document.querySelector('[data-menubtn]').offsetParent === null,
    navVisible: nav.offsetParent !== null,
    navLinksRow: new Set([...nav.querySelectorAll('a')].map((a) => Math.round(a.getBoundingClientRect().top))).size === 1,
    langVisible: document.querySelector('[data-langsel]').offsetParent !== null,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  };
});
check('desktop: menu button hidden', s.btnHidden);
check('desktop: inline nav visible, one row', s.navVisible && s.navLinksRow);
check('desktop: language select visible in header', s.langVisible);
check('desktop: no horizontal overflow', s.overflow === 0, 'overflow=' + s.overflow);
await d.screenshot({ path: 'shots/home-desktop-after.png' });

// desktop: current section is marked aria-current="page" with an underline
// and a constant weight, so the nav does not shift between pages
await d.goto('http://localhost:8931/age-calculator/', { waitUntil: 'networkidle0', timeout: 30000 });
s = await d.evaluate(() => {
  const a = document.querySelector('.site-head nav a[aria-current="page"]');
  const cs = a ? getComputedStyle(a) : null;
  return { text: a ? a.textContent.trim() : null, bold: cs ? cs.fontWeight : null, underline: cs ? cs.textDecorationLine : null };
});
check('desktop: current section marked aria-current="page", underlined, same weight', s.text === 'Dates' && Number(s.bold) === 500 && s.underline.includes('underline'), JSON.stringify(s));

// French header at tablet widths: nav must stay on one row, no overflow
for (const w of [768, 1024]) {
  const f = await browser.newPage();
  await f.setViewport({ width: w, height: 900 });
  await f.goto('http://localhost:8931/fr/', { waitUntil: 'networkidle0', timeout: 30000 });
  const r = await f.evaluate(() => {
    const nav = document.querySelector('.drawer nav');
    return {
      oneRow: new Set([...nav.querySelectorAll('a')].map((a) => Math.round(a.getBoundingClientRect().top))).size === 1,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  check(`desktop: FR nav one row, no overflow at ${w}px`, r.oneRow && r.overflow === 0, JSON.stringify(r));
  await f.close();
}

await browser.close();
console.log(fails ? `\n${fails} FAILURES` : '\nALL PASS');
process.exit(fails ? 1 : 0);
