# proteinz | Product specification

**At today’s price, is this product worth buying instead of what I usually buy?**

proteinz is a phone-first, English-language progressive web app (PWA) for people comparing protein sources in a supermarket or online. For the same amount of protein, show the cost, calories and amount of food, how the offer compares with the shopper's preferred product, and where it ranks among their saved products. The shopper can walk away without saving anything.

This document describes the installed app and its acceptance cases. The [starter catalog](src/catalog.json) is part of the specification. See [operations](OPERATIONS.md) for running, testing and releasing the app.

**Product principles, in priority order**

1. Compare before saving. One candidate, one editable offer price and one decision on screen.
2. Use the shopper's own products as benchmarks. Keep starter examples visibly separate.
3. Compare equal protein. Show the difference in the selected currency, calories and usable food quantity before any optional score.
4. Work offline. Network access adds product lookup, fresh exchange rates and new releases. No provider should delay local comparisons.
5. Keep the common path short. Hide detail until requested. Do not add a separate simulation screen or store scenarios.

## 1. Start here — the acceptance scenario

A shopper has saved three products. Their preferred Skyr is ja! Skyr Natur (€1.29 for 500 g). They also have Arla Der Cremige and ja! low-fat quark. In the shop they see Arla Skyr Natur for €1.10. They scan it or choose it from search, review the label, and enter **€1.10**. The result appears immediately. Saving is optional.

The default currency is EUR. This example uses p01, p03 and p04 as the saved collection and p02 as the candidate.

```text
                  Arla Skyr Natur ✎
         450 g pack · 11 g protein, 63 kcal / 100 g
                       €1.10
                      OFFER
             1.00        ▼        1.20

25 g protein ▾               €0.56   143 kcal   227 g  ›
€0.05 cheaper
10 fewer kcal vs ★ ja! Skyr Natur                     ›
Price to beat                           €1.20 or less  ›

Rankings                                    By cost ▾
Skyr ›                          All products ›
1 of 3                          2 of 4

[My Products] [Settings] [★] [✓ Save] [Scan]
```

The sketch spells out the icon controls. Explain the trade-off in plain English before showing a score. A different price updates the entire result in place. The amount is a comparison unit.

**Usability target**

A recognized item takes one scan or search, one price entry and no Save tap to evaluate. Aim for under 10 seconds on a repeat visit with a known item and permissions already granted. Measure on a phone. Record setup or network time separately. Offline operation is a release gate on Android and iPhone.

### Try several prices in the same field

With the same three saved products, type the following prices for the same 450 g candidate. These are successive edits, not saved scenarios. The ranks below are by cost.

| Offer | Cost for 25 g protein | Skyr | All products | What changes |
|---|---:|---:|---:|---|
| €1.99 | €1.01 | 2 of 3 | 3 of 4 | More expensive than the preferred Skyr |
| €1.10 | €0.56 | 1 of 3 | 2 of 4 | Beats the preferred Skyr. Quark still costs less. |
| €0.99 | €0.50 | 1 of 3 | 1 of 4 | Beats quark by less than €0.01 per 25 g, despite equal rounded costs |

The candidate always supplies 25 g of protein in about 227 g of food at 143 kcal. Its price thresholds stay fixed while its current position and the gap to each threshold change. Discarding any attempt leaves the saved products, prices, dates and favorites untouched.

### Offline is a release requirement

Design for a supermarket aisle with no signal or an unreliable connection. The shopper must be able to close the app fully, open it from the phone's home screen and finish a comparison and save without any network response. Do not gate startup on a connection test, authentication, update check or provider availability.

| Works in airplane mode after setup | Needs a connection |
|---|---|
| Launch, search saved products and browse all starter labels | First load and downloading an app update |
| Decode a barcode on the phone and match a locally stored code | Fetch a missing product record or run a remote name search |
| Enter the label, check a sale price, calculate all three comparisons, save or discard | Open external retailer or source pages |
| Manage preferences, export and restore a locally accessible JSON file | Transfer the file via a cloud service, if the shopper chooses |
| Use previously fetched exchange rates with their date | Fetch the first table or refresh rates |

- **Initial setup** requires one online launch in the actual context of use, including the installed icon. Set the main element’s title to “Ready offline” only after the active service worker controls this client, all local assets are available and storage opens. Keep ordinary readiness out of the layout. Show “Offline” when disconnected, warn of incomplete setup or temporary storage and offer retry. Recheck after updates.
- **Unrecognized code offline**

  A barcode identifies an item. It does not contain its nutrition label. The 33 starter records include no verified GTINs. Never invent them. Go straight to “Not saved yet — enter label” with the code retained. Ask for the category, price, usable grams, protein and kcal per 100 g. Allow name entry at save. Save the verified code with the product so next time only the offer price is needed. No automatic uploads or queued requests on reconnect.
- **On a patchy connection**, keep manual entry available immediately while a request runs. Abort on cancellation or timeout. Never let a late response replace typed data. A local match opens instantly, even if an online lookup would be possible.
- **Cache the app separately from the collection.** If cached assets are lost, rebuild them online without resetting the collection. Do not promise permanent browser storage. Clearing site data or device loss can remove the collection. Make backup and restore easy to find. Do not infer the browser tab and installed app share data. Offer JSON transfer if needed.

## 2. One comparison with sheets

### Vernier interaction model

Use the [original Vernier HTML](https://github.com/breuerpeter/proteinz/blob/ee22d76fe88336581cb0f9a2671fba35cc4e009b/designs/vernier/index.html) as the visual reference. Preserve its typography, spacing, dial layout, lime pointer, results and sheet layouts. The production calculation, storage and offline requirements below apply. See [visual checks](OPERATIONS.md#vernier-ui-checks).

- Keep **proteinz** lowercase in the title and installation metadata. Use the ruler icon for the tab and home screen. Omit the header, wordmark, logo and price nudge buttons.
- Keep the offer on screen. Tap its name to edit the label in a sheet. Tap the equal-protein amounts below the ruler for Nutrition & sources, the verdict for Head to head or the threshold for Prices to beat. Sheets open from the bottom on phones and center on wider screens.
- Give the money difference the largest type after the price. Keep the calorie difference and named reference immediately below it. Use text and a directional arrow for gains and losses. Keep the threshold row and both rank columns in place even when a value is unavailable.
- Use one bottom row for My Products, Settings, preferred star, a check with **Save**, **Update** or **Confirm**, and Scan. In the Add product flow the first control returns to Compare. A saved receipt replaces the save and star controls with Done.
- Closing My Products, Settings or Scan preserves the offer and its selected peer. Confirm before replacing an edited offer. Put **Discard offer** in My Products or the editor, outside the main comparison.

### Launch and product selection

- Open directly on the dial with the keyboard closed. An empty collection shows **Example offer** with Arla Skyr Natur at €1.10 and three sample peers from the worked example. The ruler, target, thresholds and rankings work. Keep the sample peers and favorite in memory, separate from My Products, backups and personal rankings. Saving the offer adds just the candidate. A new search selection or scan uses the actual collection.
- With personal products, reopen the last selected or saved product at its confirmed price. If its ID is unavailable, use the last item in the collection. Remember only the saved ID in `localStorage` under `proteinz.lastProduct`. Never restore a draft amount, unsaved label or temporary peer from a previous launch.
- **Scan** opens the camera with typed barcode, search and manual alternatives. **My Products** offers direct access to saved items, Scan, Manual, **Search products** and **Add product**. Search products opens **Compare another**. Keep the dial behind the picker.
- Search the local collection and starter catalog immediately. Label results “Saved” or “Starter” and combine known duplicates. Show name, brand, size and category so variants are distinguishable. Submit a name with Enter or the arrow to include online results alongside local ones. A user shopping on the same phone can paste the product name or barcode.
- Selecting a result creates a **temporary candidate**. Focus the numeric price field for a complete label. Show pack size, protein and kcal per 100 g under the name and the category above its rank. A starter chosen from search starts with a blank offer and a separate example price.
- Reuse the label editor for scans, imports and manual input. **Apply label** and **Enter price** return to the dial with the draft intact. Neither saves a product. Require a name only when saving. Confirm before closing an incomplete edited label.
- **Browse 33 examples** opens the sortable starter catalog. On an offer without a reference, show the cost per target or “Enter a price”. **Add your usual product** lets the shopper save a reference without losing the offer.

### Live price simulation

- Keep **Offer price** as the accessible field name and use the numeric keypad for the currency. Use one uppercase style for the entire caption. Show **SAVED** at the saved value and **OFFER · SAVED €1.29** when trying a different amount on that product. Select the value on focus and provide “Reset price”. Keep dates in **Prices to beat** and source links in **Nutrition & sources**. For a new item, start blank with **OFFER** and keep any catalog price separate.
- Type the amount, drag the ruler left to raise it or right to lower it, or tap a graduation. Keep the pointer fixed and mark the last winning price when it is on the scale. Omit plus and minus buttons. A tick and an arrow key change the amount by one currency increment. Page Up and Page Down move ten. A vertical scroll leaves the price alone. A cancelled drag restores the original text, currency and draft state.
- For a starter chosen from search, center the blank offer’s ruler on its example price if available. Leave the offer unpriced until explicit input. Never substitute an example for an incomplete amount. Without a valid amount or an example, show an inactive ruler. Tap a winning row in **Prices to beat** to try its price in the draft. The receipt is read-only.
- Enter the effective total paid for the usable pack after discounts, including any shipping cost the shopper chooses to allocate. For a multipack use the full deal price and total usable grams. Do not add coupon, shipping or basket calculators.
- Every valid price change updates the candidate cost, protein per unit of currency, money deltas, price gaps, verdict, relative score and both rankings immediately in memory. Respect the active sort. No submit, blur, network request, rescan or durable write. A price-only change cannot affect calories, food mass, quality or the calorie ranking. Price thresholds depend on pack composition and the reference, so only their gaps change.
- Preserve focus, caret position, keyboard, selected peer and scroll position. Avoid moving the input when ranks reorder. Accept both 1,10 and 1.10. Preserve partially typed text. For an empty, zero, negative, malformed or unfinished amount, hide stale price-dependent results and disable saving. Leave label-based metrics and valid price thresholds visible. Format to the selected precision after editing.
- **Discard** drops the draft immediately. **Save product** sets a new reference price. Only an explicit price update can replace an existing saved price. Changing a favorite or correcting a label must not silently convert a temporary offer into a regular price. If a preference change would also save an offer, show the proposed amount and require explicit acceptance or allow keeping the old price.

### Result — inside Compare

Keep the offer price editable. Show a single protein target control, default 25 g, adjustable from 10 to 60 g in 5 g steps. All values use that same target.

| Scope | Always visible when available | On expansion |
|---|---|---|
| Preferred | Name of the category favorite, cost and calorie differences, and highest cheaper pack price | Side-by-side pack, cost, kcal, food mass, relative differences, quality and exact price parity if attainable in the selected currency |
| Category | Candidate's rank among every saved product in its category plus the candidate | Sorted peers, candidate highlighted, preferred marked, leader and gaps |
| Entire collection | Candidate's rank across every saved product plus the candidate | Same comparison across categories, retaining category and weight basis |

Show the named category and **All products** with one shared selector. Its accessible name is **Rank by**. Display **By cost** (default, ascending), **By calories** (ascending) or **By balanced** (descending). Changing it leaves the comparison and favorite intact. A ranking sheet shows the metric, comparison unit, highlighted candidate, leader and gaps. Omit a second sort prompt. Tap a peer for a temporary comparison and its price threshold. Provide a clear return to the preferred comparison.

Use one short verdict with the reference name and absolute differences for equal protein. The dial shows “€0.24 cheaper” or “€0.17 more” above the calorie trade-off. The accessible summary can combine both parts as below. Use the smallest supported increment in other currencies in place of €0.01.

| Compared with the selected reference | Say |
|---|---|
| Cheaper and fewer kcal | “€0.05 cheaper · 10 fewer kcal” |
| Cheaper and more kcal | “Save €0.24 for 38 extra kcal” |
| Dearer and fewer kcal | “Pay €0.17 more for 37 fewer kcal” |
| Dearer and more kcal | “€0.08 more · 12 extra kcal” |
| Equal on one measure | Name the difference on the other and state which measure is equal. |
| Both differences below display precision | “Similar value” when absolute cost gap is below €0.01 and absolute energy gap below 1 kcal. Show exact equality as “Same cost and calories”. |

Use unrounded differences and give exact equality and then “Similar value” priority over the sign cases. Preserve direction for tiny gaps in details with “less than €0.01” or “less than 1 kcal”. The summary never changes ranks or thresholds. Quality influences only the optional Balanced calculation. Avoid health claims and blanket purchase recommendations.

Keep the action names “Save product”, “Make preferred” and “Discard” available to assistive technology. For a new item, Make preferred saves it and sets the category favorite in one atomic operation. For existing items, confirm the previous and proposed amounts before updating the price. When both the label and amount changed, **Update** offers two explicit choices. **Update product** keeps the saved amount and date. **Update saved price** keeps the saved label. Retain the pre-save comparison until dismissed, clearly marked, and prevent double submission.

### My Products

Show only products the shopper explicitly saved. Provide local search, one filter menu for category or broader food group, the same sort modes and a compact result per product. Show the reference price and the date the shopper last confirmed it. For missing dates show “Date unknown”. Keep all variants available, including several in one category. One tap checks a different price as a draft. Provide edit, make/unset preferred and confirmed delete. Deleting or moving a preferred item clears its old preference. Never promote another product automatically. Use one editor shared with Compare.

**Add product** opens the same search, scan, typed barcode, manual and starter choices as Compare. Show one Add product action in both the empty and populated collection. Show local search and filters only when there are saved products. Cancel from the picker or choose Discard or Done from the editor to return to the collection. An ongoing comparison and any unfinished usual product survive this flow. Opening a saved code reuses that product.

### Categories, food groups and preferences

Choose **Edit label → Category** on any offer or **My Products → … → Edit product**. A product belongs to one category. Choose **+ New category** for a new name. A custom category starts with unknown quality and an optional food group. Save the product to keep the category. Changing a product’s category loads the new weight basis and quality defaults. A group-only change preserves those inputs.

A star sets one preferred product per category. A second star in that category replaces its favorite. A Skyr and a low-fat quark can both be preferred in Dairy. The default head-to-head comparison uses the candidate’s category. A temporary peer selection never moves a star.

Food groups only filter My Products. Show the fixed group in the editor for each built-in category. Derive it from these IDs.

| Group | Category IDs |
|---|---|
| Dairy | 0, 1, 2 |
| Legumes and soy | 3, 5, 8 |
| Whey powders | 4, 6 |
| Meat and fish | 7, 9 |
| Grains and pasta | 10, 11 |
| Nuts | 12 |

Allow any of these groups or Ungrouped on a custom category, at creation or later in the label editor. The choice applies to every member upon saving the new product or updating the label. Discarding, confirming a price or changing a star alone cannot change it. Filtering leaves both rankings, quality and favorites intact.

### Settings

Keep the target on the comparison screen. Settings contains Currency, Balanced ranking, Backup & recovery, Product data, installation help when relevant and a confirmed reset. Make **Install this app** a visible section with Android and iPhone instructions. Link the first mention of Open Food Facts in Product data and explain what goes online in one place. Omit separate lookup and update controls.

### Visual requirements

The price panel follows the same reference as the verdict. Use cobalt at equal cost or without a usable comparison. Blend toward teal for savings and raspberry for higher costs, reaching full color at a 25% difference in either direction. Calculate the percentage from the unrounded costs for equal protein, relative to the reference. Changing the ranking method or protein target leaves the color intact. Ease color changes over 180 ms unless reduced motion is enabled. Keep the written verdict, lime needle and neutral results with quiet dividers.

Align the figures in the ruler, metrics and rankings. On a wide screen place the price and results side by side. Show the trade-off, price threshold and both ranks together, without three dashboards. Use one disclosure for technical details. No score gauge, chart, marketing header, badge wall or decorative illustrations. Follow system light/dark mode. Support 320 px phones through desktop, touch targets of at least 44 CSS px for primary actions, visible focus, full keyboard access, semantic labels, screen-reader status updates, 200% zoom and long German retail names. Avoid color-only signals, horizontal page scrolling and input focus loss during recalculation. Verify key results remain reachable with the software keyboard open.

**Phone interaction budget**

Start scanning, save or make preferred in one tap from the dial, excluding typing, system prompts and overwrite confirmation. Allow two taps to select a saved item or discard an offer through My Products. At 390 × 844 CSS px with the keyboard dismissed and standard text size, fit the editable price, target metrics, preferred comparison, primary threshold, both ranks and action row before scrolling. With the keyboard open prioritize the price, live cost delta and threshold. Keep other results reachable. Verify with a real phone.

## 3. What counts as a comparison

- **Starter catalog** includes 33 example products in 13 categories, read-only and available offline. Suggested labels and prices can age. Keep these records separate from personal data. Catalog updates must never overwrite saved prices or nutrition.
- **My Products** includes every saved package variant, including manually entered and scanned items. Store one reference price per variant. Set priceConfirmedAt to the UTC time when the shopper explicitly saves or reconfirms that price. Merely viewing, simulating, editing another field or importing a backup never refreshes this date. A preferred item is a pointer to a saved product, at most one per category. Never require a particular item, brand or Skyr as a global reference.
- **Candidate** is one offer evaluated against an unchanged snapshot of the collection. Editing its price must never move the benchmark. If the underlying saved data changes elsewhere, refresh the snapshot and clearly flag the change before allowing a save.
- Match using an explicit saved ID, then confirmed barcode or starter link. Preserve leading zeros. Never silently combine products because names are similar. If barcode and size conflict, ask whether this is a correction or a new variant. Use the same rule for multipacks.
- For each ranked list, start with the relevant saved products, remove the candidate's existing saved ID if present, then insert the candidate exactly once. Calculate rank as one plus the count strictly better. Ties share rank (1, 1, 3), with stable ID order for display. Include the candidate in the denominator and label this once. Never count unrelated starter examples.
- If checking a deal on the favorite itself, direct comparison uses **its old saved price**. If checking another saved item, compare with the favorite and optionally show its own previous price in details. Changing category recalculates both the peer set and reference.
- Offer “Choose preferred” when there are category peers without a favorite. Show a dash for each unavailable rank and explain why in its accessible description and sheet. Never show “1 of 1”. An empty category must not suppress the overall comparison. A saved item's old price remains available for a direct price check even if it is the only item.
- Allow a simple new category name when none fits. Keep custom categories distinct by stable ID. Default to unknown quality until supplied. Never silently group unlike products into a scored catch-all.

## 4. Calculation contract

Use the usable package mass G in grams, pack price E in the display currency before rounding, P grams protein per 100 g, K kcal per 100 g, and common target T in grams of protein. All label values must describe the same basis as G. Use drained tuna, dry pasta and lentils, raw chicken, powder without added milk, and edible peanut kernels. Retain the basis next to the food mass. Never infer cooked yields.

```text
packProtein = G * P / 100
cost        = E * T / packProtein
calories    = K * T / P
foodGrams   = 100 * T / P
X           = packProtein / E       # g protein per unit of display currency
Y           = 100 * P / K           # g protein per 100 kcal
delta       = candidate - reference
percent     = 100 * delta / reference
```

Cost is proportional. Never round up to whole packs. Negative cost delta means savings. Calculate before rounding. Display currency to its supported precision, kcal and food grams to nearest whole, percentages and index to one decimal. Compare unrounded values using exact decimal ratios for price and energy ties. Balanced scores within 10⁻¹² of the larger utility, relative to that utility, tie.

### Currency and reference rates

- Save the original amount, ISO currency and confirmation timestamp together. EUR is the default for new installations, legacy prices and examples. A change to **Settings → Currency** persists immediately. Convert prices, costs, gaps, parity and thresholds for display. Never rewrite a saved price or its date when switching currencies or refreshing rates.
- Enter prices as positive integer hundredths in storage. JPY, KRW and ISK require whole amounts and use a step of 100 hundredths. The other supported currencies use a step of 1. Accept comma or period for decimals. See [the supported codes](src/money.ts).
- When an existing price uses a different currency, show its approximate equivalent and its original amount in the editor. Editing starts a price in the displayed currency. Reset restores the exact original. A valid draft survives a switch in its original currency until edited. Finish a partial entry in its original unit, or clear it to start in the new unit.
- Use [Frankfurter’s free ECB feed](https://api.frankfurter.dev/v2/providers/ecb/rates) when a conversion is needed, including for EUR examples. Fetch the same public table for everyone. Send no price, identifier or collection. [ECB reference rates](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html) normally change on business days. Display the source and observation date.
- Use one validated observation date. Let R be the number of units for one EUR, with R(EUR) = 1. Convert with `E = (priceCents / 100) × R(display) / R(original)`. For the same currency use the original amount directly. Keep both rate factors through cost comparisons and thresholds. Round only for display. Use the same currency for all Balanced utilities in a comparison.
- Cache public rates separately on the device. Refresh on launch when needed, on reconnect and when returning after an hour. During an outage show dated cached rates and allow retry. If a pair cannot be priced, keep the original price visible, mark dependent costs unavailable and suppress incomplete price rankings. Sort available rows first in My Products. Local entry, label edits, calories, same-currency calculations and saving remain available.

### Break-even prices — what is the most I should pay?

Use **cost for equal protein**. Name the reference and the candidate pack size. Always show the threshold against the preferred product when available. Put the others behind a single **Prices to beat** disclosure in Compare. Show the preferred reference, cheapest saved item in the category and cheapest saved item overall first, deduplicated. Include remaining saved peers below in the same list. Use the unmodified saved snapshot, including the candidate's previous price if checking a sale. Exclude the temporary offer itself. Do not require a preferred product to use this list.

For each saved reference R and candidate C, use their unrounded pack protein amounts. Express each pack price in increments of the display currency. For example, 1 EUR equals 100 cents and 1 JPY equals one increment. A converted reference can be a fractional increment.

```text
parity = R.convertedIncrements * C.packProtein / R.packProtein
maxNoMoreExpensive = floor(parity)
maxStrictlyCheaper = ceil(parity) - 1
reductionNeeded = 0 if C.convertedIncrements < parity else C.convertedIncrements - maxStrictlyCheaper
```

- Calculate with scaled integers or exact decimal ratios. Never reverse-engineer a threshold from rounded target costs. When parity is an exact cent, distinguish a match from a win. At 129 cents say “Matches at €1.29. Cheaper at €1.28 or less.” For parity of 120.481… cents say “Cheaper at €1.20 or less.” If no positive price wins, say so. Do not show a negative or impossible suggested price.
- When the offer exceeds the winning maximum, show the reduction required to beat the reference. At €1.21 vs a €1.20 winning maximum say “€0.01 less to beat it.” Otherwise indicate the offer already wins. Do not label a rounded-up price as a saving.
- Each threshold is a **price for the candidate pack**, including when references have different sizes or categories. For example, p02 must cost at most €1.20 to beat p01 and €0.99 to beat p04. Recompute thresholds when candidate protein content, usable weight or reference changes. Changing T, price alone on the candidate, calories or score weights cannot move them.
- Keep the price comparison in one expandable list. Keep thresholds cost-only even when ranking by Calories or Balanced. Indicate the date of the saved price behind a threshold in the expanded view.

### Optional Balanced sort

Keep the default screen focused on actual costs and calories. For Balanced, preserve the original geometric weighting. Start with price 40, calorie efficiency 40, quality 20. In settings allow sliders from 0 to 100, normalize by the positive sum, disallow all zero and offer Reset. Compute the following for each item.

```text
Q = (DIAAS / 100) ** (confidence / 100)
utility = X ** priceShare * Y ** calorieShare * Q ** qualityShare
relativeScore = 100 * utility(candidate) / utility(reference)
```

Rank **all products by utility**, never by a mix of scores with different references. In the direct comparison only, display the optional relative index with the named reference at 100. Without a reference show the Balanced rank only. This preserves the order of the old model without depending on a particular Skyr. Explain that this is a preference index. Never cap DIAAS or interpret the score as a health rating.

DIAAS is an estimate unless the exact product has documented evidence. With missing data use neutral Q = 1 and show “Unknown”. Confidence is a model input on 0–100. It pulls both low and high estimates toward neutral. Preserve per-product DIAAS and leucine overrides with separate confidences in Details. Show raw and adjusted DIAAS (100 × Q), leucine in mg/g protein and estimated grams at T (T × mg/g ÷ 1000), salt, fiber, grams of protein per pack, X, Y, a product link and import date when available. Leucine, salt, fiber and T never affect ranking. Avoid counting cost and calorie ratios twice.

In **Nutrition & sources**, put the explanations next to DIAAS, its confidence, the adjusted value, leucine and its confidence. Explain where the estimates come from, the neutral fallback and which factors affect Balanced. Keep the table free of an introductory paragraph and per-field provenance list. Use **Edit label → More label fields** to change the product’s values.

## 5. Capture and validate a product

Use the shortest path to an editable draft. The local path must work without the optional online service.

| Field | Rule |
|---|---|
| Name, category, pack | Nonblank name to save, category and positive usable grams to compare. Keep package names in the original language. Label variable and drained weights explicitly. |
| Pack price | Enter manually in the selected currency. Check precision and require a positive safe integer in hundredths. Never fetch retailer prices. Date only explicitly confirmed reference prices. Keep examples separate. |
| Label | Protein greater than 0 through 100 g and kcal greater than 0 through 1,000 per 100 g. Reject malformed or nonfinite inputs and mixed bases. Flag implausible energy before save. |
| Optional nutrients | Salt, fiber, fat, saturated fat, carbohydrate and sugars in g per 100 g, 0–100 or missing. Preserve upper bounds such as <0.01 and real zeros. DIAAS greater than 0 through 300, leucine 0–1,000 mg/g protein, confidence 0–100. Distinguish missing from zero. |
| Provenance | Original product or source URL (HTTPS only), barcode as text, import time, confirmed basis, optional retailer and notes, per-field origin for imported, edited and estimated data. Retain field origins internally to protect edits and identify estimates. Never invent verification dates. |

### Open Food Facts lookup

- **Scan locally.** Ask for rear-camera access only after a tap. Feature-detect BarcodeDetector and supported formats. Bundle a fallback decoder for EAN-8, EAN-13 and UPC-A. Validate GTIN check digits, allow typed GTIN-8/12/13/14, canonicalize to 14 digits for local matches, and preserve the original code. Stop all camera tracks on match, cancel, navigation and backgrounding. No frame uploads. Always allow manual entry.
- **Look up submitted input.** An unknown valid scan or submitted code opens an editable draft immediately and starts online lookup if connected. Saved codes open locally. Typing always filters locally. Submitting a name in Compare another or the Add product picker also requests matching products. My Products and the starter catalog filter locally. No separate checkbox, consent record or confirmation prompt. Disambiguate by brand, name, size and barcode. Return up to ten at a time. Fetch nutrition only for the selected match.
- **One optional proxy.** Implement same-origin POST routes under /api/off/ for product and search using Cloudflare Pages Functions. Pass only the validated barcode or 2–80 character query and page. Allow only specific provider HTTPS endpoints and fixed fields. Do not accept user-supplied upstream URLs, log request bodies, or send prices, preferences or the collection. Use an identifying User-Agent with version and configured owner contact. Enforce timeouts, deduplicate scans, respect provider limits and Retry-After. Cancel stale requests.
- **Provider contract.** Use the [official product guidance](https://openfoodfacts.github.io/openfoodfacts-server/api/ref-cheatsheet/). For codes use the provider’s expected representation with GET /api/v2/product/{code}.json. For free text use Search-a-licious with German and English preferences. Verify both operations before declaring online lookup ready. See [lookup configuration](LOOKUP.md).
- **Map carefully.** Read code, product_name_de or product_name, brands, quantity, product_quantity, product_quantity_unit and categories_tags. From nutriments map proteins_100g, energy-kcal_100g, salt_100g, fiber_100g and available optional macros. If verified energy is only kJ, divide by 4.184 and label the conversion. Do not interpret a per-100-ml label as per 100 g. Do not infer net mass from volume, gross can weight, serving size or unclear multipacks. Require review of missing or conflicting data. Suggest the category and its quality estimates. Do not infer improved confidence from a barcode.
- **Local control.** The import fills a draft. No silent saves, price imports, background refresh or writing back to the provider. Keep edited fields intact. On permission denial, offline, timeout, quota exhaustion, bad data or missing match, preserve the draft and offer manual completion. Use one compact linked Open Food Facts and ODbL credit in search results and one in **Nutrition & sources** for an imported product. Keep the dial clear of attribution. Preserve that credit when some fields are edited manually. Keep a distinct retailer link if supplied. Manual-only entries and starters do not get an import credit. Follow [licensing guidance](https://openfoodfacts.github.io/openfoodfacts-server/api/tutorials/license-be-on-the-legal-side/) before redistributing any data. Omit product photos.

## 6. One codebase, one deployment

Use **React + TypeScript + Vite** with plain CSS, a web manifest and a service worker (vite-plugin-pwa or equivalent). Design for one phone first, with Android Chrome and iPhone Safari as primary targets. Keep the same English PWA usable on desktop. Use metric units, English UI text and original product names.

Keep calculation functions pure. Put camera access, online lookup, exchange rates, local persistence and backup file operations in small modules. Use browser implementations. Avoid a framework layer for every service, a global state library or speculative native code. A single page with Compare and My Products navigation is sufficient.

All comparisons run locally. Neither provider receives the collection. Keep accounts, synchronization, remote collections and native builds out of scope.

### Local data and backup

- Use IndexedDB with one small versioned state document and atomic read/write operations. Keep UI draft state separate. A minimal shape is shown below. Never persist ranks, pending offers, camera permissions or scans that were discarded.
- Copy confirmed product values into the collection with a stable local UUID, optional starter ID and GTIN, priceCents and priceCurrency (saved reference), priceConfirmedAt (UTC or null), full label, category and quality inputs with sources. Preserve saved facts through seed updates. A new product can inherit category defaults. Do not carry exact-product quality overrides into another formulation.
- Validate on load and before every commit. Handle concurrent edits with a revision check. On failure retain the previous state and draft and explain the issue. If storage is unavailable, warn that the session is temporary and keep manual use and export available. Request persistent storage when appropriate. A site-data reset can still remove records.

```ts
type BackupV2 = {
  format: "protein-compare-collection";
  schemaVersion: 2;
  exportedAt: string;                  // UTC ISO 8601
  catalogVersion: string;
  products: Product[];                 // saved snapshots include priceCents and priceCurrency
  categories: Category[];              // custom categories can include a food group
  preferred: Record<string, string>;   // category ID -> saved product ID, optional per category
  settings: {
    currency: Currency;
    targetGrams: number;
    sort: "cost" | "calories" | "balanced";
    weights: { price: number; calories: number; quality: number };
  };
};
```

- Load existing schema 1 backups and IndexedDB rows as EUR, with custom categories ungrouped. Keep IDs, dates, preferences, revisions, field sources and amounts. Upgrade in memory and persist schema 2 on the next successful write. Support 5 MiB legacy files and up to 6 MiB in schema 2 to allow for currency metadata. Validate before replacing anything.
- Browser profiles, devices, origins and installations can have separate stores. Make “Saved on this device” clear. Anyone using the same profile can see local products.
- Offer JSON export and restore offline. Create a dated, unencrypted UTF-8 file. Validate format, version, ranges, bounded size, IDs, category membership, references, URL safety and settings before previewing product counts. Reject duplicate IDs, dangling or cross-category preferences and unsupported formats. Offer an export before replacement. Confirm and restore atomically or leave everything unchanged. Recompute results. No merging, silent uploads or remote writes. Confirm before resetting personal data.

### Installation, operation and delivery

1. Serve over HTTPS at [protei.nz](https://protei.nz/). Provide a standalone manifest, 192/512 px icons, maskable and Apple touch icons. Show installation help only when relevant. On Android use the supported install prompt or menu. On iPhone explain Safari → Share → Add to Home Screen → Open as Web App. Support normal tabs.
2. Precache the complete local shell, lazy chunks, decoder, icons and bundled starter data. Keep API calls out of navigation fallbacks and the app shell cache. An update failure must leave the previous version usable. Apply updates automatically on launch or return to an untouched Compare home screen. Do not trigger an automatic reload during a search, scan, comparison, held draft, Add product flow, open settings, pending write, temporary session or conflict. Recheck for interaction when activation completes. Defer activation while other app windows are open. Never reset IndexedDB on update. Closing a tab manually ends its in-memory drafts.
3. Deploy with [Cloudflare Pages Git integration](https://developers.cloudflare.com/pages/configuration/git-integration/), free tier, build output `dist`. Keep the app static outside the lookup routes. For integrated builds include `{"version":1,"include":["/api/off/*"],"exclude":[]}` in dist/_routes.json and place handlers under functions/api/off. Verify [routing](https://developers.cloudflare.com/pages/functions/routing/) with an integrated local Pages preview. A static-only build must also run, offering local scan, local search and manual entry. No paid dependency, central database or live price feed.
4. Use the public [breuerpeter/proteinz repository](https://github.com/breuerpeter/proteinz) and scope Cloudflare access to that repository. Publish the tested commit on main to the `protein-compare` project on Cloudflare Pages Free. Use the public repository URL as lookup contact. Leave unrelated DNS records and projects unchanged. Keep secrets and personal data out of Git.
5. Run the locked install, type check, tests and build. Verify the Cloudflare branch preview before promoting an authorized release. Verify HTTPS, app assets, worker, offline launches, live integrations and the deployed commit on the canonical origin. Previews have independent storage. See [release and recovery](OPERATIONS.md).

## 7. Definition of done

Implement with real data and functioning controls. Use the unchanged starter snapshot for numerical tests. Use Vitest or equivalent for deterministic calculations and Playwright for flows. Keep external requests mocked in automatic tests. Report executed checks separately from pending physical-device or authorized deployment checks.

| Test | Required outcome |
|---|---|
| Empty collection | Launch on Example offer with 13 categories, 33 searchable examples and zero personal products. The worked ranks are illustrative. Selecting the same starter in search opens an empty price with dashes in both rank columns. Saving never copies the example peers. |
| Opening scenario | Save p01 as preferred, plus p03 and p04. Evaluate p02 at 110 cents for 25 g. Verify €0.56, 143 kcal, 227 g, savings of €0.05 and 10 kcal, cost ranks 1/3 and 2/4. Calorie ranks 1/3 and 1/4. With default weights the index vs p01 is 106.6. Discard leaves three items and the original preference. |
| Price ruler | With the opening collection, moving p02 from €1.20 to €1.21 switches its cost ranks from 1/3 and 2/4 to 2/3 and 3/4. Both costs display €0.61. Tap, keyboard and drag must agree. Check one-yen increments, scroll, cancellation, a blank example and a locked receipt. |
| Navigation | Reach My Products and Settings from the bottom. Closing a sheet or cancelling a scan preserves the amount and peer. Discard clears the draft. Relaunch on the last selected saved item at its saved price, even after an unsaved price edit. |
| Live edits | Replay €1.99 → €1.10 → €0.99 on p02 with the opening collection. Verify the table in section 1 on every keystroke that yields a valid amount. Balanced indices vs p01 are 84.1, 106.6 and 111.2. Check both separators. Clearing the field or typing `1,` suppresses stale cost output. Reset and discard leave the saved state and dates unchanged. No request, history entry or IndexedDB write occurs while typing. |
| Multiple thresholds | For p02 vs p01, p03 and p04 expect winning maximums of €1.20, €2.56 and €0.99 per 450 g. At €1.10 the reduction needed to beat p04 is €0.11. The €0.99 case ranks first despite both rounded costs displaying €0.50. |
| Online offer | Synthetic whey, 1,000 g, 80 g protein and 372 kcal per 100 g, compared to saved p01, p04 and p18. Try €25, €18.75 and €15. Expect €0.78, €0.59 and €0.47 per 25 g, cost ranks 3/4, 2/4 and 1/4. The maximums to beat p01, p04 and p18 remain €19.47, €16.13 and €39.36 per 1 kg pack. No preferred whey or category peers are required. |
| Interaction and privacy | Verify tap budgets, price confirmation dates, tiny gaps, exact ties and both directions of trade-off. Group filters never change full-collection rank. A backup during simulation contains only the last committed products and prices. |
| Price threshold | p01 contains 53 g protein, p02 contains 49.5 g. At €1.20 p02 is cheaper. At €1.21 it is dearer. For equal packs priced €1.29, equal cost is €1.29 and the winning maximum is €1.28. |
| Sale on a saved favorite | Check p01 at €0.99 against its saved €1.29. The comparison still uses €1.29 and each ranking contains p01 once. Discard leaves the original price intact. Update changes it once. With no other Skyr, show the direct saving and no peer rank. |
| Scope and ties | Two distinct identical offers share rank. Stable order survives rerender. Changing category changes the benchmark. Missing preferred, no category peers and missing quality each preserve meaningful remaining comparisons. Saving as preferred never deletes the previous favorite. |
| Calculation integrity | Changing T from 25 to 50 doubles unrounded target metrics, with unchanged ranks and thresholds. For D = 144 and confidence 50, adjusted DIAAS is 120. For 64 it is 80. Check confidence endpoints, missing data and all-zero weights. Leucine edits never affect rankings. No Skyr required. |
| Import | Test valid and invalid codes, camera denial and fallback, text results, stale responses, duplicates, unknown brands, missing values, 100 ml, kJ, drained mass and 429. p24 uses 150 g drained for 39 g protein. Preserve zero fiber on p17, unknown fiber on p01 and the salt bound on p21. No external prices or automatic writes. |
| Offline and privacy | On both Android and iPhone, launch once online from the installed icon and verify readiness. Enable airplane mode, close the app fully, launch from the icon, scan a known saved barcode, scan an unknown code and enter its label, compare, save, close, reopen and rescan it. Verify the second scan matches locally. Restore a backup while still offline. Test two isolated profiles. Ensure no unauthorized network requests or draft leakage. Verify a failed restore and a failed update leave existing records intact. |
| Real-device usability | Check desktop, Android Chrome and iPhone Safari/home-screen mode. Verify manual and scanned flows, camera cleanup, downloads, file selection and install steps. Include screenshots of the three-way result on a narrow phone and desktop. Document any untested platforms. |
| Add product | Empty and populated collections both offer search, scanning, code entry, manual entry and examples. Completing or cancelling leaves the active comparison and usual product intact. |
| Groups | Save two products in a new custom category, assign it to Dairy, remove the assignment and verify both move together. Preserve favorites, saved prices and overrides. Confirm a discarded group edit has no effect. |
| Display and attribution | One target picker on the comparison screen. No redundant target in Settings. Installation instructions visible in browser mode. Quiet offline readiness, visible failure and retry. One linked credit after editing an imported item and opening Nutrition. Accessible row help. |
| Exchange precision | At 1 EUR = 1.25 USD = 0.80 GBP, equal packs at €1.60, $2 and £1.28 tie. The winning dollar price is $1.99. Against €1.29, $1.61 is a strict win because exact parity is $1.6125. |
| Currency failure | Preserve original currency and date through switches, label changes, reset of a draft, backup and restore. Check offline cached rates, no cache, malformed rates, retry, yen increments and switching during partial input. No price entry generates a provider request. |
| Updates and migration | Upgrade a previous collection in place. Verify readiness, retained products and stars, automatic idle update, late activation during typing, two open windows and recovery from failed downloads. |

**Out of scope**

Exclude meal diaries, shopping carts, checkout, diet targets, automatic retailer pricing, price history, social catalogs, accounts, automatic sync, admin interfaces, mandatory backends and native store releases. If a feature does not improve checking an offer or maintaining a trusted comparison set, defer it.

## 8. Seed data notes

The [versioned starter fixture](src/catalog.json) holds 33 examples in 13 categories. Keep stable IDs, including category 0. Prices are illustrative EUR amounts in cents. Some examples were promotional or variable-weight listings. Preserve bounds, missing values, zeros and the examples used above. See [catalog review](CATALOG.md) for retailer links, conflicts, uncertain weights and the history of the two overrides.

DIAAS, leucine and confidence defaults came from the original prototype’s category assumptions, including analogies to other proteins. They have no supplied brand-specific lab evidence. Open Food Facts supplies label data and category suggestions only. For example, Skyr starts with DIAAS 141 at 50% confidence and leucine 96 mg/g at 50%. Custom categories start with unknown quality even if assigned to Dairy.

The only starter leucine overrides are Bodylab Whey Protein Bio (p13, 115 mg/g) and Sportness Clear Whey Pfirsich (p16, 106 mg/g), with initial model confidence 100. Their listed amino acid and protein quantities support those ratios. Confidence is editable. Reset to the new category defaults when changing categories or creating a separate variant. Never silently replace saved facts during a catalog update.
