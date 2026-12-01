import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { BRAND } from '@/core/config/appConfig'

interface SnapshotDialogProps {
  image: string | null
  onOpenChange: (open: boolean) => void
}

export function SnapshotDialog({ image, onOpenChange }: SnapshotDialogProps) {
  const fileName = `${BRAND.name.toLowerCase()}-look-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`
  return (
    <Dialog open={image !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Your look</DialogTitle>
          <DialogDescription>Download the snapshot and share it anywhere.</DialogDescription>
        </DialogHeader>
        {image && <img src={image} alt="Virtual try-on snapshot" className="w-full rounded-lg border" />}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          {image && (
            <Button asChild>
              <a href={image} download={fileName}>
                <Download /> Download PNG
              </a>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
