// Yamaha — yamaha-motor-india.com state-wise price endpoint, state rajasthan.
// Yamaha prices by trim/colour group; the variant name is built from the trim words in
// Yamaha's own product code plus the colours that share that price.
const TRIMS = [['motogp', 'MotoGP Edition'], ['carbon', 'Carbon Fibre'], ['smart', 'Smart Key'], ['tft', 'TFT'], ['lcd', 'LCD'], ['disc', 'Disc'], ['drum', 'Drum'], ['dlx', 'DLX'], ['std', 'STD'], ['spl', 'Special'], ['hybrid', 'Hybrid']];
const pretty = (s) => s.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\b(wo|woq)\b/gi, '').replace(/\s+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase());

module.exports = {
  brand: 'Yamaha',
  source: 'yamaha-motor-india.com',
  basis: 'Rajasthan (state)',
  url: 'https://www.yamaha-motor-india.com/',
  run: async (page) => {
    const raw = await page.evaluate(async () => {
      const skip = /bikes|scooters|buyersguide|gettingstarted|comparison|whatsnew|announcement|bluesquare|productenquiry|dealer|service|career|contact|about|news|faq|privacy|terms|accessor|apparel|events|offer|finance|sitemap|warranty|investor|csr|test-ride|book/i;
      const pages = new Map();
      for (const [p, seg] of [['/yamaha-bikes.html', 'Motorcycle'], ['/yamaha-scooters.html', 'Scooter']]) {
        const h = await fetch(p).then((r) => r.text());
        for (const m of h.matchAll(/href="(?:https:\/\/www\.yamaha-motor-india\.com)?\/(yamaha-[a-z0-9-]+\.html)"/g)) {
          if (!skip.test(m[1]) && !pages.has(m[1])) pages.set(m[1], seg);
        }
      }
      const out = [];
      await Promise.all([...pages].map(async ([p, seg]) => {
        const h = await fetch('/' + p).then((r) => r.text());
        const d = new DOMParser().parseFromString(h, 'text/html');
        const title = ((d.querySelector('title') || {}).textContent || '').replace(/^\s*Check Out\s*/i, '').replace(/^\s*Yamaha\s*/i, '');
        let model = title.split(/\s+[-–|]\s+|\s+(?:Price|Specs|Specifications|On Road)\b/i)[0].replace(/[-–|]\s*$/, '').trim();
        if (!model) model = p.replace(/^yamaha-|\.html$/g, '').replace(/-/g, ' ').toUpperCase();
        const refs = {};
        d.querySelectorAll('[data-product-ref]').forEach((e) => { const r = e.getAttribute('data-product-ref'); (refs[r] = refs[r] || new Set()).add((e.id || '').replace('button_', '')); });
        await Promise.all(Object.keys(refs).map(async (r) => {
          const j = await fetch(`/statewiseprice-getpricebymodel-${r}-rajasthan.html?AJAX=1`).then((x) => x.json()).catch(() => null);
          if (j && j.price) out.push({ seg, model, ref: r, colours: [...refs[r]].filter(Boolean), price: Number(j.price) });
        }));
      }));
      return out;
    });
    const rows = raw.map((x) => {
      const code = x.ref.toLowerCase();
      const trims = TRIMS.filter(([k]) => code.includes(k)).map(([, v]) => v);
      const cols = [...new Set(x.colours.map(pretty).filter(Boolean))];
      const variant = [trims.join(' ') || 'Standard', cols.length ? `(${cols.join(', ')})` : ''].join(' ').trim();
      return { segment: x.seg, model: x.model, variant, price: x.price, ref: x.ref };
    });
    // Two price groups with the same name: tell them apart by Yamaha's own code.
    const count = {};
    rows.forEach((r) => { const k = r.model + '|' + r.variant; count[k] = (count[k] || 0) + 1; });
    return rows.map(({ ref, ...r }) => (count[r.model + '|' + r.variant] > 1 ? { ...r, variant: `${r.variant} [${ref}]` } : r));
  },
};
