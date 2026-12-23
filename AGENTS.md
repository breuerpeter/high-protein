# proteinz

Read [DECISIONS.md](DECISIONS.md) before redesigning a flow. It explains which shopper needs the design must preserve. Use SPEC.md for worked prices and acceptance checks. Keep the fixture in src/catalog.json as the single copy. See CATALOG.md before changing estimates, labels or IDs. Retailer listings do not establish the quality estimates.

- Use Node 24 with `npm ci`. Run `npm test`, then `npm run build` and `npm run e2e`. Playwright serves **dist** and reuses port 4173. A stale build or an unrelated server can give a false pass. See OPERATIONS.md for browser setup and device checks.
- Use the Vernier visual reference pinned in [SPEC.md §2](SPEC.md#vernier-interaction-model). The [shopper decisions](DECISIONS.md#2-separate-trying-a-price-maintaining-a-label-and-checking-a-date) take precedence over the prototype for navigation and price controls. Verify [phone and desktop layouts](OPERATIONS.md#vernier-ui-checks) with both a saved amount and a trial. [Exercise the first tap after typing a whole price](e2e/shopping.spec.ts) because formatting on blur can move Save or Reset mid-tap.
- Keep sample peers out of My Products and backups. Test [launch and navigation](e2e/vernier.spec.ts) and [empty rankings](e2e/vernier-results.spec.ts). Only the saved product ID carries over from a selection. Price experiments stay in memory.
- Keep original prices and currencies together. Use the same reference and unrounded costs for the verdict, dial color and ruler. Test both sides of the one-increment tie boundary for the selected protein portion. Editing a label, group or favorite must preserve the saved price and its date.
- For storage changes, test older IndexedDB rows and backup files. For launch or cache changes, exercise a cold offline restart and an update during an edit. Never clear a collection to recover a release.
- Mock providers in automated tests. Use LOOKUP.md for separate live checks. Keep personal backups, credentials and local bindings out of this public repository.
- A push to main publishes production. For authorized releases verify the branch preview first, then promote the same tested commit and check the canonical site using OPERATIONS.md.
