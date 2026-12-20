import { makeBuilders, type ExampleSite } from "./helpers"

const DOMAIN = "torquereview.example"
const { full, quick } = makeBuilders(DOMAIN)

const AUTO = "Automotive"
const BUY = "Automotive > Car Buying"
const EV = "Automotive > Electric Vehicles"
const MAINT = "Automotive > Car Maintenance"
const NEWS = "News & Politics"
const INS = "Personal Finance > Insurance"

export const motoring: ExampleSite = {
  domain: DOMAIN,
  chip: "Car reviews site",
  startUrl: `https://www.${DOMAIN}`,
  found: 18,
  full: [
    full("/electric-cars/best-electric-cars-2026", "The best electric cars you can buy in 2026", EV, "comparing", 0.91,
      ["electric cars", "ev range", "charging speed", "ev prices", "car reviews"], { sentiment: "positive" }),
    full("/reviews/best-small-suvs", "Best small SUVs: our top ten, ranked", BUY, "comparing", 0.88,
      ["small suv", "crossover", "car reviews", "running costs", "family car"]),
    full("/buying/pcp-vs-hire-purchase", "PCP vs hire purchase: which car finance is cheaper?", BUY, "ready_to_buy", 0.86,
      ["pcp", "hire purchase", "car finance", "monthly payments", "balloon payment"],
      { secondary: ["Personal Finance > Credit & Debt"] }),
    full("/maintenance/how-to-check-tyre-pressure", "How to check your tyre pressure", MAINT, "researching", 0.84,
      ["tyre pressure", "car maintenance", "tyre safety", "psi", "fuel economy"]),
    full("/news/fuel-duty-changes", "Fuel duty changes: what they mean for drivers", NEWS, "researching", 0.8,
      ["fuel duty", "budget", "petrol prices", "diesel", "treasury"]),
  ],
  quick: [
    quick("/electric-cars/home-charger-cost", "Home charger cost", EV, "unknown", 0.44, ["home charger", "cost"]),
    quick("/electric-cars/ev-range-explained", "EV range explained", EV, "researching", 0.43, ["ev range", "explained"]),
    quick("/reviews/best-hybrid-cars", "Best hybrid cars", BUY, "comparing", 0.46, ["hybrid cars", "reviews"]),
    quick("/reviews/best-first-cars", "Best first cars", BUY, "comparing", 0.45, ["first car", "new drivers"]),
    quick("/buying/used-car-checklist", "Used car checklist", BUY, "researching", 0.42, ["used car", "checklist"]),
    quick("/buying/how-to-sell-your-car", "How to sell your car", AUTO, "researching", 0.38, ["sell car"]),
    quick("/maintenance/mot-checklist", "MOT checklist", MAINT, "researching", 0.41, ["mot", "checklist"]),
    quick("/maintenance/when-to-replace-brakes", "When to replace brakes", MAINT, "researching", 0.39, ["brakes", "replace"]),
    quick("/insurance/cheapest-cars-to-insure", "Cheapest cars to insure", INS, "comparing", 0.4, ["car insurance", "insurance groups"]),
    quick("/news/new-speed-limit-rules", "New speed limit rules", NEWS, "unknown", 0.35, ["speed limit", "rules"]),
  ],
  pool: [
    {
      quick: quick("/electric-cars/cheapest-electric-cars", "Cheapest electric cars", EV, "comparing", 0.46,
        ["cheapest electric cars"]),
      full: full("/electric-cars/cheapest-electric-cars", "The cheapest electric cars on sale in the UK", EV, "ready_to_buy", 0.9,
        ["cheap electric cars", "ev prices", "electric car grant", "city cars", "range"]),
    },
    {
      quick: quick("/reviews/best-estate-cars", "Best estate cars", BUY, "comparing", 0.45, ["estate cars", "reviews"]),
      full: full("/reviews/best-estate-cars", "Best estate cars for families and dog owners", BUY, "comparing", 0.87,
        ["estate cars", "boot space", "family car", "car reviews", "towing"]),
    },
    {
      quick: quick("/maintenance/winter-car-checklist", "Winter car checklist", MAINT, "researching", 0.42,
        ["winter driving", "checklist"]),
      full: full("/maintenance/winter-car-checklist", "Your winter car checklist: ten things to do before the frost", MAINT, "researching", 0.85,
        ["winter driving", "antifreeze", "car battery", "tyres", "breakdown"]),
    },
  ],
  estimatedUplift: { low: 7, high: 13 },
}
