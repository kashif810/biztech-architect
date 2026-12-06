DROP POLICY IF EXISTS "leads_public_insert" ON public.leads;
CREATE POLICY "leads_public_insert" ON public.leads
  FOR INSERT TO anon
  WITH CHECK (true);
GRANT USAGE ON TYPE public.app_role TO authenticated, service_role;