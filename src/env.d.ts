/// <reference types="vite/client" />

/** Installed @mediapipe/tasks-vision version, injected by vite.config.ts so the WASM fileset always matches the JS API. */
declare const __MEDIAPIPE_VERSION__: string

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON_KEY: string
  readonly VITE_ENABLE_ADMIN_CALIBRATION?: 'true' | 'false'
  readonly VITE_DECART_MODEL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
