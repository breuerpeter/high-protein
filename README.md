# proteinz

[Open proteinz](https://protei.nz/) to check a pack price against other products for the same amount of protein. Scan, search or enter a label. Compare before saving. Your collection lives on your device.

Drag the ruler on the fictional opening example or tap the amount to type. **Add** starts the camera. If it’s unavailable, the next Add remembers whether you used Search or Manual this trip. Enter a barcode, search by name or use **Manual** to copy protein per pack, per serving or per 100 g. The price is optional.

Enter the first shelf price and add a second pack. On your first trip the two compare automatically. Leave the second price blank to see how much you could pay for it. If you priced the second pack first, tap the unpriced one in **Rankings**. **This trip** keeps temporary packs on the device until a later launch after 24 hours of inactivity. Save a pack to keep it and include it in backups.

Tap a row in **My Products** to try a price. The undo arrow restores the saved amount. The checkmark beside the price saves the new amount and date. To correct the label or delete the product, open **Edit** on the dial. For a different pack of the same product, choose **Add → Scan → Copy for another size** and enter its weight and price.

Tap a product in **Rankings** to compare. A check marks your selection. Tap another row to switch. Tap the verdict for a breakdown. The **break-even price** is what the same amount of protein would cost in the other product, rounded down to a payable pack price. It stays fixed when you change the protein target. Tap **×** on the card to stop comparing and keep your trial price. The star sets a category favorite independently.

Install from the browser menu and open the app online once from its icon. Before changing devices, tap the Settings gear at the top right and choose **Export backup**. Restore with **Choose backup**.

The React and TypeScript app runs locally with Node 24, `npm ci` and `npm run dev`. Run `npm test`, `npm run build` and `npm run e2e` with Playwright Chromium installed. The [operations guide](OPERATIONS.md) covers architecture, test setup, Cloudflare Pages deployment and recovery.

Read the [design decisions](DECISIONS.md) before changing a flow. See the [specification](SPEC.md) for worked comparisons, scoring and currency conversion, the [catalog review](CATALOG.md) for the history of the test labels, and the [lookup guide](LOOKUP.md) for Open Food Facts configuration.
