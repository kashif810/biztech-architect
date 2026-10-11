CREATE SEQUENCE public.purchase_order_number_seq START 1;
GRANT USAGE, SELECT ON SEQUENCE public.purchase_order_number_seq TO authenticated, service_role;
CREATE TABLE public.purchase_orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 number text NOT NULL UNIQUE DEFAULT ('PO-' || lpad(nextval('public.purchase_order_number_seq')::text, 6, '0')),
 supplier_id uuid REFERENCES public.suppliers(id) ON DELETE SET NULL,
 supplier_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
 related_invoice_id uuid REFERENCES public.invoices(id) ON DELETE SET NULL,
 date date NOT NULL DEFAULT CURRENT_DATE,
 expected_delivery date,
 delivery_address text NOT NULL DEFAULT '',
 status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','issued','received','cancelled')),
 currency text NOT NULL DEFAULT 'PKR' CHECK (currency IN ('PKR','USD')),
 items jsonb NOT NULL DEFAULT '[]'::jsonb,
 subtotal numeric NOT NULL DEFAULT 0,
 tax_rate numeric NOT NULL DEFAULT 0,
 tax_amount numeric NOT NULL DEFAULT 0,
 total numeric NOT NULL DEFAULT 0,
 terms text NOT NULL DEFAULT '',
 notes text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.purchase_orders TO authenticated;
GRANT ALL ON public.purchase_orders TO service_role;
ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY purchase_orders_authenticated_all ON public.purchase_orders FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE TRIGGER purchase_orders_touch_updated BEFORE UPDATE ON public.purchase_orders FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE INDEX purchase_orders_supplier_date_idx ON public.purchase_orders(supplier_id, date);