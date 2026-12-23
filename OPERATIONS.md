# Development, release and recovery

## Run locally

Use Node 24 and npm. From the repository root, run `npm ci`, then `npm run dev` for the UI. Use the production build on localhost for service workers and camera tests. No account or API is needed for comparisons.

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium --only-shell
npm run e2e
```

Playwright starts a static preview at 127.0.0.1:4173 or reuses an existing server there. Run `npm run preview` to explore that build. The suite uses disposable profiles, generated camera frames and mocked provider responses. The visual tests write screenshots to the test output directory, or set `SCREENSHOTS` to keep them elsewhere. To check a full WebKit restart on a supported host, install Playwright WebKit and run `COLD_WEBKIT=1 npm run e2e -- --grep 'entire browser'`.

For an integrated Pages preview, copy `.dev.vars.example` to `.dev.vars`, then run `npm run pages -- --ip 127.0.0.1 --port 4173` after building. Keep that server open while running the same browser suite. The optional lookup uses the public project URL as its contact. See [lookup configuration, live checks and licensing](LOOKUP.md).

## How it works

- The dial stays under the sheets. With no saved products, `src/draft.ts` supplies the working example from the catalog. Only the opening example has a prefilled offer. Choosing a starter in search opens a blank price. Drafts, sample peers and pre-save comparisons stay in memory. Launch uses the last selected saved ID or the last collection item. Updating a label or favorite preserves the saved price and confirmation date.
- `src/math.ts` uses exact decimal ratios and BigInt cross-products for costs, calories and ties. For target T and pack protein A, cost is price × T / A. Calories are kcal per 100 g × T / protein per 100 g. A strict win requires at most ceil(converted reference increments × candidate A / reference A) − 1 increments. Tiny differences can change ranks even when two prices round to the same cent.
- Balanced ranks by the weighted geometric mean of protein per unit of display currency, protein per 100 kcal and (DIAAS / 100) raised to confidence / 100. Weights start at 40/40/20 and are divided by their sum. Missing quality contributes 1. Balanced ties use relative tolerance 10⁻¹² of the larger utility. The direct index sets the selected reference to 100. Leucine and optional nutrients are informational. The target is a unit of comparison.
- `src/catalog.json` contains the original 33 examples and 13 categories. Keep IDs stable, retain numeric zero, null and upper bounds, and bump catalogVersion in `src/model.ts` for a new snapshot. Check labels, weight bases and links first. Saved copies retain their facts. [Catalog review](CATALOG.md) records discrepancies. The app asks for confirmation below 3.8 kcal per gram of protein as a plausibility check.
- `src/storage.ts` validates the complete state and checks its revision in one IndexedDB transaction. If a second tab changes the same label, review the conflict. Reload its current facts to keep your offer price. The explicit overwrite path can replace those facts.
- `src/sw.ts` precaches the production shell, bundled catalog, local font, icons and decoder. API calls bypass the cache. Readiness requires a controlling worker, a complete cache and working storage. Retry repairs missing files online. Keep asset bodies unchanged at the edge for integrity checks. Workbox uses a patched glob override for the build. Retest precaching when updating dependencies.

## Exchange rates

The browser reads [one ECB table](https://api.frankfurter.dev/v2/providers/ecb/rates) from [Frankfurter](https://frankfurter.dev/) when it needs conversion. No key or Pages Function is involved. Keep the specific connect-src origin in public/_headers. No collection fields or prices go in the request.

Use [ECB publication dates](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html) when checking freshness. Daily reference rates can remain unchanged over weekends and holidays. The app validates one EUR-based observation date, then stores that public table under `protein-compare:eur-rates` in localStorage. It stays outside IndexedDB revisions and exports. A missing pair disables dependent comparisons. Keep a saved ISO currency readable even if a provider drops the quote.

## Install and recover

Open [proteinz](https://protei.nz/) online. In Android Chrome, use the menu to install the app. In iPhone Safari, use Share → Add to Home Screen → Open as Web App. Launch from the icon once online. Automated checks wait for `main[title="Ready offline"]`. On the phone verify a cold start in airplane mode.

Updates load automatically on a fresh launch or when you return to the idle dial. You can start working immediately, even offline. An open sheet, active draft, focused input or another open copy defers the switch. Save any products you want to keep before closing the app yourself.

Use **Settings → Export backup** to save `proteinz-YYYY-MM-DD.json` before clearing browser data. Anyone using the profile or reading the unencrypted file can see the collection. Separate devices, profiles, installed apps and preview URLs may have separate stores. To recover your data, use **Choose backup**, check the product count, export the current collection, then confirm **Restore backup**. Restoring a validated UTF-8 JSON backup replaces the collection atomically. The current size limit is 6 MiB. Drafts are excluded. There is no sync. In a temporary session, export before closing.

## Release to Cloudflare Pages Free

1. Confirm the account and project identity. Use [Pages Git integration](https://developers.cloudflare.com/pages/configuration/git-integration/) with only `breuerpeter/proteinz`. Use project `protein-compare`, root directory, production branch `main`, Node 24, build command `npm run build` and output `dist`. Set `OFF_CONTACT` in both environments as documented above. Keep secrets outside Git. The project serves `protei.nz` through [Pages custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/). The proxied apex CNAME points to `protein-compare.pages.dev`. Routine releases need no DNS changes.
2. Verify the origin and GitHub login with `GH_REPO=breuerpeter/proteinz gh api user --jq .login`. The [Pages branch preview](https://developers.cloudflare.com/pages/configuration/preview-deployments/) must pass the checks below before promoting the exact commit. Use a disposable profile for smoke tests. Preview URLs have separate local storage.
3. For an authorized release fast-forward main to the verified commit. Pushing main triggers production. Check the Cloudflare Pages deployment against that commit and [the canonical site](https://protei.nz/). Compare index.html, its hashed asset paths and sw.js against the preview. `public/_routes.json` limits Functions to `/api/off/*`. All core paths are static. Verify HTTPS, root service-worker scope, manifest and all icon requests, immutable hashed assets, revalidated HTML and worker, and uncached lookup POSTs.
4. To recover a release, first verify that the replacement can read the current collection schema. The old schema 1 app cannot open schema 2 rows. Prefer a forward fix when crossing that boundary. For a compatible release, select a previous successful production deployment in Pages and [roll back](https://developers.cloudflare.com/pages/configuration/rollbacks/). Revert the faulty source change before the next deployment. Keep the hostname stable and never clear personal storage as an update step.

## Vernier UI checks

After `npm run build`, run `npx playwright test e2e/vernier.spec.ts e2e/vernier-results.spec.ts e2e/visual.spec.ts`. Compare the light and dark screenshots with the [pinned Vernier reference and approved changes](SPEC.md#vernier-interaction-model). Set `SCREENSHOTS` to keep captures outside the Playwright output directory.

- Start with a clean profile. Expect **Example offer** at €1.10, the keyboard closed, €0.05 cheaper and an empty My Products sheet. Close it and drag left to €1.20. Increase by one tick. Both prices display €0.61 per 25 g, but the Skyr rank changes from first to second. Vertical scrolling must preserve the amount.
- In the example, drag from €0.80 through €1.20 to €1.80. Expect teal to fade through cobalt near €1.20 and deepen to raspberry. Clear the amount for cobalt. With reduced motion enabled, each change takes effect immediately.
- Save a first product at €1.10. On reopening, expect **SAVED** on cobalt. Try €0.78 and check for **OFFER · SAVED €1.10** on teal, all in the same uppercase style. Find the date under **Prices to beat**. Reset and verify the original amount, caption and color.
- At 320 px check five controls in one bottom row. At 390 × 844 expect a 71 px ruler, threshold and both ranks before scrolling. Check price, verdict and threshold with the keyboard open. At 1440 × 900 expect two equal 515 px panels, a 101 px ruler and a centered sheet. Check for stray branding, header buttons and price nudges.
- Open **All products** and choose a peer. Check that the only **By cost** selector is on the dial. Close the comparison, inspect My Products and cancel a scan. Expect the same amount and peer. Open the label editor and confirm the dial stays behind it.
- From **My Products → Search products**, choose Arla Skyr Natur on an empty profile. Expect a blank offer and two rank dashes. Save it at €1.11, then save another item. Reopen Arla, enter €2.77 without saving and reload. Expect Arla at €1.11 with only the two actual saves in My Products.
- Edit `public/mark.svg` for icon changes. With Playwright Chromium installed, run `node scripts/icons.mjs`, inspect the four PNGs, then rebuild. Check the browser tab and installed icon, including a circular Android mask. Keep the in-app panel free of branding.

## Manual release checks

- In a clean profile, confirm zero personal products. Save ja! Skyr Natur at €1.29 as preferred, Arla Der Cremige Natur at €1.99 and ja! Speisequark Magerstufe at €1.19. Select Arla Skyr Natur and enter 1,10. Expect €0.56, 143 kcal, 227 g, €0.05 cheaper, 10 fewer kcal, €1.20 to beat, and ranks 1/3 and 2/4. At €0.99 expect 1/4 overall. Choose **My Products → Discard offer** and check only the first three remain.
- Verify one live text lookup and one selected barcode. Look for an empty price and inspect the physical label before saving. Deny camera access and enter a code manually. With a saved barcode and permissions granted, time a repeat scan through price entry on an actual phone. Aim for under ten seconds, recording setup and network time separately.
- On both Android and iPhone, install, export and enable airplane mode. Fully close and relaunch from the icon, scan a saved code, then scan an unknown code and enter its label. Save, relaunch, rescan, and check the new local match. Restore a local file while offline. Verify keyboard visibility, 200% zoom, downloads, file selection and camera shutdown on cancellation and backgrounding.
- Deploy a new release while editing an offer. Switch away and back. Expect the price and draft to remain, with no update prompt. Discard the draft, close other copies, and reopen the app. Expect the new version, offline readiness and unchanged saved products.
- In My Products, choose Add product and verify all capture paths. Create a Greek yogurt category in Dairy and save it. Edit its group to Ungrouped and update the product. Expect the Dairy filter to exclude it and its preference to remain.
- Switch to USD with a saved euro product. Verify one dated table request and the displayed price against EUR amount × the USD quote. Reopen offline and confirm the same rate date with a cached indicator. Export and verify the original EUR amount, currency and date. Switch back to EUR and verify there is no rounding drift.
