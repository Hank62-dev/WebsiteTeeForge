import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  Hand,
  Loader2,
  ScanFace,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  User,
  Video,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { ARCalibrationDrawer } from '@/components/ar-studio/ARCalibrationDrawer'
import { ARControlDock } from '@/components/ar-studio/ARControlDock'
import { GestureCursor } from '@/components/ar-studio/GestureCursor'
import { SnapshotDialog } from '@/components/ar-studio/SnapshotDialog'
import { captureSnapshot } from '@/components/ar-studio/captureSnapshot'
import { VirtualMirror, type MirrorHandles } from '@/components/ar-studio/VirtualMirror'
import type { RigItem } from '@/components/ar-studio/rigTypes'
import { CartSheet } from '@/components/layout/CartSheet'
import { EnvBanner } from '@/components/layout/RootLayout'
import { ProductQuickView } from '@/components/storefront/ProductQuickView'
import { buildTryOnPrompt } from '@/core/config/aiTryOnConfig'
import { ROUTES } from '@/core/config/appConfig'
import type { GestureAction } from '@/core/ai/gestureInterpreter'
import { useCategories } from '@/hooks/queries/useCategories'
import { groupProductsByCategory, useProducts } from '@/hooks/queries/useProducts'
import { useDecartTryOn, type AiGarment, type AiTryOnStatus } from '@/hooks/ar/useDecartTryOn'
import { useMediaPipeTracking } from '@/hooks/ar/useMediaPipeTracking'
import { useWebcam } from '@/hooks/ar/useWebcam'
import { cn } from '@/lib/utils'
import { getColorOptions, type Product } from '@/schemas/product.schema'
import { selectCartCount, useCartStore } from '@/store/useCartStore'
import { useTryOnStore } from '@/store/useTryOnStore'

const HUD = 'border border-border/50 bg-background/70 backdrop-blur-md shadow-lg'

export function ARStudioPage() {
  const [searchParams] = useSearchParams()
  const requestedSlug = searchParams.get('product')

  const { data: categories } = useCategories()
  const { data: products, isLoading: productsLoading } = useProducts()
  const productsBySlot = useMemo(() => groupProductsByCategory(products ?? []), [products])
  const slots = useMemo(() => (categories ?? []).filter((c) => productsBySlot.has(c.slug)), [categories, productsBySlot])

  const equipped = useTryOnStore((s) => s.equipped)
  const activeSlotRaw = useTryOnStore((s) => s.activeSlot)
  const gestureMode = useTryOnStore((s) => s.gestureMode)
  const engineStatus = useTryOnStore((s) => s.engineStatus)
  const engineError = useTryOnStore((s) => s.engineError)
  const tracking = useTryOnStore((s) => s.tracking)
  const drafts = useTryOnStore((s) => s.calibrationDrafts)
  const { equip, setActiveSlot, setGestureMode, pushGesture } = useTryOnStore.getState()
  const activeSlot = activeSlotRaw ?? slots[0]?.slug ?? null

  const cartCount = useCartStore(selectCartCount)
  const setCartOpen = useCartStore((s) => s.setOpen)

  const webcam = useWebcam()
  const containerRef = useRef<HTMLDivElement>(null)
  const aiVideoRef = useRef<HTMLVideoElement>(null)
  const handlesRef = useRef<MirrorHandles>({ video: null, canvas: null })
  const [calibrationOpen, setCalibrationOpen] = useState(false)
  const [snapshot, setSnapshot] = useState<string | null>(null)
  const [cartTarget, setCartTarget] = useState<{ product: Product; color: string | null } | null>(null)

  // Deep link: /studio?product=:slug equips that product once the catalog arrives.
  const appliedSlug = useRef<string | null>(null)
  useEffect(() => {
    if (!requestedSlug || !products || appliedSlug.current === requestedSlug) return
    const product = products.find((p) => p.slug === requestedSlug)
    if (!product) return
    appliedSlug.current = requestedSlug
    equip(product.category.slug, product.id, getColorOptions(product)[0]?.name ?? null)
  }, [requestedSlug, products, equip])

  // Resolve equipped slots by render path: on-device 3D rigs or Decart AI try-on.
  // Draft calibration overrides the DB config for 3D items.
  const { faceItems, garmentItems, aiItem } = useMemo(() => {
    const face: RigItem[] = []
    const garment: RigItem[] = []
    let ai: RigItem | null = null
    for (const [slot, item] of Object.entries(equipped)) {
      const product = productsBySlot.get(slot)?.find((p) => p.id === item.productId)
      if (!product) continue
      const colorHex = getColorOptions(product).find((c) => c.name === item.colorName)?.hex ?? null
      const rigItem: RigItem = { slot, product, config: drafts[product.id] ?? product.ar_config, colorHex }
      const mode = product.category.ar_tracking_mode
      if (mode === 'face_matrix') face.push(rigItem)
      else if (mode === 'pose_upper_body') garment.push(rigItem)
      else ai ??= rigItem
    }
    return { faceItems: face, garmentItems: garment, aiItem: ai }
  }, [equipped, productsBySlot, drafts])

  const aiGarment = useMemo<AiGarment | null>(() => {
    if (!aiItem) return null
    const colorName = equipped[aiItem.slot]?.colorName ?? null
    const prompt = buildTryOnPrompt(aiItem.product, colorName)
    return {
      key: `${aiItem.product.id}:${colorName ?? ''}`,
      prompt: prompt.text,
      enhance: prompt.enhance,
      image: aiItem.product.tryOnImageUrl,
    }
  }, [aiItem, equipped])

  const ai = useDecartTryOn(webcam.stream, aiGarment)

  const handleGesture = useCallback(
    (action: GestureAction) => {
      pushGesture(action)
      if (action === 'next_slot') {
        const index = slots.findIndex((s) => s.slug === activeSlot)
        const next = slots[(index + 1) % Math.max(slots.length, 1)]
        if (next) setActiveSlot(next.slug)
        return
      }
      if (!activeSlot) return
      const list = productsBySlot.get(activeSlot) ?? []
      if (list.length === 0) return
      const currentIndex = list.findIndex((p) => p.id === equipped[activeSlot]?.productId)
      const step = action === 'swipe_right' ? 1 : -1
      const nextIndex = currentIndex === -1 ? 0 : (currentIndex + step + list.length) % list.length
      const nextProduct = list[nextIndex]
      if (nextProduct) equip(activeSlot, nextProduct.id, getColorOptions(nextProduct)[0]?.name ?? null)
    },
    [slots, activeSlot, productsBySlot, equipped, equip, setActiveSlot, pushGesture],
  )

  const cameraOn = webcam.status === 'active'
  // Track the frames on screen: with AI try-on that is the generated stream, so 3D glasses/hats stay in sync with it.
  useMediaPipeTracking(ai.remoteStream ? aiVideoRef : webcam.videoRef, {
    enabled: cameraOn,
    features: { face: faceItems.length > 0, pose: garmentItems.length > 0, gesture: gestureMode },
    onGesture: handleGesture,
  })

  const activeProduct = useMemo(() => {
    if (!activeSlot) return null
    const id = equipped[activeSlot]?.productId
    return productsBySlot.get(activeSlot)?.find((p) => p.id === id) ?? null
  }, [activeSlot, equipped, productsBySlot])

  const handleSnapshot = () => {
    const image = captureSnapshot(handlesRef.current)
    if (image) setSnapshot(image)
  }

  return (
    <div ref={containerRef} className="relative h-dvh w-full overflow-hidden bg-black text-foreground">
      <VirtualMirror
        videoRef={webcam.videoRef}
        aiVideoRef={aiVideoRef}
        aiStream={ai.remoteStream}
        handlesRef={handlesRef}
        faceItems={faceItems}
        garmentItems={garmentItems}
      />
      {gestureMode && cameraOn && <GestureCursor containerRef={containerRef} />}

      {/* Top HUD */}
      <div className="absolute inset-x-0 top-0 z-20">
        <EnvBanner />
        <div className="flex items-center justify-between gap-2 p-3">
          <div className={cn('flex items-center gap-1 rounded-full p-1', HUD)}>
            <Button asChild variant="ghost" size="sm" className="rounded-full">
              <Link to={ROUTES.catalog}>
                <ArrowLeft /> Shop
              </Link>
            </Button>
            <StatusBadges
              engineStatus={engineStatus}
              face={faceItems.length > 0 ? tracking.face : null}
              pose={garmentItems.length > 0 ? tracking.pose : null}
              hand={gestureMode ? tracking.hand : null}
            />
            {aiItem && cameraOn && <AiBadge status={ai.status} seconds={ai.seconds} />}
          </div>

          <div className={cn('flex items-center gap-1 rounded-full p-1', HUD)}>
            <div className="flex items-center gap-2 px-2">
              <Switch id="gesture-mode" checked={gestureMode} onCheckedChange={setGestureMode} disabled={!cameraOn} />
              <Label htmlFor="gesture-mode" className="hidden cursor-pointer sm:flex">
                <Hand className="size-4" /> Air gestures
              </Label>
            </div>
            <IconAction label="Calibrate model" onClick={() => setCalibrationOpen((o) => !o)}>
              <SlidersHorizontal />
            </IconAction>
            <IconAction label="Take snapshot" onClick={handleSnapshot} disabled={!cameraOn}>
              <Camera />
            </IconAction>
            <IconAction label={`Cart (${cartCount})`} onClick={() => setCartOpen(true)}>
              <ShoppingBag />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground">
                  {cartCount}
                </span>
              )}
            </IconAction>
          </div>
        </div>
      </div>

      {/* Camera gate / errors */}
      {!cameraOn && (
        <div className="absolute inset-0 z-10 flex items-center justify-center p-4">
          <Card className={cn('w-full max-w-md', HUD)}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Video className="size-5" /> Virtual Fitting Room
              </CardTitle>
              <CardDescription>
                Your camera feed is processed entirely on this device — nothing is uploaded. Stand back so your
                shoulders are visible to try on tops.
              </CardDescription>
            </CardHeader>
            {webcam.error && (
              <CardContent className="flex gap-2 text-sm text-destructive">
                <AlertTriangle className="size-4 shrink-0" />
                {webcam.status === 'denied' ? 'Camera permission was denied. Allow it in your browser settings.' : webcam.error}
              </CardContent>
            )}
            <CardFooter>
              <Button className="w-full" size="lg" onClick={webcam.start} disabled={webcam.status === 'requesting'}>
                {webcam.status === 'requesting' ? <Loader2 className="animate-spin" /> : <Camera />}
                {webcam.status === 'requesting' ? 'Waiting for permission…' : 'Start camera'}
              </Button>
            </CardFooter>
          </Card>
        </div>
      )}

      {ai.error && aiItem && (
        <div className="absolute top-32 left-1/2 z-20 -translate-x-1/2">
          <Badge variant="destructive" className="max-w-[90vw] gap-2 px-3 py-1.5 whitespace-normal">
            <AlertTriangle className="size-4 shrink-0" /> AI try-on: {ai.error}
          </Badge>
        </div>
      )}

      {engineStatus === 'error' && (
        <div className="absolute top-20 left-1/2 z-20 -translate-x-1/2">
          <Badge variant="destructive" className="gap-2 px-3 py-1.5">
            <AlertTriangle className="size-4" /> Vision engine failed: {engineError}
          </Badge>
        </div>
      )}

      {/* Right sidebar (below the top HUD) */}
      <div className="absolute top-16 right-3 bottom-3 z-20 flex w-64 sm:w-80">
        {productsLoading ? (
          <div className={cn('flex h-fit w-full items-center gap-2 rounded-2xl px-4 py-3 text-sm', HUD)}>
            <Loader2 className="size-4 animate-spin" /> Loading catalog…
          </div>
        ) : (
          <ARControlDock
            className="h-full w-full"
            slots={slots}
            productsBySlot={productsBySlot}
            onAddToCart={(product, color) => setCartTarget({ product, color })}
          />
        )}
      </div>

      <ARCalibrationDrawer open={calibrationOpen} onOpenChange={setCalibrationOpen} product={activeProduct} />
      <SnapshotDialog image={snapshot} onOpenChange={(open) => !open && setSnapshot(null)} />
      {cartTarget && (
        <ProductQuickView
          product={cartTarget.product}
          initialColor={cartTarget.color}
          open
          onOpenChange={(open) => !open && setCartTarget(null)}
        />
      )}
      <CartSheet />
    </div>
  )
}

function IconAction({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  children: React.ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          className="relative rounded-full"
          aria-label={label}
          onClick={onClick}
          disabled={disabled}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

function StatusBadges({
  engineStatus,
  face,
  pose,
  hand,
}: {
  engineStatus: string
  face: boolean | null
  pose: boolean | null
  hand: boolean | null
}) {
  if (engineStatus === 'loading') {
    return (
      <Badge variant="secondary" className="gap-1">
        <Loader2 className="size-3 animate-spin" /> Loading AI
      </Badge>
    )
  }
  const items = [
    { on: face, icon: ScanFace, label: 'Face' },
    { on: pose, icon: User, label: 'Body' },
    { on: hand, icon: Hand, label: 'Hand' },
  ].filter((i) => i.on !== null)
  return (
    <div className="flex gap-1 pr-1">
      {items.map(({ on, icon: Icon, label }) => (
        <Badge key={label} variant={on ? 'default' : 'outline'} className="gap-1">
          <Icon className="size-3" />
          <span className="hidden sm:inline">{label}</span>
          <span className={cn('size-1.5 rounded-full', on ? 'bg-green-400' : 'bg-muted-foreground/50')} />
        </Badge>
      ))}
    </div>
  )
}

const AI_STATUS_LABEL: Record<AiTryOnStatus, string> = {
  idle: 'AI paused',
  connecting: 'AI connecting',
  connected: 'AI starting',
  generating: 'AI live',
  reconnecting: 'AI reconnecting',
  error: 'AI error',
}

/** Live status of the Decart session; seconds double as a billing indicator. */
function AiBadge({ status, seconds }: { status: AiTryOnStatus; seconds: number }) {
  const busy = status === 'connecting' || status === 'connected' || status === 'reconnecting'
  return (
    <Badge variant={status === 'error' ? 'destructive' : status === 'generating' ? 'default' : 'secondary'} className="mr-1 gap-1">
      {busy ? <Loader2 className="size-3 animate-spin" /> : <Sparkles className="size-3" />}
      <span className="hidden sm:inline">{AI_STATUS_LABEL[status]}</span>
      {status === 'generating' && <span className="tabular-nums">{Math.round(seconds)}s</span>}
    </Badge>
  )
}
