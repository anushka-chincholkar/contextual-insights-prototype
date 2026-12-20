import * as React from "react"
import { ConceptPill } from "@/components/shell/ConceptPill"

/*
 * Brief §5, Top bar: 56px, white. Page title on the left (title-page), optionally followed by
 * a caption ("Last 30 days") or the Overview / Live requests sub-tabs. On the right, any page
 * actions, the current site's domain in mono once known, then the "Concept prototype" pill.
 * No refresh, settings or account menus, since they wouldn't work.
 */
type TopBarProps = {
  title: string
  /** Rendered beside the title: a caption or <SubTabs />. */
  aside?: React.ReactNode
  /** Rendered on the right, before the domain. */
  actions?: React.ReactNode
  domain?: string
}

export function TopBar({ title, aside, actions, domain }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-4 border-b border-border bg-surface px-6">
      <div className="flex min-w-0 items-center gap-4">
        <h1 className="truncate text-title-page text-primary">{title}</h1>
        {aside}
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-4">
        {actions}
        {domain && <span className="font-mono text-mono text-secondary max-md:hidden">{domain}</span>}
        <ConceptPill />
      </div>
    </header>
  )
}
