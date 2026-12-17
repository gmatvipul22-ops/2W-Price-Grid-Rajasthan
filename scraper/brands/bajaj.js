// Bajaj Auto — bajajauto.com's own price feed (POST /api/product-prices, stateCode RJ).
// One call returns every model and colour with its Rajasthan ex-showroom price (esrp).
// Bajaj's three-wheelers and quadricycles in the same feed are left out.
const TWO_WHEELERS = /^(pulsar|dominar|avenger|platina|ct|freedom)/i;
const MODEL_RE = /^(Pulsar\s+(?:N|NS|RS)\s?\d+Z?|Pulsar\s+\d+F?|Dominar(?:\s+D)?\s+\d+|Avenger\s+\d+\s+\w+|Platina\s+\d+|CT\s+\d+\s*X?|Freedom\s+\d+)/i;

module.exports = {
  brand: 'Bajaj Auto',
  source: 'bajajauto.com',
  basis: 'Rajasthan (state)',
  url: 'https://www.bajajauto.com/bikes/pulsar/pulsar-n160',
  run: async (page) => {
    const items = await page.evaluate(async () => {
      const r = await fetch('/api/product-prices', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ stateCode: 'RJ', country: 'IN' }) });
      if (!r.ok) throw new Error('product-prices returned HTTP ' + r.status);
      return (await r.json()).items || [];
    });
    const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rawCols = [...new Set(items.map((i) => (i.colorName || '').trim()).filter(Boolean))];
    const colours = [...new Set(rawCols.flatMap((c) => [c, c.replace(/-/g, ' ').replace(/\s+/g, ' ')]))].sort((a, b) => b.length - a.length);
    // "PULSAR 125" -> "Pulsar 125"; short codes like "CT" stay as they are.
    const tidy = (s) => s.split(' ').map((w) => (w.length > 2 && w === w.toUpperCase() && !/\d/.test(w) ? w[0] + w.slice(1).toLowerCase() : w)).join(' ');
    const out = {};
    for (const i of items) {
      if (!TWO_WHEELERS.test(i.brand || '')) continue;
      const price = i.statePricing && Number(i.statePricing.esrp);
      if (!price) continue;
      let core = String(i.name || '').replace(/^BAJAJ[\s-]IN[\s-]/i, '').replace(/\s+/g, ' ').trim();
      for (const c of colours) core = core.replace(new RegExp('\\s+' + esc(c) + '$', 'i'), '').trim();
      core = core.replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
      for (const c of colours) core = core.replace(new RegExp('\\s+' + esc(c) + '$', 'i'), '').trim();
      const m = core.match(MODEL_RE);
      const model = tidy(m ? m[1].replace(/\s+/g, ' ') : core);
      const variant = (m ? core.slice(m[0].length) : '').replace(/^[\s-]+/, '').trim() || 'Standard';
      const k = model + '|' + variant;
      if (!out[k] || price < out[k].price) {
        out[k] = { segment: /freedom/i.test(model) ? 'Motorcycle (CNG)' : 'Motorcycle', model, variant, price };
      }
    }
    return Object.values(out);
  },
};
