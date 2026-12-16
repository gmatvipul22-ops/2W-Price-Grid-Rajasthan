// Bajaj Auto — ex-showroom (ESRP) from bajajauto.com's on-road-price API, state RJ.
module.exports = {
  brand: 'Bajaj Auto',
  source: 'bajajauto.com',
  basis: 'Rajasthan (state)',
  url: 'https://www.bajajauto.com/bikes/pulsar/pulsar-n160',
  run: async (page) => page.evaluate(async () => {
    const all = (await fetch('/api/mc/getAllModels').then((r) => r.json())).Data;
    const codes = new Map();
    for (const m of all) {
      codes.set(m.ModelCode, m.ModelName);
      try {
        const h = await fetch(m.ModelUrl).then((r) => r.text());
        for (const x of h.matchAll(/class="variant-btn[^"]*"[^>]*data-modelcode="([0-9A-Z]{6})"[^>]*data-colorcode="([0-9A-Z]{2})"/g)) {
          if (!codes.has(x[1] + x[2])) codes.set(x[1] + x[2], m.ModelName);
        }
      } catch (e) { /* keep base code */ }
    }
    const out = {};
    await Promise.all([...codes.entries()].map(async ([c, model]) => {
      try {
        const j = await fetch(`/api/getOrpByModelCode?modelCode=${c}&stateCode=RJ`).then((r) => r.json());
        const R = j.Data.Output.Response;
        if (R.State.Value !== 'RJ') return;
        const variant = R.DisplayName.Value.trim();
        const price = Number(String(R.ESRP.Value).replace(/\D/g, ''));
        const k = model + '|' + variant;
        if (price && (!out[k] || price < out[k].price)) {
          out[k] = { segment: /freedom/i.test(model) ? 'Motorcycle (CNG)' : 'Motorcycle', model: model.trim(), variant, price };
        }
      } catch (e) { /* skip */ }
    }));
    return Object.values(out);
  }),
};
