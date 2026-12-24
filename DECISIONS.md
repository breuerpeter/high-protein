# Why proteinz works this way

Accepted product and interaction decisions for a fresh design. Start from the shopper's decision, then test the resulting interface against [the worked examples and acceptance cases](SPEC.md). A screenshot can demonstrate scale and spacing. It cannot establish when a tap may change a price, which benchmark applies or what survives an interruption.

## 1. Put the buying decision first

A shopper is often holding a pack in one hand. Their question is whether the shelf price beats their usual purchase for the same amount of protein. They can answer it and leave without saving, opening a second screen or getting a network response.

- Start the empty collection with a labeled, adjustable comparison so the shopper can test the app before saving anything. Sample peers stay separate. With a personal collection, reopen the last selected saved item at its saved price, ready to choose a peer.
- Give the pack amount first priority and an active comparison’s money difference second. Keep one compact row for the portion control and the cost, calories and food mass it affects. The shopper can read that row in the same place before and after choosing a peer.
- Typing, dragging a fixed-pointer ruler, tapping a tick and trying a threshold operate on the same price. Preserve the active comparison behind secondary sheets. Omit redundant price nudges, repeated sort headings and a separate simulation page.
- A shopper may open a pack just to read the comparison or try the ruler. Keep the results visible on touch devices until they tap the price. This also applies when choosing a comparison, returning from Edit and resetting a ruler change. Preserve immediate typing for desktop users.
- Treat switching packs as a frequent shopping action. Keep **My Products** at bottom left and **Add** at bottom right so a shopper can reach either with the hand holding the phone. Settings can take the longer reach to the top right of the dial. This leaves space to spell out **My Products**. Keep branding in the tab and install icon.

**Check.** At 390 × 844, open on the €1.10 example, change its price and filter Rankings to Skyr. The same candidate, trial and peer remain in place. A backup still contains zero products.

### Make the comparison an explicit choice

A saved price tells the shopper where a trial started. A favorite marks a pack they often buy. Neither means they chose a second product. Comparing a pack with itself produced a false “Same cost” verdict and a price to beat even with just one product.

- Keep **Rankings** inline whenever another pack is available. Shoppers often try several alternatives. Switching should take the same single tap as the first choice, with no dialog to reopen. Preserve the trial, sort, filter and place in the list.
- Explain the row action just above the choices until the shopper selects a peer. Then the named comparison and a checked row show what a tap does. Make the selection clear without relying on color, including to screen readers.
- Count the dial product in each applicable rank but leave it out of the list. Otherwise a price change can move another pack out from under a finger. Keep the scope name and rank on one line to leave room for alternatives. On short screens let the page scroll so shoppers can see more than one choice at a time.
- Choosing another pack makes the comparison visible as one card. Name the other product, show the saving or extra cost for equal protein and the calorie trade-off, then give the highest winning price for the whole candidate pack. Suppress the card, winning marker and directional colors whenever there is no peer.
- Keep the two actions distinct. The verdict opens read-only details. Tapping the winning amount tries it directly for the same pair. One inset line separates those actions. Let spacing and the card tint separate the other areas.
- End the comparison only with the card’s ×. Repeated taps on the checked row must leave the pair intact. Reserve Reset for the price.

**Check.** Open a favorite on its own and drag the price. Expect a neutral dial with the original amount under the trial. Choose another pack from Rankings, try its winning price, switch peers in one tap and tap ×. The tried amount remains editable, the card and marker disappear and the saved values stay unchanged.

## 2. Separate price trials, price saves and label edits

A sale is often temporary. The date tells the shopper when the price was saved. Set it on the first save or a saved price change. Trying a price, correcting a label or changing a favorite leaves it intact.

| Intent | Contract |
|---|---|
| Try or reset | Keep the trial in memory. Reset restores the exact original amount and currency, including after a conversion. Typing or dragging back to that amount in the original currency also ends the trial. There is then no change to discard. Keep the label, peer, favorite and date. |
| Save price | One tap on the checkmark writes the amount, currency and date only. Disable saving an invalid or unavailable amount. Block stale writes until the shopper reviews the conflict. |
| Edit details | Keep **Edit** in the same bottom position during trials. Save details inside Edit. Keep the saved price, currency, date and trial intact. The close button cancels changes to a saved label. |
| Delete a saved product | Keep the only product deletion action at the bottom right of Edit. Confirm before deleting the record, including any preference that points to it. |
| Save a new item | A valid label and first price form one record. Show the pack, label summary and price together before the first save. A complete item can be saved directly from the dial. Use Edit for missing details. Opening an example, importing or scanning alone creates nothing. |
| Choose a favorite | A star on a saved item only changes the category preference. It must never commit a trial. A first save as preferred requires a valid new item and explicit intent. |

**Why Reset above Save?** Keep the frequent save action closer to the thumb coming off the ruler. Both actions take effect immediately. Give them separate, generous touch targets so returning to the saved amount is deliberate.

**Why a checkmark?** The soft circle distinguishes the checkmark from the plain undo arrow while keeping the amount prominent. A checkmark can mean “finished typing”, so name both actions precisely for assistive technology. Spell out **Save** for a new product because it creates a whole record.

**Why skip confirmation?** The shopper can already see the trial and saved amounts together. A second prompt repeats that choice. A mistaken tap can replace a price, so briefly announce the old → new amounts after success and keep the dial editable for corrections. Keep the selected peer wherever still valid. Report failures in place, keep the draft and prevent duplicate submissions. Confirm destructive actions such as deletion, backup replacement and collection reset.

**Why one continuous [label editor](SPEC.md#label-editor)?** A shopper copying a pack can follow the nutrition values in one pass without guessing which fields to expand. Put protein and energy first because every comparison needs them. Keep the weight basis beside the grams because drained weight can change the result. Keep Save within reach so correcting one number never requires scrolling past everything else.

**Check.** Try €0.78 against €1.10, correct the name, then reset. The corrected name survives. The stored €1.10 and its date have never changed. Repeat and tap the checkmark once. Expect brief €1.10 → €0.78 feedback, a new date and no prompt. The next drag works immediately.

## 3. Give product acquisition one entrance

The shopper should always know which price they are trying. Use two levels, the dial and one task sheet. Keep related fields, help and choices inline. Replacing a sheet with another destination can feel as deep as stacking them. Closing a sheet returns directly to the offer. Keep native confirmations for destructive choices.

- **Add** starts the camera in one tap because the pack is often already in hand. Type a barcode there or switch to **Search** or **Manual** without leaving Add. Stop capture on switch, match, dismissal or backgrounding. Never start the camera at launch.
- A catalog is a subset of search results. Let **Examples only** retain the query and offer local filtering and sorting. Distinguish example costs per protein portion from pack prices. Choose **Use label** to return a draft to the dial with or without a price. Keep saving explicit.
- A different pack size needs its own price and identity. **Copy for another size** reuses the saved label. Use the old weight as a hint in an empty, focused field so entering a price alone cannot create a duplicate. Correcting a mistake belongs in Edit.
- **Add** brings a pack onto the dial. To use it as a peer later, save it, open the pack being evaluated and choose the saved item in Rankings. This keeps acquisition separate from changing the comparison.
- **My Products** is for switching packs and choosing favorites. Give each row just those two actions so a quick selection never risks deletion. Keep the saved date and any original amount beside the displayed price. Selecting the active item preserves its trial. With one product, keep the metric choice and omit search and filtering.
- Reset ends a price trial. Keep **Discard offer** in Edit for a new draft that would otherwise stay active. Keep creation, online search, draft actions and Settings out of My Products.

**Check.** At €0.78 on a saved pack, reselect it in My Products and open Edit. Close and expect €0.78. Cancel Add and check the same trial and selected peer. Verify a known barcode works offline and a camera denial leaves manual entry available.

## 4. Use a single definition of a meaningful saving

A shopper cannot act on a fraction of a displayed monetary unit. Compare the **unrounded costs for the selected protein portion** after conversion. A gap strictly below one currency increment in either direction is a tie. Exactly one increment counts. This rule governs the headline, details, comparison symbol, cost ranks, ruler marker and every winning price. Keep original amounts, conversion factors and independent calorie and Balanced calculations precise.

A winning pack price must save at least one increment for that portion. Changing the portion or currency can therefore change a tie or a winning price. Preserve exact ordering and count products at least one increment cheaper to rank each item. Never chain near-ties together. Costs of €0.500, €0.507 and €0.514 rank 1, 1, 2. Explain the tolerance in details when two rounded values appear to disagree with the verdict.

**Check.** Arla has 49.5 g protein per pack and the €1.29 reference has 53 g. For 25 g, €1.18 wins, €1.19–€1.22 tie, and €1.23 loses. For 50 g, €1.19 wins. Trying the maximum must actually show a saving. Missing rates or an unfinished input never imply equality.

## 5. Keep the decision legible and still

When a finger is on the ruler, moving the content breaks the connection between movement and result. Keep the amount centered independently of its right-side controls. Reserve space for the caption, validation, symbol, money line and calorie trade-off. Use **SAVED** for the unchanged price and **FROM €1.10** during a trial. Putting “Saved” next to an amount can make the original price look like a discount. The amount already shows the offer, so leave the caption space empty when there is no other context. Keep saved dates in My Products and attribution in nutrition details.

- A tie says **Same cost** and still gives the calorie comparison on the second line. Distinguish an unavailable comparison from a tie. Make a long reference available in full in details and to assistive technology.
- A drag from cheaper to dearer should change hue once. The dial and equals sign hold the last teal (cheaper) or raspberry (dearer) shade through the entire tie. Switch hue immediately when the opposite verdict appears. Start a fresh tie in cobalt until the first saving or higher cost. Keep the shade in memory only for the current product and reference. An unavailable comparison stays neutral.
- For a saving or higher cost, shade the dial and arrow together using the absolute percentage difference, reaching full depth at 25%. Animate only intensity, respect reduced motion and adapt contrast on dark surfaces. The words and symbol must work without color.
- Show rankings only for scopes with another product and the sort control only when there is a ranking. When the category contains every peer, one list answers both ranking questions. Compare membership before calculating ranks. Equal ranks in different lists never justify merging them. Missing prices or rates may replace ranks with dashes, but leave the controls and peer selection in place.
- Use one sort selector across both scopes. Keep the target and sort controls on the dial. Identify same-name packs by weight. The favorite mark in Rankings and the peer name on the comparison card are informational.
- Sorting changes the order of products. Keep the Balanced index in the existing **Head to head** table, where its reference is clear. Never insert an extra row on the dial. Valid slider changes persist like the currency choice, with no second confirmation. Keep the last valid weights if all sliders reach zero. Offer Reset only away from the defaults.
- Allow a different layout at another viewport or zoom. Within a layout, changing the price, ranking mode or connection must never move the ruler, portion row, verdict, winning price, rank controls or navigation. Keep targets at least 44 CSS px and avoid clipping values.
- In My Products, the shopper scans aligned prices and chooses either the pack or its star. Highlight the whole row once and show keyboard focus on the specific action. Dimming the text suggests a disabled choice. Keep selects native so touch users retain the platform picker and keyboard users can navigate options without opening another sheet.

**Check.** With a €1.10 saved pack, alternate €0.78, €1.10, €1.11, €1.42, an empty field and an incomplete decimal. Compare positions and row heights in both themes from 320 px to desktop. Repeat with zero peers, all peers in one category and peers across categories. Check the inline rows as the candidate changes rank, then select another pack and drag across a tie in both directions.

## 6. Keep context, evidence and ownership separate

- A category answers “what can I substitute?” Use that same category for filtering, ranking and choosing one favorite. Filtering and temporary comparisons leave favorites intact. Keep the picker for existing choices. Put **New** beside **Category** so shoppers can find the action without scrolling through options. Require a name inline and save the category with the full label so an abandoned draft leaves no empty category.
- Preserve the label basis, original currency and date. Show converted prices in the same format as local prices. Keep the ECB source, date, cache status and retry in Settings. Use dated cached rates when necessary. A missing quote cannot create an invented price.
- Use one unit heading for related nutrients. Keep category estimates and confidence distinct from label facts. Explain DIAAS and leucine at their rows and allow overrides. In **Nutrition & sources**, group missing nutrients in a single line so a known zero or an upper bound stands out. Omit empty product details there. In **Edit**, keep each field available even when empty.
- A submitted lookup or unknown scan requests the product. Filter locally while typing, verify locally saved codes first and retain manual entry on failure. Keep the imported product credit once in Nutrition & sources. A price never comes from lookup.
- An installed app must work in an aisle without reception. Keep the shopper’s visual reference points fixed when connectivity changes. A top-left Offline button, opposite the gear, explains what still works when tapped. Never add an offline or rates strip above the dial. Put setup recovery, backup and installation guidance in Settings. Keep the collection local, separate from the replaceable app cache. Update automatically on a safe launch or idle return. A draft, open sheet, active save or other active session outranks a release.

**Check.** Export during a trial, close and reopen offline, scan a saved code and switch to a cached currency. Only committed records return. A release arriving during entry must not interrupt typing or rewrite the collection.
