import { Copy, Download, Loader2, RotateCcw, Save } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Slider } from '@/components/ui/slider'
import { env } from '@/core/config/env'
import { useUpdateArConfig } from '@/hooks/queries/useUpdateArConfig'
import { ANCHOR_LANDMARKS, type AnchorLandmark, type ArConfig, type Vec3Tuple } from '@/schemas/arConfig.schema'
import type { Product } from '@/schemas/product.schema'
import { useTryOnStore } from '@/store/useTryOnStore'

const RANGES = {
  position: { min: -0.5, max: 0.5, step: 0.005 },
  rotation: { min: -45, max: 45, step: 0.5 },
  scale: { min: 0.3, max: 3, step: 0.01 },
} as const

const AXES = ['X', 'Y', 'Z'] as const

interface ARCalibrationDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  product: Product | null
}

/** Live `ar_config` tuning for the active slot's model, with export and save to Supabase. */
export function ARCalibrationDrawer({ open, onOpenChange, product }: ARCalibrationDrawerProps) {
  const draft = useTryOnStore((s) => (product ? s.calibrationDrafts[product.id] : undefined))
  const setDraft = useTryOnStore((s) => s.setCalibrationDraft)
  const discardDraft = useTryOnStore((s) => s.discardCalibrationDraft)
  const updateArConfig = useUpdateArConfig()

  // AI try-on items are rendered by Decart, not positioned in 3D.
  const isAiItem = product?.category.ar_tracking_mode === 'ai_vton'
  const config: ArConfig | null = product && !isAiItem ? (draft ?? product.ar_config) : null

  const patch = (changes: Partial<ArConfig>) => {
    if (!product || !config) return
    setDraft(product.id, { ...config, ...changes })
  }

  const patchAxis = (key: 'positionOffset' | 'rotationOffset', axis: number, value: number) => {
    if (!config) return
    const next = [...config[key]] as Vec3Tuple
    next[axis] = value
    patch({ [key]: next })
  }

  const json = config ? JSON.stringify(config, null, 2) : ''

  const handleCopy = async () => {
    await navigator.clipboard.writeText(json)
    toast.success('ar_config copied to clipboard')
  }

  const handleDownload = () => {
    if (!product) return
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `${product.slug}.ar_config.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  const handleSave = () => {
    if (!product || !config) return
    updateArConfig.mutate(
      { productId: product.id, arConfig: config },
      {
        onSuccess: () => {
          discardDraft(product.id)
          toast.success(`Saved calibration for ${product.name}`)
        },
        onError: (error) => toast.error('Save failed', { description: error.message }),
      },
    )
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange} modal={false}>
      <SheetContent
        side="left"
        showOverlay={false}
        className="w-full border-border/50 bg-background/80 backdrop-blur-md sm:max-w-sm"
        onInteractOutside={(event) => event.preventDefault()}
      >
        <SheetHeader>
          <SheetTitle>3D Calibration</SheetTitle>
          <SheetDescription>
            {!product
              ? 'Equip an item in the active slot first.'
              : isAiItem
                ? `${product.name} uses AI try-on, which fits the garment to your body automatically — there is nothing to calibrate. Edit its tryon_prompt / tryon_image_url in Supabase to change how it renders.`
                : `Fine-tune ${product.name}. Changes preview live.`}
          </SheetDescription>
        </SheetHeader>

        {config && product && (
          <ScrollArea className="min-h-0 flex-1 px-4">
            <div className="space-y-6 pb-4">
              <div className="space-y-2">
                <Label>Anchor landmark</Label>
                <Select
                  value={config.anchorLandmark}
                  onValueChange={(value) => patch({ anchorLandmark: value as AnchorLandmark })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ANCHOR_LANDMARKS.map((anchor) => (
                      <SelectItem key={anchor} value={anchor}>
                        {anchor}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Separator />
              <SliderGroup
                title="Position offset"
                unit="× width"
                values={config.positionOffset}
                range={RANGES.position}
                onChange={(axis, v) => patchAxis('positionOffset', axis, v)}
              />
              <Separator />
              <SliderGroup
                title="Rotation offset"
                unit="°"
                values={config.rotationOffset}
                range={RANGES.rotation}
                onChange={(axis, v) => patchAxis('rotationOffset', axis, v)}
              />
              <Separator />
              <LabeledSlider
                label="Scale multiplier"
                value={config.scaleMultiplier}
                unit="×"
                range={RANGES.scale}
                onChange={(v) => patch({ scaleMultiplier: v })}
              />

              <pre className="overflow-x-auto rounded-md bg-muted p-3 text-xs">{json}</pre>
            </div>
          </ScrollArea>
        )}

        <SheetFooter className="grid grid-cols-2 gap-2">
          <Button variant="outline" size="sm" disabled={!draft} onClick={() => product && discardDraft(product.id)}>
            <RotateCcw /> Reset
          </Button>
          <Button variant="outline" size="sm" disabled={!config} onClick={handleCopy}>
            <Copy /> Copy JSON
          </Button>
          <Button variant="outline" size="sm" disabled={!config} onClick={handleDownload}>
            <Download /> Export
          </Button>
          {env.enableAdminCalibration ? (
            <Button size="sm" disabled={!draft || updateArConfig.isPending} onClick={handleSave}>
              {updateArConfig.isPending ? <Loader2 className="animate-spin" /> : <Save />} Save
            </Button>
          ) : (
            <Button size="sm" disabled title="Set VITE_ENABLE_ADMIN_CALIBRATION=true to enable saving">
              <Save /> Save disabled
            </Button>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

interface Range {
  min: number
  max: number
  step: number
}

function SliderGroup({
  title,
  unit,
  values,
  range,
  onChange,
}: {
  title: string
  unit: string
  values: Vec3Tuple
  range: Range
  onChange: (axis: number, value: number) => void
}) {
  return (
    <div className="space-y-4">
      <p className="text-sm font-medium">{title}</p>
      {AXES.map((axis, i) => (
        <LabeledSlider
          key={axis}
          label={axis}
          value={values[i] ?? 0}
          unit={unit}
          range={range}
          onChange={(v) => onChange(i, v)}
        />
      ))}
    </div>
  )
}

function LabeledSlider({
  label,
  value,
  unit,
  range,
  onChange,
}: {
  label: string
  value: number
  unit: string
  range: Range
  onChange: (value: number) => void
}) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-xs">
        <Label className="text-xs">{label}</Label>
        <span className="font-mono text-muted-foreground tabular-nums">
          {value.toFixed(range.step < 0.01 ? 3 : 2)} {unit}
        </span>
      </div>
      <Slider
        min={range.min}
        max={range.max}
        step={range.step}
        value={[value]}
        onValueChange={([v]) => v !== undefined && onChange(v)}
      />
    </div>
  )
}
