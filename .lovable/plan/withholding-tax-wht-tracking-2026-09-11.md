# Withholding Tax (WHT) tracking

Add WHT as a separate layer on top of the current GST and profit logic. Nothing about how GST is charged or how profit is calculated changes.

## How it will work

When you record a payment against an invoice, you can also enter the WHT the customer deducted (a rate like 5.5% or a direct amount). The invoice then shows:

- Invoice total (with GST) — unchanged
- WHT deducted
- Amount actually received in bank
- Remaining balance = total − received − WHT deducted (so the invoice closes correctly instead of showing a permanent small unpaid amount)

Example matching yours: total 3,300, WHT 5.5% = 181.50, received 3,118.50, GST 300, invoice closed with nothing outstanding. Profit stays based on sales excluding tax, exactly as today.

## New WHT report page

A new "Withholding Tax" section in the Accounting sidebar showing:

- Total WHT deducted overall
- WHT for the current month and current year, with a year/month picker
- Monthly breakdown table for the selected year
- Per-customer totals
- Per-invoice list with date, invoice number, customer, invoice total, WHT rate, WHT amount, amount received
- Export the list to CSV

WHT deducted also appears as a column on the Invoices list and on the Payments Received page, and per-customer WHT shows in the customer ledger.

## Technical notes

- Migration (additive only, no existing column touched):
  - `invoices`: `wht_rate numeric not null default 0`, `wht_amount numeric not null default 0`
  - `payments`: `wht_rate numeric not null default 0`, `wht_amount numeric not null default 0`, `wht_certificate_no text not null default ''`
  - index on `payments(date)` for the monthly/yearly rollups
- Payment save updates the invoice: `wht_amount` accumulates, `balance = total − paid_amount − wht_amount`, status becomes `paid` when balance ≤ 0. GST fields (`tax_rate`, `tax_amount`) untouched.
- New route `src/routes/accounting.wht.tsx`, aggregating from `payments` joined to `invoices`; sidebar entry added in `accounting.tsx`.
- Dashboard gets one extra read-only WHT card; the existing Profit & Loss block is unchanged.
- Document print templates (invoice/quotation) are not modified.
