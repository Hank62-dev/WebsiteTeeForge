import type { HandFrame } from './visionEngine'
import { GESTURE_CONFIG } from './trackingConfig'

export type GestureAction = 'swipe_left' | 'swipe_right' | 'next_slot'

/**
 * Turns per-frame hand results into discrete commands:
 *  - fast horizontal wrist travel (with an open hand) → swipe_left / swipe_right
 *  - a closed fist held for `fistHoldMs` → next_slot
 * Directions are in mirrored screen space (what the user sees).
 */
export class GestureInterpreter {
  private history: Array<{ t: number; x: number }> = []
  private cooldownUntil = 0
  private fistSince: number | null = null
  private fistConsumed = false

  reset(): void {
    this.history = []
    this.fistSince = null
    this.fistConsumed = false
  }

  process(hand: HandFrame | null, now: number): GestureAction | null {
    if (!hand) {
      this.reset()
      return null
    }

    const confident = hand.gestureScore >= GESTURE_CONFIG.minGestureScore
    const isFist = confident && hand.gesture === 'Closed_Fist'

    // Fist hold → cycle slot (fires once per hold).
    if (isFist) {
      this.history = []
      this.fistSince ??= now
      if (!this.fistConsumed && now - this.fistSince >= GESTURE_CONFIG.fistHoldMs) {
        this.fistConsumed = true
        return 'next_slot'
      }
      return null
    }
    this.fistSince = null
    this.fistConsumed = false

    const wrist = hand.landmarks[GESTURE_CONFIG.wristIndex]
    if (!wrist || now < this.cooldownUntil) return null

    const x = 1 - wrist.x // mirror to match the on-screen video
    this.history.push({ t: now, x })
    while (this.history.length > 0 && now - (this.history[0]?.t ?? now) > GESTURE_CONFIG.swipeWindowMs) {
      this.history.shift()
    }

    const oldest = this.history[0]
    if (!oldest) return null
    const dx = x - oldest.x
    if (Math.abs(dx) >= GESTURE_CONFIG.swipeDistance) {
      this.history = []
      this.cooldownUntil = now + GESTURE_CONFIG.cooldownMs
      return dx > 0 ? 'swipe_right' : 'swipe_left'
    }
    return null
  }
}
