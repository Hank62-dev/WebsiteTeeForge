import { Outlet, ScrollRestoration } from 'react-router-dom'
import { AlertTriangle } from 'lucide-react'
import { envErrors } from '@/core/config/env'
import { CartSheet } from './CartSheet'
import { Footer } from './Footer'
import { Navbar } from './Navbar'

export function EnvBanner() {
  if (envErrors.length === 0) return null
  return (
    <div className="flex items-start gap-2 bg-destructive px-4 py-2 text-sm text-white">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
      <p>
        Supabase is not configured — copy <code>.env.example</code> to <code>.env.local</code> and fill in your
        project keys. ({envErrors.join('; ')})
      </p>
    </div>
  )
}

export function RootLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <EnvBanner />
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <CartSheet />
      <ScrollRestoration />
    </div>
  )
}
