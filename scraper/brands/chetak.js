// Bajaj Chetak — chetak.com's ex-showroom price API with state Rajasthan.
// Model codes are read from each Chetak model page (their own hidden fields), because
// chetak.com's model-list feed has been unreliable (HTTP 504 in Dec 2026).
module.exports = {
  brand: 'Bajaj Auto (Chetak)',
  source: 'chetak.com',
  basis: 'Rajasthan (official price API)',
  url: 'https://www.chetak.com/',
  run: async (page) => page.evaluate(async () => {
    const F = async (u, opt = {}) => { const c = new AbortController(); const t = setTimeout(() => c.abort(), 30000); try { return await fetch(u, { ...opt, signal: c.signal }); } finally { clearTimeout(t); } };
    const links = [...new Set([...document.querySelectorAll('a')].map((a) => a.href.split('#')[0].split('?')[0]))]
      .filter((h) => /chetak\.com\/series-\d+\/[a-z0-9-]+$/i.test(h));
    const models = new Map();
    await Promise.all(links.map(async (l) => {
      try {
        const h = await (await F(l)).text();
        const g = (k) => (h.match(new RegExp('id="' + k + '"[^>]*value="([^"]*)"')) || h.match(new RegExp('value="([^"]*)"[^>]*id="' + k + '"')) || [])[1];
        const mc = g('hdnModelCode'), item = g('hdnItemId');
        const name = (l.split('/').pop().match(/c?(\d{4})/i) || [])[1];
        if (mc && item && name) models.set('C' + name, { mc, item });
      } catch (e) { /* skip page */ }
    }));
    const out = [];
    for (const [variant, m] of models) {
      for (const code of [m.mc, m.mc.slice(0, 6)]) {
        try {
          const body = new URLSearchParams({ state: 'Rajasthan', city: '', modelCode: code, dealerCode: '', itemId: m.item, bu: 'UB', latitude: '26.9124', longitude: '75.7873' });
          const j = await (await F('/api/excellon/ub/exShowroomPrice', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' }, body })).json();
          if (j.IsRequestSuccessfull && j.ExShowRoomPrice) {
            out.push({ segment: 'Electric Scooter', model: 'Chetak', variant, price: Number(String(j.ExShowRoomPrice).replace(/\D/g, '')) });
            break;
          }
        } catch (e) { /* try next code */ }
      }
    }
    return out;
  }),
};
