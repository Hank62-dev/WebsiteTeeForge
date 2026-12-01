# TeeForge AR Commerce

Fashion storefront with **real-time, client-side 3D virtual try-on** for tops, glasses and hats.
Webcam tracking (MediaPipe) and rendering (three.js / React Three Fiber) run entirely in the browser;
the catalog, 3D models and per-model calibration live in **Supabase**.

**Stack:** React 19 · TypeScript (strict) · Vite · Tailwind CSS v4 · shadcn/ui · TanStack Query · Zustand ·
react-hook-form + Zod · three / @react-three/fiber / drei · @mediapipe/tasks-vision · Supabase. Package manager: **pnpm**.

## Quick start

```bash
pnpm install
cp .env.example .env.local        # fill in VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY
pnpm dev
```

### Supabase setup

1. Run `supabase/migrations/001_initial_schema.sql` then `002_data_api_grants.sql` (SQL editor, or
   `supabase db push`). They create the tables, RLS policies, Data API grants, the `place_order` checkout RPC
   and the `product-thumbnails` / `ar-models` buckets.
2. Run `supabase/seed.sql` (3 categories, 10 products, variants). Safe to re-run.
3. Upload the 3D models: put `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`, then
   ```bash
   pnpm models:generate   # optional — regenerates the placeholder .glb files
   pnpm models:upload     # pushes supabase/storage/** into the Storage buckets
   ```
4. *(Demo only)* to let the AR Studio's calibration drawer save `ar_config` without an admin login, run
   `supabase/optional/demo_calibration_policy.sql` and set `VITE_ENABLE_ADMIN_CALIBRATION=true`.

Admins are authenticated users whose `app_metadata.role` is `admin`.

### AI try-on for tops (Decart Lucy VTON)

Categories with `ar_tracking_mode = 'ai_vton'` (tops in the seed) stream the camera through Decart's
realtime generative try-on so fabric drapes on the body; glasses and hats stay on the on-device 3D engine
and are tracked on the AI output so they stay in sync. Billing is about **$0.02 per active second** — the
session only runs while an AI item is worn and the tab is visible.

1. Run `supabase/migrations/003_ai_tryon.sql`, then re-run `supabase/seed.sql`.
2. Get an API key at https://platform.decart.ai and deploy the token function:
   ```bash
   pnpm dlx supabase login
   pnpm dlx supabase link --project-ref <project-ref>
   pnpm dlx supabase secrets set DECART_API_KEY=<key> DECART_ALLOWED_ORIGINS=http://localhost:5173
   pnpm dlx supabase functions deploy decart-token
   ```
   Optional secrets: `DECART_MAX_SESSION_SECONDS` (default 120), `DECART_TOKEN_TTL_SECONDS` (default 60),
   `DECART_MODEL` (default `lucy-vton-latest`).
3. Per product, `tryon_prompt` (supports `{color}` / `{name}`) and `tryon_image_url` (clean garment shot,
   no person, plain background, ≥ 512×512) control the result.

The realtime connection needs outbound TCP 443 and UDP 3478 / 7882.

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Vite dev server |
| `pnpm build` | Type-check (`tsc -b`) + production build |
| `pnpm typecheck` / `pnpm lint` | TypeScript / ESLint only |
| `pnpm models:generate` | Builds placeholder GLB models into `supabase/storage/ar-models` |
| `pnpm models:upload` | Uploads `supabase/storage/<bucket>/**` to Supabase Storage |

## How the AR works

- `src/core/ai/visionEngine.ts` — MediaPipe singleton. Models load lazily: **FaceLandmarker** (facial
  transformation matrix → glasses & hats), **PoseLandmarker** (shoulders/hips → tops), **GestureRecognizer**
  (air-swipe item switching, closed fist = next slot).
- `src/components/ar-studio/VirtualMirror.tsx` — mirrored `<video>` + transparent R3F canvas. The camera
  uses MediaPipe's 63° FOV and a view offset matching the video's `object-cover` crop, so items line up at any
  viewport size.
- `HeadwearRig` / `GarmentRig` — follow the face matrix / torso pose with Lerp/Slerp smoothing (α = 0.35).
  Invisible depth-only occluders (`OccluderMesh`) hide e.g. the far temple arm behind the head.
- Each model is normalised to unit width, then placed with its `products.ar_config`:

  ```jsonc
  {
    "positionOffset": [0, 0, 0],       // fractions of the fitted width
    "rotationOffset": [0, 0, 0],       // degrees
    "scaleMultiplier": 1,
    "anchorLandmark": "nose_bridge",   // default | nose_bridge | forehead | head_top | shoulders
    "colorTargetMeshes": ["Frame"]     // optional: meshes recoloured by variants ([] = none)
  }
  ```

- **Model conventions:** Y up, front faces +Z, origin at the anchor point (shoulder-line centre for tops,
  nose bridge for glasses, inner crown rim for hats). Keep each `.glb` under 2 MB (Draco recommended).
- `thumbnail_url` / `model_glb_url` accept an absolute URL or a Storage path like `ar-models/hats/fedora.glb`.

## Project layout

```text
src/
├── components/{ui,layout,storefront,ar-studio}
├── core/{ai,config,supabase}
├── hooks/{queries,ar}
├── store/          # useTryOnStore, useCartStore (persisted)
├── schemas/        # Zod: product, checkout, arConfig
└── pages/          # Home, Catalog, ARStudio (lazy), Checkout
supabase/{migrations,seed.sql,optional,storage}
scripts/            # GLB generator + Storage uploader
```

The camera requires a secure context (HTTPS or `localhost`).
