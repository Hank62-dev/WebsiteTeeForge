-- =============================================================================
-- TeeForge AR Commerce — initial schema
-- Tables, RLS policies, storage buckets and a guest checkout RPC.
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- Catalog
-- -----------------------------------------------------------------------------
create table if not exists public.categories (
  id               uuid primary key default gen_random_uuid(),
  slug             text unique not null,
  name             text not null,
  ar_tracking_mode text not null check (ar_tracking_mode in ('pose_upper_body', 'face_matrix')),
  sort_order       integer default 0,
  created_at       timestamptz default now()
);

create table if not exists public.products (
  id            uuid primary key default gen_random_uuid(),
  category_id   uuid not null references public.categories (id) on delete restrict,
  name          text not null,
  slug          text unique not null,
  description   text,
  base_price    numeric(10, 2) not null check (base_price >= 0),
  -- Either an absolute URL or a Supabase Storage path "<bucket>/<object path>".
  thumbnail_url text not null,
  model_glb_url text not null,
  ar_config     jsonb not null default
    '{"positionOffset":[0,0,0],"rotationOffset":[0,0,0],"scaleMultiplier":1.0,"anchorLandmark":"default"}'::jsonb,
  is_featured   boolean default false,
  is_active     boolean default true,
  created_at    timestamptz default now()
);

create index if not exists products_category_id_idx on public.products (category_id);
create index if not exists products_is_active_idx on public.products (is_active);

create table if not exists public.product_variants (
  id             uuid primary key default gen_random_uuid(),
  product_id     uuid not null references public.products (id) on delete cascade,
  color_name     text not null,
  color_hex      text not null check (color_hex ~* '^#[0-9a-f]{6}$'),
  size           text not null check (size in ('S', 'M', 'L', 'XL', 'ONE_SIZE')),
  stock_quantity integer not null default 0 check (stock_quantity >= 0)
);

create index if not exists product_variants_product_id_idx on public.product_variants (product_id);

-- -----------------------------------------------------------------------------
-- Orders
-- -----------------------------------------------------------------------------
create table if not exists public.orders (
  id               uuid primary key default gen_random_uuid(),
  customer_name    text not null,
  customer_email   text not null,
  customer_phone   text not null,
  shipping_address text not null,
  total_amount     numeric(10, 2) not null check (total_amount >= 0),
  status           text not null default 'pending'
                   check (status in ('pending', 'paid', 'shipped', 'delivered', 'cancelled')),
  created_at       timestamptz not null default now()
);

create table if not exists public.order_items (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references public.orders (id) on delete cascade,
  product_id uuid not null references public.products (id),
  variant_id uuid not null references public.product_variants (id),
  quantity   integer not null check (quantity > 0),
  unit_price numeric(10, 2) not null check (unit_price >= 0)
);

create index if not exists order_items_order_id_idx on public.order_items (order_id);

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------
-- Admins are authenticated users whose JWT app_metadata carries role = 'admin'.
create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.categories       enable row level security;
alter table public.products         enable row level security;
alter table public.product_variants enable row level security;
alter table public.orders           enable row level security;
alter table public.order_items      enable row level security;

-- Public catalog reads
create policy "categories_public_read" on public.categories
  for select using (true);

create policy "products_public_read_active" on public.products
  for select using (is_active = true or public.is_admin());

create policy "product_variants_public_read" on public.product_variants
  for select using (true);

-- Guest checkout inserts
create policy "orders_public_insert" on public.orders
  for insert to anon, authenticated with check (status = 'pending');

create policy "order_items_public_insert" on public.order_items
  for insert to anon, authenticated with check (true);

-- Admin-only catalog mutations
create policy "categories_admin_write" on public.categories
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "products_admin_write" on public.products
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "product_variants_admin_write" on public.product_variants
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "orders_admin_read" on public.orders
  for select to authenticated using (public.is_admin());

create policy "order_items_admin_read" on public.order_items
  for select to authenticated using (public.is_admin());

-- -----------------------------------------------------------------------------
-- Guest checkout RPC
-- Prices and totals are computed server-side from the catalog so the client can
-- never tamper with them; stock is decremented atomically.
-- p_items: [{ "variant_id": uuid, "quantity": int }, ...]
-- -----------------------------------------------------------------------------
create or replace function public.place_order(
  p_customer_name    text,
  p_customer_email   text,
  p_customer_phone   text,
  p_shipping_address text,
  p_items            jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_id uuid;
  v_total    numeric(10, 2) := 0;
  v_item     jsonb;
  v_variant  record;
  v_qty      integer;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Order must contain at least one item';
  end if;

  insert into orders (customer_name, customer_email, customer_phone, shipping_address, total_amount)
  values (p_customer_name, p_customer_email, p_customer_phone, p_shipping_address, 0)
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::integer;
    if v_qty is null or v_qty <= 0 then
      raise exception 'Invalid quantity';
    end if;

    select pv.id, pv.product_id, pv.stock_quantity, p.base_price, p.name, pv.color_name, pv.size
      into v_variant
      from product_variants pv
      join products p on p.id = pv.product_id
     where pv.id = (v_item ->> 'variant_id')::uuid
       and p.is_active = true
     for update of pv;

    if not found then
      raise exception 'Variant % is not available', v_item ->> 'variant_id';
    end if;

    if v_variant.stock_quantity < v_qty then
      raise exception 'Insufficient stock for % (% / %)', v_variant.name, v_variant.color_name, v_variant.size;
    end if;

    update product_variants set stock_quantity = stock_quantity - v_qty where id = v_variant.id;

    insert into order_items (order_id, product_id, variant_id, quantity, unit_price)
    values (v_order_id, v_variant.product_id, v_variant.id, v_qty, v_variant.base_price);

    v_total := v_total + v_variant.base_price * v_qty;
  end loop;

  update orders set total_amount = v_total where id = v_order_id;
  return v_order_id;
end;
$$;

revoke all on function public.place_order(text, text, text, text, jsonb) from public;
grant execute on function public.place_order(text, text, text, text, jsonb) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Storage buckets
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('product-thumbnails', 'product-thumbnails', true, 5242880,
     array['image/png', 'image/jpeg', 'image/webp', 'image/avif']),
  ('ar-models', 'ar-models', true, 2097152,
     array['model/gltf-binary', 'application/octet-stream'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "ar_assets_public_read" on storage.objects
  for select using (bucket_id in ('product-thumbnails', 'ar-models'));

create policy "ar_assets_admin_write" on storage.objects
  for all to authenticated
  using (bucket_id in ('product-thumbnails', 'ar-models') and public.is_admin())
  with check (bucket_id in ('product-thumbnails', 'ar-models') and public.is_admin());
