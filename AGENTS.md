<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep staff catalog and accounting pages nested under one authenticated private portal path, so access control is centralized and old public route names stay unavailable.
- Build quotation tax summary rows from effective per-item rates using the pure quotation-tax helper, so line-level taxes remain visible when the document default is zero.
- Generate downloadable and shared accounting PDFs through the shared vector-text renderer, not screenshots of browser markup, to preserve sharp text and deterministic A4 pagination.
- Store supplier purchase orders independently of bills and payments, with supplier snapshots and an optional customer invoice link, so ordering does not alter profit, taxes, or cash reporting.
- Enforce owner and employee permissions with a separate role table and database checks, so private accounting access never depends on browser state.
- Serve employee supplier bills through a redacted view and role-checked creation function, because stored bill lines contain purchase costs.
- Store inventory purchase costs separately from employee-visible stock counts and synchronize bill quantities with database triggers, so costs stay private and profit calculations stay unchanged.
- Link cash-paid expenses and supplier payments to cash transactions with database triggers, so balances stay synchronized without double entry.
