import { lazy, Suspense } from 'react'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { RootLayout } from '@/components/layout/RootLayout'
import { ROUTES } from '@/core/config/appConfig'
import { CatalogPage } from '@/pages/CatalogPage'
import { CheckoutPage } from '@/pages/CheckoutPage'
import { HomePage } from '@/pages/HomePage'

// three.js + MediaPipe are heavy: load the studio only when visited.
const ARStudioPage = lazy(() => import('@/pages/ARStudioPage').then((m) => ({ default: m.ARStudioPage })))

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
})

function FullScreenLoader() {
  return (
    <div className="flex h-dvh items-center justify-center bg-black text-white">
      <Loader2 className="size-8 animate-spin" />
    </div>
  )
}

const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      { path: ROUTES.home, element: <HomePage /> },
      { path: ROUTES.catalog, element: <CatalogPage /> },
      { path: ROUTES.checkout, element: <CheckoutPage /> },
    ],
  },
  {
    path: ROUTES.studio,
    element: (
      <Suspense fallback={<FullScreenLoader />}>
        <ARStudioPage />
      </Suspense>
    ),
  },
])

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={200}>
        <RouterProvider router={router} />
        <Toaster position="top-center" richColors />
      </TooltipProvider>
    </QueryClientProvider>
  )
}
