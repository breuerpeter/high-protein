# proteinz design studies

This branch is for trying four shopping interfaces on a separate Pages preview. Keep it separate from main. The product, production build and test suites are on [main](https://github.com/breuerpeter/proteinz).

Use Node 24 and run `npm run build` from the checkout root to generate the gallery in `dist`. Serve that directory with a static server. Run `node designs/build.mjs --standalone` after the build to create an offline copy at `dist/proteinz-designs.html`.

## Test the same purchase four ways

The sample offer is a 450 g pack of Arla Skyr Natur. Compare it with the favorite, a 500 g pack of ja! Skyr Natur at €1.29. The comparison uses 25 g protein. Leave sorting on cost.

| Pack price | Cost per 25 g protein | In Skyr | Overall |
| --- | --- | --- | --- |
| €1.10 | €0.56 | 1 of 3 | 2 of 4 |
| €1.20 | €0.61 | 1 of 3 | 2 of 4 |
| €1.21 | €0.61 | 2 of 3 | 3 of 4 |
| €1.99 | €1.01 | 2 of 3 | 3 of 4 |
| €0.99 | €0.50 | 1 of 3 | 1 of 4 |

The €1.20 and €1.21 offers have the same displayed cost. Only the first beats the favorite before rounding.

- [Pulse](pulse/notes.md) keeps the price over a responsive waveform.
- [Tearline](tearline/notes.md) combines an editable shelf ticket and a receipt.
- [Vernier](vernier/notes.md) makes the price ruler draggable.
- [Glance](glance/notes.md) puts the result first and keeps a cents keypad open.

The four prototypes use independent sample collections and EUR calculations. They model the main interactions with the 33 starter labels. Changes last until reload. Scanning is simulated. Live data, the full nutrition editor, persistence, currency conversion, backups and installation remain in the production app. The demos never access the production collection.

If a direction is selected, implement it with the existing app’s calculations, providers and storage. Verify the same scenarios on real phones, including keyboard, reachability, orientation, barcode capture and offline use. The prototypes include [Inter under the SIL Open Font License](Inter-LICENSE).
