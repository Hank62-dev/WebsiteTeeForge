<div align="center">

<img src="public/brand/logo-512.png" alt="TeeForge" width="140" />

# TEEFORGE

**Try it on before you buy — real-time 3D virtual try-on for tees, eyewear and headwear, right in the browser.**

<p>
  <img alt="React 19" src="https://img.shields.io/badge/React-19-141311?logo=react&logoColor=61DAFB" />
  <img alt="TypeScript strict" src="https://img.shields.io/badge/TypeScript-strict-141311?logo=typescript&logoColor=3178C6" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-8-141311?logo=vite&logoColor=FFD62E" />
  <img alt="Tailwind CSS v4" src="https://img.shields.io/badge/Tailwind-v4-141311?logo=tailwindcss&logoColor=38BDF8" />
  <img alt="three.js" src="https://img.shields.io/badge/three.js-R3F-141311?logo=threedotjs&logoColor=white" />
  <img alt="MediaPipe" src="https://img.shields.io/badge/MediaPipe-Tasks_Vision-141311?logo=google&logoColor=4285F4" />
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-Postgres_·_Storage-141311?logo=supabase&logoColor=3ECF8E" />
  <img alt="pnpm" src="https://img.shields.io/badge/pnpm-only-141311?logo=pnpm&logoColor=F69220" />
</p>

[Features](#-features) · [Quick start](#-quick-start) · [How the AR works](#-how-the-ar-works) · [3D assets](#-3d-asset-pipeline) · [Project layout](#-project-layout) · [Credits](#-credits--licenses)

</div>

---

## ✦ Features

| | |
| --- | --- |
| **Virtual fitting room** | Mirror-view webcam with 3D items rendered on top at 60 FPS. Face, pose and hand tracking run **entirely on-device** (WebAssembly + WebGL) — no video ever leaves the browser, no GPU server bill. |
| **Full outfits** | Wear one top, one pair of glasses and one hat at the same time; switch or clear each slot from the sidebar. |
| **Sleeves that move** | Tops are skinned meshes: each sleeve bone follows your shoulder → elbow direction. |
| **Real occlusion** | Invisible depth-only head, skull, neck and torso proxies hide the far temple arm when you turn, and the inside of a cap's crown. |
| **Live recolouring** | Pick a colour variant and the model's target meshes blend to it instantly — no re-download. |
| **Air gestures** | Swipe in the air to change items, hold a fist to change slot — shop from across the room. |
| **Live calibration** | Sliders for position / rotation / scale per model, exported as JSON or saved straight to Supabase. |
| **Snapshot & share** | Merge video + 3D into a branded PNG in one click. |
| **Editorial storefront** | Gallery-style catalog, category filters, search, quick view, persistent bag and guest checkout. |
| **Zero hard-coding** | Products, categories, variants, model URLs and per-model AR offsets all live in Supabase. |
| **Optional generative try-on** | Tops can switch to [Decart Lucy VTON](https://docs.platform.decart.ai) realtime video (paid, off by default) with one SQL update. |

---

## ✦ Tech stack

| Layer | Choice |
| --- | --- |
| App | React 19 · TypeScript (strict, `noUncheckedIndexedAccess`) · Vite · React Router |
| UI | Tailwind CSS v4 · shadcn/ui (Radix) · lucide-react · Inter Tight |
| State & data | TanStack Query (server) · Zustand (try-on + persisted cart) · react-hook-form + Zod |
| 3D | three.js · @react-three/fiber · @react-three/drei |
| Computer vision | @mediapipe/tasks-vision — FaceLandmarker, PoseLandmarker, GestureRecognizer |
| Backend | Supabase — Postgres + RLS, Storage, RPC, Edge Functions |

---

## ✦ Quick start

> Requires **Node ≥ 22.18** and **pnpm**. This repo uses `pnpm` exclusively — please don't commit `package-lock.json` / `yarn.lock`.

```bash
pnpm install
cp .env.example .env.local      # fill in your Supabase URL + anon key
pnpm dev                        # http://localhost:5173
```

The camera needs a secure context — `localhost` or HTTPS.

### Environment

| Variable | Where | Purpose |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | `.env.local` | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | `.env.local` | Public anon key |
| `VITE_ENABLE_ADMIN_CALIBRATION` | `.env.local` | `true` shows **Save** in the calibration drawer |
| `SUPABASE_SERVICE_ROLE_KEY` | `.env.local` (scripts only) | Used by `pnpm models:upload`; never exposed to the browser |
| `VITE_DECART_MODEL` | `.env.local` (optional) | Decart realtime model id, default `lucy-vton-latest` |

### Supabase setup

Run these in the **SQL Editor** (or `pnpm dlx supabase db push`), in order:

1. `supabase/migrations/001_initial_schema.sql` — tables, RLS, storage buckets, `place_order` RPC
2. `supabase/migrations/002_data_api_grants.sql` — explicit Data API privileges
3. `supabase/migrations/003_ai_tryon.sql` — AI try-on columns and `ai_vton` mode
4. `supabase/seed.sql` — 3 categories, 10 products, colour × size variants (safe to re-run)

Then upload the 3D models to Storage:

```bash
pnpm models:upload
```

Admins are authenticated users whose `app_metadata.role` is `admin`. For a quick demo without auth, `supabase/optional/demo_calibration_policy.sql` lets anonymous visitors update **only** `products.ar_config`.

---

## ✦ Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Vite dev server |
| `pnpm build` | Type-check (`tsc -b`) and production build |
| `pnpm typecheck` · `pnpm lint` | TypeScript / ESLint only |
| `pnpm preview` | Serve the production build |
| `pnpm models:upload` | Upload `supabase/storage/<bucket>/**` to Supabase Storage |
| `pnpm models:rig-tee <in.glb> <out.glb>` | Auto-rig a static short-sleeve top with arm bones |
| `pnpm models:prep <in.glb> <out.glb> --type=glasses\|hat` | Normalise a downloaded glasses / hat model |
| `pnpm models:generate` | Rebuild the procedural placeholder models |
| `pnpm brand:build` | Regenerate logo, favicons and PWA icons from `assets-src/brand` |

---

## ✦ How the AR works

```mermaid
flowchart LR
  CAM[Webcam] --> V[Mirrored video]
  V --> MP[MediaPipe<br/>Face · Pose · Gesture]
  MP -->|facial transform matrix| HR[HeadwearRig<br/>glasses · hats]
  MP -->|shoulders · hips · elbows| GR[GarmentRig<br/>skinned tops]
  MP -->|hand landmarks| GI[Gesture interpreter]
  GI --> STORE[(Try-on store)]
  DB[(Supabase<br/>products · ar_config)] --> HR
  DB --> GR
  HR --> R3F[R3F canvas<br/>alpha overlay]
  GR --> R3F
  V --> SNAP[Snapshot]
  R3F --> SNAP
```

- **One camera, one coordinate system.** The R3F camera uses MediaPipe's 63° vertical FOV plus a view offset that matches the video's `object-cover` crop, so 3D items line up at any viewport size.
- **Glasses & hats** follow the facial transformation matrix (canonical face space, cm), mirrored for the selfie view, and hang from anchor points taken from MediaPipe's canonical face model.
- **Tops** are positioned from the 2D shoulder midpoint, at a depth recovered from apparent shoulder width; rotation comes from metric world landmarks; sleeve bones follow shoulder → elbow.
- **Smoothing**: every transform is `lerp` / `slerp`ed toward its target (α = 0.35).
- **Occlusion**: depth-only proxies render at `renderOrder 1`, items at `2`.
- **Per-model alignment** lives in `products.ar_config`:

```jsonc
{
  "positionOffset": [0, 0, 0],      // fractions of the fitted width
  "rotationOffset": [0, 0, 0],      // degrees
  "scaleMultiplier": 1,
  "anchorLandmark": "nose_bridge",  // default | nose_bridge | forehead | head_top | shoulders
  "colorTargetMeshes": ["Frame"]    // meshes recoloured by variants; omit = all, [] = none
}
```

### Air gestures

Toggle **Air gestures** in the studio, keep one hand in frame:

| Gesture | Action |
| --- | --- |
| Swipe right | Next item in the active slot |
| Swipe left | Previous item |
| Closed fist (hold ~1 s) | Next slot · Tops → Glasses → Hats |

---

## ✦ 3D asset pipeline

All models follow one convention: **Y up, front facing +Z, origin at the anchor point**, one named mesh per recolourable part.

| Item | Origin | Tooling |
| --- | --- | --- |
| Tops | neck base, above the shoulder pivots | `models:rig-tee` adds `Root` / `UpperArmLeft` / `UpperArmRight` bones with `extras.restDirection` and skins the sleeves |
| Glasses | centre of the lenses, in the lens plane | `models:prep --type=glasses --names=Frame,Lens --lens=Lens:#dfe7ef:0.18` |
| Hats | centre of the crown's bottom rim | `models:prep --type=hat --names=Crown,Brim` |

Adding a product:

1. Drop the source `.glb` in `assets-src/`, run the matching script into `supabase/storage/ar-models/…`.
2. `pnpm models:upload`.
3. Insert the product with `model_glb_url = 'ar-models/<path>.glb?v=1'` and the `scaleMultiplier` the script prints.
4. Fine-tune live with the calibration drawer, then save.

> Re-uploading a file? Bump its `?v=` in the database — the Storage CDN caches by URL.

---

## ✦ Optional: generative AI try-on

Categories with `ar_tracking_mode = 'ai_vton'` stream the camera through Decart's realtime virtual try-on so fabric drapes on the body; glasses and hats keep running on the 3D engine on top of the generated video. Billing is per active second (≈ $0.02/s), and the session only runs while an AI item is worn and the tab is visible.

```bash
pnpm dlx supabase secrets set DECART_API_KEY=<key> DECART_ALLOWED_ORIGINS=https://your.domain
pnpm dlx supabase functions deploy decart-token
```

```sql
update public.categories set ar_tracking_mode = 'ai_vton' where slug = 'top';
```

---

## ✦ Project layout

```text
src/
├── components/
│   ├── ui/            shadcn/ui primitives
│   ├── layout/        Navbar · Footer · CartSheet · RootLayout
│   ├── storefront/    ProductCard · ProductGrid · CategoryTabs · ProductQuickView
│   └── ar-studio/     VirtualMirror · HeadwearRig · GarmentRig · OccluderMesh · GestureCursor
│                      ARControlDock · ARCalibrationDrawer · SnapshotDialog
├── core/
│   ├── ai/            visionEngine · trackingConfig · mathUtils · gestureInterpreter
│   ├── config/        env · appConfig · aiTryOnConfig · credits
│   └── supabase/      supabaseClient · database.types
├── hooks/
│   ├── queries/       useCategories · useProducts · useCreateOrder · useUpdateArConfig
│   └── ar/            useWebcam · useMediaPipeTracking · useDecartTryOn
├── store/             useTryOnStore · useCartStore
├── schemas/           product · checkout · arConfig (Zod)
└── pages/             HomePage · CatalogPage · ARStudioPage (lazy) · CheckoutPage

supabase/  migrations · seed.sql · optional/ · functions/decart-token · storage/ar-models
scripts/   rig-tee · prep-accessory · upload-ar-models · generate-ar-models · build-brand-assets
assets-src/ original downloaded models and the logo source
```

---

## ✦ Security notes

- Checkout goes through the `place_order` RPC: prices and totals are computed **server-side** from the catalog and stock is decremented atomically.
- Catalog writes are admin-only via RLS; anonymous users can read the catalog and create orders, never read them.
- The service-role and Decart keys never reach the browser — scripts read them from `.env.local`, the Edge Function from Supabase secrets.

---

## ✦ Credits & licenses

Third-party 3D models are free assets under CC0 / CC BY — see [`ATTRIBUTIONS.md`](ATTRIBUTIONS.md). CC BY requires visible credit, which the site footer provides from `src/core/config/credits.ts`; keep it when deploying. Product photos are placeholders from Unsplash — replace them with real product photography before selling.

<div align="center">
  <sub>Built with care for the TeeForge team.</sub>
</div>
