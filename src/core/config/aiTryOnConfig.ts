import type { Product } from '@/schemas/product.schema'

/** Decart realtime virtual try-on (Lucy VTON) settings. */
export const AI_TRYON = {
  /** Must match the model the `decart-token` Edge Function allows. */
  model: import.meta.env.VITE_DECART_MODEL ?? 'lucy-vton-latest',
  /** Supabase Edge Function that mints short-lived client tokens. */
  tokenFunction: 'decart-token',
  resolution: '720p',
  /** Decart prompts are capped around 750 characters. */
  maxPromptLength: 750,
  /** Disconnect after the tab has been hidden this long (billing is per active second). */
  hiddenDisconnectMs: 5000,
} as const

const PROMPT_PLACEHOLDERS = { color: '{color}', name: '{name}' } as const

/**
 * Builds the text instruction for the active garment. A product's own
 * `tryon_prompt` wins (with {color}/{name} substituted); otherwise the prompt is
 * assembled from catalog data following Decart's "Substitute the current top
 * with …" pattern.
 */
export function buildTryOnPrompt(product: Product, colorName: string | null): { text: string; enhance: boolean } {
  const color = colorName ?? ''
  if (product.tryon_prompt) {
    const text = product.tryon_prompt
      .replaceAll(PROMPT_PLACEHOLDERS.color, color)
      .replaceAll(PROMPT_PLACEHOLDERS.name, product.name)
    return { text: text.slice(0, AI_TRYON.maxPromptLength), enhance: false }
  }
  const garment = `${color ? `${color.toLowerCase()} ` : ''}${product.name.toLowerCase()}`
  const details = product.description ? ` ${product.description}` : ''
  return {
    text: `Substitute the current top with a ${garment}.${details}`.slice(0, AI_TRYON.maxPromptLength),
    enhance: true,
  }
}
