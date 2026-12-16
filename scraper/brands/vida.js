// VIDA (Hero) — official price master, city JAIPUR~RAJASTHAN~INDIA. Keeps only models named on the current site.
module.exports = {
  brand: 'VIDA (Hero)',
  source: 'vidaworld.com',
  basis: 'Jaipur (city price master)',
  url: 'https://www.vidaworld.com/',
  run: async (page) => page.evaluate(async () => {
    const r = await fetch('/content/dam/vida/config/price-master.json.gzip');
    const b = await r.arrayBuffer();
    let txt;
    try { txt = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); }
    catch (e) { txt = new TextDecoder().decode(b); }
    const site = document.body.innerText.toUpperCase();
    const rows = JSON.parse(txt).filter((x) => x.city_state_id === 'JAIPUR~RAJASTHAN~INDIA' && x.exShowRoomPrice);
    const m = {};
    for (const x of rows) {
      const name = x.item_name.trim();
      const model = name.replace(/\s*\d+(\.\d+)?\s*kwh.*$/i, '').replace(/\s+RQ$/i, '').trim();
      if (!site.includes(model.toUpperCase().replace('VIDA ', ''))) continue; // not on current site
      const variant = (name.slice(model.length).trim()) || 'Standard';
      const p = Number(x.exShowRoomPrice);
      const k = model + '|' + variant;
      if (!m[k] || p < m[k].price) m[k] = { segment: /DIRT/i.test(model) ? 'Electric (Kids Dirt Bike)' : 'Electric Scooter', model, variant, price: p, note: x.effectivePrice && x.effectivePrice !== x.exShowRoomPrice ? `Effective price after benefits ₹${x.effectivePrice}` : '' };
    }
    return Object.values(m);
  }),
};
