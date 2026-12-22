# Kibarer Bidding Villa

This branch is the local V9 review. The approved page stays on `main` at `2f2ad44` until release approval. The review changes the gallery, photography crops, type, bid explanations and villa transitions. Opening ranges, offer calculations and the WhatsApp fallback are unchanged.

[Open the live site](https://jorkspace-a11y.github.io/kibarer-bidding-villa/?v=8)

One static page for exploring Ubud, Ungasan and Pejeng, comparing their terms and preparing a private offer. `index.html` on `main` is the only entry point. The shared `?v=8` address opens that same page.

## Run locally

Use Python 3.10 or newer from the repository root. The site has no build step or runtime package dependencies.

```sh
python tools/preview.py
```

Open [the local preview](http://127.0.0.1:5198/). The server exposes only the page, styles, scripts and assets on loopback. Reload the browser after editing. Stop the server with Ctrl+C.

To run this branch beside the approved build on Windows, set `$env:VILLA_PORT='5209'` in both the server and test terminals first. Open [V9 on port 5209](http://127.0.0.1:5209/).

## Where to work

| Path | Responsibility |
| --- | --- |
| [index.html](index.html) | Page structure, responsive hero sources, navigation, offer form, dialogs and footer |
| [scripts/site.js](scripts/site.js) | Villa data, price ranges, image sources, tour order, comparison, history and scrolling |
| [scripts/gallery.js](scripts/gallery.js) | Photo loading, thumbnails, fullscreen, touch, keyboard and zoom |
| [scripts/bid.js](scripts/bid.js) | Villa selection, separate drafts, calculator, validation and submission |
| [scripts/editorial.js](scripts/editorial.js) | Comparison interactions, figure animation and FAQ disclosures |
| [styles](styles/) | Type, base layout, motion, gallery, comparison and offer styles in HTML load order |
| [assets](assets/) | Brand artwork, fonts with licences and responsive photographs |
| [tests](tests/) | Local browser checks with intercepted contact actions |

The deferred scripts share browser globals. Keep their order in `index.html`. CSS order matters for the responsive overrides. Keep paths relative so the site works under the GitHub Pages project path.

## Before changing a listing or the offer flow

- [Listing and photography guide](docs/listings.md) covers the data fields, responsive files and checks for a price update.
- [Offer integration guide](docs/offers.md) covers the endpoint contract, duplicate submissions and error handling.

The production form currently opens a WhatsApp draft. The guest sends it in WhatsApp. Automatic lead recording and confirmation require a configured backend. Never commit credentials, guest data or real offer payloads.

## Check a change

Keep the preview running. With Google Chrome installed, run these commands in a second terminal. Only the tests require Playwright.

```sh
python -m pip install -r tests/requirements.txt
python -m playwright install webkit
python tests/site.py
python tests/offer_flow.py
python tests/scroll.py chrome webkit
```

The site check visits each villa and its gallery at desktop and phone widths. The offer check exercises both the WhatsApp fallback and a mock API in Chrome and WebKit. It intercepts outgoing messages and never submits a real bid. For a Chrome-only check, run `python tests/offer_flow.py chrome`.

The scroll test checks all three starting orders, rapid reversals, viewport changes and Back. Before release, repeat rotation, browser toolbar changes and fast villa switching in mobile Safari and Android Chrome on physical devices. Check trackpad scrolling on macOS. The 3,840 px files are enhanced from 2,048 px publisher images. Replace them only with verified matching higher-resolution originals.

## Release and rollback

GitHub Pages publishes the root of `main` with `.nojekyll`. Use a short-lived branch for review. Merging to `main` publishes the change automatically. Keep generated previews, recordings and previous versions out of the tree.

When changing a previously published script or stylesheet, update its cache key in `index.html`. Keep the shared page URL intact. Check the Pages deployment against the merged commit, then verify the [public page](https://jorkspace-a11y.github.io/kibarer-bidding-villa/?v=8) with an empty cache and a repeat visit.

To roll back a single release commit, revert it through the same review process and verify the resulting deployment. Use Git history to retrieve prior work.
