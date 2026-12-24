# Category estimates and historical labels

The app ships [category estimates](src/catalog.json) and a fictional two-pack [example](src/draft.ts). Category assumptions are editable estimates. A retailer listing does not establish DIAAS, leucine or confidence. Labels without a reliable category can use **Other**, which carries no estimates.

The following review documents the [historical fixtures](e2e/fixtures/catalog.json) used in regression tests. These products and prices are absent from the shopping interface. Keep their identifiers stable for saved records and older backups. There is no live retailer catalog to maintain.

The 2026-12-22 check found conflicting snapshots for p08 and could not verify p05. Some tuna weights were ambiguous. Products p19 and p20 have variable weights.

## Reading the results

A direct HTTPS check returned product text for 11 pages. Seven dm pages returned a JavaScript shell and 15 Flink pages returned HTTP 403. Publicly indexed copies of the same links provided product details for 21 of those 22 pages. Indexed copies can be months old. A blocked request alone says nothing about whether a shopper can open the link.

“Match” means that the listed product, pack size, protein and energy agreed with the starter at the precision given. Protein and energy are per 100 g. This check covers examples only and does not verify current prices, availability or physical labels. The links in the table are the original sources.

| ID | Starter and source | Direct HTTP | Finding |
|---|---|---|---|
| p01 | [ja! Skyr Natur](https://www.goflink.com/shop/de-DE/product/ja-skyr-natur-500g-11018115) | 403 | Indexed · Match. |
| p02 | [Arla Skyr Natur](https://www.knuspr.de/de-DE/5141-x) | 200 | Direct · Match. |
| p03 | [Arla Der Cremige Natur](https://www.knuspr.de/5157-) | 200 | Direct · Match. |
| p04 | [ja! Speisequark Magerstufe](https://www.goflink.com/shop/de-DE/product/-11018237/) | 403 | Indexed · Match. |
| p05 | [Schwarzwaldmilch Magerstufe](https://www.goflink.com/shop/de-DE/product/-11013480/) | 403 | Unverified. No accessible product text or indexed copy. |
| p06 | [Miil Magerquark](https://www.knuspr.de/99597-miil-magerquark) | 200 | Direct · Match. The example price appeared as a promotion. |
| p07 | [ja! Harzer Rolle](https://www.goflink.com/shop/de-DE/product/ja-harzer-rolle-200g-120451754/) | 403 | Indexed · Match. |
| p08 | [Jeden Tag Harzer Roller Classic](https://www.combi.de/jeden_tag_harzer_roller_classic_4503040981.html) | 200 | **Conflicting snapshots.** Direct HTML names Harzer Käse Classic and shows 125 kcal and 3.4 g salt per 100 g. An older indexed copy matches the starter at 127 kcal and 4 g salt. Both show 200 g and 30 g protein per 100 g. |
| p09 | [Rapunzel Sojabohnen](https://shop.rapunzel.de/700130/Sojabohnen/) | 200 | Direct · Match. |
| p10 | [TAGWERK Sojabohnen gelb](https://taleoo.de/tagwerk-sojabohnen-gelb-54617) | 200 | Direct · Match. |
| p11 | [Power System Vanille](https://www.goflink.com/shop/de-DE/product/power-system-whey-protein-vanille-420g-114101459) | 403 | Indexed · Match. |
| p12 | [Power System Schoko](https://www.goflink.com/shop/de-DE/product/power-system-whey-protein-schoko-420g-114101441) | 403 | Indexed · Match. |
| p13 | [Bodylab Whey Protein Bio](https://www.bodylab24.de/products/whey-protein-bio-1000g) | 200 | Direct · Match for the cocoa formulation. 8.40 g leucine per 73 g protein gives about 115 mg/g. |
| p14 | [dmBio Soja Schnetzel](https://www.dm.de/p/d/1454977/dmbio-soja-schnetzel) | 200 shell | Indexed · Match. |
| p15 | [Vantastic Foods Soja Granulat](https://kokku-online.de/vantastic-foods-soja-granulat-300g/) | 200 | Direct · Match. |
| p16 | [Sportness Clear Whey Pfirsich](https://www.dm.de/p/d/1691470/sportness-proteinpulver-clear-whey-protein-pfirsich-eistee-geschmack) | 200 shell | Indexed · Match. 9.02 g leucine per 85 g protein gives about 106 mg/g. |
| p17 | [ESN Isoclear Strawberry Lime](https://www.dm.de/p/d/3085561/esn-whey-proteinpulver-isoclear-strawberry-lime-geschmack) | 200 shell | Indexed · Match. Fiber is listed as 0 g. |
| p18 | [ja! Hähnchen-Brustfilet](https://www.goflink.com/shop/en-DE/product/ja-hahnchen-brustfilet-600g-127000603) | 403 | Indexed · Match. |
| p19 | [Wilhelm Brandenburg Innenfilet ca.](https://www.goflink.com/shop/de-DE/product/wilhelm-brandenburg-hahnchen-innenbrustfilet-350g-11014868/) | 403 | Indexed · Match for the approximate 350 g listing. Use actual pack weight. |
| p20 | [KIKOK Brustfilet ca.](https://www.knuspr.de/90288) | 200 | Direct · Match for the approximate 480 g listing. Use actual pack weight. |
| p21 | [dmBio Rote Linsen](https://www.dm.de/p/d/1490004/dmbio-rote-linsen) | 200 shell | Indexed · Match. The salt bound is below 0.01 g. |
| p22 | [Müller’s Mühle Rote Linsen](https://www.goflink.com/shop/de-DE/product/mullers-muhle-rote-linsen-500g-11011134) | 403 | Indexed · Match. |
| p23 | [REWE Bio Rote Linsen](https://www.goflink.com/shop/de-DE/product/rewe-bio-rote-linsen-500g-123952087) | 403 | Indexed · Match. |
| p24 | [Jeden Tag Natur](https://www.mytime.de/jeden_tag_thunfischfilets_natur_4502060266.html) | 200 | Direct · The listing shows 150 g, 26 g protein and 115 kcal. The drained basis remains unconfirmed. |
| p25 | [Saupiquet Naturale ohne Öl](https://www.mytime.de/saupiquet_thunfisch-filets_naturale_ohne_oel_4502060043.html) | 200 | Direct · The listing shows 130 g, 24 g protein and 101 kcal. The drained basis remains unconfirmed. |
| p26 | [dmBio Feinblatt](https://www.dm.de/p/d/1442819/dmbio-haferflocken-feinblatt) | 200 shell | Indexed · Match. |
| p27 | [Kölln Blütenzarte](https://www.goflink.com/shop/de-DE/product/kolln-blutenzarte-haferflocken-500g-11018828/) | 403 | Indexed · Match. |
| p28 | [REWE Bio Zarte](https://www.goflink.com/shop/de-DE/product/rewe-bio-zarte-haferflocken-500g-11016373) | 403 | Indexed · Match. |
| p29 | [ja! Fusilli](https://www.goflink.com/shop/de-DE/product/ja-fusilli-500g-120601943/) | 403 | Indexed · Match. |
| p30 | [REWE Beste Wahl Spaghetti](https://www.goflink.com/shop/de-DE/product/-11018823/) | 403 | Indexed · Match. |
| p31 | [PPURA Emmer-Spaghetti](https://www.dm.de/p/d/1647463/ppura-nudeln-spaghetti-aus-italienischem-emmer) | 200 shell | Indexed · Match. |
| p32 | [ültje Geröstet & ungesalzen](https://www.goflink.com/shop/de-DE/product/ultje-erdnusse-gerostet-ungesalzen-180g-121553710) | 403 | Indexed · Match. |
| p33 | [dmBio Blanchiert & geröstet](https://www.dm.de/p/d/1581077/dmbio-erdnuesse-blanchiert-geroestet) | 200 shell | Indexed · Match. |
