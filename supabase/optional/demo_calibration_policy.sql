-- =============================================================================
-- OPTIONAL — MVP demo mode only.
-- Lets anonymous visitors save `products.ar_config` from the AR Studio
-- calibration drawer (pair with VITE_ENABLE_ADMIN_CALIBRATION=true).
-- Only the ar_config column becomes writable. Never run this in production.
-- =============================================================================

-- Supabase grants table-wide privileges to `anon` by default; narrow UPDATE to one column.
revoke update on public.products from anon;
grant update (ar_config) on public.products to anon;

create policy "products_demo_calibration_update" on public.products
  for update to anon
  using (is_active = true)
  with check (is_active = true);

-- To revert:
-- drop policy "products_demo_calibration_update" on public.products;
-- revoke update (ar_config) on public.products from anon;
