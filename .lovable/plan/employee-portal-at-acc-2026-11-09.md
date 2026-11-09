# Employee portal at `/Acc`

## Build
- Add username-only employee sign-in and a protected workspace at `/Acc` with Suppliers, Supplier Bills, Expenses, Cash in Hand, and Inventory / Stock.
- Reuse the existing suppliers, supplier bills/payments, and expenses so employee entries appear in the owner’s current accounting records. Add shared cash, stock, document, and activity records where no suitable record exists.
- Add employee file attachments, CSV/Excel import previews with validation, and PDF/Excel/CSV exports for permitted modules.
- Add an owner-only employee access and activity page; create the employee account through an owner-authorized action without putting the password in source code.

## Security
- Add separate owner/employee roles and profiles, seed the existing owner role, and enforce the module allowlist through database row policies and protected server functions.
- Keep customer/sales documents, reports, settings, and catalog editing owner-only. Keep public catalog prices public as previously requested, but do not show selling prices inside the employee workspace.
- Keep supplier bill balances visible for the employee workflow while masking item-level unit costs in employee bill views; keep inventory purchase costs owner-only.
- Preserve the current owner accounting calculations and existing records; do not alter profit or tax formulas.

## Technical details
- Use a private file bucket with role-checked access, an audit log, and database triggers for cash and stock synchronization from supplier bills, supplier payments, and cash expenses.
- Keep `/admin` and `/accounting` unavailable; employee access is `/Acc` and owner access stays under `/grand-dada-minda`.
- Add focused tests for username normalization and permission boundaries, then verify owner and employee flows against the running preview.