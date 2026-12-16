// TVS Motor — petrol models from tvsmotor.com's price API (state Rajasthan = 420000012);
// EVs from each EV page's own price section set to Rajasthan → Jaipur.
const PETROL = {
  'JUPITER': ['Scooter', 'Jupiter 110'],
  'JUPITER 125': ['Scooter', 'Jupiter 125'],
  'TVS NTORQ 125': ['Scooter', 'NTorq 125'],
  'TVS NTORQ 150': ['Scooter', 'NTorq 150'],
  'TVS Zest 110': ['Scooter', 'Zest 110'],
  'TVS XL 100': ['Moped', 'XL100'],
  'TVS Sport': ['Motorcycle', 'Sport'],
  'New Radeon': ['Motorcycle', 'Radeon'],
  'TVS Raider': ['Motorcycle', 'Raider 125'],
  'Apache RTR 160 2V': ['Motorcycle', 'Apache RTR 160 2V'],
  'Apache RTR 160 4V': ['Motorcycle', 'Apache RTR 160 4V'],
  'Apache RTR 180': ['Motorcycle', 'Apache RTR 180'],
  'Apache RTR 200 4V': ['Motorcycle', 'Apache RTR 200 4V'],
  'Apache RTR 310': ['Motorcycle', 'Apache RTR 310'],
  'Apache RR 310': ['Motorcycle', 'Apache RR 310'],
  'Apache RTX': ['Motorcycle', 'Apache RTX 300'],
  'TVS Ronin': ['Motorcycle', 'Ronin'],
};
const EV_PAGES = [
  ['https://www.tvsmotor.com/electric-scooters/tvs-iqube', 'iQube'],
  ['https://www.tvsmotor.com/electric-scooters/tvs-orbiter', 'Orbiter'],
  ['https://www.tvsmotor.com/electric-scooters/tvs-x', 'X'],
];

module.exports = {
  brand: 'TVS Motor',
  source: 'tvsmotor.com',
  basis: 'Rajasthan (state); EVs Jaipur',
  url: 'https://www.tvsmotor.com/tvs-raider',
  run: async (page) => {
    const out = [];
    const petrol = await page.evaluate(async (names) => {
      const res = [];
      for (const n of names) {
        try {
          const j = await fetch(`/api/GetVehicleDetails?vehicle=${encodeURIComponent(n)}&stateCode=420000012&modelIds=&partIds=`).then((r) => r.json());
          for (const x of j || []) res.push([n, x.VariantNameExtension, x.Price]);
        } catch (e) { /* skip */ }
      }
      return res;
    }, Object.keys(PETROL));
    const seen = {};
    for (const [n, v, p] of petrol) {
      if (!v || v === 'null' || !p) continue;
      const [segment, model] = PETROL[n];
      const variant = v.replace(/^TVS RONIN\s*[–-]\s*/i, '').replace(/^Apache R[RT]R? 310\s*/i, '').trim();
      const k = model + '|' + variant;
      const price = Number(p);
      if (!seen[k] || price < seen[k].price) seen[k] = { segment, model, variant, price };
    }
    out.push(...Object.values(seen));

    for (const [url, model] of EV_PAGES) {
      try {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
        await page.waitForSelector('#priceSectionStatesDropDown', { timeout: 30000, state: 'attached' });
        const ev = await page.evaluate(async () => {
          const wait = (ms) => new Promise((r) => setTimeout(r, ms));
          const pick = async (id, txt) => {
            const s = document.getElementById(id);
            const o = [...s.options].find((x) => x.text.trim() === txt);
            if (!o) return false;
            s.value = o.value;
            if (window.jQuery) { if (jQuery(s).selectpicker) jQuery(s).selectpicker('refresh'); jQuery(s).trigger('change'); } else s.dispatchEvent(new Event('change', { bubbles: true }));
            await wait(3000);
            return true;
          };
          if (!(await pick('priceSectionStatesDropDown', 'Rajasthan'))) return { err: 'Rajasthan not offered' };
          if (!(await pick('priceSectionCityDropDown', 'Jaipur'))) return { err: 'Jaipur not offered' };
          const grab = () => { const m = document.body.innerText.match(/Ex-Showroom Price[^\n]*\n?(?:\([^)]*\)\n)?\s*₹\s*([\d\s,]+)/i); return m ? Number(m[1].replace(/\D/g, '')) : null; };
          const v = document.getElementById('priceSectionVariantList');
          const res = [];
          for (const o of [...v.options]) {
            v.value = o.value;
            if (window.jQuery) { if (jQuery(v).selectpicker) jQuery(v).selectpicker('refresh'); jQuery(v).trigger('change'); }
            await wait(2500);
            res.push([o.text.trim(), grab()]);
          }
          return { res };
        });
        if (ev.err) { out.push({ segment: 'Electric Scooter', model, variant: 'All', price: null, note: `No Jaipur price on tvsmotor.com (${ev.err})` }); continue; }
        for (const [name, price] of ev.res) {
          if (!price) continue;
          out.push({ segment: 'Electric Scooter', model, variant: name.replace(/^TVS\s*/i, '').replace(new RegExp('^' + model + '\\s*', 'i'), '').trim() || 'Standard', price, note: 'Incl. charger & GST; before PM E-Drive subsidy' });
        }
      } catch (e) { /* page failed; others continue */ }
    }
    return out;
  },
};
