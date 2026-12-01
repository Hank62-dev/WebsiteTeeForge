import { Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import type { ColorOption } from '@/schemas/product.schema'

interface ColorSwatchesProps {
  colors: ColorOption[]
  selected?: string | null
  onSelect?: (colorName: string) => void
  size?: 'sm' | 'md'
  className?: string
}

export function ColorSwatches({ colors, selected, onSelect, size = 'sm', className }: ColorSwatchesProps) {
  const dimension = size === 'sm' ? 'size-4' : 'size-8'
  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', className)} role={onSelect ? 'radiogroup' : undefined}>
      {colors.map((color) => {
        const isSelected = selected === color.name
        const swatch = (
          <span
            className={cn(
              dimension,
              'relative inline-flex items-center justify-center rounded-full border border-black/10 shadow-inner transition-transform',
              onSelect && 'cursor-pointer hover:scale-110',
              isSelected && 'ring-2 ring-ring ring-offset-2 ring-offset-background',
            )}
            style={{ backgroundColor: color.hex }}
          >
            {isSelected && size === 'md' && <Check className="size-4 mix-blend-difference text-white" />}
          </span>
        )
        return (
          <Tooltip key={color.name}>
            <TooltipTrigger asChild>
              {onSelect ? (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  aria-label={color.name}
                  onClick={(event) => {
                    event.stopPropagation()
                    onSelect(color.name)
                  }}
                  className="rounded-full hover:bg-transparent"
                >
                  {swatch}
                </Button>
              ) : (
                <span aria-label={color.name}>{swatch}</span>
              )}
            </TooltipTrigger>
            <TooltipContent>{color.name}</TooltipContent>
          </Tooltip>
        )
      })}
    </div>
  )
}
