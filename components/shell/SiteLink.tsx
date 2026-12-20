import { ExternalLink } from "lucide-react"
import { cn } from "@/lib/utils"

/** Made-up example sites (reserved .example names) have no real address to open. */
export function siteHref(domain: string): string | null {
  return domain.endsWith(".example") ? null : `https://${domain}/`
}

/**
 * The analysed site's domain; for a real site, a link that opens the site itself in a new tab.
 * Styling comes from the caller (title-page in a heading, mono on the right of the top bar).
 */
export function SiteLink({ domain, className }: { domain: string; className?: string }) {
  const href = siteHref(domain)
  if (!href)
    return (
      <span className={className} title={domain}>
        {domain}
      </span>
    )
  return (
    <a
      href={href}
      title={domain}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex min-w-0 items-center gap-1.5 rounded-sm underline-offset-4 hover:underline",
        className
      )}
    >
      <span className="truncate">{domain}</span>
      <ExternalLink aria-hidden="true" className="size-3.5 shrink-0 opacity-60" />
      <span className="sr-only">(opens the site in a new tab)</span>
    </a>
  )
}
