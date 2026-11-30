// Crawl every internal link on Calquna (live site) and report non-200 targets.
// Reads dist HTML, extracts hrefs, resolves internal links, checks live status.
import fs from 'node:fs';
import path from 'node:path';

const DIST = new URL('../dist/', import.meta.url).pathname;
const BASE = 'https://calquna.pages.dev';

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith('.html')) out.push(p);
  }
  return out;
}

const pages = walk(DIST).filter((f) => !f.endsWith('/404.html'));
// Map dist path -> URL path
const pageUrl = (f) => '/' + path.relative(DIST, f).replace(/index\.html$/, '').replace(/\.html$/, '');
const knownPages = new Set(pages.map(pageUrl));
// Anchor ids per page
const anchors = new Map();
for (const f of pages) {
  const html = fs.readFileSync(f, 'utf8');
  const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]));
  anchors.set(pageUrl(f), ids);
}

const links = new Map(); // target -> Set(sources)
for (const f of pages) {
  const html = fs.readFileSync(f, 'utf8');
  const src = pageUrl(f);
  for (const m of html.matchAll(/href="([^"]+)"/g)) {
    const raw = m[1];
    if (!raw || raw.startsWith('mailto:') || raw.startsWith('tel:') || raw.startsWith('javascript:')) continue;
    if (/^https?:\/\//i.test(raw)) {
      // external: only flag calquna.pages.dev links as internal
      if (raw.startsWith(BASE)) {
        const u = new URL(raw);
        add(u.pathname + u.hash, src);
      }
      continue;
    }
    if (raw.startsWith('#')) { add(src + raw, src); continue; }
    const resolved = raw.startsWith('/')
      ? raw
      : path.posix.normalize(path.posix.join(src.replace(/\/$/, ''), raw));
    add(resolved, src);
  }
}
function add(target, src) {
  if (!links.has(target)) links.set(target, new Set());
  links.get(target).add(src);
}

const targets = [...links.keys()].sort();
console.log(`Pages: ${pages.length}, unique internal link targets: ${targets.length}`);

const bad = [];
const checked = new Map(); // path -> status
for (const t of targets) {
  const [p, hash] = t.split('#');
  const urlPath = p === '' ? '/' : p;
  let status;
  if (checked.has(urlPath)) {
    status = checked.get(urlPath);
  } else {
    try {
      const res = await fetch(BASE + urlPath, { method: 'GET', redirect: 'follow' });
      status = res.status;
      // consume body so connection closes
      await res.text();
    } catch (e) {
      status = 'ERR ' + e.message;
    }
    checked.set(urlPath, status);
  }
  if (status !== 200) {
    bad.push({ target: t, status, sources: [...links.get(t)].slice(0, 5) });
    continue;
  }
  if (hash) {
    const ids = anchors.get(urlPath.endsWith('/') ? urlPath : urlPath + '/') ||
                anchors.get(urlPath) || new Set();
    // anchor lookup: page url may be stored with trailing slash
    const key = [...anchors.keys()].find(k => k === urlPath || k === urlPath + '/' || k + '/' === urlPath);
    const set = key ? anchors.get(key) : new Set();
    if (!set.has(hash)) bad.push({ target: t, status: '200 but missing anchor #' + hash, sources: [...links.get(t)].slice(0, 5) });
  }
}

console.log(`\nChecked ${checked.size} unique page targets live.`);
if (bad.length === 0) console.log('ALL INTERNAL LINKS OK — every target returned 200 and every anchor exists.');
else {
  console.log(`\n${bad.length} PROBLEM(S):`);
  for (const b of bad) console.log(JSON.stringify(b, null, 2));
}
// Also list any orphan dist pages never linked to (informational)
const linked = new Set([...links.keys()].map(t => t.split('#')[0]).map(p => p === '' ? '/' : p));
const orphans = pages.map(pageUrl).filter(u => !linked.has(u) && !linked.has(u + '/') && u !== '/');
console.log('\nOrphan pages (in dist, never linked internally):', orphans.length ? orphans : 'none');
