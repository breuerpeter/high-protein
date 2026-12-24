# Barcode and Open Food Facts lookup

Scanning and matching saved barcodes stay on the device. Native detection requires EAN-8, EAN-13 and UPC-A support. Otherwise the app loads its precached ZXing decoder. The camera needs HTTPS or localhost. Typing a code also supports GTIN-14.

## Enabling online lookup

1. See the [API usage form, terms and rate limits](https://openfoodfacts.github.io/openfoodfacts-server/api/#before-you-start). Open Food Facts asks operators to describe their use.
2. Set `OFF_CONTACT=https://github.com/breuerpeter/proteinz` in the preview and production Pages Functions environments or in an ignored local `.dev.vars`. Use a reachable public project page or a designated contact email. This value goes to Open Food Facts in the User-Agent. Its [OpenAPI userAgentAuth definition](https://github.com/openfoodfacts/openfoodfacts-server/blob/main/docs/api/ref/api.yaml) accepts a URL or contact info. Never put secrets in this setting.
3. Build and run `npm run pages`. With a static-only server or an absent binding, the shopper can still enter the label. An unconfigured Function returns HTTP 503 for otherwise valid inputs.

### Release check

From the dial, tap **Add**. Expect the camera and immediate access to typed barcode, search and manual entry. Switch to **Search products**. Check that the camera stops. Repeat with access denied and verify the alternatives still work. The [acquisition decision](DECISIONS.md#3-give-product-acquisition-one-entrance) explains the camera-first choice.

With the device locale set to French (Canada), type *yaourt* in **Search products**. Expect only local results and no lookup request. Press Search or tap the arrow. Expect one POST to `/api/off/search` with the query and page number, then up to ten results alongside local matches. Check the first language in the request's `Accept-Language` header is `fr`. **My Products** always filters locally.

Select a result, scan a barcode or submit a typed code. A saved or temporary match opens locally. For an unknown code, expect one POST to `/api/off/product` with just the code in its body when online. Check the barcode still matches when the product has a foreign label. The app opens an editable draft with an empty price. For a successful import, check for one linked Open Food Facts and ODbL credit in **Nutrition & sources** and none above the price. Check the original package. A real label can have inconsistent category tags or incomplete data. Offline, the form opens immediately for manual entry. Editing a field while a lookup runs cancels that lookup.

## International labels

The browser sends up to two distinct two-letter language preferences plus English in `Accept-Language`. The proxy limits localized fields to `product_name_<language>` and uses those languages for full-text search. Keep the main product name as a fallback. Only a matching normalized barcode can establish product identity.

Rank each page by matched words in the name and brand. For ties, prefer the first browser locale’s explicit region, then an exact name and the preferred language. Keep the provider's order after that. Match country tags such as `en:canada` locally. Missing tags, uncommon country names and sparse coverage can limit this preference. Never exclude imports or infer the country from a currency, a language alone or GPS. Use the [mocked locale checks](src/lookup.test.ts) to verify order independently of live catalog changes.

For mass labels, convert clear g, kg, oz and lb quantities to grams with the [same conversion as Manual](src/label.ts). Leave conflicting quantities, multipacks and drained weights for review. Fluid ounces and other volume units cannot supply a weight or per-100-g nutrients.

## Maintenance

- Check search and barcode lookup in WebKit and Chromium on the deployed preview. Both POSTs should send the site's origin to the local proxy without the page path or query. Keep `strict-origin` scoped to those same-origin requests. With the page's default `no-referrer`, WebKit can send `Origin: null` and the proxy returns HTTP 403.
- [Official product and search guidance](https://openfoodfacts.github.io/openfoodfacts-server/api/ref-cheatsheet/#search-for-products) and the [Search-a-licious schema](https://search.openfoodfacts.org/openapi.json) describe the two upstream services. The adapter sends a full-text POST to Search-a-licious and fetches label fields by [normalized barcode](https://openfoodfacts.github.io/openfoodfacts-server/api/ref-barcode-normalization/). Product reads use the specified v2 endpoint. The provider [now recommends v3](https://openfoodfacts.github.io/openfoodfacts-server/api/#overview). Check schema and field semantics before migrating.
- Each warm worker limits reads to 15 and searches to 10 per rolling minute. Multiple isolates may share an upstream IP. This small, in-memory guard cannot guarantee a global quota. A provider cooldown pauses requests in that worker and the affected browser, without automatic retries. Recheck allowances before increasing traffic.
- Review [licensing and attribution guidance](https://openfoodfacts.github.io/openfoodfacts-server/api/tutorials/license-be-on-the-legal-side/) before redistributing imported data. Open Food Facts provides the database under [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) and individual contents under [DbCL](https://opendatacommons.org/licenses/dbcl/1-0/). Keep personal backups private. The app does not import photos or publish collection data.
