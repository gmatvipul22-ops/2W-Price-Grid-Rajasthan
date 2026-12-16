// Ather — atherenergy.com Jaipur price page (its embedded page data).
module.exports = {
  brand: 'Ather Energy',
  source: 'atherenergy.com',
  basis: 'Jaipur (city page)',
  url: 'https://www.atherenergy.com/electric-scooter-price-in-jaipur',
  run: async (page) => page.evaluate(() => {
    const d = JSON.parse(document.getElementById('__NEXT_DATA__').textContent);
    const prices = {}; const names = {};
    const walk = (o, depth) => {
      if (!o || typeof o !== 'object' || depth > 18) return;
      if (typeof o.variantCode === 'string') {
        if (o.basePrice && !prices[o.variantCode]) prices[o.variantCode] = o;
        if (o.name && o.code && /^Modal - /.test(o.code)) names[o.variantCode] = { name: o.name, code: o.code.replace('Modal - ', '') };
      }
      for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v, depth + 1);
    };
    walk(d, 0);
    return Object.entries(prices).map(([code, p]) => {
      const nm = names[code];
      const model = nm ? nm.name.replace(/\s+[SZX]$/, '') : (p.model || code);
      const battery = /R35|HR/.test(p.model || '') ? '3.5 kWh' : /LR/.test(p.model || '') ? '2.9 kWh' : '';
      return { segment: 'Electric Scooter', model: /KONARC/i.test(p.model) ? 'Konarc' : /RIZ/i.test(p.model) ? 'Rizta' : (nm ? nm.name : model),
        variant: `${nm ? nm.name : p.model}${battery ? ' ' + battery : ''} [${code}]`,
        price: Number(p.basePrice),
        note: Number(p.total) !== Number(p.basePrice) ? `Before PM E-Drive subsidy & price benefit (effective ₹${p.total})` : '' };
    });
  }),
};
