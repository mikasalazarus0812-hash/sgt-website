# SGT website: switching on Peach Payments

The checkout has every Peach Payments method built in, but each one stays hidden until Peach is set up.
Until then the live site offers only **manual EFT** and **pay on collection**, the same as before.

## Files in this update

| File | What it does |
|---|---|
| `index.html` | Website 2.8.0: the new checkout with Peach methods, instalment previews and SGT bank details for manual EFT |
| `api/peach-checkout.js` | Starts a Peach payment for an order (runs on Vercel, keeps the keys secret) |
| `api/peach-return.js` | Brings the customer back to the order page after paying or cancelling |
| `api/peach-webhook.js` | Peach's confirmation that a payment went through. Sends a "Payment received" entry to the SGT Hub inbox |
| `lib/peach.js` | Shared code for the three files above |

Upload them to the `sgt-website` GitHub repository in the same folders. Vercel runs the `api` files automatically.

## Step 1: Sign up with Peach Payments

Apply at peachpayments.com (Growth plan: no setup or monthly fee). You'll need the company registration, a business bank account and FICA documents.
Peach gives sandbox (test) access soon after you sign up.

## Step 2: Get the keys from the Peach sandbox Dashboard

Log in at sandbox-dashboard.peachpayments.com. Copy these four values:
- **Client ID** and **Client Secret**
- **Merchant ID**
- **Entity ID** (also called the Channel ID)

Still in the Dashboard:
- Under **Checkout > Allowlisted domains**, add `sgttools.co.za`.
- Switch on each payment method SGT wants. Card is on by default. Ask Peach support to switch on the others, and to confirm that PayJustNow works online for SGT.
- Optional but recommended: switch on **webhook signing** and copy the webhook secret.

## Step 3: Add the keys in Vercel

In the Vercel project, go to **Settings > Environment Variables** and add:

| Name | Value |
|---|---|
| `PEACH_MODE` | `test` (change to `live` when going live) |
| `PEACH_CLIENT_ID` | from the Dashboard |
| `PEACH_CLIENT_SECRET` | from the Dashboard |
| `PEACH_MERCHANT_ID` | from the Dashboard |
| `PEACH_ENTITY_ID` | from the Dashboard |
| `PEACH_METHODS` | the methods Peach has switched on, separated by commas, e.g. `CARD,PAYBYBANK,CAPITECPAY,PAYSHAP,APPLE PAY,GOOGLEPAY,PAYFLEX,PAYJUSTNOW` |
| `PEACH_WEBHOOK_SECRET` | the webhook secret (if signing is on) |
| `SITE_URL` | `https://sgttools.co.za` |
| `RELAY_URL` | the Google Apps Script relay address (it's already in `index.html` as `relayUrl`) |

Then **redeploy** in Vercel. The checkout then shows those methods with a "Test mode" note, and payments go to the Peach sandbox.

Method names Peach uses: `CARD`, `PAYBYBANK`, `CAPITECPAY`, `PAYSHAP`, `MASTERPASS` (Scan to Pay), `APPLE PAY`, `GOOGLEPAY`, `SAMSUNGPAY`, `PAYJUSTNOW`, `PAYFLEX`, `HAPPYPAY`, `FLOAT`, `MOBICRED`, `RCS`.

## Step 4: Go live

When test payments work, replace the four keys with the **live** Dashboard's values, set `PEACH_MODE` to `live`, add `sgttools.co.za` to the live Dashboard's allowlisted domains, and redeploy.

## Before going live, also

- Put SGT's real bank details in `index.html` (search for `bank:{bank:'[Bank name]'`). Manual EFT customers see these.
- When a "Payment received" entry arrives in the Hub, check that the amount matches the order before releasing the goods.
