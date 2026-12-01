-- =============================================================================
-- Generative AI try-on (Decart Lucy VTON) for categories whose items should
-- drape on the body (tops). Glasses and hats stay on the client-side 3D engine.
--
-- categories.ar_tracking_mode:
--   pose_upper_body | face_matrix  → client-side 3D rigs (MediaPipe + three.js)
--   ai_vton                        → realtime generative video via Decart
-- =============================================================================

alter table public.categories drop constraint if exists categories_ar_tracking_mode_check;
alter table public.categories
  add constraint categories_ar_tracking_mode_check
  check (ar_tracking_mode in ('pose_upper_body', 'face_matrix', 'ai_vton'));

-- Reference garment for the AI model: a clean product shot with no person,
-- plain background, at least 512×512 (absolute URL or "<bucket>/<path>").
alter table public.products add column if not exists tryon_image_url text;

-- Optional prompt override. "{color}" and "{name}" are substituted on the client;
-- when empty a prompt is built from the product name, colour and description.
alter table public.products add column if not exists tryon_prompt text;
