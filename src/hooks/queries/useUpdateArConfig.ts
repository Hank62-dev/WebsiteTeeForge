import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/core/supabase/supabaseClient'
import { arConfigSchema, type ArConfig } from '@/schemas/arConfig.schema'
import { queryKeys } from './queryKeys'

interface UpdateArConfigInput {
  productId: string
  arConfig: ArConfig
}

async function updateArConfig({ productId, arConfig }: UpdateArConfigInput): Promise<void> {
  const payload = arConfigSchema.parse(arConfig)
  const { data, error } = await supabase
    .from('products')
    .update({ ar_config: payload })
    .eq('id', productId)
    .select('id')
  if (error) throw new Error(error.message)
  // RLS silently filters rows the caller may not update.
  if (!data || data.length === 0) {
    throw new Error('Not allowed to update this product. Sign in as an admin or enable the demo calibration policy.')
  }
}

export function useUpdateArConfig() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: updateArConfig,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.productsRoot }),
  })
}
