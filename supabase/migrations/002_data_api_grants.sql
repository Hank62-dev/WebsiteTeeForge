-- =============================================================================
-- Explicit Data API privileges.
-- Newer Supabase projects no longer auto-grant table privileges to the `anon` /
-- `authenticated` roles, so PostgREST answers "permission denied for table ...".
-- GRANTs decide which operations a role may attempt at all; RLS policies (001)
-- still decide which rows. Safe to re-run.
-- =============================================================================

grant usage on schema public to anon, authenticated;

-- Public catalog: read-only for everyone.
grant select on public.categories, public.products, public.product_variants to anon, authenticated;

-- Guest checkout. Normal checkout goes through place_order(); these match the
-- insert policies in 001 for direct inserts.
grant insert on public.orders, public.order_items to anon, authenticated;

-- Signed-in users: RLS restricts every write (and order reads) to admins.
grant insert, update, delete on public.categories, public.products, public.product_variants to authenticated;
grant select, update, delete on public.orders, public.order_items to authenticated;

-- Functions used by the client and by RLS policies.
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.place_order(text, text, text, text, jsonb) to anon, authenticated;
