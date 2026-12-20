"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChartColumn, ScanSearch, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

/*
 * Brief §5, Sidebar: 232px on laptops, a 64px icon rail below 1024px.
 * Only the two items that work (PRD §3): Contextual Insights and Reports.
 */
type NavItem = { href: string; label: string; icon: LucideIcon }

const NAV: NavItem[] = [
  { href: "/insights", label: "Contextual Insights", icon: ScanSearch },
  { href: "/reports", label: "Reports", icon: ChartColumn },
]

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function Sidebar() {
  const pathname = usePathname()

  return (
    <aside className="sticky top-0 flex h-screen w-16 shrink-0 flex-col border-r border-border bg-sidebar lg:w-[232px]">
      {/* Neutral wordmark, not the Media.net logo */}
      <div className="flex h-14 items-center gap-2.5 px-6 max-lg:justify-center max-lg:px-0">
        <span aria-hidden="true" className="size-2.5 rounded-[2px] bg-brand" />
        <span className="text-title-card text-primary max-lg:sr-only">Publisher Console</span>
      </div>

      <nav aria-label="Main" className="mt-1 px-3">
        <ul className="flex flex-col gap-1">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href)
            const Icon = item.icon
            return (
              <li key={item.href}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "relative flex h-9 items-center gap-2.5 rounded-md px-3 text-body transition-colors max-lg:justify-center max-lg:px-0",
                        active
                          ? "bg-nav-active font-medium text-primary"
                          : "text-secondary hover:bg-nav-active/60 hover:text-primary"
                      )}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute top-1.5 bottom-1.5 -left-3 w-[3px] rounded-full bg-brand"
                        />
                      )}
                      <Icon className="size-[18px] shrink-0" aria-hidden="true" />
                      <span className="max-lg:sr-only">{item.label}</span>
                    </Link>
                  </TooltipTrigger>
                  {/* Labels are hidden in the rail, so the rail shows them as tooltips */}
                  <TooltipContent side="right" className="lg:hidden">
                    {item.label}
                  </TooltipContent>
                </Tooltip>
              </li>
            )
          })}
        </ul>
      </nav>

      {/* Account block: plain text, not clickable, so not styled as a button */}
      <div className="mt-auto px-3 pb-5 max-lg:flex max-lg:justify-center">
        <div className="flex items-start gap-3 rounded-md border border-border bg-surface p-3 max-lg:border-0 max-lg:bg-transparent max-lg:p-0">
          <span
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-nav-active text-caption font-medium text-primary"
          >
            JD
          </span>
          <p className="min-w-0 text-body-sm max-lg:sr-only">
            <span className="block truncate font-medium text-primary">Commercial Admin</span>
            <span className="block truncate text-secondary">Head of Commercial</span>
            <span className="block truncate text-secondary">Demo Media Group</span>
            <span className="mt-2 block truncate text-muted">London, UK</span>
          </p>
        </div>
      </div>
    </aside>
  )
}
