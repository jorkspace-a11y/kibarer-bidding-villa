# Kibarer Bidding Villa

[Open the live site](https://jorkspace-a11y.github.io/kibarer-bidding-villa/?v=8) · [Release and rollback](docs/releases.md)

One static page lets buyers explore Ubud, Ungasan and Pejeng, compare terms and prepare a private offer. GitHub Pages serves [index.html](index.html) from the root of `main`. The shared `?v=8` address also opens the current release. The query string does not select a historical version.

V9 updates the photography crops, gallery, typography, bid explanations and villa transitions. The opening ranges, offer calculations and WhatsApp handoff are unchanged.

## Run locally

Use Python 3.10 or newer from the repository root. The site has no build step or runtime package dependencies.

```sh
python tools/preview.py
```

Open [the local preview](http://127.0.0.1:5198/). The server exposes only the page, styles, scripts and assets on loopback. Reload the browser after editing. Stop the server with Ctrl+C.

For a different port on Windows, set `$env:VILLA_PORT='5209'` in both the server and test terminals first.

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
| [docs](docs/) | Listing changes, offer integration and release procedures |
| [tests](tests/) | Local browser checks with intercepted contact actions |
| [tools/preview.py](tools/preview.py) | Local development server |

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

The scroll test checks all three starting orders, rapid reversals, viewport changes and Back. For device QA, repeat rotation, browser toolbar changes and fast villa switching in mobile Safari and Android Chrome on physical devices. Check trackpad scrolling on macOS.

## Release and rollback

Publishing to `main` deploys the site. Keep older releases in Git tags and local recordings in the ignored `qa/` directory. Follow the [release guide](docs/releases.md) to verify a deployment or restore the previous site.
