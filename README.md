# proteinz

[Open proteinz](https://protei.nz/) to check a pack price against other products for the same amount of protein. Scan, search or enter a label. Compare before saving. Your collection lives on your device.

Try the fictional example by dragging the ruler or tapping the amount to type. Tap **Add first product** to scan a pack. You can also type a barcode, search by name or enter protein per pack, per serving or per 100 g in **Manual**. If a barcode lookup fails, Manual keeps the code. If the camera is unavailable, the next Add remembers whether you used Search or Manual this trip.

On your first trip, add two packs and enter either shelf price. If you priced the first pack, leave the second price blank to see what you could pay. Otherwise tap **Compare** below the dial. Enter a missing price for the other pack right on the card. With both prices you’ll see which costs less for equal protein.

With one pack, use **Edit** or **Add**. **My Products** and the favorite star appear with your second pack. **This trip** keeps temporary packs on the device until a later launch after 24 hours of inactivity. Save a pack to keep it and include it in backups.

**My Products** highlights the pack on the dial. Tap another row to switch packs. The undo arrow restores the saved amount. The checkmark beside the price saves the new amount and date. To correct the label or delete the product, open **Edit** on the dial. For a different pack of the same product, choose **Add → Scan → Copy for another size** and enter its weight and price.

With two products, tap the other pack to compare whenever the card is closed. Add a third during a comparison to check it against the same pack. **Rankings** pins the dial product at the top and marks the selected alternative with **vs**. Tap another row to compare against it.

Tap the verdict for a breakdown. The **break-even price** is what the same amount of protein would cost in the other product, rounded down to a payable pack price. It stays fixed when you change the protein target. Tap **×** on the card to stop comparing and keep your trial price. The star sets a category favorite independently.

Install from the browser menu and open the app online once from its icon. Before changing devices, tap the Settings gear at the top right and choose **Export backup**. Restore with **Choose backup**.

The React and TypeScript app runs locally with Node 24, `npm ci` and `npm run dev`. Run `npm test`, `npm run build` and `npm run e2e` with Playwright Chromium installed. The [operations guide](OPERATIONS.md) covers architecture, test setup, Cloudflare Pages deployment and recovery.

Read the [design decisions](DECISIONS.md) before changing a flow. See the [specification](SPEC.md) for worked comparisons, scoring and currency conversion, the [catalog review](CATALOG.md) for the history of the test labels, and the [lookup guide](LOOKUP.md) for Open Food Facts configuration.
