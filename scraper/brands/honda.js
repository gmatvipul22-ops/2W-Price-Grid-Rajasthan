// Honda — honda2wheelersindia.com productPrice API, state Rajasthan, every listed variant.
// The API is slow (~20 s per call), so calls run in parallel.
const SEG = { 'Bigwing Motorcycles': 'Motorcycle', 'Electric Vehicle': 'Electric Scooter', 'Motorcycles': 'Motorcycle', 'Scooter': 'Scooter' };
module.exports = {
  brand: 'Honda',
  source: 'honda2wheelersindia.com',
  basis: 'Rajasthan (state)',
  url: 'https://www.honda2wheelersindia.com/scooter/activa110',
  run: async (page) => page.evaluate(async (SEG) => {
    const F = async (u, ms = 120000) => { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); try { return await fetch(u, { signal: c.signal }).then((r) => r.json()); } finally { clearTimeout(t); } };
    const models = [];
    for (const cat of Object.keys(SEG)) {
      const d = (await F('/api/form/model?category=' + encodeURIComponent(cat))).data || [];
      for (const m of d) if (!models.find((x) => x.model_code === m.model_code)) models.push(m);
    }
    const jobs = [];
    for (const m of models) {
      let vs = [];
      try { vs = (await F('/api/form/variant_v2?model_name=' + encodeURIComponent(m.model_name))).data || []; } catch (e) { /* none */ }
      for (const v of vs) jobs.push([m, v.variant_name, v.model_code || m.model_code]);
    }
    const out = [];
    await Promise.all(jobs.map(async ([m, vn, mc]) => {
      let price = null;
      try {
        const j = await F(`/api/form/productPrice?model_code=${encodeURIComponent(mc)}&state=Rajasthan&variant=${encodeURIComponent(vn)}`);
        const p = j.data && j.data[0] && j.data[0].ex_show_room_price;
        price = p ? Number(String(p).replace(/\D/g, '')) : null;
      } catch (e) { return; }
      const brand = m.category === 'Bigwing Motorcycles' ? 'Honda (BigWing)' : 'Honda';
      const model = m.model_name.replace(/\.$/, '').trim();
      out.push({ brand, segment: (/ADV160/i.test(model) ? 'Scooter' : SEG[m.category]), model, variant: vn.replace(/\.$/, '').trim(), price,
        note: price ? '' : 'No Rajasthan price on honda2wheelersindia.com' });
    }));
    const seen = new Set();
    return out.filter((r) => { const k = r.brand + r.model + r.variant; if (seen.has(k)) return false; seen.add(k); return true; });
  }, SEG),
};
