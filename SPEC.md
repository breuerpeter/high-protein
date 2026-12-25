# proteinz | Product specification

**At today’s price, is this product worth buying instead of what I usually buy?**

proteinz is a phone-first, English-language progressive web app (PWA) for comparing protein sources in a supermarket or online. A shopper with two unfamiliar packs and one shelf price can see what to pay for the second. With both prices they can compare equal protein immediately. Saving either pack is optional.

Start with the [product and interaction decisions](DECISIONS.md) to understand the shopper's goals. This specification gives the behavior, calculations and acceptance checks. See [operations](OPERATIONS.md) for running, testing and releasing the app.

**Product principles, in priority order**

1. Compare before saving. Keep one product on the dial. Select the other pack without changing the product being evaluated.
2. Use the shopper’s current trip and saved products as benchmarks. Keep the two fictional example packs separate.
3. Compare equal protein. Show the difference in the selected currency, calories and usable food quantity before any optional score.
4. Work offline. Network access adds product lookup, fresh exchange rates and new releases. No provider should delay local comparisons.
5. Keep the common path short. Keep secondary details off the dial and make them easy to find within each task. Do not add a separate simulation screen or store scenarios.

## 1. Start here — the acceptance scenario

### First trip

Use EUR for these checks. The first launch follows the [device region](#currency-and-reference-rates). The shopper needs no account, location permission, currency questionnaire or saved collection.

1. With no saved or temporary products, open directly on **EXAMPLE**. Greek yogurt, 500 g at 10 g protein and 60 kcal per 100 g, costs €3.00. The selected Protein bar, 50 g at 40 g protein and 400 kcal per 100 g, costs €1.50. At 25 g protein the yogurt costs €1.50 and supplies 150 kcal in 250 g. It wins by €0.38 and 100 kcal. Move the ruler. The verdict changes while the break-even price stays €3.75. Only **Add first product** fills the bottom row. A backup contains zero products.
2. Tap **Add first product**. In Manual, enter 10 g per 100 g and a 500 g weight. Choose **Use label** with no price. Expect **Pack 1**, 50 g total protein and “Enter shelf price or add a pack with a known price.” Expect **Enter shelf price** under the amount and only **Edit** and **Add** in the bottom row. Type €3.00 and check **This trip** and €1.50 per 25 g. In place of the total expect **Add a second product** with “You can leave its price blank.” Leave Pack 1 unsaved.
3. Add a bar in Manual with 20 g protein per pack. Leave price, calories and mass blank. Expect **Pack 2**, a neutral dial with **Enter shelf price**, 1.25 packs per 25 g protein and no ranking list. **My Products** and the favorite star now appear. The card says **Comparing with Pack 1** and **Pay up to €1.20**. Check Pack 1’s weight, price and trip status in **Head to head**. Closing it leaves the price field empty.
4. Type €1.19, then €1.20, then €1.21. Expect cheaper, same cost and more expensive respectively, without any row moving. At €1.00 the bar costs €1.25 per 25 g, a €0.25 saving. Missing calories produce no calorie verdict. The **Break-even price** stays €1.20. Change the target to 50 g and check that this amount stays put.
5. Check **My Products → This trip**. Expect Pack 2 marked as active and both items at their last valid prices. Close the sheet and save the bar. Expect one saved item and one temporary item. Only the saved bar appears in a backup.
6. With Pack 2 still compared with Pack 1, add a third pack with 30 g protein and no price. Expect **Pack 3** on the dial and **Pay up to €1.80** against Pack 1. Rankings pins Pack 3 directly above **VS Pack 1**. Pack 2 is the only choice below. Tap Pack 2 at €1.00. The same dial now shows a limit of €1.50 for Pack 3. Tap × and add a fourth pack. Expect **Compare with…** and no selected peer.

### Comparing with a saved collection

A shopper has saved three products. Their preferred Skyr is ja! Skyr Natur (€1.29 for 500 g). They also have Arla Der Cremige and ja! low-fat quark. They open the app with no active comparison. In the shop they see Arla Skyr Natur for €1.10. They tap **Add**, enter the pack label, and enter **€1.10**. The dial shows €0.56, 143 kcal and 227 g for 25 g protein. Their offer ranks first among Skyr and second overall. They tap ja! Skyr Natur in **Rankings** to compare.

Use p01, p03 and p04 as the saved collection and p02 as the candidate from [the historical test data](e2e/fixtures/catalog.json). These IDs identify repeatable calculation cases. A fresh installation never lists these products. For manual reproduction see [the fixture setup](OPERATIONS.md#saved-collection-fixture).

```text
                  Arla Skyr Natur                  [⚙]
         450 g pack · 11 g protein, 63 kcal / 100 g
                       €1.10                   [Save]
             1.00        ▼        1.20

25 g protein ▾               €0.56   143 kcal   227 g  ›

Comparing with ja! Skyr Natur                         ×
€0.05 cheaper                                         ›
Per 25 g protein · 10 fewer kcal
Break-even price                                 €1.20

    Skyr       [All products]                By cost ▾
2 of 4   Arla Skyr Natur                       €0.56
  VS     ja! Skyr Natur ★                      €0.61
3 of 4   500 g · €1.29

1        ja! Speisequark Magerstufe            €0.50  ›
         500 g · €1.19

[My Products]              [★]     [Edit]      [Add]
```

Read the tinted pair as **Arla Skyr Natur VS ja! Skyr Natur**. They rank second and third overall. Quark ranks first but stays below the pair as the next choice. Scroll for fourth-place Arla Der Cremige. Before selection, the list fills the space below the metrics. An existing item has separate price actions for saving a change and resetting a trial. A different price updates the result in place.

**Usability target**

A recognized item takes one scan or search and one price entry to evaluate. One tap on a visible peer compares the two packs. No save is needed. Aim for under 10 seconds on a repeat visit with a known item and permissions already granted. Measure on a phone. Record setup or network time separately. Offline operation is a release gate on Android and iPhone.

### Try several prices in the same field

With the three saved products and ja! Skyr Natur selected in Rankings, type the following prices for the same 450 g candidate. Switch between Skyr and All products to read the offer’s rank on the first pinned row. The temporary amount stays separate from saved prices. Cost ranks count products that cost at least one cent less for 25 g protein.

| Offer | Cost for 25 g protein | Skyr | All products | What changes |
|---|---:|---:|---:|---|
| €1.99 | €1.01 | 2 of 3 | 3 of 4 | More expensive than the preferred Skyr |
| €1.10 | €0.56 | 1 of 3 | 2 of 4 | Beats the preferred Skyr. Quark still costs less. |
| €0.99 | €0.50 | 1 of 3 | 1 of 4 | Ties quark for first. The €0.00424… gap is below one cent. |
| €0.97 | €0.49 | 1 of 3 | 1 of 4 | Beats quark by at least one cent per 25 g. |

The candidate always supplies 25 g of protein in about 227 g of food at 143 kcal. Its break-even price against ja! Skyr Natur stays at €1.20 while its rank and cost difference change. Discarding any attempt leaves the saved products, prices, dates and favorites untouched.

### Offline is a release requirement

Design for a supermarket aisle with no signal or an unreliable connection. The shopper must be able to close the app fully, open it from the phone's home screen and finish a comparison and save without any network response. Do not gate startup on a connection test, authentication, update check or provider availability.

| Works in airplane mode after setup | Needs a connection |
|---|---|
| Launch, use the example on an empty profile and search personal packs | First load and downloading an app update |
| Decode a barcode on the phone and match a locally stored code | Fetch a missing product record or run a remote name search |
| Enter a label, check a sale price, rank and compare trip or saved products, save or discard | Open external retailer or source pages |
| Manage preferences, export and restore a locally accessible JSON file | Transfer the file via a cloud service, if the shopper chooses |
| Use previously fetched exchange rates with their date | Fetch the first table or refresh rates |

- **Initial setup** requires one online launch in the actual context of use, including the installed icon. Set the main element’s title to “Ready offline” only after the active service worker controls this client, all local assets are available and storage opens. Keep ordinary readiness out of the layout. When disconnected, show the **Offline** info button at the top left of the dial, opposite Settings. Tapping the icon explains what still works. Closing it returns to the same offer. Put incomplete offline setup and retry in Settings. Never add a row above the dial for connectivity or exchange rates. Warn separately about temporary storage. Recheck after updates.
- **Unrecognized code offline.** Open [Manual](#manual-entry) immediately with the code retained. Accept just the printed protein per pack. Reuse this code locally while its trip item or saved copy exists. Never invent barcodes or queue a request on reconnect.
- **On a patchy connection**, keep manual entry available while a request runs. Abort on cancellation or timeout. Never let a late response replace typed data. A local match opens instantly, even if an online lookup would be possible.
- **Cache the app separately from the collection.** If cached assets are lost, rebuild them online without resetting the collection. Do not promise permanent browser storage. Clearing site data or device loss can remove the collection. Make backup and restore easy to find. Do not infer the browser tab and installed app share data. Offer JSON transfer if needed.

## 2. One dial with task sheets

### Vernier interaction model

Use the [original Vernier HTML](https://github.com/breuerpeter/proteinz/blob/ee22d76fe88336581cb0f9a2671fba35cc4e009b/designs/vernier/index.html) as a visual reference for typography, spacing, dial, lime pointer, results and sheets. Follow the [shopper decisions](DECISIONS.md) and this specification wherever the prototype differs. See [visual checks](OPERATIONS.md#vernier-ui-checks).

- Keep **proteinz** lowercase in the title and installation metadata. Use the ruler icon for the tab and home screen. Omit the wordmark, logo and price nudge buttons on the dial.
- Center the product name and let it wrap clear of the unboxed **Settings** gear at the top right of the dial. On phones align it with the first line of the name. On desktop keep it in the upper corner above the name. Omit a separate header or title pencil.
- Keep two levels, the offer dial and one task sheet. Change modes and expand controls in place. Do not send the shopper from one sheet to another. Keep system prompts for permissions, file selection and destructive actions. **Edit** opens the label editor. Tap the equal-protein amounts below the ruler for **Nutrition & sources** or the active verdict for **Head to head**. Sheets open from the bottom on phones and center on wider screens.
- Keep the portion metrics compact. Place the active comparison below the metrics. With at least three products keep [inline Rankings](#rankings-and-comparison) below the comparison. Give the money difference the largest type after the price. Show the selected product above the verdict, including its weight for same-name variants. Use an arrow and text for gains and losses. Keep the break-even price and ranks in place during price edits, including when a value is unavailable.
- When both saved and trip lists are empty, give **Add first product** the full bottom row. Count saved and temporary products together, including unpriced packs. With one, keep only **Edit** and **Add** in the bottom row. With two or more, show **My Products** with a stack icon, the preferred star, secondary **Edit** with a pencil and primary **Add** in that order. Keep the row stable during trials. Avoid a second navigation row in the editor.
- Closing My Products, Settings or Add preserves the offer and its selected peer. Confirm before abandoning unfinished edits or a changed trial on a saved pack. A complete temporary pack remains available during the trip, so starting the next one needs no discard prompt.

### Launch and product selection

- Open directly on the dial with the keypad closed. When no personal pack is available, show the [interactive example](#first-trip). Caption the amount **Example**. Skip tutorials and extra buttons. The ruler, target, verdict, guide and inline choices work offline. Generate the same two hypothetical labels in the selected currency with prices 3.00 and 1.50, or 300 and 150 for whole-unit currencies. These are illustrative amounts independent of exchange rates and local shops. Keep both out of personal search, My Products, real rankings, favorites, saves and backups.
- Otherwise reopen the last selected pack when available. Restore the confirmed price for a saved item or the local snapshot for a trip item. If the ID is unavailable use the last saved item, then the last trip item. Reopen personal packs without a comparison. A trial on a saved price never overwrites that price.
- **Add** is the only entrance for a new product. Keep the scanner icon and announce **Add first product** on an empty profile or **Add product** otherwise. By default open one sheet on **Scan**, with the camera active and a numeric barcode field beside its submit arrow. Switch among **Scan**, **Search** and **Manual** in place. Keep the search bar still as matches appear and disappear. Keep these paths usable during permission requests, after denial and offline. Stop the camera when leaving Scan. If the camera is unavailable, reopen the last successful **Manual** or **Search** path on subsequent adds this trip, even after a short interruption. Keep **Scan** one tap away for a retry. Merely switching tabs or cancelling does not count as success. Use one close button. Omit a separate barcode dialog and duplicate Cancel action.
- Focus **Search** for a name or barcode. Filter the current trip and saved products locally while typing. Show “No local matches” only if there are personal products to search. Keep online results and errors independent of this message. Show product identity and pack size or total protein to distinguish variants. Submit with Enter or the arrow. A name adds [online results](#open-food-facts-lookup) when connected. A numeric submission follows the same validation and local lookup as a scan.
- **Manual** starts with a short form for the [printed protein amount](#manual-entry). Switch to **Full label** in the same sheet for a name, category, barcode, additional nutrients and other details.
- Selecting a result reopens a local match or starts a temporary candidate with an empty price. On touch devices keep the keypad closed when opening a product from My Products, Search or Scan and when selecting a peer inline. Tapping the amount selects the existing price. Subsequent taps can place the caret. On a desktop with a mouse or trackpad, focus the price field for a complete label. Show the label’s actual nutrition basis and only known values under the name.
- For a saved product with known mass, **Add → Scan → Copy for another size** starts an independent draft. Reuse the name, category, nutrition values, basis and quality corrections. Focus the empty **Usable grams** field with the original weight as a hint. Require a different positive weight. For counted labels also require a new serving count. Clear the price, barcode, source URL and import and confirmation dates. Saving creates a new ID. Keep the original and its preference intact unless the shopper explicitly chooses another favorite.
- **First pair.** On a fresh trip starting from the example, adding the second distinct pack automatically selects the first pack once if priced. This includes a first pack explicitly saved during that trip, even after a short interruption. With an unpriced first pack, offer a single **Compare** row.
- **Further additions.** While comparing B with A, adding a new distinct C puts C on the dial against A, including when a price is missing. Keep the actual peer ID as long as it is still available. Never carry the example into a personal comparison. After × or when reopening a product, wait for a tap on an [inline alternative](#rankings-and-comparison). Setting a favorite or changing a price never starts a comparison.

### This trip

A shopper comparing two packs should be able to put the first one down without saving it. Keep each complete personal label locally once it reaches the dial. Reuse its ID across label corrections, price changes and a later save. Keep unpriced packs selectable in My Products, Search and the inline alternatives. My Products and local matches open the pack on the dial. An inline alternative always selects a peer.

- Capture the complete label when it reaches the dial, even with an unfinished price. Keep the partial text only in the open draft and never replace a valid price with it. Completing a price cannot insert a comparison card.
- A trip survives app switching and a cold launch. On the next launch after at least 24 hours without a trip update, clear the whole temporary list. Never interrupt an open comparison with an expiry timer. Keep saved items, preferences and settings.
- Mark temporary rows **This trip** and explain expiry in My Products. Opening a local barcode again must reuse the item. On explicit save, move the item into the saved collection once, retaining its original currency, label and barcode. A failed save keeps the temporary item.
- Discarding an offer in Edit removes that temporary item. Confirmed reset and backup replacement also clear the trip. The [storage contract](#local-data-and-backup) keeps trip state out of the collection and export.

### Live price simulation

- Keep **Offer price** as the accessible field name and use the numeric keypad for the currency. Reserve one uppercase caption line. A blank temporary pack says **ENTER SHELF PRICE** whether or not a comparison is active. Once priced it says **THIS TRIP**. Keep **EXAMPLE** on the demo, **SAVED** on a saved amount and **FROM €1.29** during a saved trial. Keep the entered currency visible after conversion. Select the value on focus. Keep saved dates in **My Products** and source links in **Nutrition & sources**.
- Type the amount, drag the ruler left to raise it or right to lower it, or tap a graduation. Keep the pointer fixed. Mark the break-even price only for an active comparison when it is on the scale. Omit plus and minus buttons. A tick and an arrow key change the amount by one currency increment. Page Up and Page Down move ten. A vertical scroll leaves the price alone. A cancelled drag restores the original text, currency and draft state.
- A blank or incomplete dial amount keeps the ruler inactive. Never prefill a shelf price from examples, a peer or a calculated limit. Keep the limit read-only. Enter the offer price on the dial and a [missing peer price](#rankings-and-comparison) on the comparison card.
- Enter the effective total paid for the usable pack after discounts, including any shipping cost the shopper chooses to allocate. For a multipack use the full deal price and total usable mass or serving count. Do not add coupon, shipping or basket calculators.
- Every valid dial price change updates the candidate cost, protein per unit of currency, applicable rankings and active comparison immediately. Respect the active sort. No submit, blur, network request, rescan or collection write. A complete temporary item can update its local trip snapshot. Price-only changes cannot affect calories, food mass, quality or calorie ranking. Changing the dial price leaves its own break-even amount fixed. A limit for an unpriced peer depends on the dial price. Changing the protein target leaves both limits fixed.
- Preserve focus, caret position, keyboard, selected peer and scroll position. Keep the input and alternative rows still while ranks change. Accept both 1,10 and 1.10. Preserve partially typed text. For an empty, zero, negative, malformed or unfinished amount, hide stale price-dependent results and disable saving that price. Leave label-based metrics and any available break-even price visible. Format to the selected precision after editing.

### What changes the collection

Keep [price trials, price saves and label edits](DECISIONS.md#2-separate-price-trials-price-saves-and-label-edits) separate. Explain exactly what each action will write. Keep action names available to assistive technology.

| Action | Required behavior |
|---|---|
| Use label | Return a complete label to the dial with or without a price. Keep it in This trip. Apply the [manual naming rule](#manual-entry) when needed. Confirm before discarding an incomplete edited label. |
| Save product | For a valid first price, show **Save** alone by the amount and **Save product** in the full editor. Save the valid label and first price together. Never silently commit a scan, search, price trial or example pack. |
| Save details | For a saved item, keep the offer field out of Edit. Commit corrected details inside the editor, leaving the saved amount, currency, date and current trial intact. The top-right close button cancels changes to a saved label. Reserve Cancel for inline category creation. |
| Delete product | Offer individual deletion only in Edit. Put the **Delete product** trash button at bottom right beside **Save details**. Require confirmation. Declining preserves the label edits and trial. |
| Save price | One tap on the lower checkmark updates only the amount, currency and date. Skip the routine confirmation dialog. Briefly show the old → new amounts with currencies after success. Never save an invisible converted price. |
| Reset price | Restore the saved amount in its original currency without a write. Preserve label, date, preference and selected peer. Remain available for an unfinished or cleared trial. |
| Make preferred | Show the star only if a distinct alternative exists, including in the full editor. For a saved item, change only its category preference, even during a trial. Explicitly making a valid new item preferred saves it and sets the preference atomically. |
| Discard offer | In Edit, let the shopper abandon a new draft when closing would leave the offer active. For saved price trials use Reset. Typing or dragging back to the exact saved amount and currency lets the shopper switch products without a discard prompt. Protect actual changes, including a new currency. Preserve all committed changes. |

After a successful write, acknowledge it briefly and leave the price editable. Keep a selected peer when still valid. Avoid a locked receipt or a separate Done tap. Prevent duplicate writes. Keep validation and conflict checks before every write. If saving fails, keep the draft available for correction or retry.

### Rankings and comparison

Immediately below the ruler keep the **same compact row** before, during and after a comparison. It contains the only protein target control (25 g by default, 10–60 g in 5 g steps), cost, known kcal and food mass for the target. Where mass is unknown, show the equivalent number of packs. The metrics open **Nutrition & sources**. Keep the offer price editable.

[Choose a peer](DECISIONS.md#make-the-comparison-an-explicit-choice) by tapping its inline product row, even when either price is unknown. The dial keeps its product, price and trial. Count the dial product, saved packs and complete trip labels once per ID, **before** filtering or checking for a usable price, exchange rate or other metric. The isolated example follows the two-pack layout. Follow [first-pair and continuation rules](#launch-and-product-selection) when adding products.

| Distinct packs | No comparison | Comparing |
|---|---|---|
| One | With no price show total protein and “Enter shelf price or add a pack with a known price.” Once priced, replace both lines in place with **Add a second product** and “You can leave its price blank.” | No peer is available. Keep Add as the sole entrance for another pack. |
| Two | Offer the other pack as a single **Compare** row, priced or blank. | Replace the row with the card. Omit Rankings, sort and hint. |
| Three or more | Show Rankings below the portion metrics. Put **Compare with…** above the alternatives. | Keep Rankings below the card. Pin the two packs together, hide the hint and list the remaining choices once. |

Keep the same header for any number of packs, including the example. Show **Comparing with**, the selected name and ×. Include size inline only to distinguish same-name variants. Keep the favorite star off the card and the pack data in **Head to head**.

| Dial price | Peer price | Comparison card |
|---|---|---|
| Known | Known | Show the verdict for equal protein and the dial pack’s **Break-even price**. |
| Blank | Known | Center **Pay up to** and the limit for the dial pack. Leave its field blank. |
| Known | Blank | Show **Pay up to** with the amount and the peer’s name. Keep its limit off the dial ruler. Allow inline entry of its shelf price. |
| Blank | Blank | Keep the pair selected. Show **Enter either shelf price**. Accept the active pack’s price on the dial or the peer’s in the card. |

- For an unpriced peer, label the inline field by pack and currency. Focus only on request. Apply a valid price on Enter or blur to that trip item alone, then recompute the comparison and ranks. Use the same currency and validation as for the offer. Keep partial text local and flag unfinished amounts on blur. Leave the offer, last dial selection, saved collection, price dates and backup unchanged.
- Keep the dial neutral without two comparable prices. Never show a tie for missing or invalid values. A calculable guide shows the limit once, without a portion subtitle. Never copy a limit into a field. Omit the ruler marker when no limit applies to the dial pack.
- Tap another row to switch peers. Tap × to restore the single alternative at two packs or **Compare with…** and all sorted choices in scope at three or more. Preserve the trial, label, favorite, saved price, sort and scope. Keep scroll position within the available space. Never return automatically to a favorite.

**Rankings with three or more packs**

- Pin the dial product first with its name, rank (for example **2 of 4**) and live metric. When comparing, pin the selected peer immediately below in the same tinted group. Put **VS** to the left of its name and its rank below **VS** on the pack details line. Align both names and values. Keep pinned rows informational and outside the tab order, with no chevrons, checkmarks or “Current” label. Announce “X versus Y” to screen readers, including both pack sizes when names match.
- Calculate [ranks](#3-what-counts-as-a-comparison) over the full scope, including ties. Separate the pinned products by ID and leave the rest in sorted order as buttons. Show the selected peer and each alternative with name, favorite star if applicable, size or protein, pack price or **No price**, metric and trip status. Preserve row positions during price edits. A selection can regroup the rows.
- Show ranks only for two or more comparable packs in the current scope. Leave **VS** visible even when the rank beneath it is blank. Omit the peer’s rank if it lacks the metric or falls outside the scope. For other rows, use a dash for a missing rank when ranks are shown. Keep unranked choices selectable after ranked ones. A missing cost does not exclude a known calorie value.
- Use one **Rank by** control for **By cost** (default, ascending), **By calories** (ascending) or **By balanced** (descending). Show the category and **All products** by name beside it only when each offers a distinct, nonempty set of alternatives. Otherwise use the Rankings heading and a single list. Keep the section accessible as Rankings in either case. Changing scope or sort preserves the comparison and favorite.
- Decide scopes by membership before checking prices, rates or selection. Keep the pair pinned while scrolling the choices or filtering. If the sole category peer is selected, keep Rankings and the scope switch available without repeating the peer below.
- A tap on another choice replaces the second pinned product. Return the previous peer to its sorted position if in scope. Keep × as the way to end the comparison.

**Comparison details**

Open **Head to head** from the unpriced guide or the verdict. Include available pack prices, cost, kcal, food mass, relative differences, quality, Balanced index and [break-even details](#break-even-pack-price). Separate the numeric columns and put the weight basis beneath each gram amount. Keep all details read-only and give the sheet only a close action. Separate the priced verdict from **Break-even price** with one inset rule. The amount is guidance only.

Show the absolute money difference above the calorie trade-off for the selected portion. Omit the calorie comparison when either label lacks energy. The accessible summary can combine both parts as below. Use the smallest supported increment in other currencies in place of €0.01.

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

Show the button when at least two distinct packs are available. When the count drops to one, hide the button and star without changing the remaining product’s preference. Show temporary products under **This trip** above saved products. Include unpriced trip rows so the shopper can return and enter a price. Keep acquisition, online search and Settings out of My Products.

Keep local search and the shared sort modes available. Offer **All categories** only when at least two categories are represented across saved and trip packs before search or filtering. List only those categories. Zero matches must leave the controls in place. In My Products and Search, separate group headings from the price unit and align prices across temporary and saved rows, including rows with a star.

State the comparison unit once above the list. Show each variant’s saved price and date or “Date unknown”. For a converted price, put the original directly beside it in parentheses, for example $1.38 (€1.10). Keep this information visible during a price trial.

Mark the dial product by ID in its existing position. Use a subtle tint, bold name, a small non-color indicator and `aria-current` on its row action. Never transfer that marker to another row when filtering hides the product. Tap a product to return to the dial. Reselecting the same item preserves its trial. Saved rows also have a star to toggle the category favorite. Only saved records carry a confirmation date and can hold a favorite. Use **Edit** on the dial to change the label or delete the product. Removing or moving a preferred item clears its old preference without promoting another.

### Manual entry

In **Add → Manual**, ask for the protein as printed. Start with **Per pack**, a single positive protein field and an optional shelf price in the displayed currency. Show only the additional fields the selected basis requires. With a priced reference, hint “Leave blank to see what to pay”. A complete label enables **Use label** even with an empty price.

| Printed basis | Input for a 20 g protein pack | Other required field |
|---|---|---|
| Per pack | 20 g | None |
| Per serving | 10 g | 2 servings in pack. Fractional counts such as 2.5 are valid. |
| Per 100 g | 40 g | 50 g usable pack weight. Also accept kg, oz and lb. |

**Use label** becomes available when the basis is complete and every supplied value is valid. Use **Other** with unknown quality by default. For unnamed manual packs, assign **Pack 1**, **Pack 2** and so on, skipping names in both saved and trip lists. Preserve explicit names and never renumber earlier packs. A shopper can compare this pack and add a name, category, energy or other details later. Opening **Full label** keeps the barcode, supplied values and units, even if a required count is still missing. Validate the shelf price in place without moving it.

### Label editor

Use one continuous form in **Edit** and **Add → Manual → Full label**. Keep it inside the same task sheet. Shoppers can scroll to every field without expanding a section or opening another sheet.

1. Start with Name, Category with **New**, then Usable grams alongside Weight basis. Show the first offer price here only for new products.
2. Keep all eight nutrient values together in paired rows under **Per pack**, **Per serving** or **Per 100 g**. Include the serving count for counted labels. Lead with protein and optional energy, then fat and saturated fat, carbohydrate and sugars, fiber and salt. Distinguish an empty value from an optional nutrient’s zero and an upper bound such as `<0.01`.
3. Follow the label values with DIAAS and leucine estimates, each beside its confidence. Keep the estimate units distinct from the label units.
4. Include barcode, brand, retailer, source URL and notes. When a scan or lookup needs attention, bring the code and available actions into view. Allow manual correction offline.

Show errors beside the affected fields. Put the pack correction choice by the weight and duplicate warnings by the barcode. Keep the focused field and its message clear of the header and sticky actions.

With standard text and the keyboard closed, a saved Skyr at 320 × 640 CSS px must show the pack fields, protein, energy, **Save details** and **Delete product** before scrolling. At 390 × 844 fit all eight per-100 g values too. Keep Save reachable throughout the form and preserve the trial price when saving details.

### Categories and preferences

A product belongs to one category. The **Category** picker lists existing categories only. Integrate **New** into the same surface as a shadcn ghost button with its own 44 × 44 CSS px minimum target. It replaces the picker with a focused **Category name** field and changes to **Cancel**. Require a nonblank name after trimming, but show no error on first opening. **Cancel** restores the previous category, basis and quality inputs, preserves other edits and returns focus to the category row.

Create the category only when saving the complete product or choosing **Save details**. Comparing a draft or cancelling an edit creates nothing. The built-in **Other** category and each custom category start with unknown quality. Changing a product’s category loads the new weight basis and quality defaults.

A star sets one preferred product per category. A second star in that category replaces its favorite. Skyr and low-fat quark can each have a favorite. Changing a favorite leaves peer selection alone. Selecting a peer never moves a star. The My Products category filter changes only that list. A Rankings scope changes the visible ranks and choices while preserving quality, favorites and the selected comparison.

### Settings

Keep the target on the comparison screen. Settings contains Currency, Balanced ranking, Backup & recovery, Product data, installation help when relevant and a confirmed reset. Use the same [currency choices](#currency-and-reference-rates) here and at first price entry. Changing currency does not change the search language. Make **Install this app** a visible section with Android and iPhone instructions. Link the first mention of Open Food Facts in Product data and explain what goes online in one place. Omit separate lookup and update controls.

### Visual requirements

Keep the dial and comparison symbol in sync using the [one-increment rule](#4-calculation-contract).

- A saving uses teal and a higher cost uses raspberry. Switch hue immediately at the first directional verdict and again only when the opposite verdict appears. Ease only the intensity over 180 ms with the absolute percentage difference, reaching full depth at 25%. Skip easing with reduced motion.
- Throughout **Same cost**, replace the arrow with an equals sign. Keep the last directional shade, including its depth, on both the dial and equals sign. A tie with no prior direction starts cobalt. Keep the shade in memory only while comparing the same product and reference. Never save or export it.
- An offer without a peer stays cobalt and has no verdict. In a selected pair, a missing or invalid price or unavailable rate leaves the dial neutral. Give the appropriate message without an equals sign or a directional verdict.

A change of protein target can move the offer into or out of a tie. Changing sort alone cannot. Keep the symbol legible on light and dark surfaces. Use spacing and the card tint to group results. Keep the area below the ruler free of horizontal rules except for the inset line above the separate break-even price on a priced comparison.

When trying a different price on a saved product, stack two icons just to the right of the digits. Use a plain undo arrow for **Reset** above a white **Save** checkmark in a subtle translucent circle. Omit visible text, a shared capsule and a divider. Give each a separate target of at least 44 × 44 CSS px. Match keyboard order to visual order. Name both actions for assistive technology and announce the amount Reset restores or the change Save proposes. Hide the pair at the stored price and on the opening example.

Keep the amount centered on the ruler as the controls appear and disappear. Keep the targets clear of the amount and ruler even with long currency codes. When the price field loses focus, formatting the amount must never cancel or redirect a tap. Reserve space for the caption, validation and comparison symbol. Give the peer name, verdict and calorie trade-off stable lines. Make the full name available in details and to assistive technology. At a fixed viewport and zoom, changing the price alone must preserve the positions and heights of the ruler, metrics, inline rows, rank controls and bottom actions. Shorten the blank dial guide by the height of the absent break-even row (44 CSS px). Keep the card center fixed as the amount changes. Expand equally above and below that center for a full verdict. This includes crossing ties, returning to the saved amount, clearing the field and typing unfinished amounts.

Align the figures in the ruler, metrics and rankings. On a wide screen place the price and results side by side. Keep the trade-off, threshold and applicable ranks together. Open technical nutrition details from the dial’s metrics. No score gauge, chart, marketing header, badge wall or promotional imagery. Follow system light/dark mode. Support 320 px phones through desktop, touch targets of at least 44 CSS px for primary actions, visible focus, full keyboard access, semantic labels, screen-reader status updates, 200% zoom and long product names and three-letter currencies. Avoid color-only signals, horizontal page scrolling and input focus loss during recalculation. Verify key results remain reachable with the software keyboard open.

In My Products, Search and Rankings, use one rounded highlight per hovered row. Inset the text, amount and any star. Keep columns aligned across hover, focus and selection. Give boxed selects padding on both sides and reserve space for one inset chevron. Keep focus rings clear of neighboring controls and sticky headers. Invalid fields stay visibly marked after focus leaves.

**Phone interaction budget**

Start scanning via Add when a camera is available, open Edit, select or switch to a visible peer, save a valid price or change a favorite in one tap from the dial, excluding typing and system prompts. Allow two taps to select a saved item through My Products.

At 390 × 844 CSS px with the keyboard dismissed and standard text size, fit the editable price, target metrics and action row before scrolling. In the saved collection scenario also fit the ranking controls, pinned row and all three choices with the hint before selection. After selection fit the controls, card, both pinned rows and at least one full remaining choice. Keep long lists scrollable. On short screens allow page scrolling to keep alternatives reachable without shrinking touch targets. With the keyboard open prioritize the price, live cost delta and break-even price. Verify with a real phone.

## 3. What counts as a comparison

- **Example** is an isolated pair of imaginary products for learning the dial. Do not fetch, maintain or translate a regional starter catalog. The first personal item replaces the example. Only a profile without any current or saved pack uses the demonstration.
- **Saved** includes every saved package variant, including manually entered and scanned items. Store one reference price per variant. Set `priceConfirmedAt` in UTC only on the first save or when saving a changed price. Preserve existing dates, including null, when opening a collection or restoring a backup. A preferred item is a pointer to a saved product, at most one per category. Never require a particular item, brand or Skyr as a global reference.
- **Candidate** is the active offer. Compare it with the other eligible personal packs. An edit to the candidate price must never move the benchmark. If underlying saved data changes elsewhere, refresh the snapshot and flag the change before allowing a save.
- Match using a local ID, then a confirmed barcode. Retain historical identifiers when reading older saved items. Preserve leading zeros. Never silently combine products because names are similar. If barcode and size conflict, distinguish a correction to the same pack from a different variant. Start a new pack via **Add → Scan → Copy for another size**. Use the same rule for multipacks.
- Start with the relevant saved products and all complete trip items, including those without prices. Remove the candidate’s existing ID before inserting it once. Rank only rows with a calculable result for that sort. A rank is one plus the count of products that beat the row. For cost, count each product at least one display increment cheaper for the selected portion. Keep exact cost order, using stable IDs to order identical costs. Count comparable products in the denominator.
- A personal comparison requires a selected peer ID that resolves to another saved or complete trip product. Prices determine which results can be shown. A different package size with its own ID is eligible even when the name matches. Ignore stale and self-referencing IDs. An empty category leaves peers in other categories available.
- A trial on a favorite follows the same rule as any other trial. The saved amount belongs in the **FROM** caption and supplies Reset. Category edits recalculate scopes without choosing a benchmark.
- A category describes substitutes. Preserve custom category IDs. **Other** allows an immediate comparison without guessing a specific food type, quality estimate or preferred benchmark.

## 4. Calculation contract

Use E for the pack price in the display currency before rounding, T for the target grams of protein and G for the usable pack mass in grams when known. P grams of protein and K kcal refer to the **same printed basis**. Set N to one for per-pack entry, the printed count for per-serving entry, or G / 100 for per-100-g entry. Preserve the package’s basis. Use drained tuna, dry pasta and lentils, raw chicken, powder without added milk, and edible peanut kernels. Never infer cooked yields.

Convert weight using 1 kg = 1,000 g, 1 oz = 28.349523125 g and 1 lb = 453.59237 g. Use the converted mass for calculation before rounding for display.

```text
packProtein = N * P
packs       = T / packProtein
cost        = E * T / packProtein
calories    = K * T / P
foodGrams   = G * packs             # when G is known
X           = packProtein / E       # g protein per unit of display currency
Y           = 100 * P / K           # g protein per 100 kcal
rawDelta    = candidate - reference
costDelta   = 0 if abs(rawDelta.cost) < increment else rawDelta.cost
costPercent = 100 * costDelta / reference.cost
```

With a counted label, missing mass leaves cost and calories calculable and the portion can be expressed in packs. Missing energy omits calorie output, Y and any score requiring Y. Missing price omits cost, X and any score requiring X. A zero-weight component does not require the missing value. Never substitute zero for missing nutrition in comparisons.

Cost is proportional. Never round up to whole packs. Calculate each difference from unrounded amounts after conversion, using exact decimal ratios. Apply the [meaningful saving rule](DECISIONS.md#4-use-a-single-definition-of-a-meaningful-saving) to the **cost for T grams of protein**. A negative costDelta means savings. Exactly one increment counts in either direction. Never classify a missing amount or rate as a tie. Keep the full original pack price even when the comparison is tied.

Use this rule in the verdict, head-to-head difference and percentage, comparison symbol, cost ranks and dial color. The [break-even price](#break-even-pack-price) and ruler marker use the whole pack. The [shade retained during a tie](#visual-requirements) has no effect on these calculations. Sort by exact cost and count meaningful wins separately for each item. For example, €0.500, €0.507 and €0.514 rank 1, 1, 2. Only the first item beats the third by a cent. Grouping by adjacent gaps would incorrectly rank all three first.

Display each currency to its supported precision. Round calorie and food quantities to whole units, pack fractions to two decimals and percentages and index to one decimal. For a nonzero energy gap below 1 kcal, report “less than 1 kcal” with the direction. Only zero means “Same calories”. Calculate nonmonetary differences and percentages before rounding. Calorie ranking uses exact ratios. Balanced scores within 10⁻¹² of the larger utility, relative to that utility, tie.

### Currency and reference rates

- On a fresh profile use the **explicit region** of the primary browser locale to select a [supported currency](src/money.ts). For example, de-CH suggests CHF, fr-CA CAD, en-NZ NZD and ja-JP JPY. Use browser number formatting with ungrouped digits. Keep the interface in English. A currency selection never changes the preferred languages or region.
- When the first locale lacks a region or its currency is unsupported, use EUR only for the example until a choice is made. Let the shopper use a label without a price. Offer **Choose currency** inline at first price entry or in Settings. Block entry of real prices until an explicit selection. Do not infer the shop from language alone or request a location.
- Save the original amount, ISO currency and confirmation timestamp together. Persist a change to **Settings → Currency** immediately and respect it after a browser locale change. Convert prices, costs, gaps, parity and thresholds for display. Never rewrite a saved price or its date when switching currencies or refreshing rates.
- Enter prices as positive integer hundredths in storage. JPY, KRW and ISK require whole amounts and use a step of 100 hundredths. The other supported currencies use a step of 1. Accept comma or period for decimals. See [the supported codes](src/money.ts).
- Show converted prices in the same format as local prices, without an approximation prefix. Keep the original amount available in My Products. Editing starts a price in the displayed currency. Reset restores the exact original. A valid draft survives a switch in its original currency until edited. Finish a partial entry in its original unit, or clear it to start in the new unit.
- Use [Frankfurter’s free ECB feed](https://api.frankfurter.dev/v2/providers/ecb/rates) only when a conversion is needed. The opening demonstration works without a rate table. Fetch the same public table for everyone. Send no price, identifier or collection. [ECB reference rates](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html) normally change on business days. Show the source, observation date, rate status and retry only in Settings.
- Use one validated observation date. Let R be the number of units for one EUR, with R(EUR) = 1. Convert with `E = (priceCents / 100) × R(display) / R(original)`. For the same currency use the original amount directly. Keep both rate factors through cost comparisons and thresholds. Round only for display. Use the same currency for all Balanced utilities in a comparison.
- Cache public rates separately on the device. Refresh on launch when needed, on reconnect and when returning after an hour. During an outage use dated cached rates when available. If a pair cannot be priced, keep the original price visible, mark dependent costs unavailable and apply the [rank visibility rule](#rankings-and-comparison). Keep their peer lists accessible. Sort available rows first in My Products. Local entry, label edits, calories, same-currency calculations and saving remain available.

### Break-even pack price

How much can the shopper pay for a pack to match the protein value of the priced pack? When the peer is priced, calculate a limit for the dial product. Use the same answer for **Pay up to**, **Break-even price**, Head to head and the ruler marker. When only the dial product is priced, calculate a limit for the peer instead. Name that peer, keep both products in place and omit the marker. With neither price, omit the limit.

For pack C whose limit is sought and priced pack R, measure the converted price of R in display-currency increments. One increment is €0.01 or ¥1. Preserve fractional increments during conversion and use exact protein ratios.

```text
parity = R.convertedIncrements * C.packProtein / R.packProtein
breakEven = floor(parity)
exactMatch = (breakEven == parity)
reductionNeeded = 0 if C.convertedIncrements <= parity else C.convertedIncrements - breakEven
```

- Floor only the final pack amount. An exact match costs the same per gram. Otherwise show the highest payable amount below parity. Explain which applies in **Head to head**, with the reference date or trip or example context. Do not promise a saving for the selected portion.
- Recalculate when either pack’s protein, the price of R, currency or rates change. The price of C, portion, calorie values, sort and Balanced weights cannot change the limit for C. A €3.00 offer with 50 g protein gives an unpriced 20 g peer a €1.20 limit. A trial of €4.00 changes that peer’s limit to €1.60.
- If `breakEven < 1`, state that no positive pack price qualifies. Omit the marker and reduction. A missing rate or missing price for R makes the amount unavailable. Only a priced candidate can have a reduction. Compare its unrounded pack price to parity before calculating a reduction and omit positive reductions below one increment.
- For p02 against p01, parity is `129 × 49.5 / 53` = 120.481… cents. Show **€1.20** at every target. At 25 g, €1.18 wins and €1.19–€1.22 tie. At 50 g, €1.19 wins. The one-cent rule classifies the portion difference independently.
- For two packs with 50 g protein each and a ¥200 reference, **¥200** matches exactly. ¥199 ties at 25 g because the difference is ¥0.50 per portion. At 50 g, ¥199 saves ¥1. The guide and marker remain ¥200.

### Optional Balanced sort

Keep the default screen focused on actual costs and calories. For Balanced, preserve the original geometric weighting. Start with price 40, calorie efficiency 40, quality 20. Allow 0–100 per slider and normalize by the positive sum. Persist valid changes automatically without closing Settings. At all zero show an inline error and retain the last valid settings. Show **Reset** (accessible name **Reset weights**) only when values differ from the defaults. Reset also saves automatically. Compute the following for each item.

```text
Q = (DIAAS / 100) ** (confidence / 100)
utility = X ** priceShare * Y ** calorieShare * Q ** qualityShare
relativeScore = 100 * utility(candidate) / utility(reference)
```

Rank **comparable products by utility**. Exclude rows missing a positively weighted price or calorie input. Use the same reference for relative scores. In **Head to head**, display the relative index with the named reference at 100. Without a reference omit the relative index. Balanced sorting still works wherever ranking controls are available. This preserves the order of the old model without depending on a particular Skyr. Explain that this is a preference index. Never cap DIAAS or interpret the score as a health rating.

DIAAS is an estimate unless the exact product has documented evidence. With missing data use neutral Q = 1 and show “Unknown”. Confidence is a model input on 0–100. It pulls both low and high estimates toward neutral. Preserve per-product DIAAS and leucine overrides with separate confidences in Details. Show raw and adjusted DIAAS (100 × Q), leucine in mg/g protein and estimated grams at T (T × mg/g ÷ 1000), salt, fiber, grams of protein per pack, X, Y, a product link and import date when available. Leucine, salt and fiber never affect ranking. T has no effect on Balanced utility or calorie order. Avoid counting cost and calorie ratios twice.

In **Nutrition & sources**, group optional nutrients under one heading for the actual printed basis. Show measured values, including zeros and upper bounds. Combine missing optional nutrient names on one “Not listed” line. Show nonblank barcode, retailer and notes under **Product details**. Omit an empty section. Keep source links and import credit independent of those fields. Put the explanations next to DIAAS, its confidence, the adjusted value, leucine and its confidence. Explain where the estimates come from, the neutral fallback and which factors affect Balanced. Keep the table free of an introductory paragraph and per-field provenance list. Change estimates in the [label editor](#label-editor).

## 5. Capture and validate a product

Use the shortest path to an editable draft. The local path must work without the optional online service.

| Field | Rule |
|---|---|
| Name, category, pack | Use a nonblank editable name and a valid category, with generated defaults allowed. Require usable grams for per-100-g labels. A counted label needs a positive count up to 1,000,000, with 1 for the whole pack. When supplied, mass must cover total pack protein. Preserve original names and confirmed weight bases. |
| Pack price | Optional for evaluation, required for saving. Check currency precision and store a positive safe integer in hundredths. Never fetch retailer prices. Date only new or changed prices the shopper saves. |
| Label | Require positive protein. Per 100 g allow up to 100 g protein and 1,000 kcal. Per serving or pack allow up to 50,000 g protein and 500,000 kcal. Energy is optional. Reject malformed or nonfinite inputs and mixed bases. Confirm known energy below 3.8 kcal per g protein before saving. |
| Optional nutrients | Salt, fiber, fat, saturated fat, carbohydrate and sugars use the same basis as protein and may be absent. The upper limit in grams matches the protein limit for that basis. Preserve upper bounds such as <0.01 and real zeros. DIAAS greater than 0 through 300, leucine 0–1,000 mg/g protein, confidence 0–100. Distinguish missing from zero. |
| Provenance | Original product or source URL (HTTPS only), barcode as text, import time, confirmed basis, optional retailer and notes, per-field origin for imported, edited and estimated data. Retain field origins internally to protect edits and identify estimates. Never invent verification dates. |

### Open Food Facts lookup

- **Scan locally.** Ask for rear-camera access when **Scan** opens in Add. Feature-detect BarcodeDetector and supported formats. Bundle a fallback decoder for EAN-8, EAN-13 and UPC-A. Validate GTIN check digits, allow typed GTIN-8/12/13/14, canonicalize to 14 digits for local matches, and preserve the original code. Stop all camera tracks on match, cancel, navigation and backgrounding. No frame uploads. Always allow manual entry.
- **Look up submitted input.** Saved and temporary codes open locally. An unknown valid scan or submitted code opens Manual with its barcode and starts lookup if online. Keep the short form on failure or no match. Editing it or choosing **Full label** cancels the request. Open a partial import in the detailed editor for correction. Keep explicit retries there, preserving manual work.
- **Search by name.** Typing always filters locally. Submitting a name in **Add → Search** also requests matching products. My Products always filters locally. No separate checkbox, consent record or confirmation prompt. Disambiguate by brand, name, size and barcode. Return up to ten at a time. Fetch nutrition only for the selected match.
- **One optional proxy.** Implement same-origin POST routes under `/api/off/` for product and search using Cloudflare Pages Functions. Pass only a validated barcode or 2–80 character query and page in the body. Bound the language header and restrict requested fields to the label, local names and ranking metadata. Allow only specific provider HTTPS endpoints. Never accept user-supplied upstream URLs, log request bodies or send prices, favorites or the collection. Use an identifying User-Agent with version and configured owner contact. Enforce timeouts, respect provider limits and Retry-After, deduplicate scans and cancel stale requests.
- **Provider contract.** Follow the [official product guidance](https://openfoodfacts.github.io/openfoodfacts-server/api/ref-cheatsheet/). Verify normalized barcode equality on `GET /api/v2/product/{code}.json` regardless of language or country. Use Search-a-licious for full text. Prefer names in the browser’s languages and retain English and original-name fallbacks. Rank each page by matching terms, favoring products sold in the primary locale’s region, exact names and preferred-language labels. Use country tags as a hint only. Preserve imports and products with sparse tags. Verify both operations using the [lookup checks](LOOKUP.md).
- **Map carefully.** Read code, localized or main product names, brands, quantity, product_quantity, product_quantity_unit and categories_tags. From nutriments map proteins_100g, energy-kcal_100g, salt_100g, fiber_100g and available optional macros. If verified energy is only kJ, divide by 4.184 and label the conversion. Do not interpret a per-100-ml label as per 100 g. Do not infer net mass from volume, gross can weight, serving size or unclear multipacks. Require review of missing required or conflicting data. Unknown energy alone need not block an import. Use Other when the category is uncertain. Do not infer improved confidence from a barcode.
- **Local control.** The import fills a draft. No silent collection saves, price imports, background refresh or writing back to the provider. Keep edited fields intact. On permission denial, offline, timeout, quota exhaustion, bad data or missing match, preserve the draft and offer manual completion. Use one compact linked Open Food Facts and ODbL credit in search results and one in **Nutrition & sources** for an imported product. Keep the dial clear of attribution. Preserve that credit when some fields are edited manually. Keep a distinct retailer link if supplied. Manual-only entries and examples do not get an import credit. Follow [licensing guidance](https://openfoodfacts.github.io/openfoodfacts-server/api/tutorials/license-be-on-the-legal-side/) before redistributing any data. Omit product photos.

## 6. One codebase, one deployment

Use **React + TypeScript + Vite** with [shadcn registry components](OPERATIONS.md#shared-controls), plain CSS for the comparison layout, a web manifest and a service worker (vite-plugin-pwa or equivalent). Design for one phone first, with Android Chrome and iPhone Safari as primary targets. Keep the same English PWA usable on desktop. Use metric nutrition values, localized numbers and product names, and English interface text. Accept international pack weight units in Manual.

Keep calculation functions pure. Put camera access, online lookup, exchange rates, local persistence and backup file operations in small modules. Use browser implementations. Avoid a framework layer for every service, a global state library or speculative native code. Use a single page with a persistent dial and task sheets.

All comparisons run locally. Neither provider receives the collection. Keep accounts, synchronization, remote collections and native builds out of scope.

### Local data and backup

- Keep saved products, categories, settings and preferences in one revisioned IndexedDB document. The [temporary trip](#this-trip) uses a separate localStorage entry, `proteinz.trip`, with an updated timestamp and complete items. Validate on launch and ignore expired or malformed trip data without affecting saved products. If trip storage fails, keep the current tab usable and explain that temporary items may be lost. Remember the selected local ID separately in `proteinz.lastProduct`.
- Never persist active peer selection, price experiments on saved items, raw partial input, ranking results, camera permissions or example data in a product backup. Require a deliberate save for lasting records.
- Copy each confirmed product with a stable local UUID, optional GTIN, saved price and currency, UTC confirmation date or null, label, category and quality inputs with sources. In the stored label, an absent `servings` field means per 100 g. A positive value means the number of printed servings in the pack. Use 1 for per pack. Zero `grams` on a counted item and zero `kcal` represent unknown values. Keep those distinct from a measured zero in an optional nutrient.
- Validate on load and before every commit. Handle concurrent edits with a revision check. On failure retain the previous state and draft and explain the issue. If storage is unavailable, warn that the session is temporary and keep manual use and export available. Request persistent storage when appropriate. A site-data reset can still remove records.

```ts
type BackupV2 = {
  format: "protein-compare-collection";
  schemaVersion: 2;
  exportedAt: string;                  // UTC ISO 8601
  catalogVersion: string;
  products: Product[];                 // saved snapshots include priceCents and priceCurrency
  categories: Category[];              // built-in and custom categories with stable IDs
  preferred: Record<string, string>;   // category ID -> saved product ID, optional per category
  settings: {
    currency: Currency;
    currencyPending?: boolean;          // unresolved device currency before a real price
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
2. Precache the complete local shell, lazy chunks, decoder, icons, local example and category defaults. Keep API calls out of navigation fallbacks and the app shell cache. An update failure must leave the previous version usable. Apply updates automatically on launch or return to an untouched dial. Do not trigger an automatic reload during a search, scan, active comparison, unsaved draft, Add product flow, open settings, pending write, temporary session or conflict. Recheck for interaction when activation completes. Defer activation while other app windows are open. Never reset IndexedDB on update. Closing a tab ends in-memory trials on saved items. Complete temporary packs follow the separate trip lifetime.
3. Deploy with [Cloudflare Pages Git integration](https://developers.cloudflare.com/pages/configuration/git-integration/), free tier, build output `dist`. Keep the app static outside the lookup routes. For integrated builds include `{"version":1,"include":["/api/off/*"],"exclude":[]}` in dist/_routes.json and place handlers under functions/api/off. Verify [routing](https://developers.cloudflare.com/pages/functions/routing/) with an integrated local Pages preview. A static-only build must also run, offering local scan, local search and manual entry. No paid dependency, central database or live price feed.
4. Use the public [breuerpeter/proteinz repository](https://github.com/breuerpeter/proteinz) and scope Cloudflare access to that repository. Publish the tested commit on main to the `protein-compare` project on Cloudflare Pages Free. Use the public repository URL as lookup contact. Leave unrelated DNS records and projects unchanged. Keep secrets and personal data out of Git.
5. Run the locked install, type check, tests and build. Verify the Cloudflare branch preview before promoting an authorized release. Verify HTTPS, app assets, worker, offline launches, live integrations and the deployed commit on the canonical origin. Previews have independent storage. See [release and recovery](OPERATIONS.md).

## 7. Definition of done

Test the first trip from an empty profile and use [historical fixtures](#8-data-sources) separately for numerical regression checks. Use Vitest for deterministic calculations and Playwright for flows. Keep external requests mocked in automatic tests. Report executed checks separately from pending physical-device and deployment checks.

| Test | Required outcome |
|---|---|
| Empty profile | In EUR expect **EXAMPLE**, Greek yogurt at €3.00 against the €1.50 bar and a €3.75 break-even price. At 25 g, €3.73 saves €0.01, €3.74–€3.76 tie and €3.77 loses. Expect a single full-width scanner button named **Add first product**. Neither sample can be saved, searched, exported or used as a personal peer. |
| First trip | Follow steps 1–4 of the [first trip](#first-trip) without saving either item. Expect the sole priced first pack preselected and **Pay up to €1.20** once. Opening details leaves the price blank. Stop the comparison, enter a price and verify no automatic restart. Reopen the first pack by barcode or My Products. Expect its price, no peer and no duplicate. Repeat from a clean profile saving the first pack and reloading before adding the second. Expect the same initial pairing. |
| Missing peer price | Add a 20 g protein bar with no price, then a 50 g protein yogurt for €3.00. Tap **Compare**. Expect the yogurt on the dial, a €1.20 limit for the bar and no marker on the yogurt ruler. Type €1.20 inline and press Enter. Expect a tie and **Break-even price €3.00** for the yogurt. Repeat with two blanks. Enter either price and verify the limit for the other pack without reselecting it. |
| Continue comparing | Follow [step 6](#first-trip) through a fourth pack. Repeat with an unpriced peer. Cancel Add during a comparison and confirm the current pair survives. |
| Sparse ranks | With three packs, only one priced and all with calories, open a blank pack. Check the cost values and empty rank slots. Enter its price on the dial and expect two cost ranks with no layout shift. Clear it and switch to calories. Expect three calorie ranks. |
| Trip lifetime | Relaunch before 24 hours and verify restoration without a selected peer. Keep a comparison open across the boundary and verify no interruption. In an independent test, relaunch at least 24 hours after the last trip change. Only temporary items expire. Check save promotion, discard, storage failure, malformed state, backup exclusion, reset and successful restore. |
| International defaults | Try de-CH, fr-CA, en-NZ and ja-JP. Verify the [currency rules](#currency-and-reference-rates), comma and point entry, localized formatting and whole yen. Try en and es-AR. The demo remains interactive. Selecting a currency allows price entry. An explicit override survives relaunch. |
| Manual formats | Each [20 g example](#manual-entry) at €1.20 gives €1.50 per 25 g. Check 8 g × 2.5 as well. At 40 g per 100 g and €1.20, 2 oz and 0.125 lb each give €1.32. Reject zero servings and missing weight on a per-100-g label. Restoring a saved counted label preserves the basis. |
| Manual names | Add two unnamed 20 g bars, saving the first. Expect Pack 1 and Pack 2. Rename the first and reopen the second. Its name stays Pack 2. Keep any explicitly supplied name. |
| Unknown values | A 20 g pack with unknown weight and energy yields 1.25 packs at 25 g without inventing gram or kcal values. It gets no calorie rank or default Balanced score. Add 50 g weight and 200 kcal per pack in Edit. Expect 62.5 g before rounding and 250 kcal. |
| Saved collection scenario | Save p01, p03 and p04, then star p01. Close any comparison. Open p02 at 110 cents for 25 g. Expect p02 pinned at **2 of 4**, with p04, p01 and p03 ranked 1, 3 and 4 below. No verdict yet. Tap p01 in Rankings. Expect **VS** and **3 of 4** beside p01 directly below p02. Only p04 and p03 remain below, ranked 1 and 4. Verify €0.56, 143 kcal, 227 g, savings of €0.05 and 10 kcal, cost ranks 1/3 and 2/4. Calorie ranks 1/3 and 1/4. With default weights the index vs p01 is 106.6. Discard leaves three items and the original preference. |
| Price ruler | With p01 selected at 25 g, €1.19 through €1.22 for p02 all tie p01, with “Same cost” and 10 fewer kcal. Both pinned rows show **1 of 3** in Skyr and **2 of 4** overall. Both €1.20 and €1.21 display €0.61 per 25 g. At €1.18 expect teal and €0.01 cheaper. At €1.23 expect raspberry, €0.01 more, 2/3 and 3/4. Tap, keyboard and drag must agree. Check one-yen increments, scroll, cancellation, an unpriced item and immediate edits after a save. |
| Tie color | Move cent by cent from €1.18 to €1.23 and back. At all four tied prices the dial and equals sign keep the shade from €1.18 on the way up and from €1.23 on the way down. Switch product or reference and start on a tie. Expect cobalt until a directional verdict. Blank and invalid prices stay neutral. |
| Navigation | With two personal packs, open My Products at bottom left and Settings at top right. Closing either sheet or cancelling a scan preserves the amount and peer. Discard a valid new draft through Edit. Select a saved item and try another price. Relaunch on that item at its original amount. |
| Live edits | Replay €1.99 → €1.10 → €0.99 → €0.97 on p02 with p01 selected. Verify the table in section 1 on every keystroke that yields a valid amount. Balanced indices vs p01 are 84.1, 106.6, 111.2 and 112.1. Check both separators. Clearing the field or typing `1,` suppresses stale cost output. Discard leaves the saved state and dates unchanged. No request, history entry or IndexedDB write occurs while typing. |
| Break-even price | Select p01, p03 and p04 in turn against p02. Expect €1.20, €2.56 and €0.99 respectively per 450 g pack. At €1.10 the difference to the p04 limit is €0.11. At €0.99 the cost ranks at 25 g are 1, 1, 3, 4. Tapping the amount leaves €0.99 in the field. Type €0.97. The offer now beats p04 without a save. |
| Online offer | Synthetic whey, 1,000 g, 80 g protein and 372 kcal per 100 g, compared in turn to saved p01, p04 and p18. Try €25, €18.75 and €15. Expect €0.78, €0.59 and €0.47 per 25 g, cost ranks 3/4, 2/4 and 1/4. Each pack contains 32 portions. The break-even prices against p01, p04 and p18 are €19.47, €16.13 and €39.36 per 1 kg pack. No preferred whey or category peers are required. |
| Interaction and privacy | Verify tap budgets, price confirmation dates, tiny gaps, exact ties and both directions of trade-off. Category filters never change full-collection rank. A backup during simulation contains only the last committed products and prices. |
| Break-even details | For two distinct 53 g protein packs and a €1.29 reference, expect an exact match at €1.29. For p02 against p01, €1.20 is the highest payable amount below parity. For a 20 g protein pack against 50 g at €0.01, no positive price qualifies. Omit the marker and reduction. |
| Sale on a saved favorite | With only p01 saved and preferred, try €0.99 on its saved €1.29. Expect **FROM €1.29** and no comparison or rank. Reset preserves the saved price. Try €0.99 again and tap the checkmark once. Verify one write, brief €1.29 → €0.99 feedback and no dialog. No verdict or break-even price appears. |
| Independent edits | Save Arla at €1.10 and try €0.78. Edit the name and save details. The trial remains €0.78. Reset restores €1.10 with the original date and corrected name. Star changes never commit a trial or refresh the timestamp. Failed writes preserve the draft. |
| Edit and delete | Close a saved label with the top-right X. Expect the original label and trial. Decline deletion in Edit and verify nothing was lost. Confirm deletion and verify the product and its preference are gone. |
| Stable results | With two saved alternatives and Arla at €1.10, try €0.78, €1.10, €1.11, €1.42, a blank and an unfinished decimal. Within each state measure all pinned rows and each alternative through rank changes. Also check the example, single-pack guidance and a two-pack comparison as the price becomes valid, incomplete or blank. Expect [stable geometry](#visual-requirements) during each price edit, matching arrow and dial colors and separate treatments of ties and invalid amounts. With at least three products switch through all three ranking modes and go offline. No control moves. Test both themes, reduced motion and long reference names. |
| Scope and ties | Two identical offers share rank with stable ordering. With 250 g protein per pack at T = 25 g, €5.00, €5.07 and €5.14 rank 1, 1, 2. €5.00 beats €5.10 by exactly one cent per portion. Changing category updates the scopes. Choosing a peer requires neither a favorite nor a shared category. Missing quality leaves price and calorie comparisons available. Saving as preferred never deletes the previous favorite. |
| Calculation integrity | Changing T from 25 to 50 doubles unrounded target metrics. At €1.19 p02 switches from a tie to a win over p01 and the break-even price remains €1.20. Calorie and Balanced order stay fixed. For D = 144 and confidence 50, adjusted DIAAS is 120. For 64 it is 80. Check confidence endpoints, missing data and all-zero weights. Leucine edits never affect rankings. No Skyr required. |
| Import | Test valid and invalid codes, camera denial and fallback, text results, stale responses, duplicates, unknown brands, missing values, 100 ml, kJ, drained mass and 429. p24 uses 150 g drained for 39 g protein. Preserve zero fiber on p17, unknown fiber on p01 and the salt bound on p21. No external prices or automatic collection writes. For fr-CA check that a matching Canadian item with a French name is preferred to an equally relevant import. Selecting the import still retrieves that exact barcode. |
| Offline and privacy | On both Android and iPhone, launch once online from the installed icon and verify readiness. Enable airplane mode, close the app fully, launch from the icon, scan a known saved barcode, scan an unknown code and enter protein per pack in Manual, compare, save, close, reopen and rescan it. Verify the second scan matches locally. Restore a backup while still offline. Test two isolated profiles. Ensure no unauthorized network requests or draft leakage. Verify a failed restore and a failed update leave existing records intact. |
| Real-device usability | Check desktop, Android Chrome and iPhone Safari/home-screen mode. Verify manual and scanned flows, camera cleanup, downloads, file selection and install steps. Include screenshots of inline Rankings and an active comparison on a narrow phone and desktop. Document any untested platforms. |
| Add product | Type a query on an empty profile. Omit “No local matches.” Switch between Scan, Search and Manual in one sheet. After camera denial, complete a Manual entry. The next Add starts in Manual. Repeat with a successful Search and verify Scan remains available. Check dismissal and invalid codes in both fields. Choose **Use label** with and without a price. Neither action commits to Saved. Go to **Full label** with a partial serving count and verify the basis, protein and price survive in the same sheet. |
| Unknown barcode | Simulate offline, no match and timeout. Verify Manual keeps the code through Full label and after using the label. Delay a successful lookup. Typing protein or opening Full label cancels it. A partial response received before edits opens the detailed editor. |
| Switch comparisons | At €0.78 on a saved pack with two alternatives, select an inline peer, then tap another. Expect **VS** and the newly selected peer directly under the offer. The previous peer returns to sorted order. Tap × to restore **Compare with…** and both choices. Verify €0.78 throughout, with the original favorite, filter and sort unchanged. Add a new pack after × and confirm no automatic comparison. |
| Another size | Copy a 450 g pack. The weight is focused and empty. Entering only a price or reentering 450 g cannot save the copy. Save a 900 g pack with a fresh price. Check both records, the original barcode and weight on a same-name comparison. |
| My Products | With one saved or unpriced pack, expect only **Edit** and **Add** below the guidance. Add a second pack. Check that My Products and the star appear. Remove that pack and check the two controls disappear while any favorite on the remaining pack survives. Add another pack. Check only the active item is marked, even across sort changes. Reselect it and expect its trial intact. With one represented category, search and sort without a category filter. With two, filter to either and clear. Check only populated categories appear. A temporary row only opens the pack. A saved row adds a star. Verify saved dates and original amounts beside converted prices without opening any controls. |
| One category | With three Skyr products, expect one ranking. Add quark and reopen the same Skyr. Expect two scope names even when both ranks are first. Type, drag, clear and enter a partial price. Check positions and heights in each collection. Remove one Skyr alternative and return to the same Skyr. Select the lone Skyr peer. Expect both pinned packs and **All products**, with no duplicate choice. Select quark under **All products**, then filter to Skyr. Quark stays pinned with no rank, and the other Skyr returns as a choice. |
| Balanced controls | Adjust a weight and close immediately. Verify it persisted. Set all to zero. Expect an error and last valid values on reopening. Reset, reload and verify defaults and no reset action. |
| Peer selection | Relaunch after trip expiry with only Arla saved, then add an unpriced quark offer. Expect a single Arla row with **Compare** and no Rankings. Tap it and expect the card in its place. Enter a price, open Head to head, close it and tap ×. The Arla row returns. Repeat with a favorite. Neither case automatically selects a peer. |
| Categories | Choose New beside Category. A blank name blocks saving. Name a category inline and discard the edit. The picker stays unchanged. Save two products in a new category. Filter to it and switch the star between them. Verify the favorite in another category stays unchanged. |
| Display and attribution | One target picker on the comparison screen. Installation instructions visible in browser mode. Quiet offline readiness, a top-left Offline button only when disconnected, setup failure and retry in Settings. One linked credit after editing an imported item and opening Nutrition. Under the Per 100 g heading verify numeric zero and an upper bound remain separate from the missing nutrient summary. Check empty metadata is omitted and row help is accessible. |
| Exchange precision | At 1 EUR = 1.25 USD = 0.80 GBP, packs with 53 g protein at €1.60, $2 and £1.28 tie. The dollar break-even price is $2.00. Against €1.29, $1.61 ties because exact parity is $1.6125. The payable break-even amount is $1.61. For two packs with 50 g protein at ¥199 and ¥200, costs tie at 25 g. At 50 g the ¥199 pack wins by ¥1. Both targets show ¥200 against the ¥200 reference. |
| Currency display and failure | Preserve original currency and date through switches, label changes, reset of a draft, backup and restore. No approximation prefix on prices. Show rate details and retry only in Settings. Check offline cached rates, no cache, malformed rates, yen increments and switching during partial input. No price entry generates a provider request. |
| Updates and migration | Upgrade a previous collection in place. Verify readiness, retained products and stars, automatic idle update, late activation during typing, two open windows and recovery from failed downloads. |

**Out of scope**

Exclude meal diaries, shopping carts, checkout, diet targets, automatic retailer pricing, price history, social catalogs, accounts, automatic sync, admin interfaces, mandatory backends and native store releases. If a feature does not improve checking an offer or maintaining a trusted comparison set, defer it.

## 8. Data sources

[Category assumptions](src/catalog.json) are separate from products. Preserve stable category IDs, including zero and the reserved **Other** ID. The [historical fixture](e2e/fixtures/catalog.json) supplies reproducible names, bases, bounds, zeros, missing values and EUR amounts for the worked checks. Keep it out of application imports, search, the build and offline assets. No product price requires routine maintenance.

DIAAS, leucine and confidence defaults came from the original prototype’s category assumptions, including analogies to other proteins. They have no supplied brand-specific lab evidence. Open Food Facts supplies label data and category suggestions only. For example, Skyr starts with DIAAS 141 at 50% confidence and leucine 96 mg/g at 50%. Other and custom categories start with unknown quality.

Keep label-specific quality measurements attached to their own product. Replacing the category loads its basis and defaults. Preserve existing saved facts through releases. See [the data notes](CATALOG.md).
