# proteinz

Use SPEC.md for product behavior, worked prices and acceptance checks. Keep the fixture in src/catalog.json as the single copy. See CATALOG.md before changing estimates, labels or IDs. Retailer listings do not establish the quality estimates.

- Use Node 24 with `npm ci`. Run `npm test`, then `npm run build` and `npm run e2e`. Playwright serves **dist** and reuses port 4173. A stale build or an unrelated server can give a false pass. See OPERATIONS.md for browser setup and device checks.
- Use the Vernier decisions in [SPEC.md §2](SPEC.md#vernier-interaction-model) for UI changes. The `design-drafts` branch contains isolated prototypes with sample data and simplified arithmetic. Keep its build separate from the app.
- Check [the ruler and bottom controls](e2e/vernier.spec.ts) after price or navigation changes. A tap, drag or keystroke changes only the draft. Switching views preserves the draft. Discard clears it.
- Keep original prices and currencies together. Compare unrounded ratios and test exact parity as well as a fractional increment. Editing a label, group or favorite must preserve the saved price and its date.
- For storage changes, test older IndexedDB rows and backup files. For launch or cache changes, exercise a cold offline restart and an update during an edit. Never clear a collection to recover a release.
- Mock providers in automated tests. Use LOOKUP.md for separate live checks. Keep personal backups, credentials and local bindings out of this public repository.
- A push to main publishes production. For authorized releases verify the branch preview first, then promote the same tested commit and check the canonical site using OPERATIONS.md.
