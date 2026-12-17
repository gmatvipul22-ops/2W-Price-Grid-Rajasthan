// Monthly refresh: opens each brand's official website in a headless browser,
// reads its Jaipur / Rajasthan ex-showroom prices, compares with last month,
// and writes docs/data/prices.json (what the app shows) plus a monthly history file.
//
// Usage:  node scraper/run.js            (all brands)
//         node scraper/run.js hero tvs   (only these brands; others keep last month's rows)

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const DATA = path.join(__dirname, '..', 'docs', 'data');
const BRANDS = ['hero', 'vida', 'tvs', 'bajaj', 'chetak', 'honda', 'royalenfield', 'suzuki', 'yamaha', 'ather', 'ola'];
const BRAND_TIMEOUT_MS = 15 * 60 * 1000;

const today = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10); // IST date
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const keyOf = (r) => `${r.brand} | ${r.model} | ${r.variant}`;

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return fallback; }
}

function withTimeout(promise, ms, label) {
  let t;
  return Promise.race([promise, new Promise((_, rej) => { t = setTimeout(() => rej(new Error(`${label} timed out`)), ms); })]).finally(() => clearTimeout(t));
}

async function scrapeBrand(browser, name) {
  const mod = require(`./brands/${name}.js`);
  const context = await browser.newContext({
    locale: 'en-IN',
    timezoneId: 'Asia/Kolkata',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
    viewport: { width: 1366, height: 900 },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(120000);
  try {
    if (mod.url) {
      await page.goto(mod.url, { waitUntil: 'domcontentloaded', timeout: 120000 });
      await page.waitForTimeout(4000);
    }
    const rows = await withTimeout(mod.run(page), BRAND_TIMEOUT_MS, mod.brand);
    // A brand can flag a model whose page failed: its last known prices are kept.
    const keep = (rows || []).filter((r) => r && r.keep_previous && r.model).map((r) => ({ brand: r.brand || mod.brand, model: String(r.model).trim(), note: r.note || '' }));
    return {
      mod,
      keep,
      rows: (rows || [])
        .filter((r) => r && !r.keep_previous && r.model && r.variant)
        .map((r) => ({
          brand: r.brand || mod.brand,
          segment: r.segment || 'Motorcycle',
          model: String(r.model).trim(),
          variant: String(r.variant).trim(),
          price: Number.isFinite(r.price) && r.price > 0 ? Math.round(r.price) : null,
          basis: mod.basis,
          source: mod.source,
          note: r.note || '',
        })),
    };
  } finally {
    await context.close();
  }
}

(async () => {
  const only = process.argv.slice(2).map((s) => s.toLowerCase());
  const todo = only.length ? BRANDS.filter((b) => only.includes(b)) : BRANDS;

  const prevFile = readJson(path.join(DATA, 'prices.json'), { rows: [] });
  const prevRows = prevFile.rows || [];
  const prevById = new Map(prevRows.map((r) => [r.id, r]));
  const prevByNorm = new Map(prevRows.map((r) => [norm(r.id), r]));

  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || undefined });
  const log = { ran_at: new Date().toISOString(), brands: {} };
  const fresh = [];
  const refreshedBrands = new Set();
  const keepModels = new Set(); // "brand|model" whose page failed this time

  for (const name of todo) {
    const started = Date.now();
    try {
      const { mod, rows, keep } = await scrapeBrand(browser, name);
      keep.forEach((k) => keepModels.add(k.brand + '|' + k.model));
      const priced = rows.filter((r) => r.price != null).length;
      const brandsHere = new Set(rows.map((r) => r.brand));
      const before = prevRows.filter((r) => brandsHere.has(r.brand)).length;
      if (priced === 0) throw new Error('no prices returned');
      fresh.push(...rows);
      rows.forEach((r) => refreshedBrands.add(r.brand));
      log.brands[mod.brand] = {
        ok: true, rows: rows.length, priced, seconds: Math.round((Date.now() - started) / 1000),
        warning: before && rows.length < before * 0.5 ? `Only ${rows.length} rows vs ${before} last time — check the site` : undefined,
      };
      console.log(`✓ ${mod.brand}: ${rows.length} rows (${priced} priced)`);
    } catch (e) {
      log.brands[name] = { ok: false, error: String(e.message || e).slice(0, 300), seconds: Math.round((Date.now() - started) / 1000) };
      console.log(`✗ ${name}: ${e.message}`);
    }
  }
  await browser.close();

  // A re-run on the same day keeps comparing with the previous month, not with this
  // morning's run. "New" and "no longer listed" are only shown once both snapshots come
  // from this scraper (the first automatic run is a baseline: the hand-collected seed
  // data names some variants differently).
  const sameDay = prevFile.checked_on === today;
  const baseline = sameDay ? (prevFile.auto ? !!prevFile.baseline : true) : !prevFile.auto;
  const prevPriceOf = (p) => (p.checked_on === today ? (p.prev_price ?? null) : p.price);

  // Build this month's table.
  const out = [];
  const usedIds = new Set();
  for (const r of fresh) {
    let id = keyOf(r);
    if (usedIds.has(id)) continue;
    usedIds.add(id);
    const prev = prevById.get(id) || prevByNorm.get(norm(id));
    const isNew = baseline ? false : prev ? (prev.checked_on === today ? !!prev.is_new : false) : true;
    out.push({ id, ...r, prev_price: prev ? prevPriceOf(prev) : null, checked_on: today, is_new: isNew });
  }
  // Brands not refreshed this time keep last month's rows, clearly marked.
  for (const r of prevRows) {
    if (refreshedBrands.has(r.brand) && !keepModels.has(r.brand + '|' + r.model)) continue;
    if (r.price == null && r.variant === 'All') continue; // old placeholder row
    if (usedIds.has(r.id)) continue;
    usedIds.add(r.id);
    if (r.checked_on === today && !r.stale) { out.push(baseline ? { ...r, is_new: false } : r); continue; } // collected earlier today
    out.push({ ...r, prev_price: r.prev_price ?? null, is_new: false, note: (r.stale ? r.note : `Not refreshed on ${today} (site error) — last checked ${r.checked_on}. ${r.note || ''}`).trim(), stale: true });
  }
  // Variants that disappeared from a refreshed brand's site.
  const outNorm = new Set(out.map((o) => norm(o.id)));
  let dropped = [];
  if (!baseline) {
    const earlier = sameDay ? (prevFile.dropped || []) : [];
    const gone = prevRows.filter((r) => refreshedBrands.has(r.brand) && r.checked_on !== today && !outNorm.has(norm(r.id)))
      .map((r) => ({ id: r.id, brand: r.brand, model: r.model, variant: r.variant, last_price: r.price, last_checked: r.checked_on }));
    const seenDrop = new Set();
    dropped = [...earlier, ...gone].filter((d) => !outNorm.has(norm(d.id)) && !seenDrop.has(d.id) && seenDrop.add(d.id));
  }

  out.sort((a, b) => a.brand.localeCompare(b.brand) || a.model.localeCompare(b.model) || (a.price ?? 1e12) - (b.price ?? 1e12));

  const okCount = Object.values(log.brands).filter((b) => b.ok).length;
  log.summary = { brands_ok: okCount, brands_failed: todo.length - okCount, rows: out.length, dropped: dropped.length };

  if (okCount === 0) {
    fs.writeFileSync(path.join(DATA, 'run-log.json'), JSON.stringify(log, null, 1));
    console.error('Every brand failed — keeping last month\'s data unchanged.');
    process.exit(1);
  }

  fs.mkdirSync(path.join(DATA, 'history'), { recursive: true });
  fs.writeFileSync(path.join(DATA, 'prices.json'), JSON.stringify({ checked_on: today, auto: true, baseline, rows: out, dropped }, null, 0));
  fs.writeFileSync(path.join(DATA, 'history', `${today.slice(0, 7)}.json`), JSON.stringify({ month: today.slice(0, 7), checked_on: today, rows: out }));
  // List of every saved month, newest first, so the site can show one column per month.
  const months = fs.readdirSync(path.join(DATA, 'history')).filter((f) => /^\d{4}-\d{2}\.json$/.test(f)).sort().reverse().map((f) => {
    const m = f.slice(0, 7);
    if (m === today.slice(0, 7)) return { month: m, checked_on: today };
    try { const h = JSON.parse(fs.readFileSync(path.join(DATA, 'history', f), 'utf8')); return { month: m, checked_on: h.checked_on || (h.rows && h.rows[0] && h.rows[0].checked_on) || null, ...(h.backfilled ? { backfilled: true } : {}) }; }
    catch { return { month: m, checked_on: null }; }
  });
  fs.writeFileSync(path.join(DATA, 'history', 'index.json'), JSON.stringify({ months }, null, 1));
  fs.writeFileSync(path.join(DATA, 'run-log.json'), JSON.stringify(log, null, 1));
  console.log(`Saved ${out.length} rows (${okCount}/${todo.length} brands refreshed, ${dropped.length} dropped variants).`);
})();
