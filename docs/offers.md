# Kibarer private offers

The [public site](https://jorkspace-a11y.github.io/kibarer-bidding-villa/?v=8) runs on GitHub Pages. The guest chooses a villa and makes one private offer. The team needs to supply a public HTTPS endpoint that records the lead and handles WhatsApp confirmation.

## Connect the form

1. Use HTTPS for the site and endpoint. Local development can use loopback. Deploy the endpoint described below in a test environment. Keep CRM and WhatsApp credentials on the server.
2. Set `data-endpoint` on `#bid-form` in [index.html](../index.html) to the HTTPS URL. The form switches to **Submit my offer** and posts once. The public site uses the blank setting until the service is connected. Blank opens a prefilled WhatsApp draft on explicit guest action. The guest must tap Send in WhatsApp.
3. Allow the production origin `https://jorkspace-a11y.github.io` to make a cross-origin JSON POST. Handle OPTIONS preflight for POST and Content-Type and set CORS headers on errors too. The browser omits cookies and rejects redirects. Accept the request at the configured URL directly.
4. Verify a test lead, a duplicate retry, an invalid amount, an unavailable CRM and a failed message delivery in staging. Use a test recipient. Publish the production URL only after the lead and confirmation flows work.

## Request

`POST` with `Content-Type: application/json`. The following example uses fictional contact details.

```json
{
  "requestId": "74246f53-99d9-4af9-a6ec-15a9d2a9b7a7",
  "villaCode": "VL3187",
  "amountIdr": 1235000000,
  "currency": "IDR",
  "name": "Example Guest",
  "phone": "+1 202 555 0148",
  "timeline": "within-30-days",
  "source": "bidding-villa"
}
```

| Field | Server handling |
| --- | --- |
| requestId | UUID unique per offer attempt. Enforce uniqueness atomically. An identical retry returns the existing receipt and never sends a second confirmation. Reject reuse with changed content. |
| villaCode | Accept VL2941 for Ubud, VL3187 for Ungasan and VL3440 for Pejeng while active. Look up the property on the server. |
| amountIdr | Whole rupiah. The existing browser floor is 921900000 for all three. Confirm the actual policy with Kibarer and enforce it on the server. The indicative prices are informational. |
| name, phone | Validate both. The form accepts a name up to 100 characters and a phone string with 7 to 15 digits and optional formatting. Normalize and verify the destination before queuing a message. |
| timeline | One of `within-30-days`, `one-to-three-months`, `exploring`. |
| currency, source | Fixed values `IDR` and `bidding-villa`. |

Validate on the server, apply rate limits and reject spam before sending messages. Record the server time, lead, offer and unique notification job together. Keep the offer private. Avoid logging the request body. Consecutive retries reuse the request ID while the same page is open and the submitted values are unchanged. A successful response or a different submitted payload ends that retry sequence. A reload creates a new session.

## Response

Return HTTP 201, or 200 on replay, only after the lead has been saved. Provide a non-empty string reference up to 100 characters. The form accepts a successful response only with `status` set to `received` and a reference.

```json
{
  "status": "received",
  "bidId": "KB-2026-0042",
  "whatsappStatus": "queued"
}
```

Use `queued`, `sent` or `failed` for the confirmation. The receipt shows the villa, amount and reference. A failed notification still shows the recorded offer. Retry delivery on the server. No confirmation should imply that the owner accepted a price or reserved the villa.

Use HTTP 400 or 422 for rejected details, 429 for throttling and 5xx for temporary failures. On timeout (15 seconds), network failure or an invalid receipt, the page keeps the fields and offers a retry. It never sends a second request through WhatsApp on an API error.

## Frontend checks

From the local project run `python tools/preview.py` and then `python tests/offer_flow.py`. The tests intercept the draft and mock the endpoint on Chrome and WebKit. No production lead or WhatsApp delivery is part of those checks.
