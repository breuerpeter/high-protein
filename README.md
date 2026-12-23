# proteinz

[Open proteinz](https://protei.nz/) to check a pack price against your favorite, its category and your saved collection for the same amount of protein. Scan, search or enter a label. Compare before saving. Your collection lives on your device.

Drag the ruler on the opening example or tap the amount to type. **Add** opens the camera and also lets you type a barcode, search, enter a label or use an example. **My Products** opens your saved collection. Next time, the app opens on the last selected saved item.

On a saved product, try a different price. Tap the undo arrow to restore the saved price or the checkmark below it to save the new price and date immediately. **Edit** lets you change the label separately or delete the product. To record that the saved price is still current, use **My Products → … → Checked today**.

Install from the browser menu and open the app online once from its icon. Before changing devices, tap the Settings gear at the top right and choose **Export backup**. Restore with **Choose backup**.

The React and TypeScript app runs locally with Node 24, `npm ci` and `npm run dev`. Run `npm test`, `npm run build` and `npm run e2e` with Playwright Chromium installed. The [operations guide](OPERATIONS.md) covers architecture, test setup, Cloudflare Pages deployment and recovery.

Read the [design decisions](DECISIONS.md) before changing a flow. See the [specification](SPEC.md) for worked comparisons, scoring and currency conversion, the [catalog review](CATALOG.md) for starter data, and the [lookup guide](LOOKUP.md) for Open Food Facts configuration.
