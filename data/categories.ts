/*
 * PRD §6, Category list: fixed, so output stays consistent and maps to the standard
 * content categories buyers use. Base ID-less CPMs in pounds come from the revenue simulation.
 */
export type Category = {
  parent: string
  subs: string[]
  /** Outside the pilot: never deal-eligible. */
  outsidePilot?: boolean
  /** Always labelled sensitive. */
  alwaysSensitive?: boolean
  baseCpm: number
}

export const CATEGORIES: Category[] = [
  { parent: "Home & Garden", subs: ["Home Improvement", "Interior Decorating", "Gardening"], baseCpm: 1.2 },
  {
    parent: "Personal Finance",
    subs: ["Mortgages", "Insurance", "Savings & Investing", "Credit & Debt"],
    baseCpm: 1.8,
  },
  { parent: "Automotive", subs: ["Car Buying", "Electric Vehicles", "Car Maintenance"], baseCpm: 1.5 },
  { parent: "Food & Drink", subs: ["Recipes", "Cooking Equipment"], baseCpm: 0.9 },
  { parent: "Travel", subs: ["Destinations", "Travel Planning"], baseCpm: 1.3 },
  { parent: "Technology & Computing", subs: ["Consumer Electronics", "Smart Home"], baseCpm: 1.4 },
  { parent: "Family & Parenting", subs: [], baseCpm: 0.7 },
  { parent: "Health & Fitness", subs: [], alwaysSensitive: true, baseCpm: 0.7 },
  { parent: "News & Politics", subs: [], outsidePilot: true, baseCpm: 0.7 },
  { parent: "Other", subs: [], outsidePilot: true, baseCpm: 0.7 },
]

/** Split "Parent > Sub" into its parts. */
export function splitTopic(topic: string): { parent: string; sub?: string } {
  const [parent, sub] = topic.split(">").map((s) => s.trim())
  return { parent, sub: sub || undefined }
}

export function categoryFor(topic: string): Category {
  const { parent } = splitTopic(topic)
  return CATEGORIES.find((c) => c.parent === parent) ?? CATEGORIES[CATEGORIES.length - 1]
}

/** The most specific name: "Home Improvement" for "Home & Garden > Home Improvement". */
export function topicLeaf(topic: string): string {
  const { parent, sub } = splitTopic(topic)
  return sub ?? parent
}

/** Readable placeholder category code for the bid request (PRD §6). */
export function categoryCode(topic: string): string {
  return "IAB-" + topicLeaf(topic).replace(/&/g, "And").replace(/[^A-Za-z]/g, "")
}
