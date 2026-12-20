"use client"

import * as React from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { Toaster } from "sonner"
import { resumeCrawl, resumeUpgrades } from "@/lib/runners"

/*
 * Client providers: TanStack Query for API calls, sonner for toasts (Brief §6: bottom-right,
 * white, shadow-pop, 4 seconds), and resuming any scripted flow that a reload interrupted.
 */
export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = React.useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, refetchOnWindowFocus: false } } })
  )

  React.useEffect(() => {
    resumeCrawl()
    resumeUpgrades()
  }, [])

  return (
    <QueryClientProvider client={client}>
      {children}
      <Toaster
        position="bottom-right"
        duration={4000}
        toastOptions={{
          unstyled: true,
          classNames: {
            toast:
              "flex w-[340px] items-center gap-2 rounded-md border border-border bg-surface px-4 py-3 text-body-sm text-primary shadow-pop",
          },
        }}
      />
    </QueryClientProvider>
  )
}
