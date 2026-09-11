ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS wht_rate numeric NOT NULL DEFAULT 0;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS wht_amount numeric NOT NULL DEFAULT 0;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS wht_rate numeric NOT NULL DEFAULT 0;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS wht_amount numeric NOT NULL DEFAULT 0;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS wht_certificate_no text NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS payments_date_idx ON public.payments (date);