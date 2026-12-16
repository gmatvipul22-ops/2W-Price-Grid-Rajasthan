// Royal Enfield — official configurator price master; file 30 = Rajasthan.
// The configurator page loads the current dated price-master folder; we capture its URL.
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
    await page.goto('https://makeityours.royalenfield.com/configurator/classic-350/', { waitUntil: 'domcontentloaded', timeout: 120000 });
    for (let i = 0; i < 60 && !(seen.price && seen.variant); i++) await page.waitForTimeout(1000);
    page.off('request', onReq);
    if (!seen.price || !seen.variant) throw new Error('Configurator did not load its price files');
    const priceUrl = seen.price.replace(/\/\d+\.json(\?.*)?$/, '/30.json');
    return page.evaluate(async ({ priceUrl, variantUrl }) => {
      const vm = await fetch(variantUrl).then((r) => r.json());
      const pm = await fetch(priceUrl).then((r) => r.json());
      const out = [];
      for (const m of vm.models.IN) for (const mm of m.models) for (const v of mm.variants) {
        const p = pm[v.variantCode];
        out.push({ segment: 'Motorcycle', model: mm.name.trim(), variant: v.name.trim(), price: p ? Number(p.exshowroom) : null, note: p ? '' : 'No Rajasthan price in RE price master' });
      }
      return out;
    }, { priceUrl, variantUrl: seen.variant });
  },
};
