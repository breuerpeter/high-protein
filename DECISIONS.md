# Why proteinz works this way

Accepted product and interaction decisions for a fresh design. Start from the shopper's decision, then test the resulting interface against [the worked examples and acceptance cases](SPEC.md). A screenshot can demonstrate scale and spacing. It cannot establish when a tap may change a price, which benchmark applies or what survives an interruption.

## 1. Put the buying decision first

A shopper is often holding a pack in one hand. Their question is whether the shelf price beats their usual purchase for the same amount of protein. They can answer it and leave without saving, opening a second screen or getting a network response.

- Start in a working comparison. On first use, label a real, adjustable example. Sample peers never enter the shopper’s collection. Subsequently open the last selected saved item at its saved price. Never silently revive a trial price.
- Give the pack amount first priority and the money difference second. Keep the calorie trade-off, named benchmark, useful winning price and both ranks in sight. Put the portion control beside the numbers it affects, and use one ranking selector for both scopes.
- Typing, dragging a fixed-pointer ruler, tapping a tick and trying a threshold operate on the same price. Preserve the active comparison behind secondary sheets. Omit redundant price nudges, repeated sort headings and a separate simulation page.
- Treat switching packs as a frequent shopping action. Keep **My Products** at bottom left and **Add** at bottom right so a shopper can reach either with the hand holding the phone. Settings can take the longer reach to the top right of the dial. This leaves space to spell out **My Products**. Keep branding in the tab and install icon.

**Check.** At 390 × 844, open on the €1.10 example, change its price, inspect a ranking and return. The same candidate, price and peer remain in place. A backup still contains zero products.

## 2. Separate trying a price, maintaining a label and checking a date

A sale is often temporary. Correcting a pack weight should not establish a new usual price. Checking a price today is a different observation from changing it. Give each action one predictable effect.

| Intent | Contract |
|---|---|
| Try or reset | Keep the trial in memory. Reset restores the exact original amount and currency, including after a conversion. Keep the label, peer, favorite and date. |
| Save price | Beside a changed amount, show a distinct Save and Reset with independent touch targets. Confirm the old and new amounts before replacing a saved price. Write only the amount, currency and date. Disable saving an invalid or unavailable amount. |
| Edit details | Keep **Edit** in the same bottom position during trials. Omit the title pencil. Save details inside Edit. Keep an existing price, currency, date and any trial amount intact. Cancelling leaves the prior state. |
| Save a new item | A valid label and first price form one record. Show the pack, label summary and price together before the first save. A complete item can be saved directly from the dial. Use Edit for missing details. Opening an example, importing or scanning alone creates nothing. |
| Choose a favorite | A star on a saved item only changes the category preference. It must never commit a trial. A first save as preferred requires a valid new item and explicit intent. |
| Check an unchanged amount | Put **Checked today** with the dated amount in the saved item menu. Refresh the date alone. An unchanged amount never needs a prominent Confirm button. |

**Why Reset above Save?** The lower action is closer to the thumb coming off the ruler. A stray tap on Save opens a review the shopper can cancel. Reset immediately discards the trial, so keep it farther from the ruler.

**Why a checkmark?** The design review favored the clarity of a small Save label. We chose the quieter checkmark for price changes so the amount stays prominent. The soft circle distinguishes it from the plain undo arrow. A checkmark can mean “finished typing”, so name both actions precisely for assistive technology and show the old and proposed amounts before committing. Spell out **Save** for a new product because it creates a whole record.

A successful write is already complete. Announce success briefly and leave the dial editable, with the selected peer wherever still valid. Avoid a locked receipt and a second Done tap. For an update against the old saved price, make the old and new amounts clear and resume with the real saved benchmark. Report failures in place, keep the draft, and prevent duplicate submissions.

**Check.** Try €0.78 against €1.10, correct the name, then reset. The corrected name survives. The stored €1.10 and its date have never changed. Repeat and cancel the price overwrite, then accept it. Only acceptance changes the price and date. The next drag works immediately.

## 3. Give product acquisition one entrance

At a shelf the barcode is often in hand. **Add** retains the scanner symbol and starts the camera in one tap. The broader label makes room for name search, typed code, manual entry and examples, immediately available even if permission fails. Stop capture on a switch, match, dismissal or backgrounding. This choice favors scanning speed over avoiding a camera request when searching. Never start the camera at launch.

**My Products** answers “what have I saved?” Limit it to local discovery and management. Remove duplicate paths to create, scan, search online or open Settings. Keep Settings directly reachable from the dial. An empty state may explain where to start. Buying a different size starts a distinct item via Add and must never copy the old identity or barcode. Reuse an existing barcode match. Protect a working comparison when adding a reference. A plain save makes a product available. The shopper chooses whether to compare against it temporarily or make it the category favorite.

**Check.** Deny camera access and complete a manual offer. Repeat offline with a known barcode. Reopening its record creates no duplicate. Both empty and populated collections have zero acquisition or settings shortcuts.

## 4. Use a single definition of a meaningful saving

A shopper cannot act on a fraction of a displayed monetary unit. Compare the **unrounded costs for the selected protein portion** after conversion. A gap strictly below one currency increment in either direction is a tie. Exactly one increment counts. This rule governs the headline, details, arrow, color, cost ranks, ruler marker and every winning price. Keep original amounts, conversion factors and independent calorie and Balanced calculations precise.

A winning pack price must save at least one increment for that portion. Changing the portion or currency can therefore change a tie or a winning price. Preserve exact ordering and count products at least one increment cheaper to rank each item. Never chain near-ties together. Costs of €0.500, €0.507 and €0.514 rank 1, 1, 2. Explain the tolerance in details when two rounded values appear to disagree with the verdict.

**Check.** Arla has 49.5 g protein per pack and the €1.29 reference has 53 g. For 25 g, €1.18 wins, €1.19–€1.22 tie, and €1.23 loses. For 50 g, €1.19 wins. Trying the maximum must actually show a saving. Missing rates or an unfinished input never imply equality.

## 5. Keep the decision legible and still

When a finger is on the ruler, moving the content breaks the connection between movement and result. Keep the amount centered independently of its right-side controls. Reserve space for the caption, validation, symbol, money line and calorie/reference line. Use a common uppercase caption such as **SAVED** or **OFFER · SAVED €1.10**. Keep the date in price details and attribution in nutrition details.

- A tie says **Same cost** and still gives the calorie comparison on the second line. Distinguish an unavailable comparison from a tie. Make a long reference available in full in details and to assistive technology.
- Derive the arrow and panel from the same signed percentage against the same peer. Cobalt means neutral. Progress toward teal for savings and raspberry for higher cost, reaching full tint at 25%. Synchronize motion, respect reduced motion and adapt contrast on dark surfaces. Words and direction must work without color.
- Allow a different layout at another viewport or zoom. Within a layout, changing the price alone must never move the ruler, verdict, threshold, ranks or navigation. Keep targets at least 44 CSS px and avoid clipping values.

**Check.** With a €1.10 saved pack, alternate €0.78, €1.10, €1.11, €1.42, an empty field and an incomplete decimal. Compare positions and row heights in both themes from 320 px to desktop. The previous design moved the threshold 12 px at 390 px because the reset control grew the caption and the tie text changed line height.

## 6. Keep context, evidence and ownership separate

- A category answers “what do I substitute?” A group helps find products. One favorite per category, even within the same group. Custom categories may have a group. Changing it affects filtering only. A temporary comparison never changes a favorite.
- Preserve the label basis, original currency and date. Use dated cached ECB rates when necessary. A missing quote cannot create an invented price. Keep category estimates and confidence distinct from label facts. Explain DIAAS and leucine at their rows, allow overrides and keep unknowns explicit.
- A submitted lookup or unknown scan requests the product. Filter locally while typing, verify locally saved codes first and retain manual entry on failure. Keep the imported product credit once in Nutrition & sources. A price never comes from lookup.
- An installed app must work in an aisle without reception. Keep the collection local, separate from the replaceable app cache. Offer backup and installation guidance in Settings. Use quiet readiness and actionable errors. Update automatically on a safe launch or idle return. A draft, open sheet, active save or other active session outranks a release.

**Check.** Export during a trial, close and reopen offline, scan a saved code and switch to a cached currency. Only committed records return. A release arriving during entry must not interrupt typing or rewrite the collection.
