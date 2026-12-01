import { create } from 'zustand'
import type { ArConfig } from '@/schemas/arConfig.schema'

/** One equipped item per category slot (slot key = category slug from Supabase). */
export interface EquippedItem {
  productId: string
  /** Selected colour variant name — drives live material recolouring. */
  colorName: string | null
}

export type EngineStatus = 'idle' | 'loading' | 'ready' | 'error'

export interface TrackingStatus {
  face: boolean
  pose: boolean
  hand: boolean
}

export interface GestureFeedback {
  /** Last discrete action recognised from the hand, with a timestamp for animations. */
  action: 'swipe_left' | 'swipe_right' | 'next_slot' | null
  at: number
}

interface TryOnState {
  equipped: Record<string, EquippedItem>
  activeSlot: string | null
  gestureMode: boolean
  engineStatus: EngineStatus
  engineError: string | null
  tracking: TrackingStatus
  gestureFeedback: GestureFeedback
  /** Unsaved calibration edits keyed by product id; override `products.ar_config` live. */
  calibrationDrafts: Record<string, ArConfig>

  equip: (slot: string, productId: string, colorName: string | null) => void
  unequip: (slot: string) => void
  clearAll: () => void
  setColor: (slot: string, colorName: string) => void
  setActiveSlot: (slot: string | null) => void
  setGestureMode: (enabled: boolean) => void
  setEngineStatus: (status: EngineStatus, error?: string | null) => void
  setTracking: (tracking: TrackingStatus) => void
  pushGesture: (action: NonNullable<GestureFeedback['action']>) => void
  setCalibrationDraft: (productId: string, config: ArConfig) => void
  discardCalibrationDraft: (productId: string) => void
}

export const useTryOnStore = create<TryOnState>()((set) => ({
  equipped: {},
  activeSlot: null,
  gestureMode: false,
  engineStatus: 'idle',
  engineError: null,
  tracking: { face: false, pose: false, hand: false },
  gestureFeedback: { action: null, at: 0 },
  calibrationDrafts: {},

  equip: (slot, productId, colorName) =>
    set((state) => ({ equipped: { ...state.equipped, [slot]: { productId, colorName } }, activeSlot: slot })),
  unequip: (slot) =>
    set((state) => {
      const { [slot]: _removed, ...rest } = state.equipped
      void _removed
      return { equipped: rest }
    }),
  clearAll: () => set({ equipped: {} }),
  setColor: (slot, colorName) =>
    set((state) => {
      const current = state.equipped[slot]
      if (!current) return state
      return { equipped: { ...state.equipped, [slot]: { ...current, colorName } } }
    }),
  setActiveSlot: (slot) => set({ activeSlot: slot }),
  setGestureMode: (enabled) => set({ gestureMode: enabled }),
  setEngineStatus: (status, error = null) => set({ engineStatus: status, engineError: error }),
  setTracking: (tracking) =>
    set((state) =>
      state.tracking.face === tracking.face &&
      state.tracking.pose === tracking.pose &&
      state.tracking.hand === tracking.hand
        ? state
        : { tracking },
    ),
  pushGesture: (action) => set({ gestureFeedback: { action, at: performance.now() } }),
  setCalibrationDraft: (productId, config) =>
    set((state) => ({ calibrationDrafts: { ...state.calibrationDrafts, [productId]: config } })),
  discardCalibrationDraft: (productId) =>
    set((state) => {
      const { [productId]: _removed, ...rest } = state.calibrationDrafts
      void _removed
      return { calibrationDrafts: rest }
    }),
}))
