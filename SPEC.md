# proteinz | Product specification

**At today’s price, is this product worth buying instead of what I usually buy?**

proteinz is a phone-first, English-language progressive web app (PWA) for people comparing protein sources in a supermarket or online. For the same amount of protein, show the cost, calories and amount of food, the offer’s rank among saved products and, when the shopper chooses another pack, how the two compare. The shopper can walk away without saving anything.

Start with the [product and interaction decisions](DECISIONS.md) to understand the shopper's goals and the trade-offs behind each flow. This specification gives the worked prices, behavior and acceptance checks. The [starter catalog](src/catalog.json) is part of it. See [operations](OPERATIONS.md) for running, testing and releasing the app.

**Product principles, in priority order**

1. Compare before saving. One candidate, one editable offer price and one decision on screen.
2. Use the shopper's own products as benchmarks. Keep starter examples visibly separate.
3. Compare equal protein. Show the difference in the selected currency, calories and usable food quantity before any optional score.
4. Work offline. Network access adds product lookup, fresh exchange rates and new releases. No provider should delay local comparisons.
5. Keep the common path short. Keep secondary details off the dial and make them easy to find within each task. Do not add a separate simulation screen or store scenarios.

## 1. Start here — the acceptance scenario

A shopper has saved three products. Their preferred Skyr is ja! Skyr Natur (€1.29 for 500 g). They also have Arla Der Cremige and ja! low-fat quark. In the shop they see Arla Skyr Natur for €1.10. They tap **Add**, scan or search, review the label, and enter **€1.10**. The dial shows €0.56, 143 kcal and 227 g for 25 g protein. Their offer ranks first among Skyr and second overall. They tap ja! Skyr Natur in **Rankings** to compare. Saving is optional.

The default currency is EUR. This example uses p01, p03 and p04 as the saved collection and p02 as the candidate.

```text
                  Arla Skyr Natur                  [⚙]
         450 g pack · 11 g protein, 63 kcal / 100 g
                       €1.10                   [Save]
             1.00        ▼        1.20

25 g protein ▾               €0.56   143 kcal   227 g  ›

Comparing with ★ ja! Skyr Natur                       ×
€0.05 cheaper                                         ›
Per 25 g protein · 10 fewer kcal
Max pack price to win                             €1.18

Rankings                                    By cost ▾
Skyr   1 of 3                   All products   2 of 4
ja! Speisequark Magerstufe                     €0.50  ›
500 g · €1.19
ja! Skyr Natur ★                               €0.61  ✓
500 g · €1.29

[My Products]              [★]     [Edit]      [Add]
```

The sketch shows the selected comparison and the first two of three peers. Scroll for Arla Der Cremige. Before selection, the list fills the space below the metrics. An existing item has separate price actions for saving a change and resetting a trial. A different price updates the result in place.

**Usability target**

A recognized item takes one scan or search and one price entry to evaluate. One tap on a visible peer compares the two packs. No save is needed. Aim for under 10 seconds on a repeat visit with a known item and permissions already granted. Measure on a phone. Record setup or network time separately. Offline operation is a release gate on Android and iPhone.

### Try several prices in the same field

With the three saved products and ja! Skyr Natur selected in Rankings, type the following prices for the same 450 g candidate. Each edit stays in memory. Cost ranks count products that cost at least one cent less for 25 g protein.

| Offer | Cost for 25 g protein | Skyr | All products | What changes |
|---|---:|---:|---:|---|
| €1.99 | €1.01 | 2 of 3 | 3 of 4 | More expensive than the preferred Skyr |
| €1.10 | €0.56 | 1 of 3 | 2 of 4 | Beats the preferred Skyr. Quark still costs less. |
| €0.99 | €0.50 | 1 of 3 | 1 of 4 | Ties quark for first. The €0.00424… gap is below one cent. |
| €0.97 | €0.49 | 1 of 3 | 1 of 4 | Beats quark by at least one cent per 25 g. |

The candidate always supplies 25 g of protein in about 227 g of food at 143 kcal. Its winning price against ja! Skyr Natur stays at €1.18 while its rank and cost difference change. Discarding any attempt leaves the saved products, prices, dates and favorites untouched.

### Offline is a release requirement

Design for a supermarket aisle with no signal or an unreliable connection. The shopper must be able to close the app fully, open it from the phone's home screen and finish a comparison and save without any network response. Do not gate startup on a connection test, authentication, update check or provider availability.

| Works in airplane mode after setup | Needs a connection |
|---|---|
| Launch, search saved products and browse all starter labels | First load and downloading an app update |
| Decode a barcode on the phone and match a locally stored code | Fetch a missing product record or run a remote name search |
| Enter the label, check a sale price, rank and compare saved products, save or discard | Open external retailer or source pages |
| Manage preferences, export and restore a locally accessible JSON file | Transfer the file via a cloud service, if the shopper chooses |
| Use previously fetched exchange rates with their date | Fetch the first table or refresh rates |

- **Initial setup** requires one online launch in the actual context of use, including the installed icon. Set the main element’s title to “Ready offline” only after the active service worker controls this client, all local assets are available and storage opens. Keep ordinary readiness out of the layout. When disconnected, show the **Offline** info button at the top left of the dial, opposite Settings. Tapping the icon explains what still works. Closing it returns to the same offer. Put incomplete offline setup and retry in Settings. Never add a row above the dial for connectivity or exchange rates. Warn separately about temporary storage. Recheck after updates.
- **Unrecognized code offline**

  A barcode identifies an item. It does not contain its nutrition label. The 33 starter records include no verified GTINs. Never invent them. Go straight to “Not saved yet — enter label” with the code retained. Ask for the category, price, usable grams, protein and kcal per 100 g. Allow name entry at save. Save the verified code with the product so next time only the offer price is needed. No automatic uploads or queued requests on reconnect.
- **On a patchy connection**, keep manual entry available immediately while a request runs. Abort on cancellation or timeout. Never let a late response replace typed data. A local match opens instantly, even if an online lookup would be possible.
- **Cache the app separately from the collection.** If cached assets are lost, rebuild them online without resetting the collection. Do not promise permanent browser storage. Clearing site data or device loss can remove the collection. Make backup and restore easy to find. Do not infer the browser tab and installed app share data. Offer JSON transfer if needed.

## 2. One dial with task sheets

### Vernier interaction model

Use the [original Vernier HTML](https://github.com/breuerpeter/proteinz/blob/ee22d76fe88336581cb0f9a2671fba35cc4e009b/designs/vernier/index.html) as a visual reference for typography, spacing, dial, lime pointer, results and sheets. Follow the [shopper decisions](DECISIONS.md) and this specification wherever the prototype differs. See [visual checks](OPERATIONS.md#vernier-ui-checks).

- Keep **proteinz** lowercase in the title and installation metadata. Use the ruler icon for the tab and home screen. Omit the wordmark, logo and price nudge buttons on the dial.
- Center the product name and let it wrap clear of the unboxed **Settings** gear at the top right of the dial. On phones align it with the first line of the name. On desktop keep it in the upper corner above the name. Omit a separate header or title pencil.
- Keep two levels, the offer dial and one task sheet. Change modes and expand controls in place. Do not send the shopper from one sheet to another. Keep system prompts for permissions, file selection and destructive actions. **Edit** opens the label editor. Tap the equal-protein amounts below the ruler for **Nutrition & sources** or the active verdict for **Head to head**. Sheets open from the bottom on phones and center on wider screens.
- Keep the portion metrics compact. Show [inline Rankings](#rankings-and-comparison) below the metrics and insert the active comparison above Rankings. Give the money difference the largest type after the price. Show the selected product above the verdict, including its weight for same-name variants. Use an arrow and text for gains and losses. Keep the winning price and ranks in place during price edits, including when a value is unavailable.
- Start the bottom row with the stack icon and the words **My Products**. Follow with the preferred star, secondary **Edit** with a pencil and primary **Add** with the scanner icon. Keep this order during trials. Avoid a second navigation row in the editor.
- Closing My Products, Settings or Add preserves the offer and its selected peer. Confirm before replacing an edited offer. Keep draft controls out of My Products.

### Launch and product selection

- Open directly on the dial with the keyboard closed. Only an empty collection starts with a comparison. Label it **EXAMPLE** with Arla Skyr Natur at €1.10 and ja! Skyr Natur selected from three sample peers. The ruler, target, winning price and rankings work. Keep the example isolated from personal products, preferences and backups. To keep the candidate, choose **Add → Use this example**. Carry the trial amount into a new unsaved draft and drop all sample peers. The example itself cannot create records or set a personal favorite.
- With personal products, reopen the last selected or saved product at its confirmed price without a selected peer. If its ID is unavailable, use the last item in the collection. Remember only the saved ID in `localStorage` under `proteinz.lastProduct`. Never restore a draft amount, unsaved label or temporary peer from a previous launch.
- **Add** is the only entrance for a new product. Keep the scanner icon and accessible name **Add product**. Open one sheet on **Scan**, with the camera active and a numeric barcode field beside its submit arrow. Switch among **Scan**, **Search** and **Manual** in place. Keep the search bar still as matches appear and disappear. Keep these paths usable during permission requests, after denial and offline. Stop the camera when leaving Scan. Use one close button. Omit a separate barcode dialog and duplicate Cancel action.
- Focus the **Search** field for a name or barcode. Filter locally while typing, group results under “Saved” and “Examples” and combine known duplicates. Show name, brand, size and category so variants are distinguishable. Submit with Enter or the arrow. A name adds online matches when connected. A numeric submission follows the same validation and local lookup as a scan.
- Turn on **Examples only** in Search to browse all 33 examples locally. Identify the toggle as **Browse 33 examples** for assistive technology. Preserve the query across toggles. Keep category filtering, sorting and the current metric. Distinguish the example values per protein portion from the pack prices shown in normal search.
- Selecting a result creates a **temporary candidate** or reopens its saved match. On touch devices, keep the keypad closed when opening a product from My Products, Search or a barcode and when selecting a peer in Rankings. A tap on the amount selects the existing price. Subsequent taps can place the caret. On a desktop with a mouse or trackpad, focus the numeric price field for a complete label. Show pack size, protein and kcal per 100 g under the name. A starter chosen from search or the sortable examples starts with a blank offer and a separate example price.
- For a saved product, **Add → Copy for another size** starts an independent draft. Reuse the name, category, per-100 g label, basis and quality corrections. Focus the empty **Usable grams** field with the original weight as a hint. Require a different positive weight. Clear the price, barcode, starter link, source URL and import and confirmation dates. Saving creates a new ID. Keep the original and its preference intact unless the shopper explicitly chooses another favorite.
- Opening a different product, adding a new one, saving a price and choosing a favorite never start a comparison. To use a new product as a peer, save it through the ordinary Add flow, open the candidate and select the other product in Rankings.

### Live price simulation

- Keep **Offer price** as the accessible field name and use the numeric keypad for the currency. Announce the example or saved context. Use one uppercase style for the entire caption. Show **SAVED** at the saved value and **FROM €1.29** when trying a different amount on that product. Reserve the same space when a new price needs no caption. Keep the entered currency visible after conversion. Select the value on focus. Keep saved dates in **My Products** and source links in **Nutrition & sources**.
- Type the amount, drag the ruler left to raise it or right to lower it, or tap a graduation. Keep the pointer fixed. Mark the highest winning price only for an active comparison when it is on the scale. Omit plus and minus buttons. A tick and an arrow key change the amount by one currency increment. Page Up and Page Down move ten. A vertical scroll leaves the price alone. A cancelled drag restores the original text, currency and draft state.
- For a starter chosen from search, center the blank offer’s ruler on its example price if available. Leave the offer unpriced until explicit input. Never substitute an example for an incomplete amount. Without a valid amount or an example, show an inactive ruler. Tap the selected pair’s winning amount to try it in the draft.
- Enter the effective total paid for the usable pack after discounts, including any shipping cost the shopper chooses to allocate. For a multipack use the full deal price and total usable grams. Do not add coupon, shipping or basket calculators.
- Every valid price change updates the candidate cost, protein per unit of currency, applicable rankings and active comparison immediately in memory. Respect the active sort. No submit, blur, network request, rescan or durable write. A price-only change cannot affect calories, food mass, quality or the calorie ranking. For fixed labels, reference, portion and exchange rates, the winning maximum stays fixed.
- Preserve focus, caret position, keyboard, selected peer and scroll position. Avoid moving the input when ranks reorder. Accept both 1,10 and 1.10. Preserve partially typed text. For an empty, zero, negative, malformed or unfinished amount, hide stale price-dependent results and disable saving that price. Leave label-based metrics and valid price thresholds visible. Format to the selected precision after editing.

### What changes the collection

Keep [price trials, price saves and label edits](DECISIONS.md#2-separate-price-trials-price-saves-and-label-edits) separate. Explain exactly what each action will write. Keep action names available to assistive technology.

| Action | Required behavior |
|---|---|
| Use label | Use the same action for new scans, imports, copied sizes and manual labels, with or without a price. Return the valid label to the dial as an unsaved draft. Require a name only to save. Confirm before discarding an incomplete edited label. |
| Save product | For a new item, show **Save** alone by the amount and **Save product** in the editor. Save the valid label and first price together. Never silently commit a scan, search, starter, trial or sample peer. |
| Save details | For an existing item, keep the offer field out of Edit. Commit corrected details inside the editor, leaving the saved amount, currency, date and current trial intact. The top-right close button cancels changes to a saved label. Reserve Cancel for inline category creation. |
| Delete product | Offer individual deletion only in Edit. Put the **Delete product** trash button at bottom right beside **Save details**. Require confirmation. Declining preserves the label edits and trial. |
| Save price | One tap on the lower checkmark updates only the amount, currency and date. Skip the routine confirmation dialog. Briefly show the old → new amounts with currencies after success. Never save an invisible converted price. |
| Reset price | Restore the saved amount in its original currency without a write. Preserve label, date, preference and selected peer. Remain available for an unfinished or cleared trial. |
| Make preferred | For an existing item, change only its category preference, even during a trial. Explicitly making a valid new item preferred saves it and sets the preference atomically. |
| Discard offer | In Edit, let the shopper abandon a new draft when closing would leave the offer active. For saved price trials use Reset. Typing or dragging back to the exact saved amount and currency lets the shopper switch products without a discard prompt. Protect actual changes, including a new currency. Preserve all committed changes. |

After a successful write, acknowledge it briefly and leave the price editable. Keep a selected peer when still valid. Avoid a locked receipt or a separate Done tap. Prevent duplicate writes. Keep validation and conflict checks before every write. If saving fails, keep the draft available for correction or retry.

### Rankings and comparison

Immediately below the ruler keep the **same compact row** before, during and after a comparison. It contains the only protein target control (25 g by default, 10–60 g in 5 g steps) and the cost, kcal and food mass for that target. The metrics open **Nutrition & sources**. Keep the offer price editable.

[Choose or switch peers only through Rankings](DECISIONS.md#make-the-comparison-an-explicit-choice). Use the saved collection for personal offers and sample peers for the labeled example.

| State | What the shopper sees | What a tap does |
|---|---|---|
| No other product | The price and compact portion row. Omit Rankings, its sort control and the comparison card. | Trying a price changes the cost and caption. It cannot produce a verdict. |
| Other products available, none selected | Rankings fills the space below the metrics. Show “Choose a product to compare” in secondary text directly above the first row, below the scopes. | Tap any row to start a comparison. |
| Another product selected | A tinted card names the peer and shows the verdict and maximum winning pack price. Keep Rankings inline, hide the hint and mark the selected row. | Tap another row to switch immediately. Only the card’s × stops the comparison and restores the hint. |

- A star marks the category favorite. Only a distinct selected peer produces a verdict, winning price, ruler marker or directional color. Leave the dial cobalt when viewing one pack, even during a trial. Reserve **Same cost** for two distinct products with comparable prices.
- Show each scope’s name, candidate rank and total on one line. Count the candidate once per scope and omit its row from the choices. Leave off row numbers. Show each peer’s name, favorite mark if applicable, pack size, pack price and selected metric. Keep the rows still as the candidate changes rank.
- Decide scopes by membership before checking prices or rates. If all peers share the candidate’s category, use one combined scope. If none do, show **All products** alone. Otherwise offer the category and **All products**, even when both ranks match. Changing scope filters the list and keeps the selected peer. A single scope needs no switch.
- One **Rank by** control on the dial serves both scopes. Display **By cost** (default, ascending), **By calories** (ascending) or **By balanced** (descending). Changing it leaves the comparison and favorite intact.
- Make each choice a button. Highlight the selected peer, replace its chevron with a checkmark and expose the selection to assistive technology. Tapping the checked row does nothing. Keep the comparison name informational.
- Choose, switch and clear peers in place without a Rankings dialog. Preserve the trial, label, favorite, saved price, sort and scope. Keep the list’s scroll position as far as the available space allows. Never return automatically to a favorite.
- Missing prices, incomplete input and unavailable rates may replace affected ranks with dashes. Leave the peer list available even when a value is missing. Retain the selected pair and any calculable winning price.
- The verdict opens **Head to head** for read-only details. Include pack prices, cost, kcal, food mass, relative differences, quality, Balanced index, and [winning price details](#winning-pack-price). Give the sheet only a close action. Separate the verdict from **Max pack price to win** with one inset rule. Tapping the amount tries that price directly for the active pair.

Show the absolute money difference above the calorie trade-off for the selected portion. The accessible summary can combine both parts as below. Use the smallest supported increment in other currencies in place of €0.01.

| Compared with the selected reference | Say |
|---|---|
| Cheaper and fewer kcal | “€0.05 cheaper · 10 fewer kcal” |
| Cheaper and more kcal | “Save €0.24 for 38 extra kcal” |
| Dearer and fewer kcal | “Pay €0.17 more for 37 fewer kcal” |
| Dearer and more kcal | “€0.08 more · 12 extra kcal” |
| Equal cost | “Same cost” above the calorie difference or “Same calories”. |
| Equal calories | Show the cost difference and “Same calories”. |

Use the [one-increment rule](#4-calculation-contract) on the unrounded costs for the selected portion. Keep the calorie comparison independent, including differences below 1 kcal. Use “Same cost” throughout a monetary tie and avoid directional claims or percentages that suggest a winner. In details, explain why the two individually rounded costs can look different. Missing prices, incomplete input or unavailable conversion rates do not imply a tie. Quality influences only the optional Balanced calculation. Avoid health claims and blanket purchase recommendations.

### My Products

Show only saved products. The empty state can explain where to start. With one product, retain **Show** for metric selection and omit search and filtering. With two or more, include local search, a category filter and the shared sort modes. Use the collection size before filtering so the controls stay available with zero matches. Keep acquisition, online search and Settings out of My Products.

State the comparison unit once above the list. Show each variant’s saved price and date or “Date unknown”. For a converted price, put the original directly beside it in parentheses, for example $1.38 (€1.10). Keep this information visible during a price trial.

Give each row two actions. Tap the product to return to the dial or tap its star to toggle the category favorite. Reselecting the same item preserves its trial. Use **Edit** on the dial to change the label or delete the product. Removing or moving a preferred item clears its old preference without promoting another.

### Label editor

Use one continuous form in **Edit** and **Add**. Shoppers can scroll to every field without expanding a section or opening another sheet.

1. Start with Name, Category with **New**, then Usable grams alongside Weight basis. Show the first offer price here only for new products.
2. Keep all eight **Per 100 g** values together in paired rows. Lead with protein and energy, then fat and saturated fat, carbohydrate and sugars, fiber and salt. Distinguish an empty value from zero and an upper bound such as `<0.01`.
3. Follow the label values with DIAAS and leucine estimates, each beside its confidence. Keep the estimate units distinct from the per-100 g values.
4. Include barcode, brand, retailer, source URL and notes. When a scan or lookup needs attention, bring the code and available actions into view. Allow manual correction offline.

Show errors beside the affected fields. Put the pack correction choice by the weight and duplicate warnings by the barcode. Keep the focused field and its message clear of the header and sticky actions.

With standard text and the keyboard closed, a saved Skyr at 320 × 640 CSS px must show the pack fields, protein, energy, **Save details** and **Delete product** before scrolling. At 390 × 844 fit all eight per-100 g values too. Keep Save reachable throughout the form and preserve the trial price when saving details.

### Categories and preferences

A product belongs to one category. The **Category** picker lists existing categories only. Integrate **New** into the same surface as a shadcn ghost button with its own 44 × 44 CSS px minimum target. It replaces the picker with a focused **Category name** field and changes to **Cancel**. Require a nonblank name after trimming, but show no error on first opening. **Cancel** restores the previous category, basis and quality inputs, preserves other edits and returns focus to the category row.

Create the category only when saving the complete product or choosing **Save details**. Comparing a draft or cancelling an edit creates nothing. A custom category starts with unknown quality. Changing a product’s category loads the new weight basis and quality defaults.

A star sets one preferred product per category. A second star in that category replaces its favorite. Skyr and low-fat quark can each have a favorite. Changing a favorite leaves peer selection alone. Selecting a peer never moves a star. Category filtering changes only the visible list, leaving rankings, quality and favorites intact.

### Settings

Keep the target on the comparison screen. Settings contains Currency, Balanced ranking, Backup & recovery, Product data, installation help when relevant and a confirmed reset. Make **Install this app** a visible section with Android and iPhone instructions. Link the first mention of Open Food Facts in Product data and explain what goes online in one place. Omit separate lookup and update controls.

### Visual requirements

Keep the dial and comparison symbol in sync using the [one-increment rule](#4-calculation-contract).

- A saving uses teal and a higher cost uses raspberry. Switch hue immediately at the first directional verdict and again only when the opposite verdict appears. Ease only the intensity over 180 ms with the absolute percentage difference, reaching full depth at 25%. Skip easing with reduced motion.
- Throughout **Same cost**, replace the arrow with an equals sign. Keep the last directional shade, including its depth, on both the dial and equals sign. A tie with no prior direction starts cobalt. Keep the shade in memory only while comparing the same product and reference. Never save or export it.
- An offer without a peer stays cobalt and has no verdict. In a selected pair, a missing or invalid price or unavailable rate leaves the dial neutral. Give the appropriate message without an equals sign or a directional verdict.

A change of protein target can move the offer into or out of a tie. Changing sort alone cannot. Keep the symbol legible on light and dark surfaces. Use spacing and the card tint to group results. Keep the area below the ruler free of horizontal rules except for the inset line above the winning price.

When trying a different price on a saved product, stack two icons just to the right of the digits. Use a plain undo arrow for **Reset** above a white **Save** checkmark in a subtle translucent circle. Omit visible text, a shared capsule and a divider. Give each a separate target of at least 44 × 44 CSS px. Match keyboard order to visual order. Name both actions for assistive technology and announce the amount Reset restores or the change Save proposes. Hide the pair at the stored price and on the opening example.

Keep the amount centered on the ruler as the controls appear and disappear. Keep the targets clear of the amount and ruler even with long currency codes. When the price field loses focus, formatting the amount must never cancel or redirect a tap. Reserve space for the caption, validation and comparison symbol. Give the peer name, verdict and calorie trade-off stable lines. Make the full name available in details and to assistive technology. At a fixed viewport and zoom, changing the price alone must preserve the positions and heights of the ruler, metrics, inline rows, rank controls and bottom actions. During a comparison the card, verdict and winning price must also stay still. This includes crossing ties, returning to the saved amount, clearing the field and typing unfinished amounts.

Align the figures in the ruler, metrics and rankings. On a wide screen place the price and results side by side. Keep the trade-off, threshold and applicable ranks together. Open technical nutrition details from the dial’s metrics. No score gauge, chart, marketing header, badge wall or decorative illustrations. Follow system light/dark mode. Support 320 px phones through desktop, touch targets of at least 44 CSS px for primary actions, visible focus, full keyboard access, semantic labels, screen-reader status updates, 200% zoom and long German retail names. Avoid color-only signals, horizontal page scrolling and input focus loss during recalculation. Verify key results remain reachable with the software keyboard open.

In My Products, Search and Rankings, use one rounded highlight per hovered row. Inset the text, amount and any star. Keep columns aligned across hover, focus and selection. Give boxed selects padding on both sides and reserve space for one inset chevron. Keep focus rings clear of neighboring controls and sticky headers. Invalid fields stay visibly marked after focus leaves.

**Phone interaction budget**

Start scanning via Add, open Edit, select or switch to a visible peer, save a valid price or change a favorite in one tap from the dial, excluding typing and system prompts. Allow two taps to select a saved item through My Products.

At 390 × 844 CSS px with the keyboard dismissed and standard text size, fit the editable price, target metrics, ranks and action row before scrolling. In the worked example also fit all three choices and the hint before selection, then the active card and at least two complete rows. Keep long lists scrollable. On short screens allow page scrolling to keep alternatives reachable without shrinking touch targets. With the keyboard open prioritize the price, live cost delta and winning price. Verify with a real phone.

## 3. What counts as a comparison

- **Starter catalog** includes 33 example products in 13 categories, read-only and available offline. Suggested labels and prices can age. Keep these records separate from personal data. Catalog updates must never overwrite saved prices or nutrition.
- **My Products** includes every saved package variant, including manually entered and scanned items. Store one reference price per variant. Set `priceConfirmedAt` in UTC only on the first save or when saving a changed price. Preserve existing dates, including null, when opening a collection or restoring a backup. A preferred item is a pointer to a saved product, at most one per category. Never require a particular item, brand or Skyr as a global reference.
- **Candidate** is one offer evaluated against an unchanged snapshot of the collection. Editing its price must never move the benchmark. If the underlying saved data changes elsewhere, refresh the snapshot and clearly flag the change before allowing a save.
- Match using an explicit saved ID, then confirmed barcode or starter link. Preserve leading zeros. Never silently combine products because names are similar. If barcode and size conflict, distinguish a correction to the same pack from a different variant. Start a new pack via **Add → Copy for another size**. Use the same rule for multipacks.
- For each ranked list, start with the relevant saved products, remove the candidate's existing saved ID if present, then insert the candidate exactly once. Rank is one plus the count of products that beat that row under the active sort. For cost, count each product at least one display increment cheaper for the selected portion. Keep the exact cost order, using stable IDs to order identical costs. Include the candidate in the denominator. Never count unrelated starter examples.
- A personal comparison requires a selected peer ID that resolves to another saved product. A different package size with its own ID is eligible even when the name matches. Ignore a stale or self-referencing ID. An empty category leaves peers in other categories available. Omit “1 of 1”.
- A trial on a favorite follows the same rule as any other trial. The saved amount belongs in the **FROM** caption and supplies Reset. Category edits recalculate scopes without choosing a benchmark.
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
rawDelta    = candidate - reference
costDelta   = 0 if abs(rawDelta.cost) < increment else rawDelta.cost
costPercent = 100 * costDelta / reference.cost
```

Cost is proportional. Never round up to whole packs. Calculate each difference from unrounded amounts after conversion, using exact decimal ratios. Apply the [meaningful saving rule](DECISIONS.md#4-use-a-single-definition-of-a-meaningful-saving) to the **cost for T grams of protein**. A negative costDelta means savings. Exactly one increment counts in either direction. Never classify a missing amount or rate as a tie. Keep the full original pack price even when the comparison is tied.

Use this rule in the verdict, head-to-head difference and percentage, comparison symbol, cost ranks, ruler and winning price. The [shade retained during a tie](#visual-requirements) has no effect on these calculations. Sort by exact cost and count meaningful wins separately for each item. For example, €0.500, €0.507 and €0.514 rank 1, 1, 2. Only the first item beats the third by a cent. Grouping by adjacent gaps would incorrectly rank all three first.

Display each currency to its supported precision. Round calorie and food quantities to whole units and percentages and index to one decimal. For a nonzero energy gap below 1 kcal, report “less than 1 kcal” with the direction. Only zero means “Same calories”. Calculate nonmonetary differences and percentages before rounding. Calorie ranking uses exact ratios. Balanced scores within 10⁻¹² of the larger utility, relative to that utility, tie.

### Currency and reference rates

- Save the original amount, ISO currency and confirmation timestamp together. EUR is the default for new installations, legacy prices and examples. A change to **Settings → Currency** persists immediately. Convert prices, costs, gaps, parity and thresholds for display. Never rewrite a saved price or its date when switching currencies or refreshing rates.
- Enter prices as positive integer hundredths in storage. JPY, KRW and ISK require whole amounts and use a step of 100 hundredths. The other supported currencies use a step of 1. Accept comma or period for decimals. See [the supported codes](src/money.ts).
- Show converted prices in the same format as local prices, without an approximation prefix. Keep the original amount available in My Products. Editing starts a price in the displayed currency. Reset restores the exact original. A valid draft survives a switch in its original currency until edited. Finish a partial entry in its original unit, or clear it to start in the new unit.
- Use [Frankfurter’s free ECB feed](https://api.frankfurter.dev/v2/providers/ecb/rates) when a conversion is needed, including for EUR examples. Fetch the same public table for everyone. Send no price, identifier or collection. [ECB reference rates](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html) normally change on business days. Show the source, observation date, rate status and retry only in Settings.
- Use one validated observation date. Let R be the number of units for one EUR, with R(EUR) = 1. Convert with `E = (priceCents / 100) × R(display) / R(original)`. For the same currency use the original amount directly. Keep both rate factors through cost comparisons and thresholds. Round only for display. Use the same currency for all Balanced utilities in a comparison.
- Cache public rates separately on the device. Refresh on launch when needed, on reconnect and when returning after an hour. During an outage use dated cached rates when available. If a pair cannot be priced, keep the original price visible, mark dependent costs unavailable and replace incomplete price ranks with dashes. Keep their peer lists accessible. Sort available rows first in My Products. Local entry, label edits, calories, same-currency calculations and saving remain available.

### Winning pack price

Use **cost for equal protein**. Show only the highest winning price for the candidate pack against the named peer selected in Rankings. Use the same reference for this amount, the verdict and the ruler. Never derive a threshold from the candidate’s own saved price. Changing the peer recalculates the winning amount and leaves the price being tried intact.

For saved reference R and candidate C, express prices in increments of the display currency. For example, 1 EUR equals 100 cents and 1 JPY equals one increment. A converted reference can be a fractional increment. One pack supplies `C.packProtein / T` portions. To save one increment per portion, subtract that many increments from the exact parity price before taking the floor.

```text
parity = R.convertedIncrements * C.packProtein / R.packProtein
winningLimit = parity - C.packProtein / T
maxWinning = floor(winningLimit)
reductionNeeded = 0 if C.convertedIncrements <= winningLimit else C.convertedIncrements - maxWinning
```

- Use exact ratios throughout. A valid winning price must be positive. When maxWinning is below one, report no positive winning price in that currency and omit impossible reductions and trial actions. Missing inputs or rates mean unavailable. A missing candidate price still permits a threshold if the pack and reference are known.
- Distinguish exact parity, the wider range of ties and a win. With 53 g protein in both packs at T = 25 g, a €1.29 reference has exact parity at €1.29. The winning maximum is `floor(129 − 53/25)` = 126 cents. A price of €1.28 ties.
- Compare the actual unrounded offer with winningLimit, including fractional converted increments. A winning offer needs no reduction. Otherwise show the reduction to the highest winning whole increment. If the required reduction is smaller than one increment after conversion, show the winning price alone. At €1.21 against a maximum of €1.18 say “€0.03 less to beat it.”
- Each threshold is a **price for the candidate pack**. For p02 against p01, parity is `129 × 49.5 / 53` = 120.481… cents. At 25 g the maximum is `floor(120.481… − 49.5/25)` = 118 cents. At 50 g it is 119 cents. Recompute for changes to portion, pack protein, reference, currency or rates. A change to the candidate price alone, calories or score weights cannot move the threshold.
- Keep the winning price cost-based when ranking by Calories or Balanced. Include the reference date and any required reduction in **Head to head**. Trying the maximum never changes the reference or saves the amount.

### Optional Balanced sort

Keep the default screen focused on actual costs and calories. For Balanced, preserve the original geometric weighting. Start with price 40, calorie efficiency 40, quality 20. Allow 0–100 per slider and normalize by the positive sum. Persist valid changes automatically without closing Settings. At all zero show an inline error and retain the last valid settings. Show **Reset** (accessible name **Reset weights**) only when values differ from the defaults. Reset also saves automatically. Compute the following for each item.

```text
Q = (DIAAS / 100) ** (confidence / 100)
utility = X ** priceShare * Y ** calorieShare * Q ** qualityShare
relativeScore = 100 * utility(candidate) / utility(reference)
```

Rank **all products by utility**, never by a mix of scores with different references. In **Head to head**, display the relative index with the named reference at 100. Without a reference show the Balanced ranking and omit the relative index. This preserves the order of the old model without depending on a particular Skyr. Explain that this is a preference index. Never cap DIAAS or interpret the score as a health rating.

DIAAS is an estimate unless the exact product has documented evidence. With missing data use neutral Q = 1 and show “Unknown”. Confidence is a model input on 0–100. It pulls both low and high estimates toward neutral. Preserve per-product DIAAS and leucine overrides with separate confidences in Details. Show raw and adjusted DIAAS (100 × Q), leucine in mg/g protein and estimated grams at T (T × mg/g ÷ 1000), salt, fiber, grams of protein per pack, X, Y, a product link and import date when available. Leucine, salt and fiber never affect ranking. T has no effect on Balanced utility or calorie order. Avoid counting cost and calorie ratios twice.

In **Nutrition & sources**, group optional nutrients under one **Per 100 g** heading with the label basis. Show measured values, including zeros and upper bounds. Combine missing optional nutrient names on one “Not listed” line. Show nonblank barcode, retailer and notes under **Product details**. Omit an empty section. Keep source links and import credit independent of those fields. Put the explanations next to DIAAS, its confidence, the adjusted value, leucine and its confidence. Explain where the estimates come from, the neutral fallback and which factors affect Balanced. Keep the table free of an introductory paragraph and per-field provenance list. Change estimates in the [label editor](#label-editor).

## 5. Capture and validate a product

Use the shortest path to an editable draft. The local path must work without the optional online service.

| Field | Rule |
|---|---|
| Name, category, pack | Nonblank name to save, category and positive usable grams to compare. Keep package names in the original language. Label variable and drained weights explicitly. |
| Pack price | Enter manually in the selected currency. Check precision and require a positive safe integer in hundredths. Never fetch retailer prices. Date only new or changed prices the shopper saves. Keep examples separate. |
| Label | Protein greater than 0 through 100 g and kcal greater than 0 through 1,000 per 100 g. Reject malformed or nonfinite inputs and mixed bases. Flag implausible energy before save. |
| Optional nutrients | Salt, fiber, fat, saturated fat, carbohydrate and sugars in g per 100 g, 0–100 or missing. Preserve upper bounds such as <0.01 and real zeros. DIAAS greater than 0 through 300, leucine 0–1,000 mg/g protein, confidence 0–100. Distinguish missing from zero. |
| Provenance | Original product or source URL (HTTPS only), barcode as text, import time, confirmed basis, optional retailer and notes, per-field origin for imported, edited and estimated data. Retain field origins internally to protect edits and identify estimates. Never invent verification dates. |

### Open Food Facts lookup

- **Scan locally.** Ask for rear-camera access when the shopper taps **Add**. Feature-detect BarcodeDetector and supported formats. Bundle a fallback decoder for EAN-8, EAN-13 and UPC-A. Validate GTIN check digits, allow typed GTIN-8/12/13/14, canonicalize to 14 digits for local matches, and preserve the original code. Stop all camera tracks on match, cancel, navigation and backgrounding. No frame uploads. Always allow manual entry.
- **Look up submitted input.** An unknown valid scan or submitted code opens an editable draft immediately and starts online lookup if connected. Saved codes open locally. Typing always filters locally. Submitting a name in normal **Add → Search** also requests matching products. My Products and **Examples only** filter locally. No separate checkbox, consent record or confirmation prompt. Disambiguate by brand, name, size and barcode. Return up to ten at a time. Fetch nutrition only for the selected match.
- **One optional proxy.** Implement same-origin POST routes under /api/off/ for product and search using Cloudflare Pages Functions. Pass only the validated barcode or 2–80 character query and page. Allow only specific provider HTTPS endpoints and fixed fields. Do not accept user-supplied upstream URLs, log request bodies, or send prices, preferences or the collection. Use an identifying User-Agent with version and configured owner contact. Enforce timeouts, deduplicate scans, respect provider limits and Retry-After. Cancel stale requests.
- **Provider contract.** Use the [official product guidance](https://openfoodfacts.github.io/openfoodfacts-server/api/ref-cheatsheet/). For codes use the provider’s expected representation with GET /api/v2/product/{code}.json. For free text use Search-a-licious with German and English preferences. Verify both operations before declaring online lookup ready. See [lookup configuration](LOOKUP.md).
- **Map carefully.** Read code, product_name_de or product_name, brands, quantity, product_quantity, product_quantity_unit and categories_tags. From nutriments map proteins_100g, energy-kcal_100g, salt_100g, fiber_100g and available optional macros. If verified energy is only kJ, divide by 4.184 and label the conversion. Do not interpret a per-100-ml label as per 100 g. Do not infer net mass from volume, gross can weight, serving size or unclear multipacks. Require review of missing or conflicting data. Suggest the category and its quality estimates. Do not infer improved confidence from a barcode.
- **Local control.** The import fills a draft. No silent saves, price imports, background refresh or writing back to the provider. Keep edited fields intact. On permission denial, offline, timeout, quota exhaustion, bad data or missing match, preserve the draft and offer manual completion. Use one compact linked Open Food Facts and ODbL credit in search results and one in **Nutrition & sources** for an imported product. Keep the dial clear of attribution. Preserve that credit when some fields are edited manually. Keep a distinct retailer link if supplied. Manual-only entries and starters do not get an import credit. Follow [licensing guidance](https://openfoodfacts.github.io/openfoodfacts-server/api/tutorials/license-be-on-the-legal-side/) before redistributing any data. Omit product photos.

## 6. One codebase, one deployment

Use **React + TypeScript + Vite** with [shadcn registry components](OPERATIONS.md#shared-controls), plain CSS for the comparison layout, a web manifest and a service worker (vite-plugin-pwa or equivalent). Design for one phone first, with Android Chrome and iPhone Safari as primary targets. Keep the same English PWA usable on desktop. Use metric units, English UI text and original product names.

Keep calculation functions pure. Put camera access, online lookup, exchange rates, local persistence and backup file operations in small modules. Use browser implementations. Avoid a framework layer for every service, a global state library or speculative native code. Use a single page with a persistent dial and task sheets.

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
  categories: Category[];              // starter and custom categories with stable IDs
  preferred: Record<string, string>;   // category ID -> saved product ID, optional per category
  settings: {
    currency: Currency;
    targetGrams: number;
    sort: "cost" | "calories" | "balanced";
    weights: { price: number; calories: number; quality: number };
  };
};
```

- Load existing schema 1 backups and IndexedDB rows as EUR. Keep IDs, dates, preferences, revisions, field sources and amounts. Upgrade in memory and persist schema 2 on the next successful write. Support 5 MiB legacy files and up to 6 MiB in schema 2 to allow for currency metadata. Validate before replacing anything.
- Browser profiles, devices, origins and installations can have separate stores. Make “Saved on this device” clear. Anyone using the same profile can see local products.
- Offer JSON export and restore offline. Create a dated, unencrypted UTF-8 file. Validate format, version, ranges, bounded size, IDs, category membership, references, URL safety and settings before previewing product counts. Reject duplicate IDs, dangling or cross-category preferences and unsupported formats. Offer an export before replacement. Confirm and restore atomically or leave everything unchanged. Recompute results. No merging, silent uploads or remote writes. Confirm before resetting personal data.

### Installation, operation and delivery

1. Serve over HTTPS at [protei.nz](https://protei.nz/). Provide a standalone manifest, 192/512 px icons, maskable and Apple touch icons. Show installation help only when relevant. On Android use the supported install prompt or menu. On iPhone explain Safari → Share → Add to Home Screen → Open as Web App. Support normal tabs.
2. Precache the complete local shell, lazy chunks, decoder, icons and bundled starter data. Keep API calls out of navigation fallbacks and the app shell cache. An update failure must leave the previous version usable. Apply updates automatically on launch or return to an untouched dial. Do not trigger an automatic reload during a search, scan, active comparison, unsaved draft, Add product flow, open settings, pending write, temporary session or conflict. Recheck for interaction when activation completes. Defer activation while other app windows are open. Never reset IndexedDB on update. Closing a tab manually ends its in-memory drafts.
3. Deploy with [Cloudflare Pages Git integration](https://developers.cloudflare.com/pages/configuration/git-integration/), free tier, build output `dist`. Keep the app static outside the lookup routes. For integrated builds include `{"version":1,"include":["/api/off/*"],"exclude":[]}` in dist/_routes.json and place handlers under functions/api/off. Verify [routing](https://developers.cloudflare.com/pages/functions/routing/) with an integrated local Pages preview. A static-only build must also run, offering local scan, local search and manual entry. No paid dependency, central database or live price feed.
4. Use the public [breuerpeter/proteinz repository](https://github.com/breuerpeter/proteinz) and scope Cloudflare access to that repository. Publish the tested commit on main to the `protein-compare` project on Cloudflare Pages Free. Use the public repository URL as lookup contact. Leave unrelated DNS records and projects unchanged. Keep secrets and personal data out of Git.
5. Run the locked install, type check, tests and build. Verify the Cloudflare branch preview before promoting an authorized release. Verify HTTPS, app assets, worker, offline launches, live integrations and the deployed commit on the canonical origin. Previews have independent storage. See [release and recovery](OPERATIONS.md).

## 7. Definition of done

Implement with real data and functioning controls. Use the unchanged starter snapshot for numerical tests. Use Vitest or equivalent for deterministic calculations and Playwright for flows. Keep external requests mocked in automatic tests. Report executed checks separately from pending physical-device or authorized deployment checks.

| Test | Required outcome |
|---|---|
| Empty collection | Launch on **EXAMPLE** with 13 categories, 33 searchable examples and zero personal products. Adjust to €1.11, then choose Add → Use this example. Expect the same amount, zero sample peers, no automatic save and no threshold, rankings or sort control. Save only the candidate. Keep the dial cobalt, with no verdict, marker, winning price or ranking. On a fresh profile selecting the same starter through search starts with a blank price. |
| Opening scenario | Save p01 as preferred, plus p03 and p04. Open p02 at 110 cents for 25 g. Expect inline peers with no verdict. Tap p01 in Rankings. Verify €0.56, 143 kcal, 227 g, savings of €0.05 and 10 kcal, cost ranks 1/3 and 2/4. Calorie ranks 1/3 and 1/4. With default weights the index vs p01 is 106.6. Discard leaves three items and the original preference. |
| Price ruler | With p01 selected at 25 g, €1.19 through €1.22 for p02 all tie p01, with “Same cost”, 10 fewer kcal, Skyr rank 1/3 and overall rank 2/4. Both €1.20 and €1.21 display €0.61 per 25 g. At €1.18 expect teal and €0.01 cheaper. At €1.23 expect raspberry, €0.01 more, 2/3 and 3/4. Tap, keyboard and drag must agree. Check one-yen increments, scroll, cancellation, a blank example and immediate edits after a save. |
| Tie color | Move cent by cent from €1.18 to €1.23 and back. At all four tied prices the dial and equals sign keep the shade from €1.18 on the way up and from €1.23 on the way down. Switch product or reference and start on a tie. Expect cobalt until a directional verdict. Blank and invalid prices stay neutral. |
| Navigation | Open My Products at bottom left and Settings at top right. Closing either sheet or cancelling a scan preserves the amount and peer. Discard a valid new draft through Edit. Relaunch on the last selected saved item at its saved price, even after an unsaved price edit. |
| Live edits | Replay €1.99 → €1.10 → €0.99 → €0.97 on p02 with p01 selected. Verify the table in section 1 on every keystroke that yields a valid amount. Balanced indices vs p01 are 84.1, 106.6, 111.2 and 112.1. Check both separators. Clearing the field or typing `1,` suppresses stale cost output. Discard leaves the saved state and dates unchanged. No request, history entry or IndexedDB write occurs while typing. |
| Winning price | Select p01, p03 and p04 in turn against p02 at 25 g. Expect a single maximum of €1.18, €2.54 and €0.97 respectively per 450 g pack. At €1.10 the reduction needed to beat p04 is €0.13. At €0.99 the cost ranks are 1, 1, 3, 4. Tap the €0.97 maximum. The price updates immediately, p04 remains selected and the offer beats it. No sheet or save. |
| Online offer | Synthetic whey, 1,000 g, 80 g protein and 372 kcal per 100 g, compared in turn to saved p01, p04 and p18. Try €25, €18.75 and €15. Expect €0.78, €0.59 and €0.47 per 25 g, cost ranks 3/4, 2/4 and 1/4. Each pack contains 32 portions. The maximums to beat p01, p04 and p18 are €19.15, €15.81 and €39.04 per 1 kg pack. No preferred whey or category peers are required. |
| Interaction and privacy | Verify tap budgets, price confirmation dates, tiny gaps, exact ties and both directions of trade-off. Category filters never change full-collection rank. A backup during simulation contains only the last committed products and prices. |
| Price threshold | p01 contains 53 g protein, p02 contains 49.5 g. At 25 g p02 wins at €1.18 and ties at €1.19. For two distinct packs with the p01 label, €1.29 matches exactly and €1.26 is the maximum winning price. Check a reference too cheap for any positive winning offer. |
| Sale on a saved favorite | With only p01 saved and preferred, try €0.99 on its saved €1.29. Expect **FROM €1.29** and no comparison or rank. Reset preserves the saved price. Try €0.99 again and tap the checkmark once. Verify one write, brief €1.29 → €0.99 feedback and no dialog. No verdict or winning price appears. |
| Independent edits | Save Arla at €1.10 and try €0.78. Edit the name and save details. The trial remains €0.78. Reset restores €1.10 with the original date and corrected name. Star changes never commit a trial or refresh the timestamp. Failed writes preserve the draft. |
| Edit and delete | Close a saved label with the top-right X. Expect the original label and trial. Decline deletion in Edit and verify nothing was lost. Confirm deletion and verify the product and its preference are gone. |
| Stable results | With another saved Skyr and Arla at €1.10, try €0.78, €1.10, €1.11, €1.42, a blank and an unfinished decimal. Measure the same rows before and during comparison. Expect [stable geometry](#visual-requirements) during each price edit, matching arrow and dial colors and separate treatments of ties and invalid amounts. Switch through all three ranking modes and go offline. No control moves. Test both themes, reduced motion and long reference names. |
| Scope and ties | Two identical offers share rank with stable ordering. With 250 g protein per pack at T = 25 g, €5.00, €5.07 and €5.14 rank 1, 1, 2. €5.00 beats €5.10 by exactly one cent per portion. Changing category updates the scopes. Choosing a peer requires neither a favorite nor a shared category. Missing quality leaves price and calorie comparisons available. Saving as preferred never deletes the previous favorite. |
| Calculation integrity | Changing T from 25 to 50 doubles unrounded target metrics. At €1.19 p02 switches from a tie to a win over p01 and the winning maximum rises from €1.18 to €1.19. Calorie and Balanced order stay fixed. For D = 144 and confidence 50, adjusted DIAAS is 120. For 64 it is 80. Check confidence endpoints, missing data and all-zero weights. Leucine edits never affect rankings. No Skyr required. |
| Import | Test valid and invalid codes, camera denial and fallback, text results, stale responses, duplicates, unknown brands, missing values, 100 ml, kJ, drained mass and 429. p24 uses 150 g drained for 39 g protein. Preserve zero fiber on p17, unknown fiber on p01 and the salt bound on p21. No external prices or automatic writes. |
| Offline and privacy | On both Android and iPhone, launch once online from the installed icon and verify readiness. Enable airplane mode, close the app fully, launch from the icon, scan a known saved barcode, scan an unknown code and enter its label, compare, save, close, reopen and rescan it. Verify the second scan matches locally. Restore a backup while still offline. Test two isolated profiles. Ensure no unauthorized network requests or draft leakage. Verify a failed restore and a failed update leave existing records intact. |
| Real-device usability | Check desktop, Android Chrome and iPhone Safari/home-screen mode. Verify manual and scanned flows, camera cleanup, downloads, file selection and install steps. Include screenshots of inline Rankings and an active comparison on a narrow phone and desktop. Document any untested platforms. |
| Add product | Switch between Scan, Search and Manual in one sheet. Check camera denial, dismissal and invalid codes in both fields. Toggle Examples only and verify query retention and local sorting. Choose **Use label** with and without a price. Neither action saves. |
| Switch comparisons | At €0.78 on a saved pack, select an inline peer, then tap another. Expect the checkmark and card to follow the selection in one tap without a dialog. Tap × to restore the hint. Verify €0.78 throughout, with the original favorite, filter and sort unchanged. Add, price trials and star changes never select peers. |
| Another size | Copy a 450 g pack. The weight is focused and empty. Entering only a price or reentering 450 g cannot save the copy. Save a 900 g pack with a fresh price. Check both records, the original barcode and weight on a same-name comparison. |
| My Products | With one product, check metric selection without search or filters. Reselect the active item and expect its trial intact. With two, filter and clear. Each row has only selection and a star. Verify saved dates and original amounts beside converted prices without opening any controls. |
| One category | With only Skyr peers, expect one combined ranking. Add quark and expect two rankings even when both ranks are first. Type, drag, clear and enter a partial price. Check positions and heights in each collection. |
| Balanced controls | Adjust a weight and close immediately. Verify it persisted. Set all to zero. Expect an error and last valid values on reopening. Reset, reload and verify defaults and no reset action. |
| Peer selection | With only Arla saved, open an unpriced quark offer. Expect only the All products rank, showing a dash. Tap Arla inline and expect the comparison card and one checked row. Enter a price, open Head to head, close it and tap ×. The row becomes selectable again. Repeat with a favorite. Neither case automatically selects a peer. |
| Categories | Choose New beside Category. A blank name blocks saving. Name a category inline and discard the edit. The picker stays unchanged. Save two products in a new category. Filter to it and switch the star between them. Verify the favorite in another category stays unchanged. |
| Display and attribution | One target picker on the comparison screen. Installation instructions visible in browser mode. Quiet offline readiness, a top-left Offline button only when disconnected, setup failure and retry in Settings. One linked credit after editing an imported item and opening Nutrition. Under the Per 100 g heading verify numeric zero and an upper bound remain separate from the missing nutrient summary. Check empty metadata is omitted and row help is accessible. |
| Exchange precision | At 1 EUR = 1.25 USD = 0.80 GBP, packs with 53 g protein at €1.60, $2 and £1.28 tie. At T = 25 g the winning dollar price is $1.97. Against €1.29, $1.61 ties because exact parity is $1.6125. The winning maximum is $1.59. For two packs with 50 g protein at ¥199 and ¥200, costs tie at 25 g. At 50 g the ¥199 pack wins by ¥1. |
| Currency display and failure | Preserve original currency and date through switches, label changes, reset of a draft, backup and restore. No approximation prefix on prices. Show rate details and retry only in Settings. Check offline cached rates, no cache, malformed rates, yen increments and switching during partial input. No price entry generates a provider request. |
| Updates and migration | Upgrade a previous collection in place. Verify readiness, retained products and stars, automatic idle update, late activation during typing, two open windows and recovery from failed downloads. |

**Out of scope**

Exclude meal diaries, shopping carts, checkout, diet targets, automatic retailer pricing, price history, social catalogs, accounts, automatic sync, admin interfaces, mandatory backends and native store releases. If a feature does not improve checking an offer or maintaining a trusted comparison set, defer it.

## 8. Seed data notes

The [versioned starter fixture](src/catalog.json) holds 33 examples in 13 categories. Keep stable IDs, including category 0. Prices are illustrative EUR amounts in cents. Some examples were promotional or variable-weight listings. Preserve bounds, missing values, zeros and the examples used above. See [catalog review](CATALOG.md) for retailer links, conflicts, uncertain weights and the history of the two overrides.

DIAAS, leucine and confidence defaults came from the original prototype’s category assumptions, including analogies to other proteins. They have no supplied brand-specific lab evidence. Open Food Facts supplies label data and category suggestions only. For example, Skyr starts with DIAAS 141 at 50% confidence and leucine 96 mg/g at 50%. Custom categories start with unknown quality.

The only starter leucine overrides are Bodylab Whey Protein Bio (p13, 115 mg/g) and Sportness Clear Whey Pfirsich (p16, 106 mg/g), with initial model confidence 100. Their listed amino acid and protein quantities support those ratios. Confidence is editable. Reset to the new category defaults when changing categories or creating a separate variant. Never silently replace saved facts during a catalog update.
