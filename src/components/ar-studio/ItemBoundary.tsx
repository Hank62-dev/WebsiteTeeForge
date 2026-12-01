import { Suspense, type ReactNode } from 'react'
import { ErrorBoundary } from 'react-error-boundary'
import { toast } from 'sonner'

/** Isolates one 3D item: shows nothing while loading and reports a failed model without breaking the scene. */
export function ItemBoundary({ name, url, children }: { name: string; url: string; children: ReactNode }) {
  return (
    <ErrorBoundary
      resetKeys={[url]}
      fallback={null}
      onError={(error) => {
        toast.error(`Couldn't load the 3D model for ${name}`, {
          id: `model-error-${url}`,
          description: error instanceof Error ? error.message : undefined,
        })
      }}
    >
      <Suspense fallback={null}>{children}</Suspense>
    </ErrorBoundary>
  )
}
