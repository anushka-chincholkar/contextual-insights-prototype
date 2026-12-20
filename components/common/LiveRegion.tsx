/*
 * Brief §9: progress and timeline updates are announced through one polite live region.
 * Write to it with announce() from lib/announce.ts.
 */
export const LIVE_REGION_ID = "app-live-region"

export function LiveRegion() {
  return <div id={LIVE_REGION_ID} aria-live="polite" aria-atomic="true" className="sr-only" />
}
