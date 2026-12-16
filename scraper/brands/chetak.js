// Bajaj Chetak — chetak.com's own ex-showroom price API with state Rajasthan.
module.exports = {
  brand: 'Bajaj Auto (Chetak)',
  source: 'chetak.com',
  basis: 'Rajasthan (official price API)',
  url: 'https://www.chetak.com/series-25/chetak-c2501',
  run: async (page) => page.evaluate(async () => {
    const list = (await fetch('/api/SavingsCalculator/GetModels?dsId={166CEC32-7B31-43F4-BDDE-6763891002CB}&state=Rajasthan').then((r) => r.json())).Data.Products;
    const out = [];
    for (const p of list) {
      const body = new URLSearchParams({ state: 'Rajasthan', city: '', modelCode: p.ModelCode, dealerCode: '', itemId: p.CDMSItemId, bu: 'UB', latitude: '26.9124', longitude: '75.7873' });
      try {
        const j = await fetch('/api/excellon/ub/exShowroomPrice', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' }, body }).then((r) => r.json());
        if (j.IsRequestSuccessfull) out.push({ segment: 'Electric Scooter', model: 'Chetak', variant: p.ModelName.replace(/^Chetak\s*/i, ''), price: Number(String(j.ExShowRoomPrice).replace(/\D/g, '')) });
      } catch (e) { /* skip */ }
    }
    return out;
  }),
};
