# Vernier

The cobalt top half is a price dial. Tap the big number to type a pack price. Drag the ruler to slide prices under the lime pointer, tap a graduation to jump, or nudge a cent with + and −. Every move updates the same comparison. No phone keyboard is needed for a small correction.

The white half leads with the cost difference and names the reference immediately below. The adjacent calorie difference stays in place. The ruler highlights the reference cutoff when it falls within range. The price-to-beat row stays available even if it is far off the scale.

## Try it

1. Drag from €1.10 to €1.21. The preferred product takes the lead. Tap the price-to-beat row and choose €1.20 to test the last winning cent.
2. Enter 0,99. The offer now ranks first overall. Tap **All products** to compare against the quark. Changing the temporary comparison leaves your favorite intact.
3. Tap **Scan** for the simulated scanner, typed code, search or manual entry. Use **My products** for saved labels. Tap the product title to edit it, or the nutrition numbers to inspect the details.

## Design tradeoffs

The large ruler makes exploring a nearby price easy but occupies vertical space. Large changes are quicker to type. On wider screens the dial and results sit side by side. The two unlabelled bottom controls discard the offer and set a category favorite. Test recognition with first-time shoppers before committing to those icons.

## Prototype scope

One self-contained HTML file. The 33 starter labels and a three-item sample collection are bundled. All changes are temporary. Reload to reset. The prototype calculates demonstration values in EUR using JavaScript numbers. The production app retains responsibility for exact arithmetic, validation, persistent storage, import, editing advanced nutrients, backups, delivery, camera decoding, live rates and lookup. Some settings only describe those features. No external requests are needed. Inter and its license are embedded.

Verified in emulated Chromium at widths 320, 390, 430 and 1440. Tested the worked prices, comma entry, invalid price state, the ruler and nudge controls, thresholds, target and sort, temporary comparison, label editing, saving, search, scan entry and dark appearance. Physical phone testing is pending.
