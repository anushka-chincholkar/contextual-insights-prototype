import { homeDiy } from "./home-diy"
import type { ExampleSite } from "./helpers"

export type { ExampleSite } from "./helpers"

/** Example sites made of fixture data, run in the browser without the model (Plan D14). */
export const EXAMPLES: ExampleSite[] = [homeDiy]

/** Example chips that analyse a real demo site, the same way as a pasted address. */
export const LIVE_EXAMPLES: { chip: string; startUrl: string }[] = [
  { chip: "Personal finance site", startUrl: "https://money-wise-demo.netlify.app/" },
  { chip: "Car reviews site", startUrl: "https://the-motor-edit-demo.netlify.app/" },
]

/** The chips on screen 1, in order (Brief §7). */
export const EXAMPLE_CHIPS = [...EXAMPLES.map(({ chip, startUrl }) => ({ chip, startUrl })), ...LIVE_EXAMPLES]

export function exampleFor(domain: string): ExampleSite | undefined {
  return EXAMPLES.find((e) => e.domain === domain)
}
