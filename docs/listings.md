# Maintaining the villa tour

The [villa array](../scripts/site.js) supplies the property details, comparison, bidder selection, pricing guidance and gallery order. Its array order corresponds to the hero pictures and buttons in [index.html](../index.html) and the architecture entries in the same script. Changing the first villa in the browser reorders the tour for that visit.

| Location | Listing | Page anchor | Tenure |
| --- | --- | --- | --- |
| Ubud | [VL2941](https://www.villabalisale.com/realestate-property/for-sale/villa/leasehold/ubud/villa-for-lease-in-ubud) | `#ubud` | Leasehold |
| Ungasan | [VL3187](https://www.villabalisale.com/realestate-property/for-sale/villa/leasehold/bukit/stylish-two-bedroom-balinese-villa-for-lease-in-ungasan) | `#ungasan` | Leasehold |
| Pejeng | [VL3440](https://www.villabalisale.com/realestate-property/for-sale/villa/freehold/ubud/spacious-four-bedroom-property-for-sale-in-ubud-pejeng-vl3440) | `#pejeng` | Freehold |

## Updating prices

1. Verify the listing, availability, tenure and measurements with the property team. The site uses a manual snapshot. The lease term does not count down automatically.
2. Update `askingIdr`, both `openingIdr` endpoints and the approved `copy` together. Store whole rupiah as integers. Each endpoint must be a multiple of Rp 10 million, with the lower value positive and both values strictly below the asking price. Invalid guidance is suppressed.
3. Check `land`, `building`, `term` and `tenure` because the offer breakdown uses them. Freehold listings have an empty term. The form minimum lives separately in [bid.js](../scripts/bid.js).
4. Review the comparison, FAQ, viewing links and draft messages. Update the independent expected figures in [offer_flow.py](../tests/offer_flow.py) from the approved source. Run the checks in the [README](../README.md).

## Replacing photographs

Each `photos` entry contains the original filename, accessible caption and an optional thumbnail key. The optional key supplies a filename stem only. For example, `ubud-3.jpg` selects `thumbs/ubud-3.webp`. Maintain the six-photo sequence and check the secondary and viewing photo indices in `architecture`.

| Under [assets/photos](../assets/photos/) | Use |
| --- | --- |
| Top level | Hero and cover WebPs, JPEG fallbacks and comparison images |
| `full/` | Landscape WebP versions of JPEG gallery entries |
| `4k/` | Enhanced 3,840 px landscapes from the 2,048 px publisher files |
| `portrait/` | Portrait crops and the smaller 768 and 1344 px cover variants |
| `thumbs/` | Small WebP files for the gallery and selectors |

All 19 source photographs used by V9 came from 2,048 px listing files. The larger exports are upscales. Use verified matching camera originals if they become available.

The first paint also uses matching embedded previews in [motion.css](../styles/motion.css). When replacing a cover, review those previews, the hero preload, the deferred `data-src` and `data-srcset` attributes, and the image focal point together. Retain accurate photography and check every crop in both orientations.

[Brand artwork](../assets/brand/) and [fonts and licences](../assets/fonts/) are separate from the villa images. [type.css](../styles/type.css) maps the font files to the existing CSS families and weights.
