# proteinz

[Open proteinz](https://protei.nz/) to check a pack price against your favorite, its category and your saved collection for the same amount of protein. Scan, search or enter a label. Compare before saving. Your collection lives on your device.

Drag the ruler on the opening example or tap the amount to type. **Add** opens the camera and also lets you type a barcode, search, enter a label or use an example. **My Products** opens your saved collection. Next time, the app opens on the last selected saved item.

Try a different amount without saving. **Reset** restores the original price. **Save** beside a changed price asks before replacing it. **Edit** saves product details separately. To record that the saved price is still current, use **My Products → … → Checked today**.

Install from the browser menu and open the app online once from its icon. Use **Settings → Export backup** before changing devices. Restore with **Choose backup**.

The React and TypeScript app runs locally with Node 24, `npm ci` and `npm run dev`. Run `npm test`, `npm run build` and `npm run e2e` with Playwright Chromium installed. The [operations guide](OPERATIONS.md) covers architecture, test setup, Cloudflare Pages deployment and recovery.

Read the [design decisions](DECISIONS.md) before changing a flow. See the [specification](SPEC.md) for worked comparisons, scoring and currency conversion, the [catalog review](CATALOG.md) for starter data, and the [lookup guide](LOOKUP.md) for Open Food Facts configuration.
