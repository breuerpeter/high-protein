# HighProtein

[Open HighProtein](https://protei.nz/) to check a pack price against your favorite, its category and your saved collection for the same amount of protein. Scan, search or enter a label. Compare before saving. Your collection lives on your device.

Install from the browser menu and open the app online once. A cloud check means it’s ready offline. Use **Settings → Export backup** before changing devices. Restore with **Choose backup**.

**Moving from [the original site](https://protein-compare.pages.dev/)?** Export in the original app, then restore in the new installation. Each address has its own collection. Check your products and favorites before removing the old shortcut.

The React and TypeScript app runs locally with Node 24, `npm ci` and `npm run dev`. Run `npm test`, `npm run build` and `npm run e2e` with Playwright Chromium installed. The [operations guide](OPERATIONS.md) covers architecture, test setup, Cloudflare Pages deployment and recovery.

See the [specification](SPEC.md) for scoring and currency conversion, the [catalog review](CATALOG.md) for starter data, and the [lookup guide](LOOKUP.md) for Open Food Facts configuration.
