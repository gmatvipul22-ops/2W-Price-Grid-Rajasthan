// Ola Electric — book.olaelectric.com price breakup for Jaipur PIN 302001.
module.exports = {
  brand: 'Ola Electric',
  source: 'olaelectric.com (booking)',
  basis: 'Pincode 302001 (Jaipur)',
  url: 'https://book.olaelectric.com/',
  run: async (page) => page.evaluate(async () => {
    // Find a Jaipur store id for this PIN (falls back to the one seen in Oct 2026).
    let bu = 'DC-Jaipur-Jaipur-6';
    const listed = [];
    for (const c of ['SCOOTER', 'BIKE']) {
      try {
        const j = await fetch('/catalog/scooter-varients/IN/en?category=' + c).then((r) => r.json());
        for (const v of j.data.product_variants_list || []) if (!v.disallow_new_purchase) listed.push({ entity: v.entity_id, cat: c });
      } catch (e) { /* skip */ }
    }
    // Map product entity -> colour ids via the detail endpoint (ids are sequential).
    const colours = {};
    const ids = [...Array(400).keys()];
    for (let i = 0; i < ids.length; i += 40) {
      await Promise.all(ids.slice(i, i + 40).map(async (x) => {
        try {
          const d = await fetch(`/catalog/scooter-varients-detail/${x}/INDIA`).then((r) => r.json());
          const cp = d.data && d.data.catalog_pricing_details && d.data.catalog_pricing_details[0];
          if (cp) colours[cp.product_details.product_id] = colours[cp.product_details.product_id] || { name: cp.product_details.name, cols: (cp.product_options_details.COLOR || []).map((k) => k.id) };
        } catch (e) { /* none */ }
      }));
    }
    const out = [];
    for (const { entity, cat } of listed) {
      const info = colours[entity];
      if (!info) continue;
      let got = null;
      for (const col of info.cols.slice(0, 3)) {
        const s = await fetch(`/api/delivery/get-service?pincode=302001&product_id=${entity}&color_id=${col}&remove_addon=false&business_unit_id=${bu}`).then((r) => r.json()).catch(() => null);
        const pb = s && s.data && s.data.price_breakup_response;
        if (pb) {
          if (s.data.tentative_dispatch_date && s.data.tentative_dispatch_date.store_details) bu = s.data.tentative_dispatch_date.store_details.business_unit_id || bu;
          const prod = pb.price_break_up_unit_pojo_list[0].breakup.find((b) => b.key === 'product');
          const sub = pb.price_break_up_unit_pojo_list[0].breakup.find((b) => b.key === 'fame_subsidy');
          got = { price: Number(String(prod.value).replace(/\D/g, '')), eff: pb.total_amount, sub: sub ? sub.value : '' };
          break;
        }
      }
      const name = info.name.replace(/^Ola\s*/i, '');
      const m = name.match(/^(.*?)\s*(\d+(\.\d+)?\s*kWh)$/i);
      out.push({ segment: cat === 'BIKE' ? 'Electric Motorcycle' : 'Electric Scooter', model: m ? m[1] : name, variant: m ? m[2].replace(/\s+/, ' ') : 'Standard',
        price: got ? got.price : null,
        note: got ? (got.eff && got.eff !== got.price ? `Before PM E-Drive subsidy (effective ₹${got.eff})` : '') : 'No Jaipur price on Ola booking site' });
    }
    return out;
  }),
};
