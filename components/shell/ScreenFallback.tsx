import { TopBar } from "@/components/shell/TopBar"
import { PageContent } from "@/components/shell/PageContent"

/* Initial HTML for browser-only screens: the top bar and a quiet skeleton, no controls. */
export function ScreenFallback({ title }: { title: string }) {
  return (
    <>
      <TopBar title={title} />
      <PageContent>
        <div aria-hidden="true" className="grid grid-cols-12 gap-4">
          <div className="col-span-12 h-40 animate-pulse rounded-lg border border-border bg-surface" />
          <div className="col-span-12 h-64 animate-pulse rounded-md border border-border bg-surface lg:col-span-8" />
          <div className="col-span-12 h-64 animate-pulse rounded-md border border-border bg-surface lg:col-span-4" />
        </div>
      </PageContent>
    </>
  )
}
