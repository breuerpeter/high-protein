# proteinz

[Open proteinz](https://protei.nz/) to check a pack price against other products for the same amount of protein. Scan, search or enter a label. Compare before saving. Your collection lives on your device.

Drag the ruler on the opening example or tap the amount to type. **Add** starts the camera. Enter a barcode, switch to **Manual** or use **Search** for a name or code. Turn on **Examples only** there to explore the starter catalog. **Use label** lets you try a label without saving it.

Tap a row in **My Products** to try a price. The undo arrow restores the saved amount. The checkmark beside the price saves the new amount and date. To correct the label or delete the product, open **Edit** on the dial. For a different pack of the same product, choose **Add → Copy for another size** and enter its weight and price.

Tap a product in **Rankings** to compare. A check marks your selection. Tap another row to switch. Tap the verdict for a breakdown or the maximum pack price to try it. Tap **×** on the card to stop comparing and keep your trial price. The star sets a category favorite independently.

Install from the browser menu and open the app online once from its icon. Before changing devices, tap the Settings gear at the top right and choose **Export backup**. Restore with **Choose backup**.

The React and TypeScript app runs locally with Node 24, `npm ci` and `npm run dev`. Run `npm test`, `npm run build` and `npm run e2e` with Playwright Chromium installed. The [operations guide](OPERATIONS.md) covers architecture, test setup, Cloudflare Pages deployment and recovery.

Read the [design decisions](DECISIONS.md) before changing a flow. See the [specification](SPEC.md) for worked comparisons, scoring and currency conversion, the [catalog review](CATALOG.md) for starter data, and the [lookup guide](LOOKUP.md) for Open Food Facts configuration.
