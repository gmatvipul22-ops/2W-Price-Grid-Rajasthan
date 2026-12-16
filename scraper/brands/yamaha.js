// Yamaha — yamaha-motor-india.com state-wise price endpoint, state rajasthan.
module.exports = {
  brand: 'Yamaha',
  source: 'yamaha-motor-india.com',
  basis: 'Rajasthan (state)',
  url: 'https://www.yamaha-motor-india.com/',
  run: async (page) => page.evaluate(async () => {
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
      const model = ((d.querySelector('title') || {}).textContent || p).replace(/\s*(Price|Specs|Check Out).*$/i, '').replace(/^\s*(Check Out\s*)?Yamaha\s*/i, '').trim();
      const refs = {};
      d.querySelectorAll('[data-product-ref]').forEach((e) => { const r = e.getAttribute('data-product-ref'); (refs[r] = refs[r] || new Set()).add((e.id || '').replace('button_', '')); });
      await Promise.all(Object.keys(refs).map(async (r) => {
        const j = await fetch(`/statewiseprice-getpricebymodel-${r}-rajasthan.html?AJAX=1`).then((x) => x.json()).catch(() => null);
        if (j && j.price) out.push({ segment: seg, model, variant: `${r} (${[...refs[r]].filter(Boolean).join(', ')})`, price: Number(j.price) });
      }));
    }));
    return out;
  }),
};
