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
          const fire = (s) => { if (window.jQuery) { if (jQuery(s).selectpicker) jQuery(s).selectpicker('refresh'); jQuery(s).trigger('change'); } else s.dispatchEvent(new Event('change', { bubbles: true })); };
          const findOpt = (id, txt) => [...document.getElementById(id).options].find((x) => x.text.trim().toLowerCase() === txt.toLowerCase());
          // Wait (up to `ms`) for an option to appear in a dropdown; the city list loads after the state is picked.
          const waitOpt = async (id, txt, ms) => { for (let t = 0; t < ms; t += 500) { const o = findOpt(id, txt); if (o) return o; await wait(500); } return null; };
          const choose = async (id, txt, ms) => { const o = await waitOpt(id, txt, ms); if (!o) return false; const s = document.getElementById(id); s.value = o.value; fire(s); return true; };
          const grab = () => { const m = document.body.innerText.match(/Ex-Showroom Price[^\n]*\n?(?:\([^)]*\)\n)?\s*₹\s*([\d\s,]+)/i); return m ? Number(m[1].replace(/\D/g, '')) : null; };

          if (!(await choose('priceSectionStatesDropDown', 'Rajasthan', 30000))) return { err: 'Rajasthan not offered' };
          let gotCity = await choose('priceSectionCityDropDown', 'Jaipur', 30000);
          if (!gotCity) { // pick the state once more, then wait again
            await choose('priceSectionStatesDropDown', 'Rajasthan', 5000);
            gotCity = await choose('priceSectionCityDropDown', 'Jaipur', 30000);
          }
          if (!gotCity) return { err: 'Jaipur not offered' };
          await wait(4000);
          const v = document.getElementById('priceSectionVariantList');
          const res = [];
          let last = grab();
          for (const o of [...v.options]) {
            v.value = o.value;
            fire(v);
            // Wait for the shown price to change (up to 10 s); some variants share a price.
            let p = grab();
            for (let t = 0; t < 10000 && (p == null || (p === last && res.length > 0)); t += 500) { await wait(500); p = grab(); }
            res.push([o.text.trim(), p]);
            last = p;
          }
          return { res };
        });
        if (ev.err) { out.push({ model, variant: '-', keep_previous: true, note: ev.err }); continue; }
        for (const [name, price] of ev.res) {
          if (!price) continue;
          out.push({ segment: 'Electric Scooter', model, variant: name.replace(/^TVS\s*/i, '').replace(new RegExp('^' + model + '\\s*', 'i'), '').trim() || 'Standard', price, note: 'Incl. charger & GST; before PM E-Drive subsidy' });
        }
      } catch (e) { out.push({ model, variant: '-', keep_previous: true, note: String(e.message || e).slice(0, 120) }); }
    }
    return out;
  },
};
