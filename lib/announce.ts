import { LIVE_REGION_ID } from "@/components/common/LiveRegion"

/** Announce a short status ("Page 3 of 5 labelled") to screen readers via the polite live region. */
export function announce(message: string) {
  if (typeof document === "undefined") return
  const region = document.getElementById(LIVE_REGION_ID)
  if (!region) return
  // Clear first so repeating the same message is still announced.
  region.textContent = ""
  window.setTimeout(() => {
    region.textContent = message
  }, 50)
}
