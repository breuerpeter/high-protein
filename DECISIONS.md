# Why proteinz works this way

Accepted product and interaction decisions for a fresh design. Start from the shopper's decision, then test the resulting interface against [the worked examples and acceptance cases](SPEC.md). A screenshot can demonstrate scale and spacing. It cannot establish when a tap may change a price, which benchmark applies or what survives an interruption.

## 1. Put the buying decision first

A shopper is often holding a pack in one hand. Their question is whether the shelf price beats their usual purchase for the same amount of protein. They can answer it and leave without saving, opening a second screen or getting a network response.

- Give first-time shoppers a working example without setup. Keep it separate from anything the shopper actually found. When they return, reopen the last available selection without preselecting a peer. Trials against a saved price never replace the saved amount on relaunch.
- Give the pack amount first priority and an active comparison’s money difference second. Keep one compact row for the portion control and the cost, calories and food mass it affects. The shopper can read that row in the same place before and after choosing a peer.
- Typing, dragging the fixed-pointer ruler and tapping a tick operate on the same price. Preserve the active comparison behind secondary sheets. Omit redundant price nudges, repeated sort headings and a separate simulation page.
- A shopper may open a pack just to read the comparison or try the ruler. Keep the results visible on touch devices until they tap the price. This also applies when choosing a comparison, returning from Edit and resetting a ruler change. Preserve immediate typing for desktop users.
- Treat switching packs as a frequent shopping action. Once there is a second personal pack, keep **My Products** at bottom left and **Add** at bottom right so a shopper can reach either with the hand holding the phone. Settings can take the longer reach to the top right of the dial. This leaves space to spell out **My Products**. Keep branding in the tab and install icon.

**Check.** At 390 × 844, adjust the example yogurt against the bar. Change the target, inspect the verdict and close it. The comparison stays active. Export a backup and expect zero products.

### Make the comparison an explicit choice

A saved price tells the shopper where a trial started. A favorite marks a pack they often buy. Neither means they chose a second product. Comparing a pack with itself produced a false “Same cost” verdict and a price to beat even with just one product.

- Treat adding two distinct packs to an empty trip as a clear comparison request. One priced first pack leaves no choice to guess. Select it **once**, on arrival of the second, even if the shopper saved the first in the meantime. Opening the app, reopening a product, moving the price or tapping × must never start that comparison. For an existing collection or several choices, wait for an explicit selection.
- With two packs, there is only one possible comparison. Sorting one alternative changes nothing. Let the card identify the other pack and its price, including in the example. When the card is closed, show the other pack as a single tappable row. This keeps × reversible and lets a shopper choose a blank pack without the dial switching during typing.
- At three or more distinct packs, keep **Rankings** inline. Show a short hint above the choices until selection. Then show the named comparison and check the selected row. Expose both states to screen readers. A shopper can switch peers in one tap while keeping the trial, sort, filter and place in the list.
- A rank like “2 of 4” above three other names leaves the shopper guessing whose rank it is. Pin the dial product’s name, rank and value together at the top of Rankings. It cannot be its own reference, so keep that row informational. Number the sorted alternatives by actual rank, including ties. During a price change, update values and ranks in place. Moving the active product through the list would shift another pack under the shopper’s finger.
- Choosing another pack makes the comparison visible as one card. Name the other product, show the saving or extra cost for equal protein and the calorie trade-off, then give the whole pack’s break-even price. Suppress the card, ruler marker and directional colors whenever there is no peer.
- A calculated limit answers “What would I pay at most?” It reveals nothing about the actual shelf price. Make the limit read-only. With a blank amount, center **Pay up to** and the amount once. Explain the calculation in details. A portion subtitle would imply that changing the portion changes what to pay for the pack. With a price, lead with the actual verdict and keep the limit available underneath. Tapping the verdict opens details. A full-height card for one amount makes the guide look unfinished. Omit the missing row and center the smaller card so the controls and choices on either side stay put.
- End the comparison only with the card’s ×. Repeated taps on the checked row must leave the pair intact. Reserve Reset for the price.

**Check.** Open a saved favorite with one other pack available. Drag the price and expect a neutral dial with the original amount under the trial. Tap the other pack. Its row gives way to the card and marker. Tap × and resume from the same row. The trial stays editable and the saved values stay unchanged. With three packs, switch peers in one tap and check the dial product stays first in the list even when ranked last.

## 2. Separate price trials, price saves and label edits

A sale is often temporary. The date tells the shopper when the price was saved. Set it on the first save or a saved price change. Trying a price, correcting a label or changing a favorite leaves it intact.

| Intent | Contract |
|---|---|
| Try or reset | Keep the trial in memory. Reset restores the exact original amount and currency, including after a conversion. Typing or dragging back to that amount in the original currency also ends the trial. There is then no change to discard. Keep the label, peer, favorite and date. |
| Save price | One tap on the checkmark writes the amount, currency and date only. Disable saving an invalid or unavailable amount. Block stale writes until the shopper reviews the conflict. |
| Edit details | Keep **Edit** in the same bottom position during trials. Save details inside Edit. Keep the saved price, currency, date and trial intact. The close button cancels changes to a saved label. |
| Delete a saved product | Keep the only product deletion action at the bottom right of Edit. Confirm before deleting the record, including any preference that points to it. |
| Save a new item | A valid label and first price form one record. Show the pack, label summary and price together before the first save. A complete item can be saved directly from the dial. Use Edit for missing details. Opening an example, importing or scanning alone creates no saved record. |
| Choose a favorite | A star on a saved item only changes the category preference. It must never commit a trial. A first save as preferred requires a valid new item and explicit intent. |

**Why Reset above Save?** Keep the frequent save action closer to the thumb coming off the ruler. Both actions take effect immediately. Give them separate, generous touch targets so returning to the saved amount is deliberate.

**Why a checkmark?** The soft circle distinguishes the checkmark from the plain undo arrow while keeping the amount prominent. A checkmark can mean “finished typing”, so name both actions precisely for assistive technology. Spell out **Save** for a new product because it creates a whole record.

**Why skip confirmation?** The shopper can already see the trial and saved amounts together. A second prompt repeats that choice. A mistaken tap can replace a price, so briefly announce the old → new amounts after success and keep the dial editable for corrections. Keep the selected peer wherever still valid. Report failures in place, keep the draft and prevent duplicate submissions. Confirm destructive actions such as deletion, backup replacement and collection reset.

**Why one continuous [label editor](SPEC.md#label-editor)?** A shopper copying a pack can follow the nutrition values in one pass without guessing which fields to expand. Put protein and energy first because they determine the portion and its calorie cost. Energy can be filled in later. Keep the weight basis beside the grams because drained weight can change the result. Keep Save within reach so correcting one number never requires scrolling past everything else.

**Check.** Try €0.78 against €1.10, correct the name, then reset. The corrected name survives. The stored €1.10 and its date have never changed. Repeat and tap the checkmark once. Expect brief €1.10 → €0.78 feedback, a new date and no prompt. The next drag works immediately.

## 3. Give product acquisition one entrance

The shopper should always know which price they are trying. Use two levels, the dial and one task sheet. Keep related fields, help and choices inline. Replacing a sheet with another destination can feel as deep as stacking them. Closing a sheet returns directly to the offer. Keep native confirmations for destructive choices.

- **Add** starts the camera in one tap because the pack is often already in hand. Type a barcode there or switch to **Search** or **Manual** without leaving Add. Stop capture on switch, match, dismissal or backgrounding. Never start the camera at launch. A failed camera should cost one detour per trip. Return to the last successful Manual or Search method while keeping Scan available for a deliberate retry. Cancelled or incomplete attempts reveal no preference.
- Search saved and current-trip labels locally. Submit a query to search online. Exclude fictional labels. When there is nothing local to search, “No local matches” can look like a failed online search. Omit that message.
- A slow barcode lookup should cost no extra steps. For an unfamiliar barcode, open **Manual** with the code immediately, even offline. The first edit or switch to **Full label** takes priority over an outstanding request. Keep partial imports in the detailed editor so a shopper can correct just the missing fields.
- A different pack size needs its own price and identity. **Copy for another size** reuses the saved label. Use the old weight as a hint in an empty, focused field so entering a price alone cannot create a duplicate. Correcting a mistake belongs in Edit.
- **Add** brings a pack onto the dial. Enter its shelf price to make it available as a reference immediately. Choose a reference only by tapping its inline product row. The first pair can start automatically. No permanent save is required.
- **My Products** is for switching packs and choosing favorites. Give each saved row just those two actions so a quick selection never risks deletion. Temporary rows open the pack without a favorite action. Keep the saved date and any original amount beside the displayed price. Selecting the active item preserves its trial. With one pack there is nothing to switch to or choose between. Keep only **Edit** and **Add** in the bottom row. Hide the star without changing any saved preference.
- Reset ends a price trial. Keep **Discard offer** in Edit for a new draft that would otherwise stay active. Keep creation, online search, draft actions and Settings out of My Products.
- Shoppers scan prices down the list. Align amounts across groups even if only saved rows have a star. Give each heading space above it to separate the groups from the unit and the previous row. Filtering can empty the list while someone is typing, so keep the search field and sort controls anchored.

**Check.** At €0.78 on a saved pack, reselect it in My Products and open Edit. Close and expect €0.78. Cancel Add and check the same trial and selected peer. Verify a known barcode works offline and a camera denial leaves manual entry available.

## 4. Use a single definition of a meaningful saving

A shopper cannot act on a fraction of a displayed monetary unit. Compare the **unrounded costs for the selected protein portion** after conversion. A gap strictly below one currency increment in either direction is a tie. Exactly one increment counts. Use this rule for the verdict, comparison symbol, dial color, portion differences and cost ranks. Keep original amounts, conversion factors and independent calorie and Balanced calculations precise.

The shopper buys a whole pack. **Break-even** asks how much the same protein would cost at the reference price per gram. The portion cancels out. Multiply the unrounded converted reference price by the ratio of the packs’ total protein. Round down once to the last payable increment so the advice never exceeds parity. Use that amount for the guide, ruler and details. It may yield **Same cost**. Changing the portion can change whether a saving is large enough to show, but cannot move the marker.

Preserve exact ordering and count products at least one increment cheaper to rank each item. Never chain near-ties together. Costs of €0.500, €0.507 and €0.514 rank 1, 1, 2. Explain the tolerance in details when two rounded values appear to disagree with the verdict.

**Check.** Arla has 49.5 g protein per pack and the €1.29 reference has 53 g. For 25 g, €1.18 wins, €1.19–€1.22 tie, and €1.23 loses. For 50 g, €1.19 wins. Both portions give the same €1.20 break-even price (€1.29 × 49.5 ÷ 53, rounded down). Missing rates or an unfinished input never imply equality.

## 5. Keep the decision legible and still

When a finger is on the ruler, moving the content breaks the connection between movement and result. Keep the amount centered independently of its right-side controls. Reserve space for the caption, validation, symbol, money line and calorie trade-off. Use **SAVED** for the unchanged price and **FROM €1.10** during a trial. Putting “Saved” next to an amount can make the original price look like a discount. Keep saved dates in My Products and attribution in nutrition details. Use **This trip** for a temporary price. Use **Enter shelf price** on a blank temporary pack. Selecting a peer changes the answer below, but the field still takes the same input. A suggested maximum never becomes the entered price.

- A tie says **Same cost** and still gives the calorie comparison on the second line. Distinguish an unavailable comparison from a tie. Make a long reference available in full in details and to assistive technology.
- A drag from cheaper to dearer should change hue once. The dial and equals sign hold the last teal (cheaper) or raspberry (dearer) shade through the entire tie. Switch hue immediately when the opposite verdict appears. Start a fresh tie in cobalt until the first saving or higher cost. Keep the shade in memory only for the current product and reference. An unavailable comparison stays neutral.
- For a saving or higher cost, shade the dial and arrow together using the absolute percentage difference, reaching full depth at 25%. Animate only intensity, respect reduced motion and adapt contrast on dark surfaces. The words and symbol must work without color.
- Count distinct saved and temporary packs before filtering or checking prices. The shopper can still choose an unpriced pack. Offer a category filter only when it gives a different, nonempty set of alternatives. Label scopes by name and show the rank on the dial product’s row. A filter leaving one choice or a missing rate must never hide the controls or change the selected peer.
- Use one sort selector across both scopes. Keep the target and sort controls on the dial. Identify same-name packs by weight. The favorite mark in Rankings and the peer name on the comparison card are informational.
- Sorting changes the order of alternatives. Keep the Balanced index in the existing **Head to head** table, where its reference is clear. Never insert an extra row on the dial. Valid slider changes persist like the currency choice, with no second confirmation. Keep the last valid weights if all sliders reach zero. Offer Reset only away from the defaults.
- Allow a different layout at another viewport or zoom. Within a layout, changing the price, ranking mode or connection must never move the ruler, portion row, comparison card center, rank controls or navigation. Keep targets at least 44 CSS px and avoid clipping values.
- In My Products, the shopper chooses either the pack or its star. Highlight the whole row once and show keyboard focus on the specific action. Dimming the text suggests a disabled choice. Keep selects native so touch users retain the platform picker and keyboard users can navigate options without opening another sheet.

**Check.** With a €1.10 saved pack, alternate €0.78, €1.10, €1.11, €1.42, an empty field and an incomplete decimal. Compare positions and row heights in both themes from 320 px to desktop. Repeat with zero peers, all peers in one category and peers across categories. Check the inline rows as the candidate changes rank, then select another pack and drag across a tie in both directions.

## 6. Keep context, evidence and ownership separate

- A category answers “what can I substitute?” Use that same category for filtering, ranking and choosing one favorite. Filtering and temporary comparisons leave favorites intact. Keep the picker for existing choices. Put **New** beside **Category** so shoppers can find the action without scrolling through options. Require a name inline and save the category with the full label so an abandoned draft leaves no empty category.
- Preserve the label basis, original currency and date. Show converted prices in the same format as local prices. Keep the ECB source, date, cache status and retry in Settings. Use dated cached rates when necessary. A missing quote cannot create an invented price.
- Use one unit heading for related nutrients. Keep category estimates and confidence distinct from label facts. Explain DIAAS and leucine at their rows and allow overrides. In **Nutrition & sources**, group missing nutrients in a single line so a known zero or an upper bound stands out. Omit empty product details there. In **Edit**, keep each field available even when empty.
- A submitted lookup or unknown scan requests the product. Filter locally while typing, verify locally saved codes first and retain manual entry on failure. Keep the imported product credit once in Nutrition & sources. A price never comes from lookup.
- An installed app must work in an aisle without reception. Keep the shopper’s visual reference points fixed when connectivity changes. A top-left Offline button, opposite the gear, explains what still works when tapped. Never add an offline or rates strip above the dial. Put setup recovery, backup and installation guidance in Settings. Keep the collection local, separate from the replaceable app cache. Update automatically on a safe launch or idle return. A draft, open sheet, active save or other active session outranks a release.

**Check.** Export during a trial, close and reopen offline, scan a saved code and switch to a cached currency. Saved records reopen at the committed amount. Current-trip packs can return independently of the backup. A release arriving during entry must not interrupt typing or rewrite the collection.

## 7. Make one shelf price useful

A new shopper can have two packs in hand and no price history. A regional starter list ages quickly, favors a particular market and may be mistaken for real prices. Bundle a fictional yogurt and bar that work offline. Label the amount **Example**. With no packs to revisit, a library button leads to an empty list. Give **Add first product** the full bottom row so the next step is clear without a second instruction. Keep Edit for personal products. Never suggest the amounts as prices in a store. Replace the whole example with the first real pack.

- Either pack can supply the known price. For a lone unpriced pack, confirm total protein and explain that the shopper can enter the price or add a pack with a known price. Say “shelf price” to distinguish the whole pack’s price from the calculated cost per protein portion. Once priced, invite a second product and say its price can stay blank. Keep these cues in one stable space and leave **Add** as the sole entrance for another pack.
- Two bars can contain exactly the same protein. Give unnamed manual packs distinct, editable numbers across saved and trip items so the shopper can tell which is which. Preserve names on save and never renumber earlier packs.
- Keep a complete label in **This trip** so checking a second package takes no extra save, account or confirmation. Reuse an existing barcode locally. A label with no price can be the candidate. Only a priced pack can be a benchmark. Keep unpriced packs selectable so either order of entry works. Tapping an unpriced pack brings it onto the dial, using the previous price as the reference if available. A trial stays in memory and must be identified as a trial. Never copy a price between packs. Keep only the latest valid data when the shopper switches away. Check expiry on a future launch after 24 hours without a trip update. Never clear an open comparison on a timer.
- Reserve permanent storage, export and favorites for deliberate saves. On promotion, retain identity, printed data, original currency and the chosen peer. A write failure must leave the temporary item available. Cancelling an unfinished acquisition returns to the previous comparison.
- A shopper may know the protein in the whole package or one serving without knowing the weight. Calculate from that basis. Display portions in packs when mass is unknown. A missing calorie value excludes an item from calorie ranks and a Balanced score that needs calories. Keep the item available for a cost comparison. The [worked cases](SPEC.md) cover all three label formats.

**Check.** At 25 g protein, a €3.00 tub containing 50 g costs €1.50 per portion. Add an unpriced 20 g bar. Reading **Pay up to €1.20** must leave the dial empty. Enter €1.19, then €1.20. Expect a saving, then a tie. The guide expands once. The dial stays still and no ranking list appears. Save only the bar. The tub survives a brief interruption and stays out of the backup.

## 8. Separate language, market and money

A shopper may read French, shop in Canada and have a price saved in US dollars. Derive a suggested currency from an explicit supported region. Do not infer the country from a language alone or request location access. Resolve ambiguity at first real price entry and remember an explicit choice in Settings. Use local decimals, whole-unit increments where appropriate and the same exact cost arithmetic in every language.

Use preferred product names where available. Prioritize relevant local listings without excluding imports. A barcode identifies a specific product regardless of language or market. Keep the interface in English. A lookup can supply a label, never a shelf price. Treat product and rate availability independently so the shopper can still enter a label or compare two local amounts offline.
