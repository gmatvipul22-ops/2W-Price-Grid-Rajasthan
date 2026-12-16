# Jaipur 2W Price Tracker

A small web app showing the **ex-showroom Jaipur price of every two-wheeler model and variant**, read only from each manufacturer's own website. It refreshes itself on the **15th of every month**. Once it is set up, it runs free on GitHub with nothing to maintain day to day.

- `docs/index.html` is the app: price table, filters, search, brand price-range chart, month-on-month changes and a CSV download.
- `docs/data/` holds the data. `prices.json` is the current month, `history/YYYY-MM.json` is every past month, and `run-log.json` records what happened on the last refresh.
- `scraper/` holds the refresh code. It opens each brand's official site in a headless browser and reads its Jaipur or Rajasthan price.
- `.github/workflows/monthly-refresh.yml` is the schedule (15th of each month, 08:40 IST).

Brands covered: Hero, VIDA, TVS (incl. iQube/Orbiter/X), Bajaj, Chetak, Honda (incl. BigWing), Royal Enfield, Suzuki, Yamaha, Ather, Ola Electric.

## One-time setup (about 10 minutes, free)

1. **Create a GitHub account** at github.com if you don't have one.
2. **Create a new repository**: click **+ → New repository**, name it `jaipur-2w-prices`, choose **Public** (needed for free GitHub Pages), then click **Create repository**.
3. **Upload the files**: on the new repo page click **uploading an existing file**, then drag in *everything inside* this folder, including the hidden `.github` folder. If your file browser hides it, upload the rest first. Then click **Add file → Create new file**, type `.github/workflows/monthly-refresh.yml` as the name, paste the contents of that file, and click **Commit changes**.
4. **Allow the refresh to save data**: **Settings → Actions → General → Workflow permissions → Read and write permissions → Save**.
5. **Turn on the website**: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main`, folder: `/docs` → Save**. After a minute your app is live at `https://<your-username>.github.io/jaipur-2w-prices/`.
6. **Run the first refresh now**: **Actions → Monthly price refresh → Run workflow**. It takes 15–40 minutes. It sets the naming baseline, so month-on-month changes compare correctly from the 15th onwards.

After that it runs by itself every month. GitHub emails you if a run fails.

## Each month

- Open the app. The chips under the title show when the last refresh ran and flag any brand whose site could not be read ("not refreshed"). Those brands keep last month's prices, marked **Not refreshed**.
- **Changed only** filters to the variants whose price moved; **Download CSV** exports what's on screen.
- Models a brand dropped appear under **No longer listed**.

## If a brand stops refreshing

Brand websites change. When a brand shows "not refreshed" two months running:

1. Open **Actions → latest run → Collect prices from brand websites** to see the error for that brand.
2. Some sites block traffic from GitHub's servers. Running the refresh from your own computer usually works:
   ```
   npm install
   npx playwright install chromium
   npm run refresh            # all brands
   node scraper/run.js tvs    # or just one brand
   npm run serve              # view the app at http://localhost:8080
   ```
   Then upload the changed `docs/data` files to the repository.
3. If a brand redesigned its site, the matching file in `scraper/brands/` needs updating. Each file is short and says which official endpoint it reads.

## Rules the data follows

- Only official manufacturer websites and their own price data are used, never aggregators.
- Prices are for Jaipur, or Rajasthan where the brand prices by state (the **Price basis** column in the CSV).
- If a brand's site shows no Jaipur price for a model, the row stays, marked **Not listed**, rather than borrowing another city's price.
- For EVs, the price shown is ex-showroom before the PM E-Drive subsidy; the effective price is in Notes.

Not covered yet: KTM, Husqvarna, Triumph, Kawasaki, Harley-Davidson CBU, BMW, Ducati, Aprilia, Vespa, Jawa, Yezdi, BSA and smaller EV brands. To add one, copy a file in `scraper/brands/`, point it at that brand's official price source, and add its name to `BRANDS` in `scraper/run.js`.
