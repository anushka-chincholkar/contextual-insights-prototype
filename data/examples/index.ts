import { homeDiy } from "./home-diy"
import { finance } from "./finance"
import { motoring } from "./motoring"
import type { ExampleSite } from "./helpers"

export type { ExampleSite } from "./helpers"

/** The three example sites on screen 1, in chip order (Brief §7). */
export const EXAMPLES: ExampleSite[] = [homeDiy, finance, motoring]

export function exampleFor(domain: string): ExampleSite | undefined {
  return EXAMPLES.find((e) => e.domain === domain)
}
