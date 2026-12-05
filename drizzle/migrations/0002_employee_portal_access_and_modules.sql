DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('owner', 'employee');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_app_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  );
$$;
REVOKE ALL ON FUNCTION public.has_app_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_app_role(uuid, public.app_role) TO authenticated, service_role;
CREATE POLICY "user_roles_read_self_or_owner" ON public.user_roles
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)));

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles_read_self_or_owner" ON public.profiles
  FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()) OR (SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)));

INSERT INTO public.user_roles (user_id, role)
VALUES ('f4791ed7-6702-47e0-924a-0d134127f142', 'owner'::public.app_role)
ON CONFLICT (user_id, role) DO NOTHING;
INSERT INTO public.profiles (id, username)
VALUES ('f4791ed7-6702-47e0-924a-0d134127f142', 'owner')
ON CONFLICT (id) DO NOTHING;

CREATE TABLE public.inventory_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL DEFAULT 'General',
  sku text NOT NULL DEFAULT '',
  quantity numeric NOT NULL DEFAULT 0,
  unit text NOT NULL DEFAULT 'each',
  supplier_id uuid REFERENCES public.suppliers(id) ON DELETE SET NULL,
  notes text NOT NULL DEFAULT '',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.inventory_items TO authenticated;
GRANT ALL ON public.inventory_items TO service_role;
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX inventory_items_name_lower_uidx ON public.inventory_items (lower(name));
CREATE INDEX inventory_items_supplier_id_idx ON public.inventory_items (supplier_id);
CREATE POLICY "inventory_items_staff_manage" ON public.inventory_items
  FOR ALL TO authenticated
  USING (
    (SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role))
    OR (SELECT public.has_app_role((SELECT auth.uid()), 'employee'::public.app_role))
  )
  WITH CHECK (
    (SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role))
    OR (SELECT public.has_app_role((SELECT auth.uid()), 'employee'::public.app_role))
  );

CREATE TABLE public.inventory_purchase_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES public.inventory_items(id) ON DELETE CASCADE,
  supplier_bill_id uuid REFERENCES public.supplier_bills(id) ON DELETE CASCADE,
  supplier_id uuid REFERENCES public.suppliers(id) ON DELETE SET NULL,
  line_number integer NOT NULL DEFAULT 0,
  purchase_date date NOT NULL DEFAULT CURRENT_DATE,
  quantity numeric NOT NULL CHECK (quantity > 0),
  unit_cost numeric NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  total_cost numeric GENERATED ALWAYS AS (round(quantity * unit_cost, 2)) STORED,
  description text NOT NULL DEFAULT '',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (supplier_bill_id, line_number)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.inventory_purchase_events TO authenticated;
GRANT ALL ON public.inventory_purchase_events TO service_role;
ALTER TABLE public.inventory_purchase_events ENABLE ROW LEVEL SECURITY;
CREATE INDEX inventory_purchase_events_item_id_idx ON public.inventory_purchase_events (item_id);
CREATE INDEX inventory_purchase_events_supplier_bill_id_idx ON public.inventory_purchase_events (supplier_bill_id);
CREATE POLICY "inventory_purchase_events_owner_read" ON public.inventory_purchase_events
  FOR SELECT TO authenticated
  USING ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)));
CREATE POLICY "inventory_purchase_events_staff_insert" ON public.inventory_purchase_events
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role))
    OR (SELECT public.has_app_role((SELECT auth.uid()), 'employee'::public.app_role))
  );
CREATE POLICY "inventory_purchase_events_owner_update" ON public.inventory_purchase_events
  FOR UPDATE TO authenticated
  USING ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)))
  WITH CHECK ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)));
CREATE POLICY "inventory_purchase_events_owner_delete" ON public.inventory_purchase_events
  FOR DELETE TO authenticated
  USING ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)));

CREATE TABLE public.cash_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date NOT NULL DEFAULT CURRENT_DATE,
  kind text NOT NULL CHECK (kind IN ('receipt', 'payment')),
  category text NOT NULL DEFAULT 'Other',
  description text NOT NULL DEFAULT '',
  amount numeric NOT NULL CHECK (amount >= 0),
  method text NOT NULL DEFAULT 'cash',
  reference_no text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  source_expense_id uuid UNIQUE REFERENCES public.expenses(id) ON DELETE CASCADE,
  source_supplier_payment_id uuid UNIQUE REFERENCES public.supplier_payments(id) ON DELETE CASCADE,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (source_expense_id IS NULL OR source_supplier_payment_id IS NULL)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cash_transactions TO authenticated;
GRANT ALL ON public.cash_transactions TO service_role;
ALTER TABLE public.cash_transactions ENABLE ROW LEVEL SECURITY;
CREATE INDEX cash_transactions_date_idx ON public.cash_transactions (date DESC);
CREATE POLICY "cash_transactions_staff_read" ON public.cash_transactions
  FOR SELECT TO authenticated
  USING (
    (SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role))
    OR (SELECT public.has_app_role((SELECT auth.uid()), 'employee'::public.app_role))
  );
CREATE POLICY "cash_transactions_staff_insert_manual" ON public.cash_transactions
  FOR INSERT TO authenticated
  WITH CHECK (
    source_expense_id IS NULL AND source_supplier_payment_id IS NULL
    AND ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role))
      OR (SELECT public.has_app_role((SELECT auth.uid()), 'employee'::public.app_role)))
  );
CREATE POLICY "cash_transactions_staff_update_manual" ON public.cash_transactions
  FOR UPDATE TO authenticated
  USING (
    source_expense_id IS NULL AND source_supplier_payment_id IS NULL
    AND ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role))
      OR (SELECT public.has_app_role((SELECT auth.uid()), 'employee'::public.app_role)))
  )
  WITH CHECK (
    source_expense_id IS NULL AND source_supplier_payment_id IS NULL
    AND ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role))
      OR (SELECT public.has_app_role((SELECT auth.uid()), 'employee'::public.app_role)))
  );
CREATE POLICY "cash_transactions_staff_delete_manual" ON public.cash_transactions
  FOR DELETE TO authenticated
  USING (
    source_expense_id IS NULL AND source_supplier_payment_id IS NULL
    AND ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role))
      OR (SELECT public.has_app_role((SELECT auth.uid()), 'employee'::public.app_role)))
  );

CREATE TABLE public.employee_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  action text NOT NULL,
  entity text NOT NULL,
  entity_id uuid,
  record_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.employee_activity TO authenticated;
GRANT ALL ON public.employee_activity TO service_role;
ALTER TABLE public.employee_activity ENABLE ROW LEVEL SECURITY;
CREATE INDEX employee_activity_created_at_idx ON public.employee_activity (created_at DESC);
CREATE POLICY "employee_activity_owner_read" ON public.employee_activity
  FOR SELECT TO authenticated
  USING ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)));

DROP POLICY IF EXISTS "settings_auth_all" ON public.accounting_settings;
CREATE POLICY "accounting_settings_owner_all" ON public.accounting_settings
  FOR ALL TO authenticated
  USING ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)))
  WITH CHECK ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)));

DROP POLICY IF EXISTS "customers_auth_all" ON public.customers;
CREATE POLICY "customers_owner_all" ON public.customers
  FOR ALL TO authenticated
  USING ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)))
  WITH CHECK ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)));

DROP POLICY IF EXISTS "expenses_auth_all" ON public.expenses;
CREATE POLICY "expenses_staff_all" ON public.expenses
  FOR ALL TO authenticated
  USING (
    (SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role))
    OR (SELECT public.has_app_role((SELECT auth.uid()), 'employee'::public.app_role))
  )
  WITH CHECK (
    (SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role))
    OR (SELECT public.has_app_role((SELECT auth.uid()), 'employee'::public.app_role))
  );

DROP POLICY IF EXISTS "invoice_items_auth_all" ON public.invoice_items;
CREATE POLICY "invoice_items_owner_all" ON public.invoice_items
  FOR ALL TO authenticated
  USING ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)))
  WITH CHECK ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)));

DROP POLICY IF EXISTS "invoices_auth_all" ON public.invoices;
CREATE POLICY "invoices_owner_all" ON public.invoices
  FOR ALL TO authenticated
  USING ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)))
  WITH CHECK ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)));

DROP POLICY IF EXISTS "leads_auth_all" ON public.leads;
CREATE POLICY "leads_owner_all" ON public.leads
  FOR ALL TO authenticated
  USING ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)))
  WITH CHECK ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)));

DROP POLICY IF EXISTS "payments_auth_all" ON public.payments;
CREATE POLICY "payments_owner_all" ON public.payments
  FOR ALL TO authenticated
  USING ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)))
  WITH CHECK ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)));

DROP POLICY IF EXISTS "categories_auth_write" ON public.product_categories;
DROP POLICY IF EXISTS "categories_public_read" ON public.product_categories;
CREATE POLICY "categories_public_read" ON public.product_categories
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "categories_owner_manage" ON public.product_categories
  FOR ALL TO authenticated
  USING ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)))
  WITH CHECK ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)));

DROP POLICY IF EXISTS "products_auth_write" ON public.products;
DROP POLICY IF EXISTS "products_public_read" ON public.products;
CREATE POLICY "products_public_read" ON public.products
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "products_owner_manage" ON public.products
  FOR ALL TO authenticated
  USING ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)))
  WITH CHECK ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)));

DROP POLICY IF EXISTS "purchase_orders_authenticated_all" ON public.purchase_orders;
CREATE POLICY "purchase_orders_owner_all" ON public.purchase_orders
  FOR ALL TO authenticated
  USING ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)))
  WITH CHECK ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)));

DROP POLICY IF EXISTS "quotation_items_auth_all" ON public.quotation_items;
CREATE POLICY "quotation_items_owner_all" ON public.quotation_items
  FOR ALL TO authenticated
  USING ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)))
  WITH CHECK ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)));

DROP POLICY IF EXISTS "quotations_auth_all" ON public.quotations;
CREATE POLICY "quotations_owner_all" ON public.quotations
  FOR ALL TO authenticated
  USING ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)))
  WITH CHECK ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)));

DROP POLICY IF EXISTS "services_auth_write" ON public.services;
DROP POLICY IF EXISTS "services_public_read" ON public.services;
CREATE POLICY "services_public_read" ON public.services
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "services_owner_manage" ON public.services
  FOR ALL TO authenticated
  USING ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)))
  WITH CHECK ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)));

DROP POLICY IF EXISTS "supplier_bills_auth_all" ON public.supplier_bills;
CREATE POLICY "supplier_bills_owner_all" ON public.supplier_bills
  FOR ALL TO authenticated
  USING ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)))
  WITH CHECK ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role)));

DROP POLICY IF EXISTS "supplier_payments_auth_all" ON public.supplier_payments;
CREATE POLICY "supplier_payments_staff_all" ON public.supplier_payments
  FOR ALL TO authenticated
  USING (
    (SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role))
    OR (SELECT public.has_app_role((SELECT auth.uid()), 'employee'::public.app_role))
  )
  WITH CHECK (
    (SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role))
    OR (SELECT public.has_app_role((SELECT auth.uid()), 'employee'::public.app_role))
  );

DROP POLICY IF EXISTS "suppliers_auth_all" ON public.suppliers;
CREATE POLICY "suppliers_staff_all" ON public.suppliers
  FOR ALL TO authenticated
  USING (
    (SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role))
    OR (SELECT public.has_app_role((SELECT auth.uid()), 'employee'::public.app_role))
  )
  WITH CHECK (
    (SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role))
    OR (SELECT public.has_app_role((SELECT auth.uid()), 'employee'::public.app_role))
  );

GRANT SELECT ON public.employee_activity TO authenticated;
CREATE OR REPLACE VIEW public.employee_supplier_bills AS
SELECT b.id, b.number, b.supplier_id, b.supplier_snapshot, b.date, b.credit_days,
       b.due_date, b.status, b.subtotal, b.tax_rate, b.tax_amount, b.total,
       b.paid_amount, b.balance, b.notes, b.created_at, b.updated_at
FROM public.supplier_bills AS b
WHERE (SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role))
   OR (SELECT public.has_app_role((SELECT auth.uid()), 'employee'::public.app_role));
GRANT SELECT ON public.employee_supplier_bills TO authenticated;

CREATE OR REPLACE FUNCTION public.employee_create_supplier_bill(p_bill jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_id uuid;
  v_date date;
  v_credit_days integer;
  v_rate numeric;
  v_items jsonb;
  v_subtotal numeric;
  v_tax numeric;
  v_total numeric;
  v_due_date date;
  v_number text;
  v_snapshot jsonb;
BEGIN
  IF NOT (
    public.has_app_role(auth.uid(), 'owner'::public.app_role)
    OR public.has_app_role(auth.uid(), 'employee'::public.app_role)
  ) THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;
  IF p_bill IS NULL OR jsonb_typeof(p_bill) <> 'object' THEN
    RAISE EXCEPTION 'Invalid supplier bill';
  END IF;
  v_number := nullif(btrim(p_bill->>'number'), '');
  IF v_number IS NULL THEN RAISE EXCEPTION 'Supplier bill number is required'; END IF;
  v_date := coalesce(nullif(p_bill->>'date', '')::date, CURRENT_DATE);
  v_credit_days := greatest(0, coalesce(nullif(p_bill->>'credit_days', '')::integer, 30));
  v_rate := greatest(0, coalesce(nullif(p_bill->>'tax_rate', '')::numeric, 0));
  v_items := coalesce(p_bill->'items', '[]'::jsonb);
  IF jsonb_typeof(v_items) <> 'array' THEN RAISE EXCEPTION 'Bill items must be a list'; END IF;
  SELECT coalesce(sum(
    greatest(0, coalesce(nullif(item->>'quantity', '')::numeric, 0))
    * greatest(0, coalesce(nullif(item->>'unit_price', '')::numeric, 0))
  ), 0)
  INTO v_subtotal
  FROM jsonb_array_elements(v_items) AS rows(item);
  v_subtotal := round(v_subtotal, 2);
  v_tax := round(v_subtotal * v_rate / 100, 2);
  v_total := v_subtotal + v_tax;
  v_due_date := v_date + v_credit_days;
  v_snapshot := coalesce(p_bill->'supplier_snapshot', '{}'::jsonb);
  INSERT INTO public.supplier_bills (
    number, supplier_id, supplier_snapshot, related_invoice_id, date, credit_days,
    due_date, status, subtotal, tax_rate, tax_amount, total, paid_amount, balance,
    notes, items
  ) VALUES (
    v_number, nullif(p_bill->>'supplier_id', '')::uuid, v_snapshot, NULL, v_date,
    v_credit_days, v_due_date, CASE WHEN v_total = 0 THEN 'paid' ELSE 'unpaid' END,
    v_subtotal, v_rate, v_tax, v_total, 0, v_total,
    coalesce(p_bill->>'notes', ''), v_items
  ) RETURNING id INTO v_id;
  RETURN jsonb_build_object(
    'id', v_id, 'number', v_number, 'supplier_id', nullif(p_bill->>'supplier_id', '')::uuid,
    'supplier_snapshot', v_snapshot, 'date', v_date, 'credit_days', v_credit_days,
    'due_date', v_due_date, 'status', CASE WHEN v_total = 0 THEN 'paid' ELSE 'unpaid' END,
    'subtotal', v_subtotal, 'tax_rate', v_rate, 'tax_amount', v_tax, 'total', v_total,
    'paid_amount', 0, 'balance', v_total, 'notes', coalesce(p_bill->>'notes', '')
  );
END;
$$;
REVOKE ALL ON FUNCTION public.employee_create_supplier_bill(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.employee_create_supplier_bill(jsonb) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.sync_inventory_purchase_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.inventory_items SET quantity = quantity + NEW.quantity, updated_at = now() WHERE id = NEW.item_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.inventory_items SET quantity = quantity - OLD.quantity, updated_at = now() WHERE id = OLD.item_id;
    RETURN OLD;
  ELSE
    IF OLD.item_id = NEW.item_id THEN
      UPDATE public.inventory_items SET quantity = quantity + NEW.quantity - OLD.quantity, updated_at = now() WHERE id = NEW.item_id;
    ELSE
      UPDATE public.inventory_items SET quantity = quantity - OLD.quantity, updated_at = now() WHERE id = OLD.item_id;
      UPDATE public.inventory_items SET quantity = quantity + NEW.quantity, updated_at = now() WHERE id = NEW.item_id;
    END IF;
    RETURN NEW;
  END IF;
END;
$$;
CREATE TRIGGER inventory_purchase_event_updates_stock
  AFTER INSERT OR UPDATE OR DELETE ON public.inventory_purchase_events
  FOR EACH ROW EXECUTE FUNCTION public.sync_inventory_purchase_event();

CREATE OR REPLACE FUNCTION public.sync_inventory_from_supplier_bill()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_line jsonb;
  v_name text;
  v_qty numeric;
  v_cost numeric;
  v_item_id uuid;
  v_index integer := 0;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    DELETE FROM public.inventory_purchase_events WHERE supplier_bill_id = OLD.id;
  END IF;
  FOR v_line IN SELECT value FROM jsonb_array_elements(coalesce(NEW.items, '[]'::jsonb)) AS lines(value) LOOP
    v_index := v_index + 1;
    v_name := btrim(coalesce(v_line->>'description', v_line->>'name', ''));
    v_qty := greatest(0, coalesce(nullif(v_line->>'quantity', '')::numeric, 0));
    v_cost := greatest(0, coalesce(nullif(v_line->>'unit_price', '')::numeric, 0));
    IF v_name <> '' AND v_qty > 0 THEN
      INSERT INTO public.inventory_items (name, category, quantity, unit, supplier_id, created_by)
      VALUES (v_name, coalesce(nullif(v_line->>'category', ''), 'General'), 0,
              coalesce(nullif(v_line->>'unit', ''), 'each'), NEW.supplier_id, auth.uid())
      ON CONFLICT (lower(name)) DO UPDATE
        SET supplier_id = coalesce(EXCLUDED.supplier_id, public.inventory_items.supplier_id),
            updated_at = now()
      RETURNING id INTO v_item_id;
      INSERT INTO public.inventory_purchase_events (
        item_id, supplier_bill_id, supplier_id, line_number, purchase_date,
        quantity, unit_cost, description, created_by
      ) VALUES (
        v_item_id, NEW.id, NEW.supplier_id, v_index, NEW.date,
        v_qty, v_cost, v_name, auth.uid()
      );
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;
CREATE TRIGGER supplier_bill_sync_inventory_insert
  AFTER INSERT ON public.supplier_bills
  FOR EACH ROW EXECUTE FUNCTION public.sync_inventory_from_supplier_bill();
CREATE TRIGGER supplier_bill_sync_inventory_update
  AFTER UPDATE OF items, supplier_id, date ON public.supplier_bills
  FOR EACH ROW EXECUTE FUNCTION public.sync_inventory_from_supplier_bill();

CREATE OR REPLACE FUNCTION public.sync_supplier_bill_after_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  DELETE FROM public.inventory_purchase_events WHERE supplier_bill_id = OLD.id;
  RETURN OLD;
END;
$$;
CREATE TRIGGER supplier_bill_sync_inventory_delete
  AFTER DELETE ON public.supplier_bills
  FOR EACH ROW EXECUTE FUNCTION public.sync_supplier_bill_after_delete();

CREATE OR REPLACE FUNCTION public.sync_supplier_bill_payment_totals()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_bill_id uuid;
BEGIN
  IF TG_OP <> 'INSERT' AND OLD.bill_id IS NOT NULL THEN
    UPDATE public.supplier_bills b
    SET paid_amount = coalesce((SELECT sum(p.amount) FROM public.supplier_payments p WHERE p.bill_id = OLD.bill_id), 0),
        balance = b.total - coalesce((SELECT sum(p.amount) FROM public.supplier_payments p WHERE p.bill_id = OLD.bill_id), 0),
        status = CASE
          WHEN b.total <= coalesce((SELECT sum(p.amount) FROM public.supplier_payments p WHERE p.bill_id = OLD.bill_id), 0) THEN 'paid'
          WHEN coalesce((SELECT sum(p.amount) FROM public.supplier_payments p WHERE p.bill_id = OLD.bill_id), 0) > 0 THEN 'partial'
          ELSE 'unpaid'
        END,
        updated_at = now()
    WHERE b.id = OLD.bill_id;
  END IF;
  IF TG_OP <> 'DELETE' AND NEW.bill_id IS NOT NULL AND (TG_OP <> 'UPDATE' OR NEW.bill_id IS DISTINCT FROM OLD.bill_id) THEN
    UPDATE public.supplier_bills b
    SET paid_amount = coalesce((SELECT sum(p.amount) FROM public.supplier_payments p WHERE p.bill_id = NEW.bill_id), 0),
        balance = b.total - coalesce((SELECT sum(p.amount) FROM public.supplier_payments p WHERE p.bill_id = NEW.bill_id), 0),
        status = CASE
          WHEN b.total <= coalesce((SELECT sum(p.amount) FROM public.supplier_payments p WHERE p.bill_id = NEW.bill_id), 0) THEN 'paid'
          WHEN coalesce((SELECT sum(p.amount) FROM public.supplier_payments p WHERE p.bill_id = NEW.bill_id), 0) > 0 THEN 'partial'
          ELSE 'unpaid'
        END,
        updated_at = now()
    WHERE b.id = NEW.bill_id;
  ELSIF TG_OP = 'INSERT' AND NEW.bill_id IS NOT NULL THEN
    UPDATE public.supplier_bills b
    SET paid_amount = coalesce((SELECT sum(p.amount) FROM public.supplier_payments p WHERE p.bill_id = NEW.bill_id), 0),
        balance = b.total - coalesce((SELECT sum(p.amount) FROM public.supplier_payments p WHERE p.bill_id = NEW.bill_id), 0),
        status = CASE
          WHEN b.total <= coalesce((SELECT sum(p.amount) FROM public.supplier_payments p WHERE p.bill_id = NEW.bill_id), 0) THEN 'paid'
          WHEN coalesce((SELECT sum(p.amount) FROM public.supplier_payments p WHERE p.bill_id = NEW.bill_id), 0) > 0 THEN 'partial'
          ELSE 'unpaid'
        END,
        updated_at = now()
    WHERE b.id = NEW.bill_id;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER supplier_payment_updates_bill_balance
  AFTER INSERT OR UPDATE OR DELETE ON public.supplier_payments
  FOR EACH ROW EXECUTE FUNCTION public.sync_supplier_bill_payment_totals();

CREATE OR REPLACE FUNCTION public.sync_cash_from_expense()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    DELETE FROM public.cash_transactions WHERE source_expense_id = OLD.id;
  END IF;
  IF TG_OP <> 'DELETE' AND lower(btrim(NEW.method)) = 'cash' THEN
    INSERT INTO public.cash_transactions (date, kind, category, description, amount, method, reference_no, notes, source_expense_id, created_by)
    VALUES (NEW.date, 'payment', NEW.category, coalesce(nullif(NEW.description, ''), NEW.vendor, 'Expense'),
            NEW.amount + NEW.tax_amount, 'cash', NEW.reference_no, NEW.notes, NEW.id, auth.uid())
    ON CONFLICT (source_expense_id) DO UPDATE
      SET date = EXCLUDED.date, category = EXCLUDED.category, description = EXCLUDED.description,
          amount = EXCLUDED.amount, reference_no = EXCLUDED.reference_no, notes = EXCLUDED.notes;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER expense_sync_cash_transaction
  AFTER INSERT OR UPDATE OR DELETE ON public.expenses
  FOR EACH ROW EXECUTE FUNCTION public.sync_cash_from_expense();

CREATE OR REPLACE FUNCTION public.sync_cash_from_supplier_payment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_description text;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    DELETE FROM public.cash_transactions WHERE source_supplier_payment_id = OLD.id;
  END IF;
  IF TG_OP <> 'DELETE' AND lower(btrim(NEW.method)) IN ('cash', 'cash payment') THEN
    SELECT coalesce(nullif(bill.supplier_snapshot->>'company', ''), nullif(bill.supplier_snapshot->>'name', ''), 'Supplier payment')
    INTO v_description FROM public.supplier_bills bill WHERE bill.id = NEW.bill_id;
    INSERT INTO public.cash_transactions (date, kind, category, description, amount, method, reference_no, notes, source_supplier_payment_id, created_by)
    VALUES (NEW.date, 'payment', 'Supplier payment', coalesce(v_description, 'Supplier payment'),
            NEW.amount, 'cash', NEW.reference_no, NEW.notes, NEW.id, auth.uid())
    ON CONFLICT (source_supplier_payment_id) DO UPDATE
      SET date = EXCLUDED.date, description = EXCLUDED.description, amount = EXCLUDED.amount,
          reference_no = EXCLUDED.reference_no, notes = EXCLUDED.notes;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER supplier_payment_sync_cash_transaction
  AFTER INSERT OR UPDATE OR DELETE ON public.supplier_payments
  FOR EACH ROW EXECUTE FUNCTION public.sync_cash_from_supplier_payment();

INSERT INTO public.cash_transactions (date, kind, category, description, amount, method, reference_no, notes, source_expense_id)
SELECT date, 'payment', category, coalesce(nullif(description, ''), vendor, 'Expense'), amount + tax_amount,
       'cash', reference_no, notes, id
FROM public.expenses
WHERE lower(btrim(method)) = 'cash'
ON CONFLICT (source_expense_id) DO NOTHING;
INSERT INTO public.cash_transactions (date, kind, category, description, amount, method, reference_no, notes, source_supplier_payment_id)
SELECT p.date, 'payment', 'Supplier payment',
       coalesce(nullif(b.supplier_snapshot->>'company', ''), nullif(b.supplier_snapshot->>'name', ''), 'Supplier payment'),
       p.amount, 'cash', p.reference_no, p.notes, p.id
FROM public.supplier_payments p
LEFT JOIN public.supplier_bills b ON b.id = p.bill_id
WHERE lower(btrim(p.method)) IN ('cash', 'cash payment')
ON CONFLICT (source_supplier_payment_id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.write_employee_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_data jsonb;
  v_id uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_data := to_jsonb(OLD);
  ELSE
    v_data := to_jsonb(NEW);
  END IF;
  v_id := nullif(v_data->>'id', '')::uuid;
  INSERT INTO public.employee_activity (actor_id, action, entity, entity_id, record_data)
  VALUES (auth.uid(), lower(TG_OP), TG_TABLE_NAME, v_id, v_data);
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER audit_supplier_changes AFTER INSERT OR UPDATE OR DELETE ON public.suppliers FOR EACH ROW EXECUTE FUNCTION public.write_employee_activity();
CREATE TRIGGER audit_supplier_bill_changes AFTER INSERT OR UPDATE OR DELETE ON public.supplier_bills FOR EACH ROW EXECUTE FUNCTION public.write_employee_activity();
CREATE TRIGGER audit_supplier_payment_changes AFTER INSERT OR UPDATE OR DELETE ON public.supplier_payments FOR EACH ROW EXECUTE FUNCTION public.write_employee_activity();
CREATE TRIGGER audit_expense_changes AFTER INSERT OR UPDATE OR DELETE ON public.expenses FOR EACH ROW EXECUTE FUNCTION public.write_employee_activity();
CREATE TRIGGER audit_cash_changes AFTER INSERT OR UPDATE OR DELETE ON public.cash_transactions FOR EACH ROW EXECUTE FUNCTION public.write_employee_activity();
CREATE TRIGGER audit_inventory_changes AFTER INSERT OR UPDATE OR DELETE ON public.inventory_items FOR EACH ROW EXECUTE FUNCTION public.write_employee_activity();
CREATE TRIGGER audit_inventory_purchase_changes AFTER INSERT OR UPDATE OR DELETE ON public.inventory_purchase_events FOR EACH ROW EXECUTE FUNCTION public.write_employee_activity();

CREATE POLICY "employee_files_staff_manage" ON storage.objects
  FOR ALL TO authenticated
  USING (
    bucket_id = 'employee-files'
    AND ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role))
      OR (SELECT public.has_app_role((SELECT auth.uid()), 'employee'::public.app_role)))
  )
  WITH CHECK (
    bucket_id = 'employee-files'
    AND ((SELECT public.has_app_role((SELECT auth.uid()), 'owner'::public.app_role))
      OR (SELECT public.has_app_role((SELECT auth.uid()), 'employee'::public.app_role)))
  );