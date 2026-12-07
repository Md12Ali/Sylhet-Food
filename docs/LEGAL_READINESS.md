# Legal & business readiness checklist — Bangladesh

> This is a **checklist of things to investigate with a Bangladeshi lawyer and accountant before commercial launch**.
> It is not legal advice, and nothing in the software claims that a restaurant or rider is legally verified —
> the admin "Approve" action only records that *your team* reviewed the uploaded documents.

## A. Obligations of the platform (your company)

| # | Item | Notes / who to ask | Status |
|---|------|--------------------|--------|
| 1 | Company registration | Sole proprietorship, partnership or private limited company (RJSC for companies). Affects liability and bank/bKash merchant onboarding. | ☐ |
| 2 | Trade licence | From Sylhet City Corporation for the business address. Confirm the right business category for an online marketplace / delivery service. | ☐ |
| 3 | TIN / e-TIN | National Board of Revenue (NBR). Needed for bank accounts, merchant onboarding and tax returns. | ☐ |
| 4 | VAT registration (BIN) & tax treatment | Confirm VAT on commission, delivery fees and service charges; whether VAT applies to the food sale (restaurant) vs the platform fee. Configure `serviceChargeRate` and invoices accordingly. | ☐ |
| 5 | Digital commerce rules | Check current e-commerce / digital commerce guidelines (delivery timelines, refund timelines, advance payment handling, display of prices and seller info). | ☐ |
| 6 | Consumer protection | Consumer Rights Protection Act — clear pricing, no misleading offers, complaint handling. The refund & cancellation page is a draft. | ☐ |
| 7 | bKash merchant account | Apply for a **merchant** account and Tokenized Checkout API credentials with your company documents. Do **not** use a personal bKash number for payments. Record the agreed MDR in Admin → Settings. | ☐ |
| 8 | Bank account & settlement process | Business bank account; written settlement schedule for restaurants and riders (the system records settlements with references). | ☐ |
| 9 | Data protection & privacy | Confirm the current status/requirements of Bangladesh personal data protection law, the Digital Security / Cyber Security framework and any data-localisation rules for identity documents. Review the privacy policy draft. | ☐ |
| 10 | Terms & conditions / partner agreements | Customer terms, restaurant partner agreement (commission, settlements, food safety responsibility, liability) and rider agreement. | ☐ |
| 11 | Insurance | Public liability; consider accident cover for riders. | ☐ |
| 12 | SMS sender ID registration | With your SMS gateway / BTRC requirements for transactional SMS. | ☐ |

## B. Obligations of restaurant partners (verify during onboarding)

| # | Item | How the platform handles it |
|---|------|-----------------------------|
| 1 | Valid trade licence | Number + scan collected; restaurant stays unpublished until reviewed. |
| 2 | Food safety registration/licence | Bangladesh Food Safety Authority (BFSA) requirements — confirm which apply to each restaurant type. Optional upload field exists. |
| 3 | TIN / BIN where applicable | Collected (optional field). |
| 4 | Accurate menu prices & allergen/ingredient info | Restaurants manage their own menus; admins can suspend. |
| 5 | Own delivery staff (if `RESTAURANT` delivery mode) | Restaurant is responsible for its riders' documents and conduct. |

## C. Delivery riders

| # | Item | Notes |
|---|------|-------|
| 1 | Employment vs independent contractor | Decide and document. Affects pay, working hours, insurance and tax. |
| 2 | Driving licence & vehicle registration (BRTA) | Collected for motorbike/scooter riders. |
| 3 | Identity verification (NID) | Scans in private storage; only last 4 digits in the database; every admin view is audit-logged. Define a retention period and deletion process. |
| 4 | Cash-on-delivery handling | Cash held by riders shows as a negative balance until deposited and settled. Write a cash-deposit policy. |
| 5 | Location tracking consent | Consent recorded at application; GPS only shared while online/active. |

## D. Before going live — technical
- [ ] Remove demo data (`SEED_DEMO=false`, delete restaurants with `isDemo = true`).
- [ ] Configure SMS gateway; ensure `OTP_DEV_MODE` and `ALLOW_INSECURE_DEMO_LOGIN` are `false`.
- [ ] Set real delivery zones and fees, rider pay, commission and service charge in Admin.
- [ ] bKash: test the sandbox end-to-end (success, failure, cancel, refund), then switch `BKASH_MODE=live`.
- [ ] Set up automated PostgreSQL backups and error monitoring.
- [ ] Have the terms, privacy and refund pages reviewed by a lawyer.
