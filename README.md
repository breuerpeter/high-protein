# Protein Compare

Compare a supermarket offer with your preferred product, the rest of its category and your entire collection. The app uses euros and a common protein amount. You can try several prices and discard the offer without saving it.

In Compare, scan or submit a barcode to open a saved match immediately. For an unknown code the app checks Open Food Facts when online. Type to filter local products, then press Search or tap the arrow to include online results. You can enter the label by hand at any time.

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

- React renders Compare and My Products with one offer editor. Drafts and pre-save comparisons live only in memory. Selecting an example starts with an empty price. Saving a new product sets its price. Updating a label or favorite keeps the existing price and confirmation date. For a different pack, create a variant with a fresh price and code.
- `src/math.ts` uses exact decimal ratios and BigInt cross-products for costs, calories and ties. For target T and pack protein A, cost is price × T / A. Calories are kcal per 100 g × T / protein per 100 g. A strict win requires at most ceil(reference cents × candidate A / reference A) − 1 cents. Tiny differences can change ranks even when two prices round to the same cent.
- Balanced ranks by the weighted geometric mean of protein per euro, protein per 100 kcal and (DIAAS / 100) raised to confidence / 100. Weights start at 40/40/20 and are divided by their sum. Missing quality contributes 1. Balanced ties use relative tolerance 10⁻¹² of the larger utility. The direct index sets the selected reference to 100. Leucine and optional nutrients are informational. The target is a unit of comparison.
- `src/catalog.json` contains the original 33 examples and 13 categories. Keep IDs stable, retain numeric zero, null and upper bounds, and bump catalogVersion in `src/model.ts` for a new snapshot. Check labels, weight bases and links first. Saved copies retain their facts. [Catalog review](CATALOG.md) records discrepancies. The app asks for confirmation below 3.8 kcal per gram of protein as a plausibility check.
- `src/storage.ts` validates the complete state and checks its revision in one IndexedDB transaction. If a second tab changes the same label, review the conflict. Reload its current facts to keep your offer price. The explicit overwrite path can replace those facts.
- `src/sw.ts` precaches the production shell, bundled catalog, local font, icons and decoder. API calls bypass the cache. Readiness requires a controlling worker, a complete cache and working storage. Retry repairs missing files online. Keep asset bodies unchanged at the edge for integrity checks. Workbox uses a patched glob override for the build. Retest precaching when updating dependencies.

## Install and recover

Open the production origin online. In Android Chrome, use the menu to install the app. In iPhone Safari, use Share → Add to Home Screen → Open as Web App. Launch from the icon once online and wait for **Ready offline**.

Updates load automatically on a fresh launch or when you return to an idle Compare screen. You can start working immediately, even offline. If you start a comparison, search or edit before the update is ready, the app leaves your work alone. An open copy in another tab also defers the switch. Save any products you want to keep before closing the app yourself. Drafts live only in memory.

Use **Settings → Export backup** regularly and before changing origins or clearing browser data. Anyone using the profile or reading the unencrypted file can see the collection. Separate devices, profiles, installed apps and preview URLs may have separate stores. In the destination, use **Choose backup**, check the product count, export the current collection, then confirm **Restore backup**. A valid V1 UTF-8 JSON file up to 5 MiB replaces the collection atomically. Drafts are excluded. There is no sync. In a temporary session, export before closing.

## Release to Cloudflare Pages Free

1. Confirm the account and project identity. Use [Pages Git integration](https://developers.cloudflare.com/pages/configuration/git-integration/) with only `breuerpeter/high-protein`. Use project `protein-compare`, root directory, production branch `main`, Node 24, build command `npm run build` and output `dist`. Set `OFF_CONTACT` in both environments as documented above. Keep secrets outside Git. Use the assigned HTTPS pages.dev address. No custom DNS is needed.
2. Keep [automatic production deployment disabled](https://developers.cloudflare.com/pages/platform/branch-build-controls/) for initial validation. Create a [branch preview](https://developers.cloudflare.com/pages/configuration/preview-deployments/) from the candidate commit before promoting it. If the setup flow would publish immediately, pause and configure the project with production builds disabled first. Confirm the preview commit and run the checks below.
3. After the preview passes, enable production for main, deploy the verified commit and check its hash and canonical URL. Future changes should go through branch previews. `public/_routes.json` limits Functions to `/api/off/*`. All core paths are static. Verify HTTPS, root service-worker scope, manifest and all icon requests, immutable hashed assets, revalidated HTML and worker, and uncached lookup POSTs.
4. To recover a release, select a previous successful production deployment in Pages and [roll back](https://developers.cloudflare.com/pages/configuration/rollbacks/). Revert the faulty source change before the next deployment. Confirm the old shell can read the existing schema. Keep the hostname stable and never clear personal storage as an update step.

## Manual release checks

- In a clean profile, confirm zero personal products. Save ja! Skyr Natur at €1.29 as preferred, Arla Der Cremige Natur at €1.99 and ja! Speisequark Magerstufe at €1.19. Select Arla Skyr Natur and enter 1,10. Expect €0.56, 143 kcal, 227 g, €0.05 cheaper, 10 fewer kcal, €1.20 to beat, and ranks 1/3 and 2/4. At €0.99 expect 1/4 overall. Discard and check only the first three remain.
- Verify one live text lookup and one selected barcode. Look for an empty price and inspect the physical label before saving. Deny camera access and enter a code manually. With a saved barcode and permissions granted, time a repeat scan through price entry on an actual phone. Aim for under ten seconds, recording setup and network time separately.
- On both Android and iPhone, install, export and enable airplane mode. Fully close and relaunch from the icon, scan a saved code, then scan an unknown code and enter its label. Save, relaunch, rescan, and check the new local match. Restore a local file while offline. Verify keyboard visibility, 200% zoom, downloads, file selection and camera shutdown on cancellation and backgrounding.
- Deploy a new release while editing an offer. Switch away and back. Expect the price and draft to remain, with no update prompt. Save or discard the draft, close other copies, and reopen the app. Expect the new version, **Ready offline** and unchanged saved products. Compare both light and dark modes on a narrow phone and desktop.
