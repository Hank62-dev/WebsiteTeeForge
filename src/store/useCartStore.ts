import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { COMMERCE, STORAGE_KEYS } from '@/core/config/appConfig'
import type { Product, ProductVariant } from '@/schemas/product.schema'

export interface CartItem {
  variantId: string
  productId: string
  productSlug: string
  name: string
  thumbnailUrl: string
  colorName: string
  colorHex: string
  size: ProductVariant['size']
  unitPrice: number
  quantity: number
  maxQuantity: number
}

interface CartState {
  items: CartItem[]
  isOpen: boolean
  addItem: (product: Product, variant: ProductVariant, quantity?: number) => void
  removeItem: (variantId: string) => void
  updateQuantity: (variantId: string, quantity: number) => void
  clear: () => void
  setOpen: (open: boolean) => void
}

const clampQuantity = (quantity: number, max: number) =>
  Math.max(1, Math.min(quantity, max, COMMERCE.maxQuantityPerLine))

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      isOpen: false,
      addItem: (product, variant, quantity = 1) =>
        set((state) => {
          const existing = state.items.find((item) => item.variantId === variant.id)
          if (existing) {
            return {
              isOpen: true,
              items: state.items.map((item) =>
                item.variantId === variant.id
                  ? { ...item, quantity: clampQuantity(item.quantity + quantity, variant.stock_quantity) }
                  : item,
              ),
            }
          }
          const item: CartItem = {
            variantId: variant.id,
            productId: product.id,
            productSlug: product.slug,
            name: product.name,
            thumbnailUrl: product.thumbnailUrl,
            colorName: variant.color_name,
            colorHex: variant.color_hex,
            size: variant.size,
            unitPrice: product.base_price,
            quantity: clampQuantity(quantity, variant.stock_quantity),
            maxQuantity: variant.stock_quantity,
          }
          return { isOpen: true, items: [...state.items, item] }
        }),
      removeItem: (variantId) =>
        set((state) => ({ items: state.items.filter((item) => item.variantId !== variantId) })),
      updateQuantity: (variantId, quantity) =>
        set((state) => ({
          items: state.items.map((item) =>
            item.variantId === variantId ? { ...item, quantity: clampQuantity(quantity, item.maxQuantity) } : item,
          ),
        })),
      clear: () => set({ items: [] }),
      setOpen: (open) => set({ isOpen: open }),
    }),
    {
      name: STORAGE_KEYS.cart,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ items: state.items }),
      version: 1,
    },
  ),
)

export const selectCartCount = (state: CartState) => state.items.reduce((sum, item) => sum + item.quantity, 0)
export const selectCartTotal = (state: CartState) =>
  state.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
