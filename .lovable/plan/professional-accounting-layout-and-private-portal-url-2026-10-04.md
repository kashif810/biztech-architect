# Professional accounting layout and private portal URL

## Scope
- Prevent large PKR/USD values from overflowing dashboard cards, report summaries, and recent-item rows; keep figures readable at desktop and narrow widths.
- Make generated invoice/quotation PDFs request a fit-page opening view, so supported PDF viewers open the full A4 page instead of a close crop. The receiving app ultimately controls zoom, so the document itself will remain properly sized even where this preference is ignored.
- Replace the public-facing staff paths:
  - `/admin` → `/grand-dada-minda`
  - `/accounting` and all children → `/grand-dada-minda/accounting` and matching children
- Update staff login defaults, internal navigation, redirects, route protection, and “Back to Admin” links to use only the new URLs.
- Remove the old route files rather than redirecting them, so `/admin` and `/accounting` no longer expose the portals.

## Verification
- Confirm old URLs return not found and the new admin/accounting URLs require sign-in.
- Confirm the dashboard handles long values without clipping or crossing card boundaries.
- Generate a PDF and inspect its page dimensions and initial-view preference.
- Check the current app build and the key desktop/mobile screens.

## Technical details
- Rename TanStack route files and update every `createFileRoute`, `Link`, and navigation target; generated route definitions remain untouched.
- Add responsive minimum widths, wrapping, and tabular-number styling to accounting summaries.
- Set the PDF catalog open action to `Fit` using jsPDF’s viewer preferences when supported.
