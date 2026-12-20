import * as React from "react"
import { ConceptPill } from "@/components/shell/ConceptPill"
import { SiteLink } from "@/components/shell/SiteLink"

/*
 * Brief §5, Top bar: 56px, white. Page title on the left (title-page), optionally followed by
 * a caption ("Last 30 days") or the Overview / Live requests sub-tabs. On the right, any page
 * actions, the current site's domain in mono once known, then the "Concept prototype" pill.
 * No refresh, settings or account menus, since they wouldn't work.
 */
type TopBarProps = {
  title: string
  /** The title is the analysed site's domain: shown as a link to the site. */
  titleIsSite?: boolean
  /** Rendered beside the title: a caption or <SubTabs />. */
  aside?: React.ReactNode
  /** Rendered on the right, before the domain. */
  actions?: React.ReactNode
  domain?: string
}

export function TopBar({ title, titleIsSite, aside, actions, domain }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-4 border-b border-border bg-surface px-6">
      <div className="flex min-w-0 items-center gap-4">
        <h1 className="min-w-0 truncate text-title-page text-primary">
          {titleIsSite ? <SiteLink domain={title} /> : title}
        </h1>
        {aside}
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-4">
        {actions}
        {domain && <SiteLink domain={domain} className="font-mono text-mono text-secondary max-md:hidden" />}
        <ConceptPill />
      </div>
    </header>
  )
}
