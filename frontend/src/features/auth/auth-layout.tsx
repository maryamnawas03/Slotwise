import type { ReactNode } from 'react'
import { SiteHeader } from '@/components/site-header'

export function AuthLayout({
  title,
  children,
  footer,
}: {
  title: string
  children: ReactNode
  footer: ReactNode
}) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-md px-4 pt-6 pb-16 sm:pt-14">
        <h1 className="text-3xl font-bold">{title}</h1>
        <div className="mt-6 rounded-xl border bg-surface p-5 shadow-raised sm:p-7">{children}</div>
        <p className="mt-5 text-sm text-muted-foreground">{footer}</p>
      </main>
    </>
  )
}
