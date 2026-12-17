// Ola Electric — book.olaelectric.com price breakup for Jaipur PIN 302001.
// The booking site only prices after a PIN code is entered, so the scraper types 302001
// into the site's own PIN box first (as a buyer would), then reads each variant's price.
module.exports = {
  brand: 'Ola Electric',
  source: 'olaelectric.com (booking)',
  basis: 'Pincode 302001 (Jaipur)',
  url: 'https://book.olaelectric.com/',
  run: async (page) => {
    // Enter the PIN in the booking flow so the site sets up a Jaipur session.
    let storeId = null;
    page.on('response', async (res) => {
      if (/\/api\/delivery\/get-service/.test(res.url())) {
        try { const j = await res.json(); storeId = storeId || (j.data && j.data.tentative_dispatch_date && j.data.tentative_dispatch_date.store_details && j.data.tentative_dispatch_date.store_details.business_unit_id); } catch (e) { /* ignore */ }
      }
    });
    try {
      await page.waitForSelector('#pin', { timeout: 60000 });
      await page.fill('#pin', '302001');
      await page.waitForTimeout(3000);
      const cont = page.locator('button:has-text("Continue")').last();
      if (await cont.isVisible()) await cont.click();
      await page.waitForTimeout(6000);
    } catch (e) { /* continue; API calls below may still work */ }

    return page.evaluate(async (bu0) => {
      let bu = bu0 || 'DC-Jaipur-Jaipur-6';
      const listed = [];
      for (const c of ['SCOOTER', 'BIKE']) {
        try {
          const j = await fetch('/catalog/scooter-varients/IN/en?category=' + c).then((r) => r.json());
          for (const v of j.data.product_variants_list || []) if (!v.disallow_new_purchase) listed.push({ entity: v.entity_id, pid: v.product_id, name: v.product_name, cat: c });
        } catch (e) { /* skip */ }
      }
      // Each variant's colours, from its own catalog entry (looked up by its product number).
      const colours = {};
      await Promise.all(listed.map(async (v) => {
        try {
          const d = await fetch(`/catalog/scooter-varients-detail/${v.pid}/INDIA`).then((r) => r.json());
          const cp = d.data && d.data.catalog_pricing_details && d.data.catalog_pricing_details[0];
          if (cp) colours[v.entity] = { name: cp.product_details.name || v.name, cols: (cp.product_options_details.COLOR || []).map((k) => k.id) };
        } catch (e) { /* none */ }
      }));
      const out = [];
      for (const { entity, cat } of listed) {
        const info = colours[entity];
        if (!info) continue;
        let got = null;
        for (const col of info.cols.slice(0, 4)) {
          const s = await fetch(`/api/delivery/get-service?pincode=302001&product_id=${entity}&color_id=${col}&remove_addon=false&business_unit_id=${bu}`).then((r) => r.json()).catch(() => null);
          const pb = s && s.data && s.data.price_breakup_response;
          if (pb) {
            const sd = s.data.tentative_dispatch_date && s.data.tentative_dispatch_date.store_details;
            if (sd && sd.business_unit_id) bu = sd.business_unit_id;
            const prod = pb.price_break_up_unit_pojo_list[0].breakup.find((b) => b.key === 'product');
            got = { price: Number(String(prod.value).replace(/\D/g, '')), eff: pb.total_amount };
            break;
          }
        }
        const name = info.name.replace(/^Ola\s*/i, '');
        const m = name.match(/^(.*?)\s*(\d+(\.\d+)?\s*kWh)$/i);
        out.push({ segment: cat === 'BIKE' ? 'Electric Motorcycle' : 'Electric Scooter', model: m ? m[1] : name, variant: m ? m[2].replace(/\s+/, ' ') : 'Standard',
          price: got ? got.price : null,
          note: got ? (got.eff && got.eff < got.price ? `Before PM E-Drive subsidy (effective ₹${got.eff})` : '') : 'No Jaipur price on Ola booking site' });
      }
      return out;
    }, storeId);
  },
};
