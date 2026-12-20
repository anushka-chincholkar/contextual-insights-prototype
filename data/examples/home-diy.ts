import { makeBuilders, type ExampleSite } from "./helpers"

const DOMAIN = "homeandhammer.example"
const { full, quick } = makeBuilders(DOMAIN)

const HI = "Home & Garden > Home Improvement"
const ID = "Home & Garden > Interior Decorating"
const GARDEN = "Home & Garden > Gardening"
const HG = "Home & Garden"
const SMART = "Technology & Computing > Smart Home"

export const homeDiy: ExampleSite = {
  domain: DOMAIN,
  chip: "Home & DIY site",
  startUrl: `https://www.${DOMAIN}`,
  found: 18,
  full: [
    full("/kitchens/best-induction-hobs-2026", "Best induction hobs for 2026: tested and compared", HI, "comparing", 0.92,
      ["induction hob", "kitchen renovation", "energy efficiency", "hob buying guide", "kitchen appliances", "cooktop"],
      { secondary: ["Technology & Computing > Consumer Electronics"], sentiment: "positive" }),
    full("/kitchens/kitchen-renovation-cost-guide", "How much does a kitchen renovation cost in 2026?", HI, "ready_to_buy", 0.89,
      ["kitchen renovation", "kitchen fitting cost", "worktops", "cabinets", "budget", "quotes"]),
    full("/energy/heat-pump-vs-gas-boiler", "Heat pump vs gas boiler: which is cheaper to run?", HI, "comparing", 0.86,
      ["heat pump", "gas boiler", "running costs", "boiler upgrade scheme", "home heating"],
      { secondary: [SMART] }),
    full("/smart-home/best-smart-thermostats", "The best smart thermostats for UK homes", SMART, "comparing", 0.84,
      ["smart thermostat", "heating controls", "energy saving", "smart home", "hive", "tado"],
      { sentiment: "positive" }),
    full("/garden/raised-bed-planters-guide", "Raised bed planters: a beginner's guide", GARDEN, "researching", 0.66,
      ["raised beds", "vegetable garden", "planters", "soil", "garden ideas"]),
  ],
  quick: [
    quick("/bathrooms/walk-in-shower-ideas", "Walk-in shower ideas", HG, "researching", 0.45,
      ["walk-in shower", "bathroom", "ideas"]),
    quick("/bathrooms/bathroom-tiles-buying-guide", "Bathroom tiles buying guide", HG, "comparing", 0.42,
      ["bathroom tiles", "buying guide"]),
    quick("/living-room/paint-colour-trends", "Paint colour trends", HG, "researching", 0.4,
      ["paint colour", "trends"]),
    quick("/garden/best-lawn-mowers", "Best lawn mowers", GARDEN, "comparing", 0.44,
      ["lawn mower", "garden"]),
    quick("/energy/solar-panels-cost", "Solar panels cost", HI, "unknown", 0.41,
      ["solar panels", "cost"]),
    quick("/living-room/small-living-room-layout-ideas", "Small living room layout ideas", ID, "researching", 0.38,
      ["living room", "layout", "ideas"]),
    quick("/diy/how-to-fix-a-leaking-tap", "How to fix a leaking tap", HI, "researching", 0.41,
      ["leaking tap", "plumbing", "diy"]),
    quick("/diy/best-cordless-drills", "Best cordless drills", HG, "comparing", 0.43,
      ["cordless drill", "power tools"]),
    quick("/bedrooms/fitted-wardrobe-prices", "Fitted wardrobe prices", ID, "ready_to_buy", 0.39,
      ["fitted wardrobe", "prices"]),
    quick("/garden/patio-paving-ideas", "Patio paving ideas", HG, "researching", 0.36,
      ["patio", "paving", "ideas"]),
  ],
  pool: [
    {
      quick: quick("/kitchens/quartz-vs-granite-worktops", "Quartz vs granite worktops", HG, "unknown", 0.4,
        ["quartz", "granite", "worktops"]),
      full: full("/kitchens/quartz-vs-granite-worktops", "Quartz vs granite worktops: which is right for your kitchen?", HI, "comparing", 0.88,
        ["quartz worktops", "granite worktops", "kitchen renovation", "worktop cost", "kitchen surfaces"]),
    },
    {
      quick: quick("/bathrooms/best-electric-showers", "Best electric showers", HG, "comparing", 0.45,
        ["electric shower", "bathroom"]),
      full: full("/bathrooms/best-electric-showers", "The best electric showers, tested", HI, "comparing", 0.87,
        ["electric shower", "bathroom renovation", "shower kw rating", "installation", "water pressure"],
        { sentiment: "positive" }),
    },
    {
      quick: quick("/garden/greenhouse-buying-guide", "Greenhouse buying guide", GARDEN, "comparing", 0.42,
        ["greenhouse", "buying guide"]),
      full: full("/garden/greenhouse-buying-guide", "Greenhouse buying guide: sizes, materials and prices", GARDEN, "comparing", 0.83,
        ["greenhouse", "polycarbonate", "garden buildings", "greenhouse prices", "growing season"]),
    },
  ],
  estimatedUplift: { low: 8, high: 14 },
  report: [
    { section: "/kitchens", topic: "Home Improvement", pageviews: 214_000, idlessShare: 0.52, controlRpm: 2.71, upliftPct: 15.1,
      action: "Eligible for the UK Home Renovation Intent deal" },
    { section: "/energy", topic: "Home Improvement", pageviews: 120_000, idlessShare: 0.5, controlRpm: 2.64, upliftPct: 12.9,
      action: "Eligible for the UK Home Renovation Intent deal" },
    { section: "/bathrooms", topic: "Home Improvement", pageviews: 240_000, idlessShare: 0.55, controlRpm: 2.28, upliftPct: 5.3,
      action: "Eligible for the UK Home Renovation Intent deal once fully labelled" },
    { section: "/smart-home", topic: "Smart Home", pageviews: 96_300, idlessShare: 0.48, controlRpm: 3.02, upliftPct: 12.6,
      action: "Eligible for the UK Smart Home and Tech Buyers deal" },
    { section: "/garden", topic: "Gardening", pageviews: 138_000, idlessShare: 0.56, controlRpm: 1.96, upliftPct: 4.6,
      action: "Mostly researching-stage pages: add buying guides" },
    { section: "/living-room", topic: "Interior Decorating", pageviews: 88_000, idlessShare: 0.53, controlRpm: 2.19, upliftPct: 4.0,
      action: "Labels are uncertain here: add clearer titles and descriptions" },
    { section: "/diy", topic: "Home Improvement", pageviews: 74_000, idlessShare: 0.51, controlRpm: 2.62, upliftPct: 6.0,
      action: "Mostly researching-stage pages: add buying guides" },
    { section: "/bedrooms", topic: "Interior Decorating", pageviews: 41_000, idlessShare: 0.5, controlRpm: 2.55, upliftPct: 3.5,
      action: "Eligible for the UK Home Renovation Intent deal once fully labelled" },
  ],
}
