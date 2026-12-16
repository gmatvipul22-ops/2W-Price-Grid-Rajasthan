// Hero MotoCorp — price by pincode 302001 (RJ.JAIPUR) from heromotocorp.com's own product data.
module.exports = {
  brand: 'Hero MotoCorp',
  source: 'heromotocorp.com',
  basis: 'Pincode 302001 (Jaipur)',
  url: 'https://www.heromotocorp.com/en-in/motorcycles.html',
  run: async (page) => page.evaluate(async () => {
    const cat = await fetch('/content/hero-aem-website/in/en-in/homepage/jcr:content.products-by-category.json').then((r) => r.json());
    const items = cat.data.products.items.filter((i) => !i.is_membership_product);
    const out = [];
    for (const it of items) {
      const cats = it.categories || [];
      const l3 = cats.find((c) => c.level == 3) || cats[0];
      if (!l3) continue;
      const c = l3.url_path.split('/').pop();
      const top = (cats.find((x) => x.level == 2) || {}).url_path || '';
      const url = `/content/hero-commerce/in/en/products/product-page/${c}/jcr:content.product.${c}.${it.url_key}.RJ.JAIPUR.json`;
      try {
        const j = await fetch(url).then((r) => r.json());
        const p = j.data.products.items[0];
        const m = {};
        for (const vv of p.variants || []) {
          const v = Object.values(vv)[0];
          const vn = ((v.attributes.find((a) => a.code === 'bike_variant') || {}).label || it.name).trim();
          const pr = v.product.price_range.minimum_price.regular_price.value;
          if (!(vn in m) || pr < m[vn]) m[vn] = pr;
        }
        for (const [vn, pr] of Object.entries(m)) {
          out.push({ segment: /scooter/.test(top) ? 'Scooter' : 'Motorcycle', model: it.name.trim(), variant: vn, price: pr });
        }
      } catch (e) { /* skip product */ }
    }
    return out;
  }),
};
