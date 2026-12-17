// Royal Enfield — official configurator price master; file 30 = Rajasthan.
// First tries to read the current dated folder from the configurator page. If that page
// doesn't load (it can be slow or blocked on GitHub's machines), it finds the newest dated
// folder itself by checking recent dates on Royal Enfield's own file server.
const BASE = 'https://reconfiguratorprod.royalenfield.com/jsons/';
const DEFAULT_VARIANT_MASTER = BASE + 'product-variant-master/product-variant-master-D4G-30-09-2026.json';

const ddmmyyyy = (d) => `${String(d.getUTCDate()).padStart(2, '0')}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${d.getUTCFullYear()}`;

async function getJson(url) {
  const r = await fetch(url);
  if (!r.ok) return null;
  try { return await r.json(); } catch (e) { return null; }
}

module.exports = {
  brand: 'Royal Enfield',
  source: 'royalenfield.com (configurator)',
  basis: 'Rajasthan (state)',
  url: null, // navigates itself
  run: async (page) => {
    const seen = { price: null, variant: null };
    const onReq = (req) => {
      const u = req.url();
      if (/\/jsons\/product-price-master\//.test(u)) seen.price = u;
      if (/\/jsons\/product-variant-master\//.test(u)) seen.variant = u;
    };
    page.on('request', onReq);
    try {
      await page.goto('https://makeityours.royalenfield.com/configurator/classic-350/', { waitUntil: 'domcontentloaded', timeout: 90000 });
      for (let i = 0; i < 60 && !(seen.price && seen.variant); i++) await page.waitForTimeout(1000);
    } catch (e) { /* fall back below */ }
    page.off('request', onReq);

    let pm = null, priceFolder = null;
    if (seen.price) {
      priceFolder = seen.price.replace(/\/\d+\.json(\?.*)?$/, '');
      pm = await getJson(priceFolder + '/30.json');
    }
    if (!pm) {
      // Newest dated folder within the last 200 days.
      const today = new Date();
      for (let back = 0; back <= 200 && !pm; back++) {
        const d = new Date(today.getTime() - back * 86400000);
        const folder = BASE + 'product-price-master/' + ddmmyyyy(d);
        const j = await getJson(folder + '/30.json');
        if (j && Object.keys(j).length > 50) { pm = j; priceFolder = folder; }
      }
    }
    if (!pm) throw new Error('Could not find a Royal Enfield price file for Rajasthan');

    const vm = (seen.variant && await getJson(seen.variant)) || await getJson(DEFAULT_VARIANT_MASTER);
    if (!vm) throw new Error('Could not load Royal Enfield variant names');

    const out = [];
    for (const m of vm.models.IN) for (const mm of m.models) for (const v of mm.variants) {
      const p = pm[v.variantCode];
      out.push({ segment: 'Motorcycle', model: mm.name.trim(), variant: v.name.trim(), price: p ? Number(p.exshowroom) : null,
        note: p ? '' : 'No Rajasthan price in Royal Enfield price file' });
    }
    return out;
  },
};
