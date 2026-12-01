-- =============================================================================
-- TeeForge AR Commerce — seed catalog
--
-- `thumbnail_url` / `model_glb_url` accept either an absolute URL or a Supabase
-- Storage path "<bucket>/<object path>" (resolved on the client with
-- storage.getPublicUrl). Generated placeholder models live in
-- supabase/storage/ar-models and are uploaded with `pnpm models:upload`.
--
-- ar_config:
--   positionOffset  [x, y, z]  — fraction of the item's fitted width
--   rotationOffset  [x, y, z]  — degrees
--   scaleMultiplier            — multiplies the anchor's default fit width
--   anchorLandmark             — default | nose_bridge | forehead | head_top | shoulders
--   colorTargetMeshes          — (optional) mesh names recoloured by variants;
--                                omit = every mesh, [] = none
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Categories
-- -----------------------------------------------------------------------------
insert into public.categories (slug, name, ar_tracking_mode, sort_order) values
  -- Tops default to the on-device 3D garment rig. Once the decart-token Edge
  -- Function is deployed, switch to generative AI try-on (fabric drapes on the body):
  --   update public.categories set ar_tracking_mode = 'ai_vton' where slug = 'top';
  ('top',     'Tops',    'pose_upper_body', 1),
  ('glasses', 'Glasses', 'face_matrix',     2),
  ('hat',     'Hats',    'face_matrix',     3)
on conflict (slug) do update
  set name = excluded.name,
      ar_tracking_mode = excluded.ar_tracking_mode,
      sort_order = excluded.sort_order;

-- -----------------------------------------------------------------------------
-- Products
-- -----------------------------------------------------------------------------
insert into public.products
  (category_id, name, slug, description, base_price, thumbnail_url, model_glb_url, ar_config, is_featured)
select c.id, p.name, p.slug, p.description, p.base_price, p.thumbnail_url, p.model_glb_url, p.ar_config::jsonb, p.is_featured
from (values
  -- Tops ---------------------------------------------------------------------
  ('top', 'Classic Essential Tee', 'classic-essential-tee',
   'Our signature 240gsm heavyweight cotton tee. Structured shoulders, a clean crew neck and a fit that holds its shape wash after wash.',
   29.99,
   'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&q=80&w=800',
   'ar-models/tops/basic-tee.glb?v=2',
   '{"positionOffset":[0,-0.06,0],"rotationOffset":[0,0,0],"scaleMultiplier":1.45,"anchorLandmark":"shoulders","colorTargetMeshes":["Fabric"]}',
   true),
  ('top', 'Oversized Streetwear Tee', 'oversized-streetwear-tee',
   'Dropped shoulders, boxy relaxed fit and a ribbed collar. Garment-washed for a broken-in hand feel.',
   34.99,
   'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&q=80&w=800',
   'ar-models/tops/basic-tee.glb?v=2',
   '{"positionOffset":[0,-0.06,0],"rotationOffset":[0,0,0],"scaleMultiplier":1.57,"anchorLandmark":"shoulders","colorTargetMeshes":["Fabric"]}',
   true),
  ('top', 'Minimalist Graphic Tee', 'minimalist-graphic-tee',
   'Organic cotton blend with a subtle tonal back print. Art meets everyday wear.',
   39.99,
   'https://images.unsplash.com/photo-1503342394128-c104d54dba01?auto=format&fit=crop&q=80&w=800',
   'ar-models/tops/basic-tee.glb?v=2',
   '{"positionOffset":[0,-0.06,0],"rotationOffset":[0,0,0],"scaleMultiplier":1.45,"anchorLandmark":"shoulders","colorTargetMeshes":["Fabric"]}',
   false),
  ('top', 'Vintage Wash Tee', 'vintage-wash-tee',
   'Garment-dyed for a lived-in feel from day one. Incredibly soft with a gently faded finish.',
   32.99,
   'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&q=80&w=800',
   'ar-models/tops/basic-tee.glb?v=2',
   '{"positionOffset":[0,-0.06,0],"rotationOffset":[0,0,0],"scaleMultiplier":1.57,"anchorLandmark":"shoulders","colorTargetMeshes":["Fabric"]}',
   false),

  -- Glasses ------------------------------------------------------------------
  ('glasses', 'Noir Iridescent Sunglasses', 'noir-iridescent-sunglasses',
   'Lightweight acetate frame with iridescent polarised lenses and sculpted ear hooks.',
   89.00,
   'https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&q=80&w=800',
   'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/SunglassesKhronos/glTF-Binary/SunglassesKhronos.glb',
   '{"positionOffset":[0,-0.22,0.03],"rotationOffset":[0,0,0],"scaleMultiplier":0.98,"anchorLandmark":"nose_bridge","colorTargetMeshes":[]}',
   true),
  ('glasses', 'Slim Optical Frames', 'round-optic-frames',
   'Thin metal rectangular frames with clear anti-glare lenses. Light, understated, all-day comfortable.',
   64.00,
   'https://images.unsplash.com/photo-1574258495973-f010dfbb5371?auto=format&fit=crop&q=80&w=800',
   'ar-models/glasses/slim-optical.glb?v=1',
   '{"positionOffset":[0,0,0],"rotationOffset":[0,0,0],"scaleMultiplier":0.97,"anchorLandmark":"nose_bridge","colorTargetMeshes":["Frame"]}',
   false),
  ('glasses', 'Square Shade Classic', 'square-shade-classic',
   'Bold square silhouette with smoke-tinted lenses and a matte finish.',
   72.00,
   'https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&q=80&w=800',
   'ar-models/glasses/square-sunglasses.glb?v=1',
   '{"positionOffset":[0,0,0],"rotationOffset":[0,0,0],"scaleMultiplier":1.35,"anchorLandmark":"nose_bridge","colorTargetMeshes":["Frame"]}',
   false),

  -- Hats ---------------------------------------------------------------------
  ('hat', 'Washed Dad Cap', 'washed-dad-cap',
   'Six-panel unstructured cotton twill cap with a pre-curved brim and a stone-washed finish.',
   24.99,
   'https://images.unsplash.com/photo-1521369909029-2afed882baee?auto=format&fit=crop&q=80&w=800',
   'ar-models/hats/classic-cap.glb?v=1',
   '{"positionOffset":[0,0,0],"rotationOffset":[0,0,0],"scaleMultiplier":1.0,"anchorLandmark":"forehead","colorTargetMeshes":["Crown","Brim","Button"]}',
   true),
  ('hat', 'Foam Trucker Cap', 'foam-trucker-cap',
   'High-crown foam front, breathable mesh back and an adjustable snapback strap.',
   22.00,
   'https://images.unsplash.com/photo-1588850561407-ed78c282e89b?auto=format&fit=crop&q=80&w=800',
   'ar-models/hats/trucker-cap-real.glb?v=1',
   '{"positionOffset":[0,0,0],"rotationOffset":[0,0,0],"scaleMultiplier":1.03,"anchorLandmark":"forehead","colorTargetMeshes":["Front"]}',
   false),
  ('hat', 'Wool Felt Fedora', 'wool-felt-fedora',
   'Pinched-crown wool felt fedora with a grosgrain band and a wide, shapeable brim.',
   59.00,
   'https://images.unsplash.com/photo-1514327605112-b887c0e61c0a?auto=format&fit=crop&q=80&w=800',
   'ar-models/hats/fedora.glb?v=2',
   '{"positionOffset":[0,0,0],"rotationOffset":[0,0,0],"scaleMultiplier":1.85,"anchorLandmark":"head_top","colorTargetMeshes":["Crown","Brim"]}',
   false)
) as p(category_slug, name, slug, description, base_price, thumbnail_url, model_glb_url, ar_config, is_featured)
join public.categories c on c.slug = p.category_slug
on conflict (slug) do update
  set category_id   = excluded.category_id,
      name          = excluded.name,
      description   = excluded.description,
      base_price    = excluded.base_price,
      thumbnail_url = excluded.thumbnail_url,
      model_glb_url = excluded.model_glb_url,
      ar_config     = excluded.ar_config,
      is_featured   = excluded.is_featured;

-- -----------------------------------------------------------------------------
-- AI try-on prompts (Decart Lucy VTON). {color} is the selected variant colour.
-- Add tryon_image_url (clean garment shot, no person, plain background,
-- >= 512x512) for prints/logos the prompt cannot describe.
-- -----------------------------------------------------------------------------
update public.products as pr
   set tryon_prompt = v.prompt
  from (values
    ('classic-essential-tee',
     'Substitute the current top with a {color} heavyweight cotton crew-neck t-shirt, regular fit, short sleeves, structured shoulders, clean and smooth fabric with no print.'),
    ('oversized-streetwear-tee',
     'Substitute the current top with an oversized {color} streetwear t-shirt in thick cotton, dropped shoulders, boxy relaxed fit, wide short sleeves and a ribbed crew neck.'),
    ('minimalist-graphic-tee',
     'Substitute the current top with a {color} organic cotton t-shirt, regular fit, crew neck, with a small minimalist tonal logo printed on the chest.'),
    ('vintage-wash-tee',
     'Substitute the current top with a garment-dyed vintage wash t-shirt in faded {color}, soft lived-in cotton with slight fading, relaxed fit, crew neck.')
  ) as v(slug, prompt)
 where pr.slug = v.slug;

-- -----------------------------------------------------------------------------
-- Variants (colour × size). Only inserted when missing so re-running is safe.
-- -----------------------------------------------------------------------------
insert into public.product_variants (product_id, color_name, color_hex, size, stock_quantity)
select pr.id, v.color_name, v.color_hex, s.size, v.stock
from (values
  ('classic-essential-tee',      'Jet Black',     '#111111', 40),
  ('classic-essential-tee',      'Optic White',   '#f5f5f5', 40),
  ('classic-essential-tee',      'Navy',          '#1e2a44', 30),
  ('classic-essential-tee',      'Olive',         '#556b2f', 25),
  ('oversized-streetwear-tee',   'Washed Black',  '#2a2a2a', 30),
  ('oversized-streetwear-tee',   'Heather Grey',  '#9ca3af', 30),
  ('oversized-streetwear-tee',   'Vintage White', '#ede6d6', 20),
  ('minimalist-graphic-tee',     'Black',         '#141414', 25),
  ('minimalist-graphic-tee',     'Cream',         '#efe6cf', 25),
  ('vintage-wash-tee',           'Faded Black',   '#3a3a3a', 20),
  ('vintage-wash-tee',           'Dusty Rose',    '#c9a3a0', 20),
  ('vintage-wash-tee',           'Sage Green',    '#9caf88', 20)
) as v(product_slug, color_name, color_hex, stock)
cross join (values ('S'), ('M'), ('L'), ('XL')) as s(size)
join public.products pr on pr.slug = v.product_slug
where not exists (
  select 1 from public.product_variants pv
   where pv.product_id = pr.id and pv.color_name = v.color_name and pv.size = s.size
);

insert into public.product_variants (product_id, color_name, color_hex, size, stock_quantity)
select pr.id, v.color_name, v.color_hex, 'ONE_SIZE', v.stock
from (values
  ('noir-iridescent-sunglasses', 'Noir',          '#0f0f0f', 15),
  ('round-optic-frames',         'Gold',          '#c9a227', 20),
  ('round-optic-frames',         'Gunmetal',      '#4a4f55', 20),
  ('round-optic-frames',         'Silver',        '#c0c4c8', 15),
  ('square-shade-classic',       'Matte Black',   '#151515', 25),
  ('square-shade-classic',       'Tortoise',      '#6b3e1f', 20),
  ('square-shade-classic',       'Crystal Blue',  '#5b8db8', 10),
  ('washed-dad-cap',             'Charcoal',      '#4b5563', 30),
  ('washed-dad-cap',             'Sand',          '#d6c4a1', 30),
  ('washed-dad-cap',             'Forest',        '#2f4f3a', 20),
  ('foam-trucker-cap',           'White',         '#f5f5f5', 30),
  ('foam-trucker-cap',           'Black',         '#141414', 30),
  ('foam-trucker-cap',           'Royal Blue',    '#1d4ed8', 15),
  ('wool-felt-fedora',           'Slate Blue',    '#5b7f8c', 12),
  ('wool-felt-fedora',           'Camel',         '#b08850', 12),
  ('wool-felt-fedora',           'Black',         '#1a1a1a', 12)
) as v(product_slug, color_name, color_hex, stock)
join public.products pr on pr.slug = v.product_slug
where not exists (
  select 1 from public.product_variants pv
   where pv.product_id = pr.id and pv.color_name = v.color_name and pv.size = 'ONE_SIZE'
);
