"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

/*
 * Brief §6, Sub-tabs: Overview and Live requests beside the page title. 28px tall, body-sm 500,
 * text-secondary; active tab on bg-nav-active, text-primary. Both always work.
 * Render only once a site has labelled pages (PRD F6), so neither tab is ever unclickable.
 */
type SubTabsProps = { domain: string }

export function SubTabs({ domain }: SubTabsProps) {
  const pathname = usePathname()
  const query = `?site=${encodeURIComponent(domain)}`
  const tabs = [
    { href: `/insights${query}`, label: "Overview", active: pathname === "/insights" },
    { href: `/insights/live${query}`, label: "Live requests", active: pathname === "/insights/live" },
  ]

  return (
    <nav aria-label="Site views">
      <ul className="flex items-center gap-1">
        {tabs.map((tab) => (
          <li key={tab.label}>
            <Link
              href={tab.href}
              aria-current={tab.active ? "page" : undefined}
              className={cn(
                "relative inline-flex h-7 items-center rounded-md px-2.5 after:absolute after:inset-x-0 after:-inset-y-0.5 after:content-[''] text-body-sm font-medium whitespace-nowrap transition-colors",
                tab.active
                  ? "bg-nav-active text-primary"
                  : "text-secondary hover:bg-nav-active/60 hover:text-primary"
              )}
            >
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
