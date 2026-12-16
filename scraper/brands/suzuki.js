// Suzuki — suzukimotorcycle.co.in get-product-price, Rajasthan (26) → Jaipur district (43).
const SCOOTERS = ['access', 'burgman', 'avenis'];
module.exports = {
  brand: 'Suzuki',
  source: 'suzukimotorcycle.co.in',
  basis: 'Rajasthan → Jaipur district',
  url: 'https://www.suzukimotorcycle.co.in/product-details/avenis',
  run: async (page) => page.evaluate(async (SCOOTERS) => {
    const ph = await fetch('/products').then((r) => r.text());
    const slugs = [...new Set([...ph.matchAll(/product-details\/([a-z0-9-]+)/g)].map((m) => m[1]))];
    const tok = document.querySelector('meta[name="csrf-token"]').content;
    const out = [];
    for (const s of slugs) {
      const h = await fetch('/product-details/' + s).then((r) => r.text());
      const pid = (h.match(/id="product_id"[^>]*value="([^"]+)"/) || h.match(/value="([^"]+)"[^>]*id="product_id"/) || [])[1];
      const title = ((h.match(/<title>([^<|]*)/) || [])[1] || s).replace(/Price.*$/i, '').replace(/^Suzuki\s*/i, '').trim();
      if (!pid) continue;
      const j = await fetch('/get-product-price', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-CSRF-TOKEN': tok, 'X-Requested-With': 'XMLHttpRequest' }, body: `district_id=43&state_id=26&product_id=${pid}` }).then((r) => r.json()).catch(() => ({}));
      for (const x of j.data || []) {
        const seg = /e-access/.test(s) ? 'Electric Scooter' : SCOOTERS.some((k) => s.includes(k)) ? 'Scooter' : 'Motorcycle';
        out.push({ segment: seg, model: title, variant: x.variant_name.trim(), price: Number(String(x.amount).replace(/\D/g, '')) });
      }
    }
    return out;
  }, SCOOTERS),
};
