export const queryKeys = {
  categories: ['categories'] as const,
  products: (filters: { categorySlug?: string; featuredOnly?: boolean } = {}) =>
    ['products', filters] as const,
  productsRoot: ['products'] as const,
}
