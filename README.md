# Sylhet Food

**Good Food. Fast Delivery.** A food ordering and delivery marketplace for Sylhet, Bangladesh.

One Next.js app and one PostgreSQL database serve four systems:

| System | Where | What it does |
|---|---|---|
| **Customer website** | `/` | Search and filters, restaurant menus with options and add-ons, cart (one restaurant per order), checkout with a map pin, Cash on Delivery and bKash, live tracking, reviews, account, support |
| **Restaurant dashboard** | `/restaurant-dashboard` | Live order board with sound alert, accept/reject with prep time, menu management, pause orders, opening hours, restaurant coupons, sales/commission/settlement reports, reviews |
| **Rider console** | `/rider/dashboard` (web) + `/api/rider/*` | Online/offline, timed delivery offers, accept/decline, navigation links, GPS updates, pickup → delivery with a customer OTP, earnings and cash balance. These APIs are the backend for the planned Expo rider app |
| **Super admin** | `/admin` | KPIs; restaurant and rider approval with private document review; customers; orders (manual or auto rider assignment, cancel); finance (ledger, balances, settlements, refunds, bKash reconciliation); promo codes; featured and sponsored placements; delivery zones; settings; support tickets; review moderation; audit log |

## Tech stack

- **Next.js 14** (App Router, Route Handlers) · React 18 · TypeScript · Tailwind CSS
- **PostgreSQL + Prisma** with Decimal(12,2) money columns. Business logic works in integer poisha.
- **Auth**: phone OTP (HMAC-hashed, 5-minute expiry, attempt limits), a 15-minute JWT access token, and a rotating refresh token stored hashed in the database. Everything is in httpOnly cookies, with role-based access control.
- **Maps**: Leaflet + OpenStreetMap (no API key or per-call billing).
- **Real-time**: Server-Sent Events for order tracking and polling for dashboards. No extra infrastructure needed.
- **Payments**: bKash Tokenized Checkout. The server runs create, execute and status-verify itself, and secrets stay on the server.

## Quick start (local)

```bash
cp .env.example .env            # set DATABASE_URL; keep OTP_DEV_MODE=true for local
npm install
npx prisma db push              # create tables (or `npm run db:migrate` to create migrations)
npm run db:seed                 # categories + clearly labelled DEMO restaurants, zone, rider, admin
npm run dev                     # http://localhost:3000
npm test                        # business-logic unit tests
npm run typecheck
```

With `OTP_DEV_MODE=true`, the login code appears on screen instead of being sent by SMS. The seed creates these demo logins:

| Role | Phone |
|---|---|
| Super admin | `01300000099` (or your `ADMIN_PHONE`) |
| Demo restaurant owners | `01300000001` … `01300000005` |
| Demo rider (approved) | `01300000050` |

Demo restaurants are labelled **DEMO DATA** across the site, and their names end in "(Demo)". SMS is never sent to the `0130000000xx` demo numbers.

### Try the full flow
1. Log in as a customer with any valid BD number. Pick an area, add a **Chicken Burger (Large + Extra Cheese)** from *Burger Lab*, and check out with Cash on Delivery.
2. In another browser, log in as `01300000002` (Burger Lab owner). Go to **Accept → Start preparing → Food ready**.
3. In a third browser, log in as the rider `01300000050` and **Go online** with location allowed. Accept the offer, then go to **Picked up → Start delivery**, and enter the 4-digit code from the customer's order page.
4. The order completes. The ledger posts commission, the restaurant share, rider pay and the cash held. See it in **Admin → Finance**.

## Deploy on Render

`render.yaml` is a Blueprint that sets up the web service, PostgreSQL in Singapore, and a private disk for identity documents.

1. Render → **New → Blueprint** → choose this repo.
2. Set `APP_URL`, `ADMIN_PHONE` and your SMS gateway variables. Nobody can log in until SMS is configured. For a **private staging demo only**, set `OTP_DEV_MODE=true` **and** `ALLOW_INSECURE_DEMO_LOGIN=true`, plus `SEED_DEMO=true`.
3. After the first deploy, open **Admin → Delivery zones** and **Settings** to enter your real fees, rider pay and commission. No prices are assumed.

## bKash

- `BKASH_MODE=disabled` hides bKash at checkout, so there are never fake payments.
- `BKASH_MODE=sandbox` uses your sandbox merchant credentials with `BKASH_BASE_URL=https://tokenized.sandbox.bka.sh/v1.2.0-beta`. Checkout shows a SANDBOX badge.
- `BKASH_MODE=live` uses the production credentials from your approved **merchant** account.

Flow: the order is created as `PAYMENT_PENDING`, the server calls bKash *create*, and the customer pays on the bKash page. bKash then sends the customer to `/api/payments/bkash/callback`. The server runs *execute* (and *status query* as a fallback), checks that the amount and trxID match, and only then marks the order `PAID` and notifies the restaurant. Refunds for cancelled paid orders go through the bKash refund API from Admin → Finance. Every API exchange is stored in `payment_transactions` for reconciliation.

## Business rules

- **One restaurant per order.** Adding from another restaurant asks before clearing the cart.
- **Server-side pricing only.** Item prices, options, add-ons, delivery fee (zone + distance), service charge and coupons are all recalculated on the server. The browser never decides discounts.
- **Duplicate protection.** Each checkout has an idempotency key with a unique DB constraint. Coupon usage is reserved atomically.
- **Order state machine** (`src/lib/core/orderStatus.ts`). Every transition is guarded by role and applied with `UPDATE … WHERE status = <expected>`, so a restaurant cannot accept an order the customer just cancelled.
- **Rider assignment.** Offers go one rider at a time with a timeout. Riders are ranked by availability, distance, GPS freshness, capacity and workload. Accepting uses conditional updates, so two riders can never win the same order. Admins can assign or unassign manually.
- **Delivery completion** needs the customer's order-specific 4-digit code.
- **Ledger**: platform commission on the food subtotal (rate set per restaurant), restaurant share, rider earnings, delivery margin, platform- or restaurant-funded discounts, gateway fees, COD cash held, refunds and settlements. Gross food sales are never counted as revenue.
- **Cancellation policy**: customers can cancel until the restaurant accepts. Paid orders that are cancelled or rejected go to `REFUND_PENDING`, and coupons are released.
- **Privacy**: NID and licence scans live in private storage outside `/public` and are streamed only to admins, with every view audit-logged. Only the last 4 NID digits are stored in the database. Rider GPS is shared only while a trip is active, and updates are limited to one every 10 seconds.
- **Reviews**: only for completed orders, one per order. Admins can hide reviews but not edit them.
- **Notifications**: in-app plus SMS. An SMS is marked `SENT` only when the provider confirms it.

## Project layout

```
prisma/schema.prisma      relational schema (users … audit_logs, system_settings)
prisma/seed.ts            categories + labelled demo data
src/lib/core/*            pure business logic (pricing, coupons, state machine, zones, assignment, commission, hours) — unit tested
src/lib/*                 auth, OTP, SMS, bKash, storage, rate limit, audit, notifications, settings
src/server/*              order engine, cart quote, catalog/search, role-filtered order view
src/app/api/*             REST API (auth, cart, orders, payments, restaurant, rider, admin)
src/app/*                 pages: customer site, restaurant dashboard, rider console, admin
tests/                    node:test unit tests
docs/LEGAL_READINESS.md   Bangladesh launch checklist
```

## Roadmap
- **Rider mobile app** (React Native + Expo) using the existing `/api/rider/*` endpoints, plus push notifications (Expo).
- Customer mobile app (Expo) that reuses the same APIs.
- Redis for rate limiting and real-time pub/sub once you run more than one server instance. S3/R2 for private documents.
- More payment providers (Nagad, cards) behind the same payment interface.
- Bengali translations for the rest of the UI (the English/Bengali switch and core strings are already in place).
